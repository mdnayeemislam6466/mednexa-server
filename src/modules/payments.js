const router = require('express').Router();
const Payment = require('../models/Payment');
const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/http');
const { verifyToken, requireRole } = require('../middleware/auth');

const CLIENT = () => (process.env.CLIENT_URL || 'https://mednexa-client.vercel.app/').replace(/\/$/, '');
const SERVER = () => (process.env.SERVER_URL || 'https://mednexa-server.vercel.app/').replace(/\/$/, '');
const isDemo = () => process.env.PAYMENT_MODE === 'demo';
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

    const tranId = `CS${Date.now()}${Math.floor(Math.random() * 1000)}`;
    await Payment.create({
      appointment: appt._id,
      patient: req.user._id,
      doctor: appt.doctor,
      amount: appt.fee,
      transactionId: tranId,
      bookingRef: `BK-${String(appt._id).slice(-6).toUpperCase()}`,
      gateway: isDemo() ? 'Demo' : 'SSLCommerz',
    });

    if (isDemo()) return res.json({ url: `${SERVER()}/api/payments/success?tran_id=${tranId}&demo=1`, demo: true });

    if (!process.env.SSLCOMMERZ_STORE_ID) throw new HttpError(500, 'Payment gateway is not configured.');
    const result = await gateway().init({
      total_amount: appt.fee,
      currency: 'BDT',
      tran_id: tranId,
      success_url: `${SERVER()}/api/payments/success`,
      fail_url: `${SERVER()}/api/payments/fail`,
      cancel_url: `${SERVER()}/api/payments/cancel`,
      ipn_url: `${SERVER()}/api/payments/ipn`,
      shipping_method: 'NO',
      product_name: 'Medical consultation',
      product_category: 'Healthcare',
      product_profile: 'general',
      cus_name: req.user.name,
      cus_email: req.user.email,
      cus_add1: 'Dhaka',
      cus_city: 'Dhaka',
      cus_postcode: '1200',
      cus_country: 'Bangladesh',
      cus_phone: req.user.phone || '01700000000',
      value_a: String(appt._id),
    });
    if (!result?.GatewayPageURL) console.error('SSLCommerz:', result?.status, result?.failedreason);
    if (!result?.GatewayPageURL) throw new HttpError(502, 'Could not reach the payment gateway. Please try again.');
    res.json({ url: result.GatewayPageURL });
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
  const valId = pick(req, 'val_id');
  const demo = isDemo() && pick(req, 'demo');
  if (!tranId) return res.redirect(`${CLIENT()}/payment/fail`);

  if (!demo) {
    const payment = await Payment.findOne({ transactionId: tranId });
    const check = valId ? await gateway().validate({ val_id: valId }) : null;
    const valid = payment && check && check.tran_id === tranId && ['VALID', 'VALIDATED'].includes(check.status) && Number(check.amount) >= payment.amount;
    if (!valid) {
      await failPayment(tranId, 'Failed', 'Gateway validation failed');
      return res.redirect(`${CLIENT()}/payment/fail?tran_id=${tranId}`);
    }
  }
  const result = await confirm(tranId, valId);
  if (!result.ok) return res.redirect(`${CLIENT()}/payment/fail?tran_id=${tranId}&reason=${result.reason}`);
  res.redirect(`${CLIENT()}/payment/success?tran_id=${tranId}`);
});

router.all('/success', success);
router.all(
  '/fail',
  asyncHandler(async (req, res) => {
    const tranId = pick(req, 'tran_id');
    if (tranId) await failPayment(tranId, 'Failed', 'Payment failed at gateway');
    res.redirect(`${CLIENT()}/payment/fail?tran_id=${tranId || ''}`);
  })
);
router.all(
  '/cancel',
  asyncHandler(async (req, res) => {
    const tranId = pick(req, 'tran_id');
    if (tranId) await failPayment(tranId, 'Cancelled', 'Cancelled by patient');
    res.redirect(`${CLIENT()}/payment/cancel?tran_id=${tranId || ''}`);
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
