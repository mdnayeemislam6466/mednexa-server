const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { notFound, errorHandler } = require('./middleware/error');
const { normalizeBaseUrl } = require('./utils/url');

const app = express();

const allowed = [
  process.env.CLIENT_URL,
  'http://localhost:3000',
  ...(process.env.CORS_ORIGINS || '').split(','),
].map((origin) => normalizeBaseUrl(origin)).filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowed.includes(origin.replace(/\/$/, ''))) return cb(null, true);
      return cb(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true })); // SSLCommerz posts form data
if (process.env.NODE_ENV !== 'production') app.use(morgan('dev'));

app.get('/', (req, res) => res.json({ name: 'MEDNEXA API', status: 'ok' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.use('/api/auth', require('./modules/auth'));
app.use('/api/doctors', require('./modules/doctors'));
app.use('/api/departments', require('./modules/departments'));
app.use('/api/slots', require('./modules/slots'));
app.use('/api/appointments', require('./modules/appointments'));
app.use('/api/payments', require('./modules/payments'));
app.use('/api/analytics', require('./modules/analytics'));
app.use('/api/admin', require('./modules/admin'));
app.use('/api/ai', require('./modules/ai'));
app.use('/api/wishlist', require('./modules/wishlist'));
app.use('/api/contact', require('./modules/contact'));
app.use('/api/setup', require('./modules/setup'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
