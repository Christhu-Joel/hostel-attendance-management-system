const { pool } = require('../config/db');

async function findAll({ search = '', roomId = '', academicYearId = '', status = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push(
      '(s.name LIKE ? OR s.register_number LIKE ? OR s.phone LIKE ? OR s.department LIKE ? OR s.course LIKE ?)'
    );
    const term = `%${search}%`;
    params.push(term, term, term, term, term);
  }
  if (roomId === 'UNASSIGNED') {
    conditions.push('s.current_room_id IS NULL');
  } else if (roomId) {
    conditions.push('s.current_room_id = ?');
    params.push(Number(roomId));
  }
  if (academicYearId) {
    conditions.push('s.academic_year_id = ?');
    params.push(Number(academicYearId));
  }
  if (status) {
    conditions.push('s.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT s.id, s.register_number, s.name, s.gender, s.date_of_birth,
            s.phone, s.parent_name, s.parent_contact,
            s.department, s.course, s.year_of_study,
            s.academic_year_id, ay.name AS academic_year_name,
            s.current_room_id, r.room_number, r.block AS room_block,
            s.admission_date, s.status, s.created_at, s.updated_at
     FROM students s
     JOIN academic_years ay ON ay.id = s.academic_year_id
     LEFT JOIN rooms r ON r.id = s.current_room_id
     ${whereClause}
     ORDER BY s.created_at DESC, s.id DESC`,
    params
  );
  return rows;
}

async function findById(id, connection = pool, { forUpdate = false } = {}) {
  const lockSql = forUpdate ? 'FOR UPDATE OF s' : '';
  const [rows] = await connection.query(
    `SELECT s.id, s.register_number, s.name, s.gender, s.date_of_birth,
            s.phone, s.parent_name, s.parent_contact,
            s.department, s.course, s.year_of_study,
            s.academic_year_id, ay.name AS academic_year_name,
            s.current_room_id, r.room_number, r.block AS room_block, r.floor AS room_floor,
            s.admission_date, s.status, s.created_at, s.updated_at
     FROM students s
     JOIN academic_years ay ON ay.id = s.academic_year_id
     LEFT JOIN rooms r ON r.id = s.current_room_id
     WHERE s.id = ?
     LIMIT 1 ${lockSql}`,
    [id]
  );
  return rows[0] || null;
}

async function findAllocationHistory(studentId) {
  const [rows] = await pool.query(
    `SELECT sra.id, sra.room_id, r.room_number, r.block, r.floor,
            sra.academic_year_id, ay.name AS academic_year_name,
            sra.allocation_type, sra.assigned_at, sra.unassigned_at,
            sra.is_active, sra.remarks, w.name AS assigned_by_name
     FROM student_room_allocations sra
     JOIN rooms r ON r.id = sra.room_id
     JOIN academic_years ay ON ay.id = sra.academic_year_id
     JOIN wardens w ON w.id = sra.assigned_by
     WHERE sra.student_id = ?
     ORDER BY sra.assigned_at DESC, sra.id DESC`,
    [studentId]
  );
  return rows;
}

async function create(data, connection = pool) {
  const [rows] = await connection.query(
    `INSERT INTO students (
       register_number, name, gender, date_of_birth, phone,
       parent_name, parent_contact, department, course, year_of_study,
       academic_year_id, current_room_id, admission_date, status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     RETURNING id`,
    [
      data.register_number,
      data.name,
      data.gender,
      data.date_of_birth,
      data.phone,
      data.parent_name,
      data.parent_contact,
      data.department,
      data.course,
      data.year_of_study,
      data.academic_year_id,
      data.current_room_id || null,
      data.admission_date,
      data.status
    ]
  );
  return rows[0].id;
}

async function update(id, data, connection = pool) {
  await connection.query(
    `UPDATE students
     SET register_number = ?, name = ?, gender = ?, date_of_birth = ?,
         phone = ?, parent_name = ?, parent_contact = ?,
         department = ?, course = ?, year_of_study = ?,
         academic_year_id = ?, admission_date = ?, status = ?
     WHERE id = ?`,
    [
      data.register_number,
      data.name,
      data.gender,
      data.date_of_birth,
      data.phone,
      data.parent_name,
      data.parent_contact,
      data.department,
      data.course,
      data.year_of_study,
      data.academic_year_id,
      data.admission_date,
      data.status,
      id
    ]
  );
}

async function updateRoomAndStatus(id, { current_room_id, status }, connection = pool) {
  await connection.query(
    'UPDATE students SET current_room_id = ?, status = ? WHERE id = ?',
    [current_room_id, status, id]
  );
}

async function closeActiveAllocation(studentId, connection = pool) {
  await connection.query(
    `UPDATE student_room_allocations
     SET is_active = 0, unassigned_at = NOW()
     WHERE student_id = ? AND is_active = 1`,
    [studentId]
  );
}

async function createAllocation(
  { student_id, room_id, academic_year_id, assigned_by, allocation_type, remarks = null },
  connection = pool
) {
  const [rows] = await connection.query(
    `INSERT INTO student_room_allocations
       (student_id, room_id, academic_year_id, assigned_by, allocation_type, remarks, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)
     RETURNING id`,
    [student_id, room_id, academic_year_id, assigned_by, allocation_type, remarks]
  );
  return rows[0].id;
}

async function countReferences(studentId, connection = pool) {
  const [[attCount]] = await connection.query(
    'SELECT COUNT(*) AS cnt FROM attendance WHERE student_id = ?',
    [studentId]
  );
  const [[allocCount]] = await connection.query(
    'SELECT COUNT(*) AS cnt FROM student_room_allocations WHERE student_id = ?',
    [studentId]
  );
  return {
    attendance: attCount.cnt,
    allocations: allocCount.cnt
  };
}

async function deleteById(studentId, connection = pool) {
  await connection.query('DELETE FROM students WHERE id = ?', [studentId]);
}

module.exports = {
  findAll,
  findById,
  findAllocationHistory,
  create,
  update,
  updateRoomAndStatus,
  closeActiveAllocation,
  createAllocation,
  countReferences,
  deleteById
};
