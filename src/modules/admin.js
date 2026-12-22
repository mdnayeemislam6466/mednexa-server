const router = require('express').Router();
const mongoose = require('mongoose');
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
  '/db-switch-status',
  asyncHandler(async (req, res) => {
    const client = mongoose.connection.getClient();
    const counts = async (dbName) => {
      const db = client.db(dbName);
      const out = {};
      for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
        if (name.startsWith('system.')) continue;
        out[name] = await db.collection(name).estimatedDocumentCount();
      }
      return out;
    };
    res.json({ connectedDb: mongoose.connection.name, test: await counts('test'), mednexa: await counts('mednexa') });
  })
);

router.post(
  '/db-switch-catchup',
  asyncHandler(async (req, res) => {
    if (req.body?.confirm !== 'SYNC_TEST_TO_MEDNEXA') throw new HttpError(400, 'Confirmation required.');
    const client = mongoose.connection.getClient();
    const source = client.db('test');
    const target = client.db('mednexa');
    const names = (await source.listCollections({}, { nameOnly: true }).toArray())
      .map((c) => c.name)
      .filter((name) => !name.startsWith('system.'));
    const result = {};
    for (const name of names) {
      let copied = 0;
      let batch = [];
      for await (const doc of source.collection(name).find({})) {
        batch.push({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } });
        if (batch.length >= 200) {
          await target.collection(name).bulkWrite(batch);
          copied += batch.length;
          batch = [];
        }
      }
      if (batch.length) {
        await target.collection(name).bulkWrite(batch);
        copied += batch.length;
      }
      result[name] = { copied, sourceCount: await source.collection(name).estimatedDocumentCount(), targetCount: await target.collection(name).estimatedDocumentCount() };
    }
    res.json({ ok: true, connectedDb: mongoose.connection.name, result });
  })
);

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
