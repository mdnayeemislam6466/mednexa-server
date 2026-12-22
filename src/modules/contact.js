const router = require('express').Router();
const Ticket = require('../models/Ticket');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/http');
const { optionalAuth } = require('../middleware/auth');

router.post(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !subject || !message) throw new HttpError(400, 'Please complete every field.');
    const t = await Ticket.create({ name, email, subject, message, user: req.user?._id });
    res.status(201).json({ message: 'Your request has been received.', ticketId: String(t._id).slice(-6).toUpperCase() });
  })
);

module.exports = router;
