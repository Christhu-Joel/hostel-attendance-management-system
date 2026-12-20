const reportModel = require('../models/reportModel');
const { AppError, asyncHandler } = require('../utils/errors');
const { validateDate, validatePositiveInt } = require('../utils/validators');

const VALID_REPORT_TYPES = [
  'daily',
  'weekly',
  'monthly',
  'academic_year',
  'student_wise',
  'room_wise',
  'present_students',
  'absent_students',
  'overall_percentage',
  'room_occupancy'
];

function summarizeAttendanceRows(rows) {
  let total = 0;
  let present = 0;
  let absent = 0;
  for (const r of rows) {
    if (r.status === 'PRESENT') {
      total += 1;
      present += 1;
    } else if (r.status === 'ABSENT') {
      total += 1;
      absent += 1;
    } else if (r.total_records !== undefined) {
      total += Number(r.total_records || 0);
      present += Number(r.present_count || 0);
      absent += Number(r.absent_count || 0);
    } else if (r.total_days !== undefined) {
      total += Number(r.total_days || 0);
      present += Number(r.present_days || 0);
      absent += Number(r.absent_days || 0);
    }
  }
  const percentage = total > 0 ? Number(((present / total) * 100).toFixed(2)) : 0;
  return { total, present, absent, percentage };
}

const generateReport = asyncHandler(async (req, res) => {
  const reportType = String(req.query.type || 'daily').trim().toLowerCase();
  if (!VALID_REPORT_TYPES.includes(reportType)) {
    throw new AppError(`Invalid report type. Supported types: ${VALID_REPORT_TYPES.join(', ')}`, 400);
  }

  const filters = {
    startDate: req.query.startDate ? validateDate(req.query.startDate, 'start date') : '',
    endDate: req.query.endDate ? validateDate(req.query.endDate, 'end date') : '',
    academicYearId: req.query.academicYearId
      ? validatePositiveInt(req.query.academicYearId, 'academic year ID')
      : '',
    roomId: req.query.roomId ? validatePositiveInt(req.query.roomId, 'room ID') : '',
    studentId: req.query.studentId ? validatePositiveInt(req.query.studentId, 'student ID') : ''
  };

  if (filters.startDate && filters.endDate && filters.endDate < filters.startDate) {
    throw new AppError('End date cannot be earlier than start date.', 400);
  }

  let rows = [];
  let summary = {};
  let chartData = [];

  switch (reportType) {
    case 'daily': {
      rows = await reportModel.getDateGroupedReport(filters, 'daily');
      summary = summarizeAttendanceRows(rows);
      chartData = [...rows].reverse().slice(-14).map((r) => ({
        name: r.period_label,
        present: Number(r.present_count),
        absent: Number(r.absent_count),
        percentage: Number(r.attendance_percentage)
      }));
      break;
    }
    case 'weekly': {
      rows = await reportModel.getDateGroupedReport(filters, 'weekly');
      summary = summarizeAttendanceRows(rows);
      chartData = [...rows].reverse().slice(-12).map((r) => ({
        name: r.period_label,
        present: Number(r.present_count),
        absent: Number(r.absent_count),
        percentage: Number(r.attendance_percentage)
      }));
      break;
    }
    case 'monthly': {
      rows = await reportModel.getDateGroupedReport(filters, 'monthly');
      summary = summarizeAttendanceRows(rows);
      chartData = [...rows].reverse().slice(-12).map((r) => ({
        name: r.period_label,
        present: Number(r.present_count),
        absent: Number(r.absent_count),
        percentage: Number(r.attendance_percentage)
      }));
      break;
    }
    case 'academic_year': {
      rows = await reportModel.getAcademicYearReport(filters);
      summary = summarizeAttendanceRows(rows);
      chartData = rows.map((r) => ({
        name: r.academic_year_name,
        present: Number(r.present_count),
        absent: Number(r.absent_count),
        percentage: Number(r.attendance_percentage)
      }));
      break;
    }
    case 'student_wise': {
      rows = await reportModel.getStudentWiseReport(filters);
      summary = summarizeAttendanceRows(rows);
      chartData = rows.slice(0, 15).map((r) => ({
        name: r.register_number,
        present: Number(r.present_days),
        absent: Number(r.absent_days),
        percentage: Number(r.attendance_percentage)
      }));
      break;
    }
    case 'room_wise': {
      rows = await reportModel.getRoomWiseReport(filters);
      summary = summarizeAttendanceRows(rows);
      chartData = rows.slice(0, 15).map((r) => ({
        name: `${r.block}-${r.room_number}`,
        present: Number(r.present_count),
        absent: Number(r.absent_count),
        percentage: Number(r.attendance_percentage)
      }));
      break;
    }
    case 'present_students': {
      rows = await reportModel.getAttendanceBreakdown(filters, 'PRESENT');
      summary = {
        total: rows.length,
        present: rows.length,
        absent: 0,
        percentage: rows.length > 0 ? 100 : 0
      };
      break;
    }
    case 'absent_students': {
      rows = await reportModel.getAttendanceBreakdown(filters, 'ABSENT');
      summary = {
        total: rows.length,
        present: 0,
        absent: rows.length,
        percentage: 0
      };
      break;
    }
    case 'overall_percentage': {
      rows = await reportModel.getStudentWiseReport(filters);
      summary = summarizeAttendanceRows(rows);
      const dailyRows = await reportModel.getDateGroupedReport(filters, 'daily');
      chartData = [...dailyRows].reverse().slice(-14).map((r) => ({
        name: r.period_label,
        present: Number(r.present_count),
        absent: Number(r.absent_count),
        percentage: Number(r.attendance_percentage)
      }));
      break;
    }
    case 'room_occupancy': {
      rows = await reportModel.getRoomOccupancyReport(filters);
      const totalCapacity = rows.reduce((acc, r) => acc + Number(r.total_capacity || 0), 0);
      const totalOccupied = rows.reduce((acc, r) => acc + Number(r.current_occupancy || 0), 0);
      const totalAvailable = rows.reduce((acc, r) => acc + Number(r.available_beds || 0), 0);
      summary = {
        totalRooms: rows.length,
        totalCapacity,
        totalOccupied,
        totalAvailable,
        occupancyPercentage:
          totalCapacity > 0 ? Number(((totalOccupied / totalCapacity) * 100).toFixed(2)) : 0
      };
      chartData = rows.slice(0, 15).map((r) => ({
        name: `${r.block}-${r.room_number}`,
        occupied: Number(r.current_occupancy),
        available: Number(r.available_beds),
        percentage: Number(r.occupancy_percentage)
      }));
      break;
    }
  }

  res.json({
    success: true,
    reportType,
    filters,
    summary,
    chartData,
    rows
  });
});

module.exports = {
  generateReport
};
