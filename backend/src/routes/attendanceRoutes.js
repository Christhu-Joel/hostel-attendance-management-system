const express = require('express');
const attendanceController = require('../controllers/attendanceController');
const { authenticateWarden } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateWarden);

router.get('/sheet', attendanceController.getDailySheet);
router.post('/mark', attendanceController.markDailyAttendance);
router.get('/history', attendanceController.getHistory);
router.get('/:id/audit-logs', attendanceController.getAuditLogs);
router.put('/:id', attendanceController.editAttendance);

module.exports = router;
