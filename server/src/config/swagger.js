export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'FIIT Candidate & Trainer Assessment Portal API',
    version: '1.0.0',
    description:
      'REST API for FIIT Candidate & Trainer Assessment Portal, single-attempt enforcement, proctoring event tracking, and Admin CRM.',
  },
  servers: [{ url: 'http://localhost:5000', description: 'Local Development Server' }],
  paths: {
    '/api/health': {
      get: { summary: 'Health check', responses: { 200: { description: 'OK' } } },
    },
    '/api/auth/register': {
      post: { summary: 'Register student or trainer account', responses: { 201: { description: 'Created' }, 409: { description: 'Email exists' } } },
    },
    '/api/auth/login': {
      post: { summary: 'Login and set HTTP-only JWT cookie', responses: { 200: { description: 'Authenticated' }, 401: { description: 'Invalid credentials' } } },
    },
    '/api/auth/logout': {
      post: { summary: 'Clear session cookie', responses: { 200: { description: 'Logged out' } } },
    },
    '/api/auth/me': {
      get: { summary: 'Get current user and onboarding state', responses: { 200: { description: 'Current user' }, 401: { description: 'Unauthorized' } } },
    },
    '/api/policies/active': {
      get: { summary: 'Get active terms & code of conduct policy', responses: { 200: { description: 'Policy data' } } },
    },
    '/api/policies/accept': {
      post: { summary: 'Accept active policy version', responses: { 200: { description: 'Accepted' } } },
    },
    '/api/profile': {
      get: { summary: 'Get role-specific profile', responses: { 200: { description: 'Profile data' } } },
      put: { summary: 'Validate and save role-specific profile', responses: { 200: { description: 'Saved' } } },
    },
    '/api/assessments/assigned': {
      get: { summary: 'List assigned assessments for authenticated user', responses: { 200: { description: 'Assessment list' } } },
    },
    '/api/assessments/{id}/instructions': {
      get: { summary: 'Get pre-start assessment instructions & rules', responses: { 200: { description: 'Instructions' } } },
    },
    '/api/attempts/start': {
      post: { summary: 'Atomically start single-attempt assessment session', responses: { 201: { description: 'Attempt started' }, 409: { description: 'Attempt locked' } } },
    },
    '/api/attempts/{id}': {
      get: { summary: 'Get attempt state, questions, and server-authoritative timer', responses: { 200: { description: 'Attempt state' } } },
    },
    '/api/attempts/{id}/answers/{questionId}': {
      put: { summary: 'Autosave answer for a question', responses: { 200: { description: 'Saved' } } },
    },
    '/api/attempts/{id}/events': {
      post: { summary: 'Record proctoring event and enforce 3-warning disqualification policy', responses: { 200: { description: 'Event processed' } } },
    },
    '/api/attempts/{id}/submit': {
      post: { summary: 'Idempotently submit attempt and compute server-side score', responses: { 200: { description: 'Submitted' } } },
    },
    '/api/results/{attemptId}': {
      get: { summary: 'Get result for completed attempt', responses: { 200: { description: 'Result' } } },
    },
    '/api/admin/dashboard': {
      get: { summary: 'Admin CRM KPIs', responses: { 200: { description: 'KPIs' } } },
    },
  },
};
