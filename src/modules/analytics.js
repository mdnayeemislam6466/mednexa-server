const router = require('express').Router();
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { verifyToken, requireRole } = require('../middleware/auth');

const COUNTED = ['Confirmed', 'In-Progress', 'Completed'];
const paidFee = { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$fee', 0] };

// Challenge 1: MongoDB aggregation pipeline ($match, $group, $project)
router.get(
  '/operator',
  verifyToken,
  requireRole('operator', 'admin'),
  asyncHandler(async (req, res) => {
    const id = req.user.role === 'admin' && req.query.doctorId ? req.query.doctorId : req.user._id;
    const doctor = new mongoose.Types.ObjectId(String(id));

    const [totals, monthly, ratings] = await Promise.all([
      Appointment.aggregate([
        { $match: { doctor, status: { $in: COUNTED } } },
        {
          $group: {
            _id: '$doctor',
            totalAppointments: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
            revenue: { $sum: paidFee },
          },
        },
        { $project: { _id: 0, totalAppointments: 1, completed: 1, revenue: 1 } },
      ]),
      Appointment.aggregate([
        { $match: { doctor, status: { $in: COUNTED } } },
        { $group: { _id: { $substrBytes: ['$date', 0, 7] }, appointments: { $sum: 1 }, revenue: { $sum: paidFee } } },
        { $project: { _id: 0, month: '$_id', appointments: 1, revenue: 1 } },
        { $sort: { month: 1 } },
      ]),
      Appointment.aggregate([
        { $match: { doctor, rating: { $exists: true } } },
        { $group: { _id: '$doctor', avgRating: { $avg: '$rating' }, reviews: { $sum: 1 } } },
        { $project: { _id: 0, avgRating: { $round: ['$avgRating', 1] }, reviews: 1 } },
      ]),
    ]);

    res.json({
      totals: totals[0] || { totalAppointments: 0, completed: 0, revenue: 0 },
      monthly,
      ratings: ratings[0] || { avgRating: 0, reviews: 0 },
    });
  })
);

router.get(
  '/admin',
  verifyToken,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const [revenue, users, active, topSpecialties, monthlyRevenue] = await Promise.all([
      Payment.aggregate([
        { $match: { status: 'Paid' } },
        { $group: { _id: null, total: { $sum: '$amount' }, transactions: { $sum: 1 } } },
        { $project: { _id: 0, total: 1, transactions: 1 } },
      ]),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      Appointment.countDocuments({ status: { $in: ['Confirmed', 'In-Progress'] } }),
      Appointment.aggregate([
        { $match: { status: { $in: COUNTED } } },
        { $lookup: { from: 'users', localField: 'doctor', foreignField: '_id', as: 'd' } },
        { $unwind: '$d' },
        { $group: { _id: '$d.specialty', appointments: { $sum: 1 }, revenue: { $sum: paidFee } } },
        { $project: { _id: 0, specialty: '$_id', appointments: 1, revenue: 1 } },
        { $sort: { appointments: -1 } },
        { $limit: 5 },
      ]),
      Payment.aggregate([
        { $match: { status: 'Paid' } },
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$paidAt' } }, revenue: { $sum: '$amount' } } },
        { $project: { _id: 0, month: '$_id', revenue: 1 } },
        { $sort: { month: 1 } },
      ]),
    ]);
    const byRole = Object.fromEntries(users.map((u) => [u._id, u.count]));
    res.json({
      revenue: revenue[0] || { total: 0, transactions: 0 },
      totalUsers: users.reduce((a, b) => a + b.count, 0),
      patients: byRole.user || 0,
      doctors: byRole.operator || 0,
      activeAppointments: active,
      topSpecialties,
      monthlyRevenue,
    });
  })
);

// Public trust metrics + testimonials for the home page
router.get(
  '/public',
  asyncHandler(async (req, res) => {
    const [consultations, doctors, patients, rating, testimonials] = await Promise.all([
      Appointment.countDocuments({ status: 'Completed' }),
      User.countDocuments({ role: 'operator', verification: 'approved', status: 'active' }),
      User.countDocuments({ role: 'user' }),
      Appointment.aggregate([
        { $match: { rating: { $exists: true } } },
        { $group: { _id: null, avg: { $avg: '$rating' } } },
        { $project: { _id: 0, avg: 1 } },
      ]),
      Appointment.find({ rating: { $gte: 4 }, review: { $nin: [null, ''] } })
        .sort({ updatedAt: -1 })
        .limit(6)
        .populate('patient', 'name image')
        .populate('doctor', 'name specialty')
        .select('rating review patient doctor')
        .lean(),
    ]);
    res.json({
      consultations,
      doctors,
      patients,
      satisfaction: rating[0] ? Math.round((rating[0].avg / 5) * 1000) / 10 : 0,
      testimonials,
    });
  })
);

module.exports = router;
