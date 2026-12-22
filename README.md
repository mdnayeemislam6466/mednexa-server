# MEDNEXA Server

REST API for **MEDNEXA**, a role-based telehealth and specialist booking platform. Patients can discover doctors, book appointments, pay through SSLCommerz, and use an AI triage assistant. Doctors manage schedules, queues, prescriptions, and earnings; administrators manage verification and platform records.

- **Live site:** https://caresync-health.vercel.app
- **Live API:** https://mednexa-api.vercel.app (update after deploying)
- **Client repository:** add your client repo link here

## Tech stack

Node.js 22, Express 4, MongoDB with Mongoose, JWT, bcryptjs, SSLCommerz, Anthropic SDK, and Google Auth Library.

## Local setup

```bash
npm install
cp .env.example .env
# Set the required values in .env
npm run seed
npm run dev
```

The API listens on `http://localhost:5000` by default. `npm start` starts the same server without watch mode.

## Environment variables

Names below are taken from `.env.example` and current `process.env` usage. Only `MONGODB_URI` and `JWT_SECRET` are required for the normal database-backed application; the rest are optional, conditional, or have code defaults.

| Variable | Required? | Purpose / behavior |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection string. |
| `JWT_SECRET` | Yes | Signs and verifies API authentication tokens. |
| `JWT_EXPIRES_IN` | No | Token lifetime; defaults to `7d`. |
| `PORT` | No | HTTP port; defaults to `5000`. |
| `NODE_ENV` | No | Enables request logging unless set to `production`. |
| `CLIENT_URL` | No | Allowed CORS origin and payment return URL; payment return code has a fallback URL. |
| `CORS_ORIGINS` | No | Comma-separated additional allowed CORS origins. |
| `SERVER_URL` | No | Base URL used to construct payment gateway callback URLs; code has a fallback URL. |
| `PAYMENT_MODE` | No | Set to `demo` to simulate successful payments; otherwise the SSLCommerz flow is used. |
| `SSLCOMMERZ_STORE_ID` | Conditional | Required to initialize a non-demo payment. |
| `SSLCOMMERZ_STORE_PASSWORD` | Conditional | SSLCommerz store credential used by the gateway client. |
| `SSLCOMMERZ_IS_LIVE` | No | Gateway live-mode switch; only the exact value `true` enables live mode. |
| `GOOGLE_CLIENT_ID` | Conditional | Enables Google sign-in when configured. |
| `ANTHROPIC_API_KEY` | No | Enables Anthropic-backed AI responses; otherwise rule-based triage is used. |
| `AI_MODEL` | No | Anthropic model name; defaults to `claude-sonnet-4-5`. |
| `CLINIC_TZ_OFFSET` | No | Timezone offset used in slot-past checks; defaults to `+06:00`. |

## API routes

Unless marked public, routes require a bearer token in `Authorization: Bearer <token>`. `user`, `operator`, and `admin` are application roles. Admin routes require the admin role; the appointments and payments routes enforce ownership and roles as described in their handlers.

| Method | Path | Access | Behavior |
| --- | --- | --- | --- |
| `GET` | `/` | Public | API identity and status. |
| `GET` | `/api/health` | Public | Health status and timestamp. |
| `POST` | `/api/auth/register` | Public | Create a patient (`user`) or doctor/operator account. |
| `POST` | `/api/auth/login` | Public | Sign in with email and password. |
| `POST` | `/api/auth/google` | Public, configured | Sign in with a Google credential; needs `GOOGLE_CLIENT_ID`. |
| `GET` | `/api/auth/me` | Authenticated | Return the current user. |
| `PUT` | `/api/auth/profile` | Authenticated | Update permitted profile fields. |
| `GET` | `/api/doctors` | Public | Search and filter active, approved doctors. Query parameters: `search`, `department`, `location`, `minFee`, `maxFee`, `sort`, `page`, `limit`. Supported sorts: `rating`, `fee_asc`, `fee_desc`, `experience`, `name`. |
| `GET` | `/api/doctors/:id` | Public | Doctor details and up to six recent reviews. |
| `GET` | `/api/departments` | Public | Departments with counts of active approved doctors. |
| `GET` | `/api/slots/doctor/:doctorId` | Public | Available future slots. Optional `date` filters by date. |
| `GET` | `/api/slots/mine` | Operator | Current operator's slots. |
| `POST` | `/api/slots` | Approved operator | Create a slot. |
| `PUT` | `/api/slots/:id` | Operator, owner | Update an unbooked slot. |
| `DELETE` | `/api/slots/:id` | Operator, owner | Remove an unbooked slot. |
| `POST` | `/api/appointments` | User | Create or update a pending booking for a slot. |
| `GET` | `/api/appointments/my` | User | List the current patient's appointments. |
| `GET` | `/api/appointments/queue` | Operator | List the current doctor's queue; optional `date`. |
| `GET` | `/api/appointments/:id` | Authenticated owner or admin | Read one appointment. |
| `PATCH` | `/api/appointments/:id/cancel` | User, patient owner | Cancel a pending appointment. |
| `PATCH` | `/api/appointments/:id/status` | Operator, doctor owner | Advance an appointment from confirmed to in-progress to completed. |
| `PATCH` | `/api/appointments/:id/attendance` | Operator, doctor owner | Set attendance. |
| `POST` | `/api/appointments/:id/prescription` | Operator, doctor owner | Add prescription and consultation notes for an in-progress or completed appointment. |
| `POST` | `/api/appointments/:id/review` | User, patient owner | Rate a completed appointment. |
| `POST` | `/api/payments/init` | User, patient owner | Start demo or SSLCommerz payment for a pending appointment. |
| `ALL` | `/api/payments/success` | Payment callback | Validate/confirm payment and redirect to the client. `ALL` means any HTTP method. |
| `ALL` | `/api/payments/fail` | Payment callback | Mark a transaction failed and redirect. |
| `ALL` | `/api/payments/cancel` | Payment callback | Mark a transaction cancelled and redirect. |
| `POST` | `/api/payments/ipn` | Payment callback | Validate SSLCommerz IPN and confirm payment. |
| `GET` | `/api/payments/my` | User | List the current patient's transactions. |
| `GET` | `/api/payments/by-tran/:tranId` | Authenticated patient owner | Read a transaction belonging to the current patient. |
| `GET` | `/api/analytics/operator` | Operator or admin | Operator analytics; admins may pass `doctorId`. |
| `GET` | `/api/analytics/admin` | Admin | Revenue, user, appointment, and specialty metrics. |
| `GET` | `/api/analytics/public` | Public | Public platform metrics and testimonials. |
| `GET` | `/api/admin/doctors` | Admin | List operators; optional `verification` filter. |
| `PATCH` | `/api/admin/doctors/:id/verification` | Admin | Approve or reject a doctor using `action`. |
| `PATCH` | `/api/admin/doctors/:id/badge` | Admin | Toggle the verified badge. |
| `GET` | `/api/admin/users` | Admin | List users; optional `role` filter. |
| `PATCH` | `/api/admin/users/:id/status` | Admin | Set account status to active or suspended. |
| `PATCH` | `/api/admin/users/:id/role` | Admin | Change account role. |
| `GET` | `/api/admin/appointments` | Admin | List appointments; optional `status` filter. |
| `GET` | `/api/admin/transactions` | Admin | List transactions; optional `status` filter. |
| `POST` | `/api/admin/departments` | Admin | Create a department. |
| `DELETE` | `/api/admin/departments/:id` | Admin | Delete a department. |
| `GET` | `/api/admin/tickets` | Admin | List recent support tickets. |
| `PATCH` | `/api/admin/tickets/:id` | Admin | Mark a support ticket resolved. |
| `POST` | `/api/ai/chat` | Public | Symptom triage with Anthropic when configured, otherwise rule-based fallback. This is general guidance, not a diagnosis. |
| `GET` | `/api/wishlist` | User | List the current patient's saved doctors. |
| `POST` | `/api/wishlist/:doctorId` | User | Toggle a doctor in the patient's wishlist. |
| `POST` | `/api/contact` | Public; optional auth | Submit a support ticket, associated with the user when authenticated. |

Unmatched requests return JSON `404` responses. Protected routes return `401` when authentication is missing or invalid and `403` when the caller lacks the required role or access.

## Tests

```bash
npm test
```

Tests use Node's built-in test runner and a local ephemeral HTTP listener. The baseline suite does not connect to MongoDB, contact payment or AI providers, or require credentials.

## Deployment

**Vercel:** `vercel.json` routes requests to `api/index.js`, which reuses a cached MongoDB connection. Configure the environment variables in the Vercel project settings. **Render:** use `npm install` as the install command and `npm start` as the start command.

After deploying, set `SERVER_URL` to the API base URL and `CLIENT_URL` to the deployed frontend URL. Configure SSLCommerz callback URLs as `{SERVER_URL}/api/payments/success`, `/fail`, `/cancel`, and `/ipn` if required by the gateway.
