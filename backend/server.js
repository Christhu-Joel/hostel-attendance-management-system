require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { pool } = require('./src/config/db');
const { apiLimiter } = require('./src/middleware/rateLimiters');
const { errorHandler } = require('./src/utils/errors');
const initDatabase = require('./database/initDb');

const authRoutes = require('./src/routes/authRoutes');
const dashboardRoutes = require('./src/routes/dashboardRoutes');
const academicYearRoutes = require('./src/routes/academicYearRoutes');
const roomRoutes = require('./src/routes/roomRoutes');
const studentRoutes = require('./src/routes/studentRoutes');
const attendanceRoutes = require('./src/routes/attendanceRoutes');
const reportRoutes = require('./src/routes/reportRoutes');

if (!process.env.AUTH_SECRET) {
  console.error('FATAL: AUTH_SECRET environment variable is missing.');
  process.exit(1);
}

const app = express();
const PORT = Number(process.env.PORT || 5000);

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS origin not allowed'));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));
app.use('/api', apiLimiter);

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ success: true, status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(503).json({ success: false, status: 'error', database: 'disconnected' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/academic-years', academicYearRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/reports', reportRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

app.use(errorHandler);

function formatDatabaseError(err) {
  const message = err.message || String(err);
  if (!Array.isArray(err.errors) || err.errors.length === 0) return message;
  const details = err.errors
    .map((cause) => `${cause.code || cause.errno || 'ERROR'}: ${cause.message || cause}`)
    .join('; ');
  return `${message}: ${details}`;
}

async function startServer() {
  try {
    await initDatabase();
    console.log(`MySQL database '${process.env.DB_NAME || 'hostel_attendance'}' configured.`);
  } catch (err) {
    console.error(`FATAL: MySQL database configuration failed: ${formatDatabaseError(err)}`);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Hostel Attendance API running on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
