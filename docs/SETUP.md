# Setup & Deployment Guide

## Prerequisites
- Node.js 20+ (tested on Node v24.12.0)
- MongoDB 6+ (local `mongod` or MongoDB Atlas)

## Environment Variables (`.env`)
See `.env.example` at the repository root:
- `PORT`: Backend HTTP port (default `5000`)
- `NODE_ENV`: `development` | `production` | `test`
- `MONGODB_URI`: MongoDB connection string
- `JWT_SECRET`: Strong random secret (32+ chars) for signing JWTs
- `COOKIE_NAME`: Cookie name for HTTP-only auth token (`fiit_token`)
- `CLIENT_ORIGIN`: Frontend origin for CORS (`http://localhost:5173`)
- `REQUIRE_TRAINER_APPROVAL`: `true` or `false`

## Production Build
1. Build frontend static assets:
   ```bash
   cd client && npm run build
   ```
2. Serve `client/dist/` behind HTTPS (Nginx/Caddy/Cloudflare) and proxy `/api` to the Node.js Express server.
3. **Important**: Camera (`getUserMedia`) and Fullscreen APIs require HTTPS in production outside `localhost`.
