const academicYearService = require('../services/academicYearService');
const { asyncHandler } = require('../utils/errors');

const listAcademicYears = asyncHandler(async (req, res) => {
  const academicYears = await academicYearService.listAcademicYears();
  res.json({
    success: true,
    academicYears
  });
});

const getActiveAcademicYear = asyncHandler(async (req, res) => {
  const academicYear = await academicYearService.getActiveAcademicYear();
  res.json({
    success: true,
    academicYear
  });
});

const createAcademicYear = asyncHandler(async (req, res) => {
  const academicYear = await academicYearService.createAcademicYear(req.body);
  res.status(201).json({
    success: true,
    message: 'Academic year created successfully.',
    academicYear
  });
});

const updateAcademicYear = asyncHandler(async (req, res) => {
  const academicYear = await academicYearService.updateAcademicYear(req.params.id, req.body);
  res.json({
    success: true,
    message: 'Academic year updated successfully.',
    academicYear
  });
});

const activateAcademicYear = asyncHandler(async (req, res) => {
  const academicYear = await academicYearService.activateAcademicYear(req.params.id);
  res.json({
    success: true,
    message: `Academic year ${academicYear.name} is now active.`,
    academicYear
  });
});

const archiveAcademicYear = asyncHandler(async (req, res) => {
  const academicYear = await academicYearService.archiveAcademicYear(req.params.id);
  res.json({
    success: true,
    message: `Academic year ${academicYear.name} has been archived.`,
    academicYear
  });
});

module.exports = {
  listAcademicYears,
  getActiveAcademicYear,
  createAcademicYear,
  updateAcademicYear,
  activateAcademicYear,
  archiveAcademicYear
};
