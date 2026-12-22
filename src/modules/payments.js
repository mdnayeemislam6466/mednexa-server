const router = require('express').Router();
const Payment = require('../models/Payment');
const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/http');
const { verifyToken, requireRole } = require('../middleware/auth');
const Stripe = require('stripe');
const crypto = require('crypto');
const { normalizeBaseUrl } = require('../utils/url');

const CLIENT = () => normalizeBaseUrl(process.env.CLIENT_URL, 'https://mednexa-client.vercel.app');
const SERVER = () => normalizeBaseUrl(process.env.SERVER_URL, 'https://mednexa-server.vercel.app');
const isDemo = () => process.env.PAYMENT_MODE === 'demo';
const stripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) throw new HttpError(500, 'Stripe is not configured.');
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};
const isVerifiedPaidSession = (payment, session) => Boolean(
  session
    && session.id === payment.gatewaySessionId
    && session.status === 'complete'
    && session.payment_status === 'paid'
    && session.client_reference_id === payment.transactionId
    && session.metadata?.transactionId === payment.transactionId
    && session.metadata?.appointmentId === String(payment.appointment)
    && session.currency === 'bdt'
    && session.amount_total === Math.round(Number(payment.amount) * 100)
);
const gateway = () => {
  const SSLCommerzPayment = require('sslcommerz-lts');
  return new SSLCommerzPayment(
    process.env.SSLCOMMERZ_STORE_ID,
    process.env.SSLCOMMERZ_STORE_PASSWORD,
    process.env.SSLCOMMERZ_IS_LIVE === 'true'
  );
};

// ---- start a payment for a pending appointment ----
router.post(
  '/init',
  verifyToken,
  requireRole('user'),
  asyncHandler(async (req, res) => {
    const appt = await Appointment.findOne({ _id: req.body.appointmentId, patient: req.user._id });
    if (!appt) throw new HttpError(404, 'Appointment not found.');
    if (appt.status !== 'Pending') throw new HttpError(400, 'This appointment is not awaiting payment.');

    const taken = await Appointment.exists({
      doctor: appt.doctor, date: appt.date, startTime: appt.startTime, holdsSlot: true,
    });
    if (taken) throw new HttpError(409, 'Sorry, this time slot has just been booked. Please choose another slot.');

    if (isDemo()) {
      const tranId = `CS${Date.now()}${Math.floor(Math.random() * 1000)}`;
      await Payment.create({
        appointment: appt._id,
        patient: req.user._id,
        doctor: appt.doctor,
        amount: appt.fee,
        transactionId: tranId,
        bookingRef: `BK-${String(appt._id).slice(-6).toUpperCase()}`,
        gateway: 'Demo',
      });
      return res.json({ url: `${SERVER()}/api/payments/success?tran_id=${tranId}&demo=1`, demo: true });
    }

    const amountInMinorUnits = Math.round(Number(appt.fee) * 100);
    if (!Number.isSafeInteger(amountInMinorUnits) || amountInMinorUnits <= 0) {
      throw new HttpError(400, 'This appointment has an invalid payment amount.');
    }

    let payment = await Payment.findOne({
      appointment: appt._id,
      patient: req.user._id,
      gateway: 'Stripe',
      status: 'Unpaid',
    }).sort({ createdAt: -1 });

    if (payment?.gatewaySessionId) {
      const existingSession = await stripe().checkout.sessions.retrieve(payment.gatewaySessionId);
      if (existingSession.status === 'open' && existingSession.url) {
        return res.json({ url: existingSession.url });
      }
      if (existingSession.status === 'complete') {
        if (isVerifiedPaidSession(payment, existingSession)) {
          const result = await confirm(payment.transactionId, existingSession.id);
          if (!result.ok) {
            throw new HttpError(409, 'Payment was received but the appointment could not be confirmed. Please contact support.');
          }
          return res.json({
            url: `${SERVER()}/api/payments/success?session_id=${encodeURIComponent(existingSession.id)}`,
            recovered: true,
          });
        }
        const message = existingSession.payment_status === 'unpaid'
          ? 'Payment is still processing. Please check your appointment before trying again.'
          : 'The completed payment could not be verified. Please contact support.';
        throw new HttpError(409, message);
      }
      payment.status = 'Cancelled';
      payment.note = 'Checkout session expired';
      await payment.save();
      payment = null;
    }

    if (!payment) {
      const tranId = `CS${Date.now()}${Math.floor(Math.random() * 1000)}`;
      const filter = {
        appointment: appt._id,
        patient: req.user._id,
        gateway: 'Stripe',
        status: 'Unpaid',
      };
      const fields = {
        appointment: appt._id,
        patient: req.user._id,
        doctor: appt.doctor,
        amount: appt.fee,
        transactionId: tranId,
        bookingRef: `BK-${String(appt._id).slice(-6).toUpperCase()}`,
        gateway: 'Stripe',
      };

      try {
        payment = await Payment.findOneAndUpdate(
          filter,
          { $setOnInsert: fields },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      } catch (error) {
        if (error.code !== 11000) throw error;
        payment = await Payment.findOne(filter);
        if (!payment) throw error;
      }
    }

    const sessionParams = {
      mode: 'payment',
      allowed_payment_method_types: ['card'],
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'bdt',
          unit_amount: amountInMinorUnits,
          product_data: { name: 'Medical consultation' },
        },
      }],
      customer_email: req.user.email,
      client_reference_id: payment.transactionId,
      metadata: {
        transactionId: payment.transactionId,
        appointmentId: String(appt._id),
      },
      success_url: `${SERVER()}/api/payments/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SERVER()}/api/payments/cancel?tran_id=${encodeURIComponent(payment.transactionId)}`,
    };
    const paramsHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(sessionParams))
      .digest('hex')
      .slice(0, 12);
    const session = await stripe().checkout.sessions.create(sessionParams, {
      idempotencyKey: `appointment-checkout-${payment.transactionId}-${paramsHash}`,
    });

    if (!session.url) throw new HttpError(502, 'Stripe did not return a checkout URL. Please try again.');
    payment.gatewaySessionId = session.id;
    await payment.save();
    res.json({ url: session.url });
  })
);

async function failPayment(tranId, status, note) {
  const payment = await Payment.findOne({ transactionId: tranId });
  if (payment && payment.status !== 'Paid') {
    payment.status = status;
    payment.note = note;
    await payment.save();
  }
  return payment;
}

async function confirm(tranId, valId) {
  const payment = await Payment.findOne({ transactionId: tranId });
  if (!payment) return { ok: false, reason: 'not_found' };
  if (payment.status === 'Paid') return { ok: true, payment };

  const appt = await Appointment.findById(payment.appointment);
  if (!appt) return { ok: false, reason: 'appointment_not_found' };
  if (appt.paymentStatus === 'Paid' && appt.transactionId !== tranId) {
    payment.status = 'Failed';
    payment.note = 'Appointment already paid under another transaction; refund required';
    await payment.save();
    return { ok: false, reason: 'already_paid' };
  }

  const taken = await Appointment.exists({
    _id: { $ne: appt._id }, doctor: appt.doctor, date: appt.date, startTime: appt.startTime, holdsSlot: true,
  });
  const release = async () => {
    payment.status = 'Failed';
    payment.note = 'Slot was taken by another patient - refund required';
    await payment.save();
    appt.status = 'Cancelled';
    await appt.save();
    return { ok: false, reason: 'slot_taken' };
  };
  if (taken) return release();

  try {
    appt.status = 'Confirmed';
    appt.paymentStatus = 'Paid';
    appt.transactionId = tranId;
    appt.holdsSlot = true;
    await appt.save(); // unique partial index is the final guard against races
  } catch (e) {
    if (e.code === 11000) return release();
    throw e;
  }
  await Slot.findByIdAndUpdate(appt.slot, { isBooked: true });
  payment.status = 'Paid';
  payment.valId = valId;
  payment.paidAt = new Date();
  await payment.save();
  return { ok: true, payment };
}

const pick = (req, k) => (req.body && req.body[k]) || req.query[k];

// ---- gateway callbacks (SSLCommerz posts, demo mode uses GET) ----
const success = asyncHandler(async (req, res) => {
  const tranId = pick(req, 'tran_id');
  const sessionId = pick(req, 'session_id');
  const demo = isDemo() && pick(req, 'demo');
  if (!tranId && !sessionId) return res.redirect(`${CLIENT()}/payment/fail`);

  let payment = tranId ? await Payment.findOne({ transactionId: tranId }) : null;
  if (!payment && sessionId) payment = await Payment.findOne({ gatewaySessionId: sessionId, gateway: 'Stripe' });
  if (!payment) return res.redirect(`${CLIENT()}/payment/fail`);

  if (!demo && payment.gateway === 'Stripe') {
    const session = sessionId ? await stripe().checkout.sessions.retrieve(sessionId) : null;
    if (!isVerifiedPaidSession(payment, session)) {
      return res.redirect(`${CLIENT()}/payment/fail?tran_id=${encodeURIComponent(payment.transactionId)}`);
    }
    const result = await confirm(payment.transactionId, session.id);
    if (!result.ok) return res.redirect(`${CLIENT()}/payment/fail?tran_id=${encodeURIComponent(payment.transactionId)}&reason=${result.reason}`);
    return res.redirect(`${CLIENT()}/payment/success?tran_id=${encodeURIComponent(payment.transactionId)}`);
  }

  const valId = pick(req, 'val_id');
  if (!demo) {
    const check = valId ? await gateway().validate({ val_id: valId }) : null;
    const valid = check && check.tran_id === payment.transactionId && ['VALID', 'VALIDATED'].includes(check.status) && Number(check.amount) >= payment.amount;
    if (!valid) {
      await failPayment(payment.transactionId, 'Failed', 'SSLCommerz validation failed');
      return res.redirect(`${CLIENT()}/payment/fail?tran_id=${encodeURIComponent(payment.transactionId)}`);
    }
  }
  const result = await confirm(payment.transactionId, valId);
  if (!result.ok) return res.redirect(`${CLIENT()}/payment/fail?tran_id=${encodeURIComponent(payment.transactionId)}&reason=${result.reason}`);
  res.redirect(`${CLIENT()}/payment/success?tran_id=${encodeURIComponent(payment.transactionId)}`);
});

router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) throw new HttpError(503, 'Stripe webhook verification is not configured.');
    if (!Buffer.isBuffer(req.body)) throw new HttpError(400, 'Expected the raw Stripe webhook request body.');

    const stripeClient = stripe();
    const signature = req.get('stripe-signature');
    let event;
    try {
      event = stripeClient.webhooks.constructEvent(req.body, signature, webhookSecret);
    } catch {
      return res.status(400).json({ message: 'Invalid Stripe webhook signature.' });
    }

    const secretKey = process.env.STRIPE_SECRET_KEY;
    const isLiveKey = /^(sk|rk)_live_/.test(secretKey);
    const isTestKey = /^(sk|rk)_test_/.test(secretKey);
    if ((!isLiveKey && !isTestKey) || event.livemode !== isLiveKey) return res.sendStatus(200);

    if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      return res.sendStatus(200);
    }

    const eventSession = event.data?.object;
    if (!eventSession?.id) return res.sendStatus(200);

    const transactionId = eventSession.client_reference_id || eventSession.metadata?.transactionId;
    const payment = await Payment.findOne({
      gateway: 'Stripe',
      $or: [
        { gatewaySessionId: eventSession.id },
        ...(transactionId ? [{ transactionId }] : []),
      ],
    });
    if (!payment) return res.sendStatus(200);

    const session = await stripeClient.checkout.sessions.retrieve(eventSession.id);
    if (session.status !== 'complete' || session.payment_status !== 'paid') return res.sendStatus(200);

    if (!payment.gatewaySessionId) {
      const sessionMatchesPayment = session.client_reference_id === payment.transactionId
        && session.metadata?.transactionId === payment.transactionId
        && session.metadata?.appointmentId === String(payment.appointment)
        && session.currency === 'bdt'
        && session.amount_total === Math.round(Number(payment.amount) * 100);
      if (!sessionMatchesPayment) return res.sendStatus(200);
      payment.gatewaySessionId = session.id;
      await payment.save();
    }

    if (!isVerifiedPaidSession(payment, session)) return res.sendStatus(200);

    const result = await confirm(payment.transactionId, session.id);
    if (!result.ok && !['slot_taken', 'already_paid'].includes(result.reason)) {
      throw new HttpError(500, 'Stripe payment could not be reconciled.');
    }
    return res.sendStatus(200);
  })
);

router.all('/success', success);
router.all(
  '/fail',
  asyncHandler(async (req, res) => {
    const tranId = pick(req, 'tran_id');
    if (tranId) {
      const payment = await Payment.findOne({ transactionId: tranId });
      if (payment && payment.gateway !== 'Stripe') await failPayment(tranId, 'Failed', 'Payment failed at gateway');
    }
    res.redirect(`${CLIENT()}/payment/fail?tran_id=${encodeURIComponent(tranId || '')}`);
  })
);
router.all(
  '/cancel',
  asyncHandler(async (req, res) => {
    const tranId = pick(req, 'tran_id');
    if (tranId) {
      const payment = await Payment.findOne({ transactionId: tranId });
      if (payment && payment.gateway !== 'Stripe') await failPayment(tranId, 'Cancelled', 'Cancelled by patient');
    }
    res.redirect(`${CLIENT()}/payment/cancel?tran_id=${encodeURIComponent(tranId || '')}`);
  })
);
router.post(
  '/ipn',
  asyncHandler(async (req, res) => {
    if (req.body.status === 'VALID' && req.body.val_id) {
      const check = await gateway().validate({ val_id: req.body.val_id });
      const p = await Payment.findOne({ transactionId: req.body.tran_id });
      if (p && check.tran_id === req.body.tran_id && Number(check.amount) >= p.amount && ['VALID', 'VALIDATED'].includes(check.status)) await confirm(req.body.tran_id, req.body.val_id);
    }
    res.sendStatus(200);
  })
);

// ---- records ----
router.get(
  '/my',
  verifyToken,
  requireRole('user'),
  asyncHandler(async (req, res) => {
    const list = await Payment.find({ patient: req.user._id })
      .sort({ createdAt: -1 })
      .populate({ path: 'doctor', select: 'name specialty licenseNo clinic' })
      .populate({ path: 'appointment', select: 'date startTime endTime mode status fee' })
      .lean();
    res.json(list);
  })
);

router.get(
  '/by-tran/:tranId',
  verifyToken,
  asyncHandler(async (req, res) => {
    const p = await Payment.findOne({ transactionId: req.params.tranId, patient: req.user._id })
      .populate('doctor', 'name specialty')
      .populate('appointment', 'date startTime endTime mode')
      .lean();
    if (!p) throw new HttpError(404, 'Transaction not found.');
    res.json(p);
  })
);

module.exports = router;
