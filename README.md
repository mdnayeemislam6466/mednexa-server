 
<div align="center">

# <div align="center">
  <img src="https://mednexa-client.vercel.app/logo.png" alt="MEDNEXA Logo" width="70" />

  <h1>MEDNEXA</h1>

  <h3>AI-Powered Healthcare & Specialist Care Booking Platform</h3>

  <p><strong>Smarter Healthcare. Better Connections.</strong></p>
</div>

A modern, role-based healthcare platform that connects patients with verified medical specialists, simplifies appointment booking, enables secure online payments, and provides AI-powered initial health guidance.

[🌐 Live Website](https://mednexa-client.vercel.app/) · [💻 Client Repository](https://github.com/mdnayeemislam6466/mednexa-client) · [⚙️ Server Repository](https://github.com/mdnayeemislam6466/mednexa-server) · [🚀 Live API](https://mednexa-server.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss)
![Deployment](https://img.shields.io/badge/Deployment-Vercel-black?logo=vercel)
![Platform](https://img.shields.io/badge/Platform-Telehealth-0EA5E9)

</div>

---

## 📌 Table of Contents

- [Project Overview](#-project-overview)
- [Live Demo](#-live-demo)
- [Test Credentials](#-test-credentials)
- [Key Features](#-key-features)
- [How MedNexa Works](#-how-mednexa-works)
- [Technology Stack](#-technology-stack)
- [Project Architecture](#-project-architecture)
- [Environment Variables](#-environment-variables)
- [Local Installation](#-local-installation)
- [Deployment](#-deployment)
- [Applications](#-mobile--desktop-applications)
- [Important Notes](#-important-notes)

---

## 🌟 Project Overview

**MEDNEXA** is a comprehensive telehealth and specialist care booking platform designed to make healthcare more accessible, organized, and convenient.

Patients can discover verified medical specialists, compare consultation fees, check availability, book appointments, and complete online payments. Doctors can manage their schedules, patient queues, prescriptions, and earnings, while administrators oversee doctor verification and platform operations.

The platform also includes an AI Health Assistant that provides initial symptom guidance and recommends relevant medical departments and specialists.

### 👥 User Roles

| Role | Main Responsibilities |
|---|---|
| Patient | Find doctors, book appointments, make payments, access prescriptions and manage healthcare activities. |
| Doctor / Operator | Manage schedules, appointments, patient queues, attendance, prescriptions and earnings. |
| Admin | Verify doctors, manage users, monitor appointments, audit transactions and manage platform operations. |

---

## 🌐 Live Demo

| Resource | Link |
|---|---|
| Live Frontend | [mednexa-client.vercel.app](https://mednexa-client.vercel.app/) |
| Live Backend API | [mednexa-server.vercel.app](https://mednexa-server.vercel.app) |
| Client GitHub | [mednexa-client](https://github.com/mdnayeemislam6466/mednexa-client) |
| Server GitHub | [mednexa-server](https://github.com/mdnayeemislam6466/mednexa-server) |

---

## 🔐 Test Credentials

Use the following demo accounts to explore the platform.

| Role | Email | Password |
|---|---|---|
| Doctor / Operator | `doctor@mednexa.com` | `MednexaDoctor@2026` |
| Patient | `patient@mednexa.com` | `MednexaPatient@2026` |

> **Note:** These are demo credentials. Use only the designated demo environment and never store real patient information in publicly accessible demo accounts.

---

## 🚀 Key Features

### 1. 🏠 Public Website

- Modern, responsive healthcare landing page.
- Animated hero section and professional navigation.
- Featured verified medical specialists.
- Popular healthcare departments.
- Platform statistics and trust indicators.
- Interactive testimonial slider.
- How It Works section.
- About Us and Contact & Support pages.

### 2. 🔎 Specialist Discovery

- Search doctors by specialty, medical condition, or name.
- Location-based specialist discovery.
- Filter doctors by department.
- Filter by consultation fee range.
- Doctor experience and rating information.
- Verified medical license indicators.
- Real-time appointment availability information.
- Sorting and server-side pagination.

### 3. 🏥 Clinics & Departments

- Healthcare department directory.
- Partner clinic and hospital information.
- Department-based specialist discovery.
- Verified healthcare professional profiles.

### 4. 📅 Appointment Booking

- Search and select medical specialists.
- View available appointment slots.
- Select consultation dates and times.
- Slot reservation with double-booking protection.
- Online and in-person consultation options.
- Appointment confirmation after successful payment.

### 5. 💳 Secure Online Payments

- Stripe Checkout integration.
- Secure online payment workflow.
- Payment confirmation handling.
- Booking and payment status management.
- Digital payment receipts.
- Legacy SSLCommerz sandbox callback handling.

### 6. 🤖 AI Health Assistant

- AI-powered initial symptom guidance.
- Interactive symptom description interface.
- Medical department recommendations.
- Matching specialist suggestions.
- Suggested symptom prompts.
- Emergency warnings and healthcare safety disclaimers.

### 7. 👤 Patient Dashboard

- Personalized patient dashboard.
- Appointment management and history.
- Appointment status indicators.
- Cancel pending appointments.
- Pay Now functionality.
- Prescription access.
- Consultation notes.
- Doctor reviews.
- Saved specialists.
- Payment history.
- PDF invoice generation.

### 8. 🩺 Doctor / Operator Dashboard

- Doctor analytics and earnings overview.
- Appointment and schedule management.
- Slot creation and editing.
- Appointment overlap protection.
- Patient queue management.
- Patient attendance tracking.
- Consultation progress updates.
- Digital prescriptions.
- Patient consultation notes.

### 9. 🛡️ Admin Dashboard

- Doctor license review and verification.
- Approve or reject doctor applications.
- Verification badges and account suspension.
- User and role management.
- Appointment monitoring.
- Transaction auditing.
- Healthcare department management.
- Support ticket management.

### 10. 🎨 Additional Features

- Dark and light theme with persisted preferences.
- Fully responsive user interface.
- Framer Motion animations.
- Lucide icon integration.
- Sonner toast notifications.
- No browser alert popups.
- Contact and support ticket system.
- Integrated map on the Contact page.

---

## 🔄 How MedNexa Works

The platform follows a simple four-step healthcare booking process.

**01 — Find a Doctor**

Search and compare verified medical specialists by department, location, experience, and consultation fee.

**02 — Pick a Slot**

Choose an available appointment date and time. The reservation workflow helps prevent conflicting bookings.

**03 — Pay Securely**

Complete the payment through the online checkout process.

**04 — Get Your Consultation**

Meet your doctor online or in person and access prescriptions, consultation notes, and appointment records through the patient dashboard.

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| Next.js 15 | React framework and App Router |
| React 19 | UI development |
| Tailwind CSS v4 | Styling and responsive design |
| Framer Motion | Animations and transitions |
| Lucide Icons | Interface icons |
| Sonner | Toast notifications |
| jsPDF | PDF invoice generation |

### Backend & Services

| Technology / Service | Purpose |
|---|---|
| Express.js | REST API backend |
| MongoDB | Database |
| Mongoose | Database modeling |
| Stripe | Online payment processing |
| SSLCommerz | Legacy sandbox payment callbacks |
| ImgBB | Avatar image uploads |
| Google OAuth | Google authentication |

---

## 🏗️ Project Architecture

MEDNEXA follows a client-server architecture.

```text
                 MEDNEXA PLATFORM
                        |
          +-------------+-------------+
          |                           |
     FRONTEND                     BACKEND
          |                           |
      Next.js 15                  Express.js
      React 19                    REST API
          |                           |
          +-------------+-------------+
                        |
                    MongoDB
                        |
          +-------------+-------------+
          |             |             |
       Patients      Doctors        Admins
          |
     External Services
          |
    +-----+------+----------+
    |            |          |
  Stripe       ImgBB     Google OAuth
```

The frontend communicates with the backend through REST API endpoints. Role-based access separates patient, doctor/operator, and administrator functionality.

---

## ⚙️ Environment Variables

Create a `.env.local` file inside the client project directory.

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_IMGBB_KEY=your_imgbb_api_key
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_google_client_id
```

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | Base URL of the Express API, without `/api`. |
| `NEXT_PUBLIC_IMGBB_KEY` | ImgBB API key for avatar uploads. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional Google OAuth Client ID. |

---

## 💻 Local Installation

### Prerequisites

Make sure you have the following installed:

- Node.js
- npm
- Git
- MongoDB connection
- Backend environment configuration

### Step 1: Clone the Client Repository

```bash
git clone https://github.com/mdnayeemislam6466/mednexa-client.git
```

### Step 2: Navigate to the Project

```bash
cd mednexa-client
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Configure Environment Variables

```bash
cp .env.example .env.local
```

Update `.env.local` with your backend API URL and required service credentials.

### Step 5: Start the Development Server

```bash
npm run dev
```

Open your browser:

```text
http://localhost:3000
```

### Backend Setup

The backend must be running before using the complete application.

Clone the server repository:

```bash
git clone https://github.com/mdnayeemislam6466/mednexa-server.git
cd mednexa-server
npm install
```

Configure the server environment variables according to its README, then start the backend.

Run the seed command to populate doctors and appointment slots:

```bash
npm run seed
```

Follow the server repository's instructions for its development start command and database configuration.

---

## 🚀 Deployment

### Frontend Deployment — Vercel

1. Open [Vercel](https://vercel.com/).
2. Import the MEDNEXA client repository.
3. Configure the required environment variables.
4. Set the correct production API URL.
5. Deploy the application.

### Backend Deployment

Deploy the Express backend separately and configure its production environment variables, database connection, CORS settings, and payment callbacks.

**Production URLs:**

- Frontend: https://mednexa-client.vercel.app/
- Backend API: https://mednexa-server.vercel.app

The application uses saved session tokens to restore authenticated sessions on private routes. Next.js handles frontend route navigation and page reloads.

---

## 📱 Mobile & Desktop Applications

MEDNEXA also provides application packages and installation guidance.

- Android application package.
- Windows installer.
- Windows MSI package.
- Application installation instructions.
- Download integrity verification information, including SHA256 checksums.

Refer to the download section on the live website for available packages.

---

## ⚠️ Important Notes

- The AI Health Assistant provides initial guidance and is not a replacement for professional medical diagnosis or emergency medical care.
- Payment processing requires valid payment provider configuration.
- Google login requires the correct OAuth configuration.
- Doctor availability and appointment booking depend on backend and database connectivity.
- Demo credentials are intended for testing only.

---

## 🎯 Project Goals

MEDNEXA aims to:

- Make specialist healthcare discovery easier.
- Improve appointment scheduling and availability management.
- Reduce appointment booking conflicts.
- Simplify online healthcare payments.
- Provide organized patient and doctor dashboards.
- Support better healthcare navigation through AI-assisted guidance.

---

<div align="center">

##  <img src="https://mednexa-client.vercel.app/logo.png" alt="MEDNEXA Logo" width="20px"/> MEDNEXA — Smarter Healthcare. Better Connections.

**Built with modern web technologies to make healthcare more accessible and connected.**

[🌐 Visit Live Website](https://mednexa-client.vercel.app/) · [💻 Explore Source Code](https://github.com/mdnayeemislam6466/mednexa-client)

</div>

