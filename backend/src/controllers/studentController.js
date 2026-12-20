const studentService = require('../services/studentService');
const roomService = require('../services/roomService');
const { asyncHandler } = require('../utils/errors');
const { sanitizeText } = require('../utils/validators');

const listStudents = asyncHandler(async (req, res) => {
  const filters = {
    search: sanitizeText(req.query.search || ''),
    roomId: sanitizeText(req.query.roomId || ''),
    academicYearId: sanitizeText(req.query.academicYearId || ''),
    status: sanitizeText(req.query.status || '').toUpperCase()
  };
  const students = await studentService.listStudents(filters);
  res.json({
    success: true,
    students
  });
});

const getStudentProfile = asyncHandler(async (req, res) => {
  const profile = await studentService.getStudentProfile(req.params.id);
  res.json({
    success: true,
    ...profile
  });
});

const createStudent = asyncHandler(async (req, res) => {
  const student = await studentService.createStudent(req.body, req.warden.id);
  res.status(201).json({
    success: true,
    message: 'Student registered successfully.',
    student
  });
});

const updateStudent = asyncHandler(async (req, res) => {
  const student = await studentService.updateStudent(req.params.id, req.body);
  res.json({
    success: true,
    message: 'Student details updated successfully.',
    student
  });
});

const toggleStatus = asyncHandler(async (req, res) => {
  const student = await studentService.toggleStudentStatus(req.params.id, req.body.status);
  res.json({
    success: true,
    message: `Student status updated to ${student.status}.`,
    student
  });
});

const deleteStudent = asyncHandler(async (req, res) => {
  await studentService.deleteStudent(req.params.id);
  res.json({
    success: true,
    message: 'Student deleted successfully.'
  });
});

const assignOrTransferRoom = asyncHandler(async (req, res) => {
  const { room_id, remarks } = req.body;
  const studentId = req.params.id;
  const currentProfile = await studentService.getStudentProfile(studentId);

  let student;
  if (!room_id) {
    student = await roomService.unassignStudentFromRoom({ studentId });
  } else if (currentProfile.student.current_room_id) {
    student = await roomService.transferStudentRoom({
      studentId,
      targetRoomId: room_id,
      wardenId: req.warden.id,
      remarks
    });
  } else {
    student = await roomService.assignStudentToRoom({
      studentId,
      roomId: room_id,
      wardenId: req.warden.id,
      remarks
    });
  }

  res.json({
    success: true,
    message: 'Room allocation updated successfully.',
    student
  });
});

module.exports = {
  listStudents,
  getStudentProfile,
  createStudent,
  updateStudent,
  toggleStatus,
  deleteStudent,
  assignOrTransferRoom
};
