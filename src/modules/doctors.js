const router = require('express').Router();
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/http');

const PUBLIC_FIELDS =
  'name image specialty experience fee location clinic bio rating ratingCount verified licenseNo createdAt';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Challenge 4: compound multi-field filtering + sorting + server-side pagination
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, department, location, minFee, maxFee, sort = 'rating', page = 1, limit = 9 } = req.query;
    const filter = { role: 'operator', verification: 'approved', status: 'active' };

    if (department) filter.specialty = department;
    if (location) filter.location = new RegExp(escapeRegex(location), 'i');
    if (minFee || maxFee) {
      filter.fee = {};
      if (minFee) filter.fee.$gte = Number(minFee);
      if (maxFee) filter.fee.$lte = Number(maxFee);
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { specialty: rx }, { clinic: rx }, { location: rx }, { bio: rx }];
    }

    const sorts = {
      rating: { rating: -1, ratingCount: -1 },
      fee_asc: { fee: 1 },
      fee_desc: { fee: -1 },
      experience: { experience: -1 },
      name: { name: 1 },
    };
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 9));

    const [data, total] = await Promise.all([
      User.find(filter)
        .select(PUBLIC_FIELDS)
        .sort(sorts[sort] || sorts.rating)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      User.countDocuments(filter),
    ]);

    res.json({ data, page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const doctor = await User.findOne({ _id: req.params.id, role: 'operator', verification: 'approved', status: 'active' })
      .select(PUBLIC_FIELDS)
      .lean();
    if (!doctor) throw new HttpError(404, 'Doctor not found.');
    const reviews = await Appointment.find({ doctor: doctor._id, rating: { $exists: true } })
      .sort({ updatedAt: -1 })
      .limit(6)
      .populate('patient', 'name image')
      .select('rating review patient updatedAt')
      .lean();
    res.json({ ...doctor, reviews });
  })
);

module.exports = router;
