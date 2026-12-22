const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/http');
const { signToken, publicUser } = require('../utils/token');
const { verifyToken } = require('../middleware/auth');

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z]).{6,}$/;
const DOCTOR_FIELDS = ['specialty', 'experience', 'fee', 'location', 'clinic', 'licenseNo', 'licenseDoc'];

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { name, email, password, role = 'user', image = '' } = req.body;
    if (!name || !email || !password) throw new HttpError(400, 'Name, email and password are required.');
    if (!PASSWORD_RULE.test(password))
      throw new HttpError(400, 'Password must be at least 6 characters with one uppercase and one lowercase letter.');
    if (!['user', 'operator'].includes(role)) throw new HttpError(400, 'Role must be Patient or Doctor.');
    if (await User.findOne({ email: email.toLowerCase() })) throw new HttpError(409, 'An account with this email already exists.');

    const data = { name, email, image, role, password: await bcrypt.hash(password, 10) };
    if (role === 'operator') {
      DOCTOR_FIELDS.forEach((f) => req.body[f] !== undefined && (data[f] = req.body[f]));
      data.verification = 'pending';
      data.verified = false;
    }
    const user = await User.create(data);
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) throw new HttpError(400, 'Email and password are required.');
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !user.password || !(await bcrypt.compare(password, user.password)))
      throw new HttpError(401, 'Incorrect email or password.');
    if (user.status === 'suspended') throw new HttpError(403, 'This account has been suspended.');
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

router.post(
  '/google',
  asyncHandler(async (req, res) => {
    if (!process.env.GOOGLE_CLIENT_ID) throw new HttpError(501, 'Google login is not configured.');
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    const ticket = await client.verifyIdToken({ idToken: req.body.credential, audience: process.env.GOOGLE_CLIENT_ID });
    const p = ticket.getPayload();
    if (!p?.email || p.email_verified !== true) throw new HttpError(401, 'Google account email must be verified.');
    let user = await User.findOne({ email: p.email.toLowerCase() });
    if (!user) user = await User.create({ name: p.name, email: p.email, image: p.picture || '', authProvider: 'google', role: 'user' });
    if (user.status === 'suspended') throw new HttpError(403, 'This account has been suspended.');
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

router.get('/me', verifyToken, (req, res) => res.json({ user: publicUser(req.user) }));

router.put(
  '/profile',
  verifyToken,
  asyncHandler(async (req, res) => {
    const allowed = ['name', 'phone', 'bio', 'image'];
    if (req.user.role === 'operator') allowed.push(...DOCTOR_FIELDS);
    allowed.forEach((f) => req.body[f] !== undefined && (req.user[f] = req.body[f]));
    await req.user.save();
    res.json({ user: publicUser(req.user) });
  })
);

module.exports = router;
