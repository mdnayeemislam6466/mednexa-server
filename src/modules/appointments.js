const router = require('express').Router();
const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError, isPast } = require('../utils/http');
const { verifyToken, requireRole } = require('../middleware/auth');

router.use(verifyToken);

const HOLDING = ['Confirmed', 'In-Progress', 'Completed'];
const populate = [
  { path: 'doctor', select: 'name image specialty clinic location licenseNo' },
  { path: 'patient', select: 'name image email phone' },
];

// Challenge 2: slot collision / double-booking prevention
router.post(
  '/',
  requireRole('user'),
  asyncHandler(async (req, res) => {
    const { slotId, symptoms = '' } = req.body;
    const slot = await Slot.findById(slotId);
    if (!slot) throw new HttpError(404, 'This slot no longer exists.');
    if (isPast(slot.date, slot.startTime)) throw new HttpError(400, 'This slot has already passed.');

    const taken = await Appointment.exists({
      doctor: slot.doctor,
      date: slot.date,
      startTime: slot.startTime,
      status: { $in: HOLDING },
    });
    if (slot.isBooked || taken)
      throw new HttpError(409, 'Sorry, this time slot has just been booked. Please choose another slot.');

    const mine = await Appointment.findOne({ patient: req.user._id, slot: slot._id, status: 'Pending' });
    if (mine) {
      mine.symptoms = symptoms || mine.symptoms;
      await mine.save();
      return res.status(200).json(mine);
    }

    const appt = await Appointment.create({
      patient: req.user._id,
      doctor: slot.doctor,
      slot: slot._id,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      mode: slot.mode,
      fee: slot.fee,
      symptoms,
    });
    res.status(201).json(appt);
  })
);

router.get(
  '/my',
  requireRole('user'),
  asyncHandler(async (req, res) => {
    const list = await Appointment.find({ patient: req.user._id })
      .sort({ date: -1, startTime: -1 })
      .populate(populate[0])
      .lean();
    res.json(list);
  })
);

router.get(
  '/queue',
  requireRole('operator'),
  asyncHandler(async (req, res) => {
    const filter = { doctor: req.user._id, status: { $ne: 'Pending' } };
    if (req.query.date) filter.date = req.query.date;
    const list = await Appointment.find(filter).sort({ date: 1, startTime: 1 }).populate(populate[1]).lean();
    res.json(list);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const appt = await Appointment.findById(req.params.id).populate(populate).lean();
    if (!appt) throw new HttpError(404, 'Appointment not found.');
    const uid = String(req.user._id);
    const allowed = req.user.role === 'admin' || String(appt.patient._id) === uid || String(appt.doctor._id) === uid;
    if (!allowed) throw new HttpError(403, 'You do not have access to this appointment.');
    res.json(appt);
  })
);

router.patch(
  '/:id/cancel',
  requireRole('user'),
  asyncHandler(async (req, res) => {
    const appt = await Appointment.findOne({ _id: req.params.id, patient: req.user._id });
    if (!appt) throw new HttpError(404, 'Appointment not found.');
    if (appt.status !== 'Pending') throw new HttpError(400, 'Only pending appointments can be cancelled.');
    appt.status = 'Cancelled';
    appt.holdsSlot = false;
    await appt.save();
    res.json(appt);
  })
);

async function ownedByDoctor(req) {
  const appt = await Appointment.findOne({ _id: req.params.id, doctor: req.user._id });
  if (!appt) throw new HttpError(404, 'Appointment not found.');
  return appt;
}

const NEXT = { Confirmed: 'In-Progress', 'In-Progress': 'Completed' };

router.patch(
  '/:id/status',
  requireRole('operator'),
  asyncHandler(async (req, res) => {
    const appt = await ownedByDoctor(req);
    const next = NEXT[appt.status];
    if (!next || req.body.status !== next)
      throw new HttpError(400, `Cannot move an appointment from ${appt.status} to ${req.body.status}.`);
    appt.status = next;
    if (next === 'In-Progress') appt.attended = true;
    await appt.save();
    res.json(appt);
  })
);

router.patch(
  '/:id/attendance',
  requireRole('operator'),
  asyncHandler(async (req, res) => {
    const appt = await ownedByDoctor(req);
    appt.attended = Boolean(req.body.attended);
    await appt.save();
    res.json(appt);
  })
);

router.post(
  '/:id/prescription',
  requireRole('operator'),
  asyncHandler(async (req, res) => {
    const appt = await ownedByDoctor(req);
    if (!['In-Progress', 'Completed'].includes(appt.status))
      throw new HttpError(400, 'Start the consultation before issuing a prescription.');
    const { medicines = [], advice = '', consultationNotes = '' } = req.body;
    appt.prescription = {
      medicines: medicines.filter((m) => m.name).map((m) => ({ name: m.name, dosage: m.dosage, duration: m.duration })),
      advice,
      issuedAt: new Date(),
    };
    appt.consultationNotes = consultationNotes;
    await appt.save();
    res.json(appt);
  })
);

router.post(
  '/:id/review',
  requireRole('user'),
  asyncHandler(async (req, res) => {
    const appt = await Appointment.findOne({ _id: req.params.id, patient: req.user._id });
    if (!appt) throw new HttpError(404, 'Appointment not found.');
    if (appt.status !== 'Completed') throw new HttpError(400, 'You can review a consultation once it is completed.');
    if (appt.rating) throw new HttpError(409, 'You have already reviewed this consultation.');
    const rating = Number(req.body.rating);
    if (!(rating >= 1 && rating <= 5)) throw new HttpError(400, 'Rating must be between 1 and 5.');
    appt.rating = rating;
    appt.review = req.body.review || '';
    await appt.save();

    const [agg] = await Appointment.aggregate([
      { $match: { doctor: appt.doctor, rating: { $exists: true } } },
      { $group: { _id: '$doctor', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    await User.findByIdAndUpdate(appt.doctor, { rating: Math.round(agg.avg * 10) / 10, ratingCount: agg.count });
    res.json(appt);
  })
);

module.exports = router;
