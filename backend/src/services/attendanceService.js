const { withTransaction } = require('../config/db');
const attendanceModel = require('../models/attendanceModel');
const academicYearModel = require('../models/academicYearModel');
const studentModel = require('../models/studentModel');
const { AppError } = require('../utils/errors');
const {
  requireFields,
  sanitizeText,
  validateDate,
  validatePositiveInt,
  validateEnum
} = require('../utils/validators');

const ALLOWED_ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT'];

async function getDailySheet({ date, academicYearId, roomId, search }) {
  const cleanDate = date ? validateDate(date, 'attendance date') : new Date().toISOString().slice(0, 10);

  let targetYear = null;
  if (academicYearId) {
    targetYear = await academicYearModel.findById(validatePositiveInt(academicYearId, 'academic year ID'));
    if (!targetYear) {
      throw new AppError('Selected academic year not found.', 404);
    }
  } else {
    targetYear = await academicYearModel.findActive();
  }

  const rows = await attendanceModel.getDailySheet({
    date: cleanDate,
    academicYearId: targetYear ? targetYear.id : '',
    roomId,
    search
  });

  const totalActive = rows.length;
  const markedCount = rows.filter((r) => r.attendance_id !== null).length;
  const presentCount = rows.filter((r) => r.attendance_status === 'PRESENT').length;
  const absentCount = rows.filter((r) => r.attendance_status === 'ABSENT').length;

  return {
    date: cleanDate,
    academicYear: targetYear,
    completion: {
      totalActive,
      markedCount,
      unmarkedCount: totalActive - markedCount,
      presentCount,
      absentCount,
      isComplete: totalActive > 0 && markedCount === totalActive
    },
    students: rows
  };
}

async function markDailyAttendance({ date, academicYearId, entries, allowArchivedOverride = false, wardenId }) {
  requireFields({ date, academicYearId }, ['date', 'academicYearId']);
  const cleanDate = validateDate(date, 'attendance date');
  const cleanYearId = validatePositiveInt(academicYearId, 'academic year ID');

  if (!Array.isArray(entries) || entries.length === 0) {
    throw new AppError('Please provide at least one student attendance entry.', 400);
  }

  const normalizedEntries = [];
  const seenStudents = new Set();

  for (const item of entries) {
    const studentId = validatePositiveInt(item.student_id, 'student ID');
    if (seenStudents.has(studentId)) {
      throw new AppError(`Duplicate student ID ${studentId} in attendance submission.`, 400);
    }
    seenStudents.add(studentId);
    const status = validateEnum(item.status, ALLOWED_ATTENDANCE_STATUSES, 'attendance status');
    const remarks = item.remarks ? sanitizeText(item.remarks).slice(0, 255) : null;
    normalizedEntries.push({ student_id: studentId, status, remarks });
  }

  await withTransaction(async (connection) => {
    const academicYear = await academicYearModel.findById(cleanYearId, connection);
    if (!academicYear) {
      throw new AppError('Academic year not found.', 404);
    }

    if (academicYear.status === 'ARCHIVED' && !allowArchivedOverride) {
      throw new AppError(
        'Cannot mark attendance for an archived academic year without explicit Warden permission.',
        403
      );
    }

    const studentIds = normalizedEntries.map((e) => e.student_id);
    const existingRows = await attendanceModel.findExistingByStudentAndDates(
      studentIds,
      cleanDate,
      connection
    );
    if (existingRows.length > 0) {
      throw new AppError(
        `Attendance has already been recorded for ${existingRows.length} selected student(s) on ${cleanDate}. Existing records cannot be overwritten automatically—use Edit Attendance instead.`,
        409
      );
    }

    const recordsToInsert = [];
    for (const entry of normalizedEntries) {
      const student = await studentModel.findById(entry.student_id, connection);
      if (!student) {
        throw new AppError(`Student #${entry.student_id} not found.`, 404);
      }
      if (student.status !== 'ACTIVE') {
        throw new AppError(`Cannot mark attendance for inactive student ${student.name}.`, 400);
      }
      if (student.academic_year_id !== cleanYearId) {
        throw new AppError(
          `Student ${student.name} belongs to a different academic year.`,
          400
        );
      }

      recordsToInsert.push({
        student_id: student.id,
        room_id: student.current_room_id || null,
        academic_year_id: cleanYearId,
        attendance_date: cleanDate,
        status: entry.status,
        marked_by: wardenId,
        remarks: entry.remarks
      });
    }

    await attendanceModel.insertBulk(recordsToInsert, connection);
  });

  return {
    date: cleanDate,
    academicYearId: cleanYearId,
    savedCount: normalizedEntries.length
  };
}

async function editAttendanceRecord(id, { status, remarks, editReason, wardenId }) {
  const attendanceId = validatePositiveInt(id, 'attendance ID');
  requireFields({ status, editReason }, ['status', 'editReason']);

  const nextStatus = validateEnum(status, ALLOWED_ATTENDANCE_STATUSES, 'attendance status');
  const cleanReason = sanitizeText(editReason);
  const nextRemarks = remarks !== undefined && remarks !== null ? sanitizeText(remarks).slice(0, 255) : null;

  if (cleanReason.length < 3) {
    throw new AppError('Please provide a clear reason (at least 3 characters) for editing attendance.', 400);
  }

  await withTransaction(async (connection) => {
    const existing = await attendanceModel.findById(attendanceId, connection, { forUpdate: true });
    if (!existing) {
      throw new AppError('Attendance record not found.', 404);
    }

    const oldRemarks = existing.remarks || null;
    if (existing.status === nextStatus && oldRemarks === nextRemarks) {
      throw new AppError('No changes detected on this attendance record.', 400);
    }

    await attendanceModel.updateStatusAndRemarks(
      attendanceId,
      { status: nextStatus, remarks: nextRemarks },
      connection
    );

    await attendanceModel.insertAuditLog(
      {
        attendance_id: attendanceId,
        student_id: existing.student_id,
        previous_status: existing.status,
        new_status: nextStatus,
        previous_remarks: oldRemarks,
        new_remarks: nextRemarks,
        edit_reason: cleanReason,
        edited_by: wardenId
      },
      connection
    );
  });

  return attendanceModel.findById(attendanceId);
}

async function getAttendanceHistory(filters) {
  return attendanceModel.findHistory(filters);
}

async function getAttendanceAuditLogs(id) {
  const attendanceId = validatePositiveInt(id, 'attendance ID');
  const record = await attendanceModel.findById(attendanceId);
  if (!record) {
    throw new AppError('Attendance record not found.', 404);
  }
  const logs = await attendanceModel.findAuditLogs(attendanceId);
  return { record, logs };
}

module.exports = {
  getDailySheet,
  markDailyAttendance,
  editAttendanceRecord,
  getAttendanceHistory,
  getAttendanceAuditLogs
};
