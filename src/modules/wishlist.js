const router = require('express').Router();
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/http');
const { verifyToken, requireRole } = require('../middleware/auth');

router.use(verifyToken, requireRole('user'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const me = await User.findById(req.user._id)
      .populate({ path: 'saved', match: { verification: 'approved', status: 'active' }, select: 'name image specialty fee location rating ratingCount verified clinic experience bio' })
      .lean();
    res.json(me.saved || []);
  })
);

router.post(
  '/:doctorId',
  asyncHandler(async (req, res) => {
    const doc = await User.exists({ _id: req.params.doctorId, role: 'operator' });
    if (!doc) throw new HttpError(404, 'Doctor not found.');
    const has = req.user.saved.some((id) => String(id) === req.params.doctorId);
    req.user.saved = has ? req.user.saved.filter((id) => String(id) !== req.params.doctorId) : [...req.user.saved, req.params.doctorId];
    await req.user.save();
    res.json({ saved: !has, ids: req.user.saved });
  })
);

module.exports = router;
