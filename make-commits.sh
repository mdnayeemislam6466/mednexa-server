#!/usr/bin/env bash
# Creates a clean, meaningful commit history (16 commits) for the server repo.
# Usage:  cd server && bash make-commits.sh
set -e
[ -d .git ] || git init -b main
c() { msg="$1"; shift; git add -- "$@"; git commit -q -m "$msg"; echo "committed: $msg"; }

c "chore: initialize Express server with dependencies and env template" package.json package-lock.json .env.example .gitignore
c "feat: add async handler and HTTP helpers" src/utils/asyncHandler.js src/utils/http.js
c "feat: add centralized error and 404 handling" src/middleware/error.js
c "feat: add MongoDB connection with serverless caching" src/config/db.js
c "feat: add user and department models" src/models/User.js src/models/Department.js
c "feat: add JWT helpers and role-based auth middleware" src/utils/token.js src/middleware/auth.js
c "feat: add register, login, Google login and profile endpoints" src/modules/auth.js
c "feat: add slot and appointment models with collision index" src/models/Slot.js src/models/Appointment.js
c "feat: add slot management API with overlap prevention" src/modules/slots.js
c "feat: add departments and doctor search with pagination" src/modules/departments.js src/modules/doctors.js
c "feat: add booking, queue, prescriptions and reviews with double-booking guard" src/modules/appointments.js
c "feat: add SSLCommerz payments with success, fail and cancel handlers" src/models/Payment.js src/modules/payments.js
c "feat: add MongoDB aggregation analytics endpoints" src/modules/analytics.js
c "feat: add admin verification, users, transactions and support tickets" src/modules/admin.js src/models/Ticket.js src/modules/contact.js
c "feat: add wishlist and AI health assistant" src/modules/wishlist.js src/modules/ai.js
c "feat: wire up Express app, server entry and Vercel config" src/app.js src/server.js api vercel.json
c "chore: add database seed script" src/scripts/seed.js
c "docs: add README with setup guide and credentials" README.md make-commits.sh

git status --short
echo; echo "Done. Now connect and push:"
echo "  git remote add origin https://github.com/<you>/mednexa-server.git"
echo "  git push -u origin main"
