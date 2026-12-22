const router = require('express').Router();
const Department = require('../models/Department');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const [departments, counts] = await Promise.all([
      Department.find().sort({ name: 1 }).lean(),
      User.aggregate([
        { $match: { role: 'operator', verification: 'approved', status: 'active' } },
        { $group: { _id: '$specialty', doctors: { $sum: 1 } } },
      ]),
    ]);
    const map = Object.fromEntries(counts.map((c) => [c._id, c.doctors]));
    res.json(departments.map((d) => ({ ...d, doctors: map[d.name] || 0 })));
  })
);

module.exports = router;
