const { withTransaction } = require('../config/db');
const studentModel = require('../models/studentModel');
const academicYearModel = require('../models/academicYearModel');
const roomModel = require('../models/roomModel');
const attendanceModel = require('../models/attendanceModel');
const { AppError } = require('../utils/errors');
const {
  requireFields,
  sanitizeText,
  validateDate,
  validatePhone,
  validatePositiveInt,
  validateEnum
} = require('../utils/validators');

const ALLOWED_GENDERS = ['MALE', 'FEMALE', 'OTHER'];
const ALLOWED_STATUSES = ['ACTIVE', 'INACTIVE'];

function normalizeStudentPayload(payload) {
  requireFields(payload, [
    'register_number',
    'name',
    'date_of_birth',
    'phone',
    'parent_name',
    'parent_contact',
    'department',
    'course',
    'year_of_study',
    'academic_year_id',
    'admission_date'
  ]);

  const yearOfStudy = validatePositiveInt(payload.year_of_study, 'year of study');
  if (yearOfStudy > 6) {
    throw new AppError('Year of study must be between 1 and 6.', 400);
  }

  return {
    register_number: sanitizeText(payload.register_number).toUpperCase(),
    name: sanitizeText(payload.name),
    gender: payload.gender ? validateEnum(payload.gender, ALLOWED_GENDERS, 'gender') : 'MALE',
    date_of_birth: validateDate(payload.date_of_birth, 'date of birth'),
    phone: validatePhone(payload.phone, 'phone number'),
    parent_name: sanitizeText(payload.parent_name),
    parent_contact: validatePhone(payload.parent_contact, 'parent/guardian contact'),
    department: sanitizeText(payload.department),
    course: sanitizeText(payload.course),
    year_of_study: yearOfStudy,
    academic_year_id: validatePositiveInt(payload.academic_year_id, 'academic year ID'),
    admission_date: validateDate(payload.admission_date, 'admission date'),
    status: payload.status ? validateEnum(payload.status, ALLOWED_STATUSES, 'student status') : 'ACTIVE'
  };
}

async function listStudents(filters) {
  return studentModel.findAll(filters);
}

async function getStudentProfile(id) {
  const studentId = validatePositiveInt(id, 'student ID');
  const student = await studentModel.findById(studentId);
  if (!student) {
    throw new AppError('Student not found.', 404);
  }

  const [allocations, attendanceHistory] = await Promise.all([
    studentModel.findAllocationHistory(studentId),
    attendanceModel.findByStudentId(studentId)
  ]);

  const totalDays = attendanceHistory.length;
  const presentDays = attendanceHistory.filter((a) => a.status === 'PRESENT').length;
  const absentDays = totalDays - presentDays;
  const attendancePercentage = totalDays > 0 ? Number(((presentDays / totalDays) * 100).toFixed(1)) : 0;

  return {
    student,
    allocations,
    attendanceSummary: {
      totalDays,
      presentDays,
      absentDays,
      attendancePercentage
    },
    attendanceHistory
  };
}

async function createStudent(payload, wardenId) {
  const data = normalizeStudentPayload(payload);
  const requestedRoomId =
    payload.current_room_id !== undefined &&
    payload.current_room_id !== null &&
    String(payload.current_room_id).trim() !== ''
      ? validatePositiveInt(payload.current_room_id, 'room ID')
      : null;

  if (requestedRoomId && data.status !== 'ACTIVE') {
    throw new AppError('Cannot assign an inactive student to a room.', 400);
  }

  const createdId = await withTransaction(async (connection) => {
    const academicYear = await academicYearModel.findById(data.academic_year_id, connection);
    if (!academicYear) {
      throw new AppError('Selected academic year does not exist.', 400);
    }

    if (requestedRoomId) {
      const room = await roomModel.findById(requestedRoomId, connection, { forUpdate: true });
      if (!room) {
        throw new AppError('Selected room does not exist.', 400);
      }
      if (room.status === 'MAINTENANCE') {
        throw new AppError('Cannot assign student to a room under maintenance.', 400);
      }
      if (room.current_occupancy >= room.total_capacity) {
        throw new AppError('Selected room is already at full capacity.', 409);
      }

      const nextOccupancy = room.current_occupancy + 1;
      const nextStatus = nextOccupancy >= room.total_capacity ? 'FULL' : 'AVAILABLE';
      await roomModel.updateOccupancyAndStatus(requestedRoomId, nextOccupancy, nextStatus, connection);
    }

    const studentId = await studentModel.create(
      { ...data, current_room_id: requestedRoomId },
      connection
    );

    if (requestedRoomId) {
      await studentModel.createAllocation(
        {
          student_id: studentId,
          room_id: requestedRoomId,
          academic_year_id: data.academic_year_id,
          assigned_by: wardenId,
          allocation_type: 'ASSIGNED',
          remarks: 'Initial room allocation on admission'
        },
        connection
      );
    }

    return studentId;
  });

  return studentModel.findById(createdId);
}

async function updateStudent(id, payload) {
  const studentId = validatePositiveInt(id, 'student ID');
  const data = normalizeStudentPayload(payload);

  await withTransaction(async (connection) => {
    const existing = await studentModel.findById(studentId, connection, { forUpdate: true });
    if (!existing) {
      throw new AppError('Student not found.', 404);
    }

    const academicYear = await academicYearModel.findById(data.academic_year_id, connection);
    if (!academicYear) {
      throw new AppError('Selected academic year does not exist.', 400);
    }

    await studentModel.update(studentId, data, connection);

    // If deactivated while holding a room, release the room bed safely
    if (data.status === 'INACTIVE' && existing.current_room_id) {
      const room = await roomModel.findById(existing.current_room_id, connection, { forUpdate: true });
      if (room) {
        const nextOccupancy = Math.max(0, room.current_occupancy - 1);
        const nextStatus =
          room.status === 'MAINTENANCE'
            ? 'MAINTENANCE'
            : nextOccupancy >= room.total_capacity
              ? 'FULL'
              : 'AVAILABLE';
        await roomModel.updateOccupancyAndStatus(room.id, nextOccupancy, nextStatus, connection);
      }
      await studentModel.closeActiveAllocation(studentId, connection);
      await studentModel.updateRoomAndStatus(
        studentId,
        { current_room_id: null, status: 'INACTIVE' },
        connection
      );
    }
  });

  return studentModel.findById(studentId);
}

async function toggleStudentStatus(id, status) {
  const studentId = validatePositiveInt(id, 'student ID');
  const nextStatus = validateEnum(status, ALLOWED_STATUSES, 'student status');

  await withTransaction(async (connection) => {
    const existing = await studentModel.findById(studentId, connection, { forUpdate: true });
    if (!existing) {
      throw new AppError('Student not found.', 404);
    }

    if (nextStatus === 'INACTIVE' && existing.current_room_id) {
      const room = await roomModel.findById(existing.current_room_id, connection, { forUpdate: true });
      if (room) {
        const nextOccupancy = Math.max(0, room.current_occupancy - 1);
        const roomStatus =
          room.status === 'MAINTENANCE'
            ? 'MAINTENANCE'
            : nextOccupancy >= room.total_capacity
              ? 'FULL'
              : 'AVAILABLE';
        await roomModel.updateOccupancyAndStatus(room.id, nextOccupancy, roomStatus, connection);
      }
      await studentModel.closeActiveAllocation(studentId, connection);
      await studentModel.updateRoomAndStatus(
        studentId,
        { current_room_id: null, status: 'INACTIVE' },
        connection
      );
    } else {
      await studentModel.updateRoomAndStatus(
        studentId,
        { current_room_id: existing.current_room_id, status: nextStatus },
        connection
      );
    }
  });

  return studentModel.findById(studentId);
}

async function deleteStudent(id) {
  const studentId = validatePositiveInt(id, 'student ID');

  await withTransaction(async (connection) => {
    const existing = await studentModel.findById(studentId, connection, { forUpdate: true });
    if (!existing) {
      throw new AppError('Student not found.', 404);
    }

    if (existing.current_room_id) {
      throw new AppError(
        'Cannot delete a student currently assigned to a room. Unassign the room or deactivate the student instead.',
        409
      );
    }

    const refs = await studentModel.countReferences(studentId, connection);
    if (refs.attendance > 0 || refs.allocations > 0) {
      throw new AppError(
        'Cannot delete student because historical attendance or room allocation records exist. Deactivate the student instead to preserve records.',
        409
      );
    }

    await studentModel.deleteById(studentId, connection);
  });
}

module.exports = {
  listStudents,
  getStudentProfile,
  createStudent,
  updateStudent,
  toggleStudentStatus,
  deleteStudent
};
