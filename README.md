# Smart Study Hub

An engineering study platform with branch-based materials, faculty uploads, student mock tests, community discussions, a leaderboard, and an optional AI study assistant.

## Stack and layout

- `frontend/`: React, Vite, Tailwind CSS, JWT-authenticated API client.
- `backend/`: Express, PostgreSQL (`pg`, designed for **Neon PostgreSQL**), built-in `scrypt` password hashing & HS256 JWT auth, Gemini / OpenAI (optional).
- `api/[...path].js` + root `vercel.json`: single-project Vercel deployment serving `frontend/dist` and routing `/api/*` to the Express backend.
- `backend/test/`: HTTP regression tests with an isolated in-memory database adapter. No credentials or paid API calls required.

Use Node **24 LTS** (`.nvmrc`), npm, and a PostgreSQL database (such as **Neon**). Tables are created automatically on first database access (`ensureSchema()` in `backend/config/db.js`).

## Quick local setup

1. Copy `backend/.env.example` to `backend/.env` and set your PostgreSQL connection string:
   ```dotenv
   DATABASE_URL=postgresql://user:password@ep-example.region.aws.neon.tech/neondb?sslmode=require
   ```
   Optionally set `JWT_SECRET` and `GEMINI_API_KEY` (or `OPENAI_API_KEY`).
2. In one terminal:
   ```sh
   cd backend
   npm ci
   npm start
   ```
3. In another terminal:
   ```sh
   cd frontend
   npm ci
   npm run dev
   ```
4. Open `http://localhost:5173` and sign up. New accounts start as **Student**.
5. Optionally run `npm run seed` from `backend/` to create a sample DSA test (`data-structures-v1`).

## Faculty and administrator roles

Sign up normally, then from `backend/` with `DATABASE_URL` set:

```sh
npm run set-role -- user@example.com Faculty
npm run set-role -- user@example.com Admin
# To remove privileged access:
npm run set-role -- user@example.com Student
```

Role changes increment `token_version`, revoking existing sessions so the user must sign back in.

## Security and behavior

- Passwords are hashed with Node `crypto.scrypt` and random 16-byte salts; verified with `crypto.timingSafeEqual`.
- Tokens are HS256 JWTs verified against `users.token_version` on every protected request.
- Resources are public to browse/download. Only verified Faculty/Admin accounts can upload. Deletion requires Faculty/Admin plus ownership (or Admin).
- Documents: PDF, DOCX, PPTX, up to **100 MB** total (files over 4 MB on Vercel / 10 MB locally are automatically uploaded and downloaded in 2.5 MB chunks stored in PostgreSQL `resource_chunks`). Videos use HTTPS links.
- Test listings omit answers. A PostgreSQL transaction saves the first completed attempt and awards points once.
- AI requires `GEMINI_API_KEY` (or `OPENAI_API_KEY`) and enforces per-user and global hourly limits stored in `ai_rate_limits`.

## Checks

```sh
cd backend
npm ci
npm test
cd ../frontend
npm ci
npm run lint
npm run build
```
