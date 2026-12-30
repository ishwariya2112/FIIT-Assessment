# API Reference

Interactive Swagger / OpenAPI documentation is served at `/api/docs` when the backend is running.

## Key Endpoints
- `POST /api/auth/register` — Register student or trainer (rate-limited)
- `POST /api/auth/login` — Authenticate and set HTTP-only SameSite cookie
- `POST /api/auth/logout` — Clear session cookie
- `GET /api/auth/me` — Current user & onboarding status
- `GET /api/policies/active` — Active Terms & Code of Conduct
- `POST /api/policies/accept` — Record policy acceptance
- `GET /api/profile` & `PUT /api/profile` — Role-specific profile management
- `GET /api/assessments/assigned` — Eligible assigned assessments
- `GET /api/assessments/:id/instructions` — Pre-start instructions & proctoring config
- `POST /api/attempts/start` — Atomically create single attempt
- `GET /api/attempts/:id` — Attempt state, sanitized questions, server-authoritative timer
- `PUT /api/attempts/:id/answers/:questionId` — Autosave answer
- `POST /api/attempts/:id/events` — Record proctoring event & enforce 3-warning disqualification
- `POST /api/attempts/:id/submit` — Idempotent submit & server-side scoring
- `GET /api/results/:attemptId` — Result summary
- `GET /api/admin/*` — Protected Admin CRM endpoints (RBAC enforced)
