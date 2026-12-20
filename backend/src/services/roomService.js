const { withTransaction } = require('../config/db');
const roomModel = require('../models/roomModel');
const studentModel = require('../models/studentModel');
const { AppError } = require('../utils/errors');
const { requireFields, sanitizeText, validatePositiveInt, validateEnum } = require('../utils/validators');

const ALLOWED_ROOM_TYPES = ['SINGLE', 'DOUBLE', 'TRIPLE', 'DORMITORY', 'OTHER'];
const ALLOWED_ROOM_STATUSES = ['AVAILABLE', 'FULL', 'MAINTENANCE'];

function computeRoomStatus(requestedStatus, occupancy, capacity) {
  if (requestedStatus === 'MAINTENANCE') {
    if (occupancy > 0) {
      throw new AppError('Cannot place an occupied room into MAINTENANCE. Unassign or transfer students first.', 400);
    }
    return 'MAINTENANCE';
  }
  return occupancy >= capacity ? 'FULL' : 'AVAILABLE';
}

async function listRooms(filters) {
  const [rooms, blocks] = await Promise.all([
    roomModel.findAll(filters),
    roomModel.getDistinctBlocks()
  ]);
  return { rooms, blocks };
}

async function getRoomDetails(id) {
  const roomId = validatePositiveInt(id, 'room ID');
  const room = await roomModel.findById(roomId);
  if (!room) {
    throw new AppError('Room not found.', 404);
  }
  const [students, allocations] = await Promise.all([
    roomModel.findStudentsInRoom(roomId),
    roomModel.findAllocationHistory(roomId)
  ]);
  return { room, students, allocations };
}

async function createRoom(payload) {
  requireFields(payload, ['room_number', 'block', 'floor', 'room_type', 'total_capacity']);
  const room_number = sanitizeText(payload.room_number);
  const block = sanitizeText(payload.block);
  const floor = sanitizeText(payload.floor);
  const room_type = validateEnum(payload.room_type, ALLOWED_ROOM_TYPES, 'room type');
  const total_capacity = validatePositiveInt(payload.total_capacity, 'total capacity');
  const status = payload.status
    ? validateEnum(payload.status, ALLOWED_ROOM_STATUSES, 'room status')
    : 'AVAILABLE';

  const finalStatus = status === 'MAINTENANCE' ? 'MAINTENANCE' : 'AVAILABLE';

  const id = await roomModel.create({
    room_number,
    block,
    floor,
    room_type,
    total_capacity,
    status: finalStatus
  });
  return roomModel.findById(id);
}

async function updateRoom(id, payload) {
  const roomId = validatePositiveInt(id, 'room ID');
  requireFields(payload, ['room_number', 'block', 'floor', 'room_type', 'total_capacity']);

  const room_number = sanitizeText(payload.room_number);
  const block = sanitizeText(payload.block);
  const floor = sanitizeText(payload.floor);
  const room_type = validateEnum(payload.room_type, ALLOWED_ROOM_TYPES, 'room type');
  const total_capacity = validatePositiveInt(payload.total_capacity, 'total capacity');
  const requestedStatus = payload.status
    ? validateEnum(payload.status, ALLOWED_ROOM_STATUSES, 'room status')
    : 'AVAILABLE';

  await withTransaction(async (connection) => {
    const existing = await roomModel.findById(roomId, connection, { forUpdate: true });
    if (!existing) {
      throw new AppError('Room not found.', 404);
    }
    if (total_capacity < existing.current_occupancy) {
      throw new AppError(
        `Capacity cannot be less than current occupancy (${existing.current_occupancy}).`,
        400
      );
    }

    const nextStatus = computeRoomStatus(requestedStatus, existing.current_occupancy, total_capacity);
    await roomModel.update(
      roomId,
      {
        room_number,
        block,
        floor,
        room_type,
        total_capacity,
        status: nextStatus
      },
      connection
    );
  });

  return roomModel.findById(roomId);
}

async function deleteRoom(id) {
  const roomId = validatePositiveInt(id, 'room ID');

  await withTransaction(async (connection) => {
    const room = await roomModel.findById(roomId, connection, { forUpdate: true });
    if (!room) {
      throw new AppError('Room not found.', 404);
    }
    if (room.current_occupancy > 0) {
      throw new AppError(
        'Cannot delete a room that currently has assigned students. Unassign or transfer them first.',
        409
      );
    }
    const refs = await roomModel.countReferences(roomId, connection);
    if (refs.allocations > 0 || refs.attendance > 0) {
      throw new AppError(
        'Cannot delete room because historical allocation or attendance records reference it. You may set its status to MAINTENANCE instead.',
        409
      );
    }

    await roomModel.deleteById(roomId, connection);
  });
}

async function assignStudentToRoom({ studentId, roomId, wardenId, remarks = '' }) {
  const cleanStudentId = validatePositiveInt(studentId, 'student ID');
  const cleanRoomId = validatePositiveInt(roomId, 'room ID');
  const cleanRemarks = sanitizeText(remarks);

  await withTransaction(async (connection) => {
    const student = await studentModel.findById(cleanStudentId, connection, { forUpdate: true });
    if (!student) {
      throw new AppError('Student not found.', 404);
    }
    if (student.status !== 'ACTIVE') {
      throw new AppError('Cannot assign an inactive student to a room.', 400);
    }
    if (student.current_room_id) {
      throw new AppError(
        'Student is already assigned to a room. Use room transfer instead.',
        400
      );
    }

    const room = await roomModel.findById(cleanRoomId, connection, { forUpdate: true });
    if (!room) {
      throw new AppError('Target room not found.', 404);
    }
    if (room.status === 'MAINTENANCE') {
      throw new AppError('Cannot assign students to a room under maintenance.', 400);
    }
    if (room.current_occupancy >= room.total_capacity) {
      throw new AppError('Room is already at full capacity.', 409);
    }

    const nextOccupancy = room.current_occupancy + 1;
    const nextStatus = nextOccupancy >= room.total_capacity ? 'FULL' : 'AVAILABLE';

    await roomModel.updateOccupancyAndStatus(cleanRoomId, nextOccupancy, nextStatus, connection);
    await studentModel.updateRoomAndStatus(
      cleanStudentId,
      { current_room_id: cleanRoomId, status: student.status },
      connection
    );
    await studentModel.createAllocation(
      {
        student_id: cleanStudentId,
        room_id: cleanRoomId,
        academic_year_id: student.academic_year_id,
        assigned_by: wardenId,
        allocation_type: 'ASSIGNED',
        remarks: cleanRemarks || 'Assigned to room'
      },
      connection
    );
  });

  return studentModel.findById(cleanStudentId);
}

async function transferStudentRoom({ studentId, targetRoomId, wardenId, remarks = '' }) {
  const cleanStudentId = validatePositiveInt(studentId, 'student ID');
  const cleanTargetRoomId = validatePositiveInt(targetRoomId, 'target room ID');
  const cleanRemarks = sanitizeText(remarks);

  await withTransaction(async (connection) => {
    const student = await studentModel.findById(cleanStudentId, connection, { forUpdate: true });
    if (!student) {
      throw new AppError('Student not found.', 404);
    }
    if (student.status !== 'ACTIVE') {
      throw new AppError('Cannot transfer an inactive student.', 400);
    }
    if (!student.current_room_id) {
      throw new AppError('Student does not currently have an assigned room. Use Assign Room instead.', 400);
    }
    if (student.current_room_id === cleanTargetRoomId) {
      throw new AppError('Student is already assigned to the selected room.', 400);
    }

    // Lock rooms in ascending ID order to avoid deadlocks
    const firstId = Math.min(student.current_room_id, cleanTargetRoomId);
    const secondId = Math.max(student.current_room_id, cleanTargetRoomId);
    const firstRoom = await roomModel.findById(firstId, connection, { forUpdate: true });
    const secondRoom = await roomModel.findById(secondId, connection, { forUpdate: true });

    const sourceRoom = student.current_room_id === firstId ? firstRoom : secondRoom;
    const targetRoom = cleanTargetRoomId === firstId ? firstRoom : secondRoom;

    if (!targetRoom) {
      throw new AppError('Target room not found.', 404);
    }
    if (targetRoom.status === 'MAINTENANCE') {
      throw new AppError('Cannot transfer student to a room under maintenance.', 400);
    }
    if (targetRoom.current_occupancy >= targetRoom.total_capacity) {
      throw new AppError('Target room is already at full capacity.', 409);
    }

    if (sourceRoom) {
      const sourceNextOccupancy = Math.max(0, sourceRoom.current_occupancy - 1);
      const sourceNextStatus =
        sourceRoom.status === 'MAINTENANCE'
          ? 'MAINTENANCE'
          : sourceNextOccupancy >= sourceRoom.total_capacity
            ? 'FULL'
            : 'AVAILABLE';
      await roomModel.updateOccupancyAndStatus(
        sourceRoom.id,
        sourceNextOccupancy,
        sourceNextStatus,
        connection
      );
    }

    const targetNextOccupancy = targetRoom.current_occupancy + 1;
    const targetNextStatus = targetNextOccupancy >= targetRoom.total_capacity ? 'FULL' : 'AVAILABLE';
    await roomModel.updateOccupancyAndStatus(
      targetRoom.id,
      targetNextOccupancy,
      targetNextStatus,
      connection
    );

    await studentModel.closeActiveAllocation(cleanStudentId, connection);
    await studentModel.updateRoomAndStatus(
      cleanStudentId,
      { current_room_id: cleanTargetRoomId, status: student.status },
      connection
    );
    await studentModel.createAllocation(
      {
        student_id: cleanStudentId,
        room_id: cleanTargetRoomId,
        academic_year_id: student.academic_year_id,
        assigned_by: wardenId,
        allocation_type: 'TRANSFERRED_IN',
        remarks: cleanRemarks || `Transferred from room ${sourceRoom ? sourceRoom.room_number : 'previous'}`
      },
      connection
    );
  });

  return studentModel.findById(cleanStudentId);
}

async function unassignStudentFromRoom({ studentId, connection: externalConnection = null }) {
  const cleanStudentId = validatePositiveInt(studentId, 'student ID');

  const runUnassign = async (connection) => {
    const student = await studentModel.findById(cleanStudentId, connection, { forUpdate: true });
    if (!student) {
      throw new AppError('Student not found.', 404);
    }
    if (!student.current_room_id) {
      throw new AppError('Student is not currently assigned to any room.', 400);
    }

    const room = await roomModel.findById(student.current_room_id, connection, { forUpdate: true });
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

    await studentModel.closeActiveAllocation(cleanStudentId, connection);
    await studentModel.updateRoomAndStatus(
      cleanStudentId,
      { current_room_id: null, status: student.status },
      connection
    );
  };

  if (externalConnection) {
    await runUnassign(externalConnection);
  } else {
    await withTransaction(runUnassign);
  }

  return studentModel.findById(cleanStudentId);
}

module.exports = {
  listRooms,
  getRoomDetails,
  createRoom,
  updateRoom,
  deleteRoom,
  assignStudentToRoom,
  transferStudentRoom,
  unassignStudentFromRoom
};
