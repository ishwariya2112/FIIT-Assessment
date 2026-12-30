# FIIT Candidate & Trainer Assessment Portal

Full-stack Candidate & Trainer Assessment Portal with a protected Admin CRM, built with **React.js (Vite + Tailwind CSS)**, **Node.js + Express.js**, and **MongoDB (Mongoose)**.

## Features
- **Brand-Aligned UI**: FIIT indigo (`#2F2D7D`) and gold (`#F2A900`) design system with a placeholder SVG mark at `client/public/branding/fiit-logo.svg`.
- **Role-Based Onboarding**: Self-registration for `student` and `trainer` (redirects to Login, no auto-login), versioned Terms & Code of Conduct acceptance, and mandatory role-specific profiles.
- **Single-Attempt Enforcement**: Atomic DB-level lock (`policyKey` unique index) prevents duplicate or concurrent attempts.
- **Server-Authoritative Timer & Scoring**: All timers, answer persistence, score calculations, and pass/fail evaluations run on the backend. Answer keys and hidden test cases are never sent to the browser.
- **Proctoring & 3-Warning Policy**: Monitors fullscreen exits, tab switches, window blur, copy/paste, context menu, PrintScreen, and webcam stream state. Strikes 1–3 issue progressive warnings; the 4th violation disqualifies and locks the attempt.
- **Protected Admin CRM**: Server-side RBAC (`SUPER_ADMIN`, `ASSESSMENT_ADMIN`, `REVIEWER`) with KPIs, user management, assessment/question CRUD, violation timeline inspection, mandatory-reason overrides, CSV export, and audit logs.

## Quick Start

1. **Configure environment**
   ```bash
   cp .env.example .env
   ```
   Update `MONGODB_URI` and `JWT_SECRET` in `.env` as needed.

2. **Install dependencies**
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```

3. **Seed demo data** (non-production only)
   ```bash
   cd server && npm run seed
   ```

4. **Run development servers**
   - Backend API (http://localhost:5000, Swagger at http://localhost:5000/api/docs):
     ```bash
     cd server && npm run dev
     ```
   - Frontend App (http://localhost:5173):
     ```bash
     cd client && npm run dev
     ```

5. **Run backend integration tests**
   ```bash
   cd server && npm test
   ```

## Demo Accounts (Seeded)
- **Super Admin**: `superadmin@fiit.co.in` / `FiitAdmin@2026`
- **Assessment Admin**: `assessment.admin@fiit.co.in` / `FiitAdmin@2026`
- **Reviewer**: `reviewer@fiit.co.in` / `FiitAdmin@2026`
- **Students (onboarded)**: `student1@fiit.co.in` .. `student4@fiit.co.in` / `FiitUser@2026`
- **Student (fresh onboarding)**: `student5@fiit.co.in` / `FiitUser@2026`
- **Trainers**: `trainer1@fiit.co.in` .. `trainer3@fiit.co.in` / `FiitUser@2026`

## Documentation
- [Setup Guide](docs/SETUP.md)
- [API Reference](docs/API.md)
- [Security Architecture](docs/SECURITY.md)
- [Proctoring Limitations](docs/PROCTORING_LIMITATIONS.md)
