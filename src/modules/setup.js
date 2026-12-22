const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/http');

const SETUP_TOKEN = 'e45078ed0ecac81281a3e333101e2fa269653421';

const DEMO_ACCOUNTS = [
  {
    email: 'admin@mednexa.com',
    password: 'MednexaAdmin@2026',
    role: 'admin',
    defaults: { name: 'MEDNEXA Admin', status: 'active', image: 'https://randomuser.me/api/portraits/women/7.jpg' },
  },
  {
    email: 'doctor@mednexa.com',
    password: 'MednexaDoctor@2026',
    role: 'operator',
    defaults: {
      name: 'Dr. Ananya Sharma',
      status: 'active',
      specialty: 'General Medicine',
      experience: 8,
      fee: 800,
      location: 'Dhaka',
      clinic: 'MedNexa Clinic, Dhaka',
      licenseNo: 'BMDC-A-90001',
      verification: 'approved',
      verified: true,
      image: 'https://randomuser.me/api/portraits/women/12.jpg',
    },
  },
  {
    email: 'patient@mednexa.com',
    password: 'MednexaPatient@2026',
    role: 'user',
    defaults: { name: 'Rahim Uddin', status: 'active', image: 'https://randomuser.me/api/portraits/men/14.jpg' },
  },
];

router.post(
  '/demo-accounts',
  asyncHandler(async (req, res) => {
    if (req.get('x-setup-token') !== SETUP_TOKEN) throw new HttpError(404, 'Not found.');
    const result = [];
    for (const account of DEMO_ACCOUNTS) {
      const password = await bcrypt.hash(account.password, 10);
      const existing = await User.findOne({ email: account.email });
      const set = { password, role: account.role, status: 'active' };
      if (account.role === 'operator') {
        set.verification = 'approved';
        set.verified = true;
      }
      if (existing) {
        await User.updateOne({ _id: existing._id }, { $set: set });
        result.push({ email: account.email, role: account.role, action: 'updated' });
      } else {
        await User.create({ ...account.defaults, ...set, email: account.email });
        result.push({ email: account.email, role: account.role, action: 'created' });
      }
    }
    res.json({ ok: true, accounts: result });
  })
);

module.exports = router;
