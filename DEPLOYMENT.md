# Deploy Smart Study Hub on Vercel with Neon PostgreSQL

This repository deploys cleanly as a **single Vercel project** (`smart-study-hub-eta.vercel.app`) using the root `vercel.json` and `api/[...path].js`:
- Frontend (`/*`): builds `frontend/dist` with Vite.
- Backend API (`/api/*`): routes to `backend/server.js` via `api/[...path].js`.

## 1. Create a Neon PostgreSQL database

1. Create a free project at [Neon](https://neon.tech/).
2. Copy the PostgreSQL connection string (`postgresql://...`).
3. Database tables (`users`, `resources`, `tests`, `test_attempts`, `discussions`, `ai_rate_limits`) are created automatically on first request.

## 2. Configure Vercel Environment Variables

In your Vercel project → **Settings → Environment Variables**, add:

| Variable | Required | Value |
| --- | --- | --- |
| `DATABASE_URL` | **Yes** | Your Neon PostgreSQL connection string (`?sslmode=require`) |
| `JWT_SECRET` | Recommended | Long random string for signing auth tokens (falls back to a key derived from `DATABASE_URL` if omitted) |
| `CORS_ORIGINS` | Recommended | `https://smart-study-hub-eta.vercel.app` |
| `PUBLIC_API_URL` | Optional | Defaults to `/api` on same-origin Vercel deployments |
| `GEMINI_API_KEY` | Optional | Free Google AI Studio Gemini key to enable the AI Study Assistant |
| `GEMINI_MODEL` | Optional | Override default Gemini Flash model |
| `OPENAI_API_KEY` | Optional | OpenAI key (used if `GEMINI_API_KEY` is not set) |
| `OPENAI_MODEL` | Optional | Defaults to `gpt-4o-mini` |

No `VITE_*` frontend variables are required when frontend and `/api` share the same Vercel project (`VITE_API_URL` defaults to `/api` in production).

## 3. Redeploy & Verify

1. Trigger a **Redeploy** in Vercel after adding `DATABASE_URL`.
2. Visit `/api/health` → expect `{"status":"ok"}`.
3. Visit `/api/ready` → expect `{"status":"ready"}` (confirms Neon PostgreSQL connected and tables initialized).
4. Open `/signup`, create an account, and sign in.
