# Hostel Attendance Management System

A responsive web-based Hostel Attendance Management System built for **Warden-only** operation using React, Vite, Bootstrap 5, Recharts, Node.js, Express, and MySQL 8.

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

### 1. Database Setup (MySQL 8)
Update `backend/.env` with your MySQL credentials (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `AUTH_SECRET`) and initial Warden credentials (`DEFAULT_WARDEN_NAME`, `DEFAULT_WARDEN_EMAIL`, `DEFAULT_WARDEN_PASSWORD`). Never commit `.env` files. Start MySQL manually before running the backend.

The schema is applied automatically on every backend start. To initialize manually, run `npm run db:init`.

### 2. Backend Setup
```bash
cd backend
npm install
npm run dev
```
`npm run dev` checks MySQL, waits up to `MYSQL_START_TIMEOUT_MS` (default 30s) for manual startup, configures the database, and launches the backend with nodemon at `http://localhost:5000`. Use `npm run dev:server` to skip the MySQL readiness check.

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.
