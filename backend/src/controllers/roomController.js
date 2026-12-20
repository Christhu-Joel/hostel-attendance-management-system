const roomService = require('../services/roomService');
const { asyncHandler } = require('../utils/errors');
const { sanitizeText } = require('../utils/validators');

const listRooms = asyncHandler(async (req, res) => {
  const filters = {
    search: sanitizeText(req.query.search || ''),
    block: sanitizeText(req.query.block || ''),
    status: sanitizeText(req.query.status || '').toUpperCase(),
    availability: sanitizeText(req.query.availability || '').toUpperCase()
  };
  const data = await roomService.listRooms(filters);
  res.json({
    success: true,
    ...data
  });
});

const getRoomDetails = asyncHandler(async (req, res) => {
  const data = await roomService.getRoomDetails(req.params.id);
  res.json({
    success: true,
    ...data
  });
});

const createRoom = asyncHandler(async (req, res) => {
  const room = await roomService.createRoom(req.body);
  res.status(201).json({
    success: true,
    message: 'Room created successfully.',
    room
  });
});

const updateRoom = asyncHandler(async (req, res) => {
  const room = await roomService.updateRoom(req.params.id, req.body);
  res.json({
    success: true,
    message: 'Room updated successfully.',
    room
  });
});

const deleteRoom = asyncHandler(async (req, res) => {
  await roomService.deleteRoom(req.params.id);
  res.json({
    success: true,
    message: 'Room deleted successfully.'
  });
});

const assignStudent = asyncHandler(async (req, res) => {
  const student = await roomService.assignStudentToRoom({
    studentId: req.body.student_id,
    roomId: req.params.id,
    wardenId: req.warden.id,
    remarks: req.body.remarks
  });
  res.json({
    success: true,
    message: 'Student assigned to room successfully.',
    student
  });
});

const transferStudent = asyncHandler(async (req, res) => {
  const student = await roomService.transferStudentRoom({
    studentId: req.body.student_id,
    targetRoomId: req.body.target_room_id,
    wardenId: req.warden.id,
    remarks: req.body.remarks
  });
  res.json({
    success: true,
    message: 'Student transferred to new room successfully.',
    student
  });
});

const unassignStudent = asyncHandler(async (req, res) => {
  const student = await roomService.unassignStudentFromRoom({
    studentId: req.body.student_id
  });
  res.json({
    success: true,
    message: 'Student unassigned from room successfully.',
    student
  });
});

module.exports = {
  listRooms,
  getRoomDetails,
  createRoom,
  updateRoom,
  deleteRoom,
  assignStudent,
  transferStudent,
  unassignStudent
};
