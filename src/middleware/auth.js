const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

const verifyToken = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Authentication required. Please log in.' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
  }
  const user = await User.findById(payload.id);
  if (!user) return res.status(401).json({ message: 'Account not found.' });
  if (user.status === 'suspended') return res.status(403).json({ message: 'This account has been suspended.' });
  req.user = user;
  next();
});

// optional auth: attaches req.user when a valid token is present, never rejects
const optionalAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(payload.id);
    } catch {
      /* ignore */
    }
  }
  next();
});

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'You do not have permission to perform this action.' });
  }
  next();
};

const requireApprovedDoctor = (req, res, next) => {
  if (req.user.verification !== 'approved') {
    return res.status(403).json({ message: 'Your doctor profile is awaiting admin verification.' });
  }
  next();
};

module.exports = { verifyToken, optionalAuth, requireRole, requireApprovedDoctor };
