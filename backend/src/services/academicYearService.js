const { withTransaction } = require('../config/db');
const academicYearModel = require('../models/academicYearModel');
const { AppError } = require('../utils/errors');
const { requireFields, sanitizeText, validateDate, validatePositiveInt } = require('../utils/validators');

async function listAcademicYears() {
  return academicYearModel.findAll();
}

async function getActiveAcademicYear() {
  return academicYearModel.findActive();
}

async function createAcademicYear({ name, start_date, end_date, activate = false }) {
  requireFields({ name, start_date, end_date }, ['name', 'start_date', 'end_date']);
  const cleanName = sanitizeText(name);
  const startDate = validateDate(start_date, 'start date');
  const endDate = validateDate(end_date, 'end date');

  if (endDate <= startDate) {
    throw new AppError('End date must be after start date.', 400);
  }

  const id = await withTransaction(async (connection) => {
    const existingActive = await academicYearModel.findActive(connection);
    const shouldActivate = Boolean(activate) || !existingActive;

    if (shouldActivate) {
      await academicYearModel.archiveAllActive(connection);
    }

    return academicYearModel.create(
      {
        name: cleanName,
        start_date: startDate,
        end_date: endDate,
        status: shouldActivate ? 'ACTIVE' : 'ARCHIVED'
      },
      connection
    );
  });

  return academicYearModel.findById(id);
}

async function updateAcademicYear(id, { name, start_date, end_date }) {
  const yearId = validatePositiveInt(id, 'academic year ID');
  requireFields({ name, start_date, end_date }, ['name', 'start_date', 'end_date']);

  const existing = await academicYearModel.findById(yearId);
  if (!existing) {
    throw new AppError('Academic year not found.', 404);
  }

  const cleanName = sanitizeText(name);
  const startDate = validateDate(start_date, 'start date');
  const endDate = validateDate(end_date, 'end date');

  if (endDate <= startDate) {
    throw new AppError('End date must be after start date.', 400);
  }

  await academicYearModel.update(yearId, {
    name: cleanName,
    start_date: startDate,
    end_date: endDate
  });

  return academicYearModel.findById(yearId);
}

async function activateAcademicYear(id) {
  const yearId = validatePositiveInt(id, 'academic year ID');

  await withTransaction(async (connection) => {
    const existing = await academicYearModel.findById(yearId, connection);
    if (!existing) {
      throw new AppError('Academic year not found.', 404);
    }

    await academicYearModel.archiveAllActive(connection);
    await academicYearModel.setStatus(yearId, 'ACTIVE', connection);
  });

  return academicYearModel.findById(yearId);
}

async function archiveAcademicYear(id) {
  const yearId = validatePositiveInt(id, 'academic year ID');
  const existing = await academicYearModel.findById(yearId);
  if (!existing) {
    throw new AppError('Academic year not found.', 404);
  }

  if (existing.status === 'ARCHIVED') {
    throw new AppError('Academic year is already archived.', 400);
  }

  await academicYearModel.setStatus(yearId, 'ARCHIVED');
  return academicYearModel.findById(yearId);
}

module.exports = {
  listAcademicYears,
  getActiveAcademicYear,
  createAcademicYear,
  updateAcademicYear,
  activateAcademicYear,
  archiveAcademicYear
};
