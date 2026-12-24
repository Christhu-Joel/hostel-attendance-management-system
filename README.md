# Hostel Attendance Management System

A responsive web-based Hostel Attendance Management System built for **Warden-only** operation using React, Vite, Bootstrap 5, Recharts, Node.js, Express, and PostgreSQL (Supabase).

## User Role & Access

- **Single Role:** `WARDEN`
- Students do not have login accounts.
- JWT-based authentication.
- Password hashing using bcrypt.
- Session invalidation on logout and password reset.
- Protected frontend routes and backend API endpoints.
- Helmet security headers, CORS, and Express Rate Limiting.

## Application Modules

1. **Dashboard**
   - Student, room, and daily attendance statistics.
   - 14-day attendance trend chart.
   - Room occupancy by block.
   - Monthly attendance chart.
   - Recent attendance activity.
   - Academic-year overview.

2. **Students**
   - Create, view, update, and delete students.
   - Search and filtering.
   - Activate and deactivate students.
   - Room assignment, transfer, and unassignment.
   - Individual student profiles and attendance history.

3. **Rooms**
   - Room management (CRUD).
   - Capacity and bed availability tracking.
   - Duplicate block and room prevention.
   - Student assignment and transfer.
   - Transactional capacity validation.

4. **Attendance**
   - Daily attendance management.
   - Duplicate attendance prevention.
   - Warden confirmation before saving.
   - Archived academic-year override control.
   - Attendance editing with mandatory reasons.
   - Audit logs.

5. **Reports**
   - Daily, Weekly, and Monthly reports.
   - Academic-Year reports.
   - Student-Wise and Room-Wise reports.
   - Present and Absent Students reports.
   - Overall Attendance Percentage.
   - Room Occupancy reports.
   - PDF and Excel exports.
   - Print support and Recharts visualizations.

6. **Academic Years**
   - Create and edit academic years.
   - Activate academic years.
   - Automatically archive the previous active year.
   - Preserve historical attendance records.

## Technology Stack

### Frontend
- React.js
- Vite
- JavaScript
- Bootstrap 5
- Recharts
- Axios
- React Router DOM

### Backend
- Node.js
- Express.js
- JWT Authentication
- bcrypt
- Helmet
- Express Rate Limit
- Multer

### Database
- PostgreSQL
- Supabase

### Deployment
- GitHub
- Vercel (Frontend)
- Render (Backend)
- Supabase (Database)

## Project Setup

### 1. Clone Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd hostel-attendance-management-system
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` and configure your database connection and authentication settings.

Start the backend:

```bash
npm run dev
```

Backend URL:

```text
http://localhost:5000
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

## Database Setup

- Supports PostgreSQL 14+ and Supabase.
- Configure database credentials through environment variables.
- Database schema initialization is handled by the backend.
- Manual initialization:

```bash
npm run db:init
```

## Deployment

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** Supabase PostgreSQL

Configure the required environment variables in the respective deployment platforms. Never commit passwords, API keys, JWT secrets, or database credentials to GitHub.

## Security

- Warden-only access.
- JWT authentication.
- bcrypt password hashing.
- Protected API endpoints.
- Database transaction handling.
- Input validation.
- CORS configuration.
- Security headers.
- Rate limiting.
- Environment-based secret management.

## License

This project is available for educational and portfolio purposes.