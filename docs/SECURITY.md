# Security, Privacy & Compliance

- **Authentication**: Passwords hashed with `bcryptjs`; JWTs stored in HTTP-only, SameSite cookies.
- **RBAC & IDOR Protection**: Every route validates `req.user` role/adminLevel and checks ownership of profiles, assignments, and attempts.
- **Answer Key Protection**: `correctAnswer` and `hiddenTests` are stripped from all candidate/trainer API responses.
- **Single-Attempt Atomicity**: Enforced via a unique compound key (`policyKey: "${userId}:${assessmentId}"`) in MongoDB.
- **Audit Trail**: Registration, logins, policy acceptances, attempt starts/submissions/disqualifications, and Admin overrides (with mandatory reason) are logged in `auditLogs`.
- **Code Execution Safety**: Untrusted coding submissions are never executed inside the main Express process.
