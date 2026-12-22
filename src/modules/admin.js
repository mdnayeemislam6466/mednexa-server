const router = require('express').Router();
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');
const Department = require('../models/Department');
const Ticket = require('../models/Ticket');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/http');
const { verifyToken, requireRole } = require('../middleware/auth');

router.use(verifyToken, requireRole('admin'));

router.get(
  '/doctors',
  asyncHandler(async (req, res) => {
    const filter = { role: 'operator' };
    if (req.query.verification) filter.verification = req.query.verification;
    res.json(await User.find(filter).sort({ createdAt: -1 }).lean());
  })
);

router.patch(
  '/doctors/:id/verification',
  asyncHandler(async (req, res) => {
    const { action } = req.body;
    if (!['approve', 'reject'].includes(action)) throw new HttpError(400, 'Action must be approve or reject.');
    const doc = await User.findOne({ _id: req.params.id, role: 'operator' });
    if (!doc) throw new HttpError(404, 'Doctor not found.');
    doc.verification = action === 'approve' ? 'approved' : 'rejected';
    doc.verified = action === 'approve';
    await doc.save();
    res.json(doc);
  })
);

router.patch(
  '/doctors/:id/badge',
  asyncHandler(async (req, res) => {
    const doc = await User.findOne({ _id: req.params.id, role: 'operator' });
    if (!doc) throw new HttpError(404, 'Doctor not found.');
    doc.verified = !doc.verified;
    await doc.save();
    res.json(doc);
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const filter = req.query.role ? { role: req.query.role } : {};
    res.json(await User.find(filter).sort({ createdAt: -1 }).limit(300).lean());
  })
);

router.patch(
  '/users/:id/status',
  asyncHandler(async (req, res) => {
    if (String(req.user._id) === req.params.id) throw new HttpError(400, 'You cannot suspend your own account.');
    const status = req.body.status === 'suspended' ? 'suspended' : 'active';
    const user = await User.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!user) throw new HttpError(404, 'User not found.');
    res.json(user);
  })
);

router.patch(
  '/users/:id/role',
  asyncHandler(async (req, res) => {
    if (!['admin', 'operator', 'user'].includes(req.body.role)) throw new HttpError(400, 'Invalid role.');
    if (String(req.user._id) === req.params.id) throw new HttpError(400, 'You cannot change your own role.');
    const user = await User.findById(req.params.id);
    if (!user) throw new HttpError(404, 'User not found.');
    user.role = req.body.role;
    if (user.role === 'operator' && !user.verification) user.verification = 'pending';
    await user.save();
    res.json(user);
  })
);

router.get(
  '/appointments',
  asyncHandler(async (req, res) => {
    const filter = req.query.status ? { status: req.query.status } : {};
    res.json(
      await Appointment.find(filter)
        .sort({ createdAt: -1 })
        .limit(300)
        .populate('doctor', 'name specialty')
        .populate('patient', 'name email')
        .lean()
    );
  })
);

router.get(
  '/transactions',
  asyncHandler(async (req, res) => {
    const filter = req.query.status ? { status: req.query.status } : {};
    res.json(
      await Payment.find(filter)
        .sort({ createdAt: -1 })
        .limit(300)
        .populate('doctor', 'name')
        .populate('patient', 'name email')
        .lean()
    );
  })
);

router.post(
  '/departments',
  asyncHandler(async (req, res) => {
    const { name, description = '', icon = 'stethoscope' } = req.body;
    if (!name) throw new HttpError(400, 'Department name is required.');
    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
    res.status(201).json(await Department.create({ name: name.trim(), slug, description, icon }));
  })
);

router.delete(
  '/departments/:id',
  asyncHandler(async (req, res) => {
    await Department.findByIdAndDelete(req.params.id);
    res.json({ message: 'Department removed.' });
  })
);

router.get('/tickets', asyncHandler(async (req, res) => res.json(await Ticket.find().sort({ createdAt: -1 }).limit(100).lean())));

router.patch(
  '/tickets/:id',
  asyncHandler(async (req, res) => {
    res.json(await Ticket.findByIdAndUpdate(req.params.id, { status: 'Resolved' }, { new: true }));
  })
);

module.exports = router;
