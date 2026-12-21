const { pool } = require('../config/db');

async function findAll() {
  const [rows] = await pool.query(
    `SELECT ay.id, ay.name, ay.start_date, ay.end_date, ay.status, ay.created_at, ay.updated_at,
            COUNT(DISTINCT s.id) AS student_count,
            COUNT(DISTINCT a.id) AS attendance_count
     FROM academic_years ay
     LEFT JOIN students s ON s.academic_year_id = ay.id
     LEFT JOIN attendance a ON a.academic_year_id = ay.id
     GROUP BY ay.id
     ORDER BY ay.status = 'ACTIVE' DESC, ay.start_date DESC`
  );
  return rows;
}

async function findById(id, connection = pool) {
  const [rows] = await connection.query(
    'SELECT id, name, start_date, end_date, status, created_at, updated_at FROM academic_years WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] || null;
}

async function findActive(connection = pool) {
  const [rows] = await connection.query(
    `SELECT id, name, start_date, end_date, status, created_at, updated_at
     FROM academic_years
     WHERE status = 'ACTIVE'
     LIMIT 1`
  );
  return rows[0] || null;
}

async function create({ name, start_date, end_date, status }, connection = pool) {
  const [rows] = await connection.query(
    `INSERT INTO academic_years (name, start_date, end_date, status)
     VALUES (?, ?, ?, ?)
     RETURNING id`,
    [name, start_date, end_date, status]
  );
  return rows[0].id;
}

async function update(id, { name, start_date, end_date }, connection = pool) {
  await connection.query(
    `UPDATE academic_years
     SET name = ?, start_date = ?, end_date = ?
     WHERE id = ?`,
    [name, start_date, end_date, id]
  );
}

async function archiveAllActive(connection = pool) {
  await connection.query(
    `UPDATE academic_years SET status = 'ARCHIVED' WHERE status = 'ACTIVE'`
  );
}

async function setStatus(id, status, connection = pool) {
  await connection.query(
    'UPDATE academic_years SET status = ? WHERE id = ?',
    [status, id]
  );
}

module.exports = {
  findAll,
  findById,
  findActive,
  create,
  update,
  archiveAllActive,
  setStatus
};
