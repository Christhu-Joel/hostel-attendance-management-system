# Hostel Attendance Management System

A responsive web-based Hostel Attendance Management System built for **Warden-only** operation using React, Vite, Bootstrap 5, Recharts, Node.js, Express, and PostgreSQL/Supabase.

## User Role & Access
- **Single Role:** `WARDEN` only.
- Students do not have login accounts.
- All frontend routes and backend API endpoints are protected by JWT authentication with bcrypt password hashing, session token invalidation on logout/password reset, Helmet security headers, CORS, and Express Rate Limiting.

## Application Modules
1. **Dashboard** — Real-time student, room, and daily attendance KPIs, 14-day trend chart, room occupancy by block, monthly attendance chart, recent attendance activity, and academic-year overview.
2. **Students** — Full student CRUD, search & filters, activate/deactivate, room assignment/transfer/unassignment, individual profile & attendance history.
3. **Rooms** — Room CRUD, capacity & bed availability tracking, duplicate block+room prevention, student assignment/transfer/unassignment with transactional capacity checks.
4. **Attendance** — Daily attendance sheet for active students, duplicate prevention, no silent overwrite, explicit Warden confirmation before saving, archived-year override control, edit with mandatory reason & audit logs.
5. **Reports** — 10 report types (Daily, Weekly, Monthly, Academic-Year, Student-Wise, Room-Wise, Present Students, Absent Students, Overall Attendance %, Room Occupancy) with Recharts charts, PDF export, Excel export, and print support.
6. **Academic Years** — Create, edit, activate (auto-archives previous active year), and archive academic years while preserving all historical records.

## Setup Instructions

### 1. Database Setup (PostgreSQL/Supabase)
Use Supabase or any PostgreSQL 14+ database. Create `backend/.env` from `backend/.env.example` and set either `DATABASE_URL` or the discrete `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `DB_SCHEMA` values. Also set `AUTH_SECRET` and initial Warden credentials (`DEFAULT_WARDEN_NAME`, `DEFAULT_WARDEN_EMAIL`, `DEFAULT_WARDEN_PASSWORD`). Never commit `.env` files.

For Supabase, use the connection string from Project Settings → Database. Set `DB_SSL=true` and keep `DB_SCHEMA=public`. The transaction pooler port 6543 is supported through `DATABASE_URL`.

The schema is applied automatically on every backend start. To initialize manually, run `npm run db:init`.

### 2. Backend Setup
```bash
cd backend
npm install
npm run dev
```
`npm run dev` launches the backend with nodemon at `http://localhost:5000` first, then retries database initialization in the background. Start PostgreSQL after the backend if needed; `/api/health` reports `initializing` until the database is ready. Set `DB_INIT_RETRY_MS` (default 3000ms) and `DB_INIT_MAX_ATTEMPTS` (default 0 = unlimited). Use `npm run dev:server` for the same behavior without the wrapper.

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

### 4. Render Deployment with Supabase PostgreSQL
1. Create a Supabase project and copy the database connection string.
2. Create a Render Web Service from `backend/` with build command `npm install` and start command `node server.js`.
3. Add the Render environment variables from `backend/.env.example` using the Supabase values.
4. Set `DATABASE_URL` to the Supabase connection string and set `DB_SSL=true`.
5. If the backend cannot create the `public` schema in your Supabase setup, apply `backend/database/schema.sql` directly in the Supabase SQL editor first.
6. Create a Render Static Site from `frontend/` with build command `npm run build` and publish directory `dist`.
7. Set `VITE_API_URL` on the frontend to `https://your-backend.onrender.com/api`.
8. Set backend `CORS_ORIGIN` to your frontend URL and redeploy both services.
