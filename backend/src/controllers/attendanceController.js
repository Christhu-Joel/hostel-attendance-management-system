const attendanceService = require('../services/attendanceService');
const { asyncHandler } = require('../utils/errors');
const { sanitizeText, validateDate } = require('../utils/validators');

const getDailySheet = asyncHandler(async (req, res) => {
  const sheet = await attendanceService.getDailySheet({
    date: req.query.date,
    academicYearId: req.query.academicYearId,
    roomId: sanitizeText(req.query.roomId || ''),
    search: sanitizeText(req.query.search || '')
  });
  res.json({
    success: true,
    ...sheet
  });
});

const markDailyAttendance = asyncHandler(async (req, res) => {
  const result = await attendanceService.markDailyAttendance({
    date: req.body.date,
    academicYearId: req.body.academicYearId,
    entries: req.body.entries,
    allowArchivedOverride: Boolean(req.body.allowArchivedOverride),
    wardenId: req.warden.id
  });
  res.status(201).json({
    success: true,
    message: `Attendance saved for ${result.savedCount} student(s).`,
    ...result
  });
});

const editAttendance = asyncHandler(async (req, res) => {
  const record = await attendanceService.editAttendanceRecord(req.params.id, {
    status: req.body.status,
    remarks: req.body.remarks,
    editReason: req.body.editReason,
    wardenId: req.warden.id
  });
  res.json({
    success: true,
    message: 'Attendance record updated and logged in audit history.',
    record
  });
});

const getHistory = asyncHandler(async (req, res) => {
  const filters = {
    date: req.query.date ? validateDate(req.query.date, 'date') : '',
    startDate: req.query.startDate ? validateDate(req.query.startDate, 'start date') : '',
    endDate: req.query.endDate ? validateDate(req.query.endDate, 'end date') : '',
    academicYearId: sanitizeText(req.query.academicYearId || ''),
    roomId: sanitizeText(req.query.roomId || ''),
    status: sanitizeText(req.query.status || '').toUpperCase(),
    search: sanitizeText(req.query.search || '')
  };
  const records = await attendanceService.getAttendanceHistory(filters);
  res.json({
    success: true,
    records
  });
});

const getAuditLogs = asyncHandler(async (req, res) => {
  const data = await attendanceService.getAttendanceAuditLogs(req.params.id);
  res.json({
    success: true,
    ...data
  });
});

module.exports = {
  getDailySheet,
  markDailyAttendance,
  editAttendance,
  getHistory,
  getAuditLogs
};
