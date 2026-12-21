const { pool } = require('../config/db');

async function getDailySheet({ date, academicYearId, roomId = '', search = '' }) {
  const conditions = ["s.status = 'ACTIVE'"];
  const params = [date];

  if (academicYearId) {
    conditions.push('s.academic_year_id = ?');
    params.push(Number(academicYearId));
  }
  if (roomId === 'UNASSIGNED') {
    conditions.push('s.current_room_id IS NULL');
  } else if (roomId) {
    conditions.push('s.current_room_id = ?');
    params.push(Number(roomId));
  }
  if (search) {
    conditions.push('(s.name LIKE ? OR s.register_number LIKE ? OR r.room_number LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [rows] = await pool.query(
    `SELECT s.id AS student_id, s.register_number, s.name AS student_name,
            s.department, s.course, s.year_of_study,
            s.current_room_id, r.room_number, r.block AS room_block,
            s.academic_year_id,
            a.id AS attendance_id, a.status AS attendance_status,
            a.remarks AS attendance_remarks, a.attendance_date,
            a.created_at AS marked_at, a.updated_at AS last_edited_at,
            w.name AS marked_by_name
     FROM students s
     LEFT JOIN rooms r ON r.id = s.current_room_id
     LEFT JOIN attendance a ON a.student_id = s.id AND a.attendance_date = ?
     LEFT JOIN wardens w ON w.id = a.marked_by
     ${whereClause}
     ORDER BY r.block ASC, r.room_number ASC, s.name ASC`,
    params
  );
  return rows;
}

async function findExistingByStudentAndDates(studentIds, date, connection = pool) {
  if (!studentIds.length) return [];
  const placeholders = studentIds.map(() => '?').join(', ');
  const [rows] = await connection.query(
    `SELECT id, student_id
     FROM attendance
     WHERE attendance_date = ? AND student_id IN (${placeholders})`,
    [date, ...studentIds]
  );
  return rows;
}

async function insertBulk(records, connection = pool) {
  if (!records.length) return;
  const valuesSql = records.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ');
  const params = [];
  for (const r of records) {
    params.push(
      r.student_id,
      r.room_id || null,
      r.academic_year_id,
      r.attendance_date,
      r.status,
      r.marked_by,
      r.remarks || null
    );
  }
  await connection.query(
    `INSERT INTO attendance
       (student_id, room_id, academic_year_id, attendance_date, status, marked_by, remarks)
     VALUES ${valuesSql}`,
    params
  );
}

async function findById(id, connection = pool, { forUpdate = false } = {}) {
  const lockSql = forUpdate ? 'FOR UPDATE OF a' : '';
  const [rows] = await connection.query(
    `SELECT a.*, s.register_number, s.name AS student_name,
            r.room_number, r.block AS room_block,
            ay.name AS academic_year_name, w.name AS marked_by_name
     FROM attendance a
     JOIN students s ON s.id = a.student_id
     LEFT JOIN rooms r ON r.id = a.room_id
     JOIN academic_years ay ON ay.id = a.academic_year_id
     JOIN wardens w ON w.id = a.marked_by
     WHERE a.id = ?
     LIMIT 1 ${lockSql}`,
    [id]
  );
  return rows[0] || null;
}

async function updateStatusAndRemarks(id, { status, remarks }, connection = pool) {
  await connection.query(
    'UPDATE attendance SET status = ?, remarks = ? WHERE id = ?',
    [status, remarks || null, id]
  );
}

async function insertAuditLog(
  { attendance_id, student_id, previous_status, new_status, previous_remarks, new_remarks, edit_reason, edited_by },
  connection = pool
) {
  await connection.query(
    `INSERT INTO attendance_audit_logs
       (attendance_id, student_id, previous_status, new_status, previous_remarks, new_remarks, edit_reason, edited_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      attendance_id,
      student_id,
      previous_status,
      new_status,
      previous_remarks || null,
      new_remarks || null,
      edit_reason,
      edited_by
    ]
  );
}

async function findHistory({ date = '', startDate = '', endDate = '', academicYearId = '', roomId = '', status = '', search = '' } = {}) {
  const conditions = [];
  const params = [];

  if (date) {
    conditions.push('a.attendance_date = ?');
    params.push(date);
  }
  if (startDate) {
    conditions.push('a.attendance_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('a.attendance_date <= ?');
    params.push(endDate);
  }
  if (academicYearId) {
    conditions.push('a.academic_year_id = ?');
    params.push(Number(academicYearId));
  }
  if (roomId) {
    conditions.push('a.room_id = ?');
    params.push(Number(roomId));
  }
  if (status) {
    conditions.push('a.status = ?');
    params.push(status);
  }
  if (search) {
    conditions.push('(s.name LIKE ? OR s.register_number LIKE ? OR r.room_number LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT a.id, a.student_id, s.register_number, s.name AS student_name,
            a.room_id, r.room_number, r.block AS room_block,
            a.academic_year_id, ay.name AS academic_year_name,
            a.attendance_date, a.status, a.remarks,
            w.name AS marked_by_name, a.created_at, a.updated_at,
            (SELECT COUNT(*) FROM attendance_audit_logs aal WHERE aal.attendance_id = a.id) AS edit_count
     FROM attendance a
     JOIN students s ON s.id = a.student_id
     LEFT JOIN rooms r ON r.id = a.room_id
     JOIN academic_years ay ON ay.id = a.academic_year_id
     JOIN wardens w ON w.id = a.marked_by
     ${whereClause}
     ORDER BY a.attendance_date DESC, r.room_number ASC, s.name ASC
     LIMIT 500`,
    params
  );
  return rows;
}

async function findByStudentId(studentId, { academicYearId = '', startDate = '', endDate = '' } = {}) {
  const conditions = ['a.student_id = ?'];
  const params = [Number(studentId)];

  if (academicYearId) {
    conditions.push('a.academic_year_id = ?');
    params.push(Number(academicYearId));
  }
  if (startDate) {
    conditions.push('a.attendance_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('a.attendance_date <= ?');
    params.push(endDate);
  }

  const [rows] = await pool.query(
    `SELECT a.id, a.attendance_date, a.status, a.remarks,
            r.room_number, r.block AS room_block,
            ay.name AS academic_year_name, w.name AS marked_by_name,
            a.created_at, a.updated_at,
            (SELECT COUNT(*) FROM attendance_audit_logs aal WHERE aal.attendance_id = a.id) AS edit_count
     FROM attendance a
     LEFT JOIN rooms r ON r.id = a.room_id
     JOIN academic_years ay ON ay.id = a.academic_year_id
     JOIN wardens w ON w.id = a.marked_by
     WHERE ${conditions.join(' AND ')}
     ORDER BY a.attendance_date DESC`,
    params
  );
  return rows;
}

async function findAuditLogs(attendanceId) {
  const [rows] = await pool.query(
    `SELECT aal.id, aal.attendance_id, aal.previous_status, aal.new_status,
            aal.previous_remarks, aal.new_remarks, aal.edit_reason,
            aal.edited_at, w.name AS edited_by_name
     FROM attendance_audit_logs aal
     JOIN wardens w ON w.id = aal.edited_by
     WHERE aal.attendance_id = ?
     ORDER BY aal.edited_at DESC, aal.id DESC`,
    [attendanceId]
  );
  return rows;
}

module.exports = {
  getDailySheet,
  findExistingByStudentAndDates,
  insertBulk,
  findById,
  updateStatusAndRemarks,
  insertAuditLog,
  findHistory,
  findByStudentId,
  findAuditLogs
};
