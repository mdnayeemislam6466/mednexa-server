const router = require('express').Router();
const Slot = require('../models/Slot');
const Appointment = require('../models/Appointment');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError, isPast, toMin } = require('../utils/http');
const { verifyToken, requireRole, requireApprovedDoctor } = require('../middleware/auth');

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const OBJECT_ID = /^[\da-f]{24}$/i;

function isCalendarDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function assertValid(body, doctorId, ignoreId) {
  const { date, startTime, endTime, fee, mode } = body;
  if (!DATE.test(date || '') || !TIME.test(startTime || '') || !TIME.test(endTime || ''))
    throw new HttpError(400, 'Provide a valid date, start time and end time.');
  if (toMin(endTime) <= toMin(startTime)) throw new HttpError(400, 'End time must be after the start time.');
  if (isPast(date, startTime)) throw new HttpError(400, 'You cannot create a slot in the past.');
  if (fee === undefined || Number(fee) < 0) throw new HttpError(400, 'Consultation fee is required.');
  if (!['In-Person', 'Online'].includes(mode)) throw new HttpError(400, 'Mode must be In-Person or Online.');

  // prevent overlapping slots for the same doctor on the same day
  const sameDay = await Slot.find({ doctor: doctorId, date, ...(ignoreId && { _id: { $ne: ignoreId } }) }).lean();
  const clash = sameDay.find((s) => toMin(startTime) < toMin(s.endTime) && toMin(endTime) > toMin(s.startTime));
  if (clash) throw new HttpError(409, `This overlaps with your existing slot ${clash.startTime} - ${clash.endTime}.`);
}

// Public: available slots for a doctor
router.get(
  '/doctor/:doctorId',
  asyncHandler(async (req, res) => {
    if (!OBJECT_ID.test(req.params.doctorId)) throw new HttpError(400, 'Provide a valid doctor ID.');
    if (req.query.date !== undefined && !isCalendarDate(req.query.date)) {
      throw new HttpError(400, 'Provide a valid date in YYYY-MM-DD format.');
    }

    const today = new Date().toISOString().slice(0, 10);
    const filter = { doctor: req.params.doctorId, isBooked: false, date: { $gte: req.query.date || today } };
    if (req.query.date) filter.date = req.query.date;
    const slots = await Slot.find(filter).sort({ date: 1, startTime: 1 }).limit(120).lean();
    res.json(slots.filter((s) => !isPast(s.date, s.startTime)));
  })
);

router.use(verifyToken, requireRole('operator'));

router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const slots = await Slot.find({ doctor: req.user._id }).sort({ date: -1, startTime: 1 }).limit(200).lean();
    res.json(slots);
  })
);

router.post(
  '/',
  requireApprovedDoctor,
  asyncHandler(async (req, res) => {
    await assertValid(req.body, req.user._id);
    // doctor id, name & clinic are injected from the session, never from the request body
    const slot = await Slot.create({
      doctor: req.user._id,
      doctorName: req.user.name,
      clinic: req.user.clinic,
      date: req.body.date,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
      fee: Number(req.body.fee),
      mode: req.body.mode,
    });
    res.status(201).json(slot);
  })
);

async function ownSlot(req) {
  const slot = await Slot.findOne({ _id: req.params.id, doctor: req.user._id });
  if (!slot) throw new HttpError(404, 'Slot not found.');
  if (slot.isBooked) throw new HttpError(409, 'A booked slot cannot be changed.');
  const active = await Appointment.exists({ slot: slot._id, status: { $in: ['Pending', 'Confirmed', 'In-Progress'] } });
  if (active) throw new HttpError(409, 'A patient is currently booking this slot.');
  return slot;
}

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const slot = await ownSlot(req);
    await assertValid(req.body, req.user._id, slot._id);
    ['date', 'startTime', 'endTime', 'mode'].forEach((f) => (slot[f] = req.body[f]));
    slot.fee = Number(req.body.fee);
    await slot.save();
    res.json(slot);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const slot = await ownSlot(req);
    await slot.deleteOne();
    res.json({ message: 'Slot removed.' });
  })
);

module.exports = router;
