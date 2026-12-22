# MEDNEXA Server

REST API for **MEDNEXA**, a role-based telehealth and specialist booking platform. Patients find verified doctors, book guaranteed slots, pay securely and use an AI triage assistant. Doctors manage schedules, queues, prescriptions and earnings. Admins verify doctors and audit the platform.

- **Live site:** https://mednexa-client.vercel.app
- **Live API:** https://mednexa-server.vercel.app
- **Client repository:** https://github.com/mdnayeemislam6466/mednexa-client
- **Server repository:** https://github.com/mdnayeemislam6466/mednexa-server

## Test credentials

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@mednexa.com | MednexaAdmin@2026 |
| Doctor / Operator | doctor@mednexa.com | MednexaDoctor@2026 |
| Patient | patient@mednexa.com | MednexaPatient@2026 |

## Tech stack

Node.js, Express 4, MongoDB Atlas (Mongoose), JWT, bcryptjs, Stripe Checkout (with SSLCommerz sandbox callbacks), Anthropic SDK (AI assistant), Google Auth Library.

## Local setup

```bash
cd server
npm install
cp .env.example .env      # fill in the values
npm run seed              # creates departments, doctors, patients, slots and sample history
npm run dev               # http://localhost:5000
```

### Environment variables (`.env`)

All secrets stay in environment variables, never in the repository.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Secret for signing tokens |
| `CLIENT_URL` / `SERVER_URL` | Frontend and API base URLs (used for CORS and payment redirects) |
| `PAYMENT_MODE` | Stripe Checkout by default, or `demo` for simulated local payments |
| Stripe keys | Supplied by the connected Stripe integration; do not commit keys |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for the Stripe webhook endpoint; keep it private |
| `ANTHROPIC_API_KEY`, `AI_MODEL` | AI assistant. Without a key a rule-based triage fallback answers instead |
| `GOOGLE_CLIENT_ID` | Enables Google login |

## Key features and the four technical challenges

1. **Aggregation pipeline** - `GET /api/analytics/operator` uses `$match`, `$group` and `$project` for total revenue, monthly appointment volume and average rating per doctor. Admin analytics add `$lookup` for top specialties.
2. **Slot collision / double-booking prevention** - `POST /api/appointments` rejects a slot that already has a Confirmed (or later) appointment with `409`. The payment callback re-checks before confirming, and a partial unique MongoDB index (`doctor + date + startTime` where `holdsSlot` is true) is the final guard against races.
3. **Role-based token middleware** - `verifyToken` and `requireRole` protect `/api/appointments`, `/api/slots`, `/api/admin/*` and others, returning `401` (missing or expired token) or `403` (wrong role or suspended account).
4. **Compound search, pagination and filtering** - `GET /api/doctors?search=&department=&location=&minFee=&maxFee=&sort=&page=&limit=` with server-side `.skip()` / `.limit()`.

Other features: doctor verification workflow, overlapping-slot prevention, prescriptions and notes, reviews that update doctor ratings, wishlist, support tickets, Stripe Checkout with server-side session verification, legacy SSLCommerz callback validation, and transaction records with status and timestamps.

## API overview

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/register`, `/login`, `/google`; `GET /api/auth/me`; `PUT /api/auth/profile` |
| Doctors | `GET /api/doctors`, `GET /api/doctors/:id`, `GET /api/departments` |
| Slots | `GET /api/slots/doctor/:id` (public), `GET/POST/PUT/DELETE /api/slots` (operator) |
| Appointments | `POST /api/appointments`, `GET /my`, `GET /queue`, `PATCH /:id/cancel`, `/status`, `/attendance`, `POST /:id/prescription`, `/review` |
| Payments | `POST /api/payments/init`, `POST /api/payments/webhook`, `ALL /success`, `/fail`, `/cancel`, `POST /ipn`, `GET /my` |
| Analytics | `GET /api/analytics/operator`, `/admin`, `/public` |
| Admin | `/api/admin/doctors`, `/users`, `/appointments`, `/transactions`, `/departments`, `/tickets` |
| Other | `POST /api/ai/chat`, `/api/wishlist`, `POST /api/contact` |

## Deployment

**Vercel:** import this folder as a project. `vercel.json` routes everything to `api/index.js`, which reuses a cached Mongo connection. Add the environment variables in the Vercel dashboard. In MongoDB Atlas allow network access from anywhere (`0.0.0.0/0`).
**Render:** create a Web Service, build `npm install`, start `npm start`.

After deploying, set `SERVER_URL` to the deployed API URL and `CLIENT_URL` to the deployed frontend. In Stripe Workbench, register `POST {SERVER_URL}/api/payments/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`, then set its signing secret as `STRIPE_WEBHOOK_SECRET`. Stripe Checkout redirects to the API success and cancel routes; webhook and redirect fulfillment both verify the session server-side before confirming the appointment.
