const { pool } = require('../config/db');

async function findAll({ search = '', block = '', status = '', availability = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(r.room_number LIKE ? OR r.block LIKE ? OR r.floor LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }
  if (block) {
    conditions.push('r.block = ?');
    params.push(block);
  }
  if (status) {
    conditions.push('r.status = ?');
    params.push(status);
  }
  if (availability === 'OCCUPIED') {
    conditions.push('r.current_occupancy > 0');
  } else if (availability === 'AVAILABLE_BEDS') {
    conditions.push("r.status = 'AVAILABLE' AND r.current_occupancy < r.total_capacity");
  } else if (availability === 'EMPTY') {
    conditions.push('r.current_occupancy = 0');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT r.id, r.room_number, r.block, r.floor, r.room_type,
            r.total_capacity, r.current_occupancy,
            (r.total_capacity - r.current_occupancy) AS available_beds,
            r.status, r.created_at, r.updated_at
     FROM rooms r
     ${whereClause}
     ORDER BY r.block ASC, r.floor ASC, r.room_number ASC`,
    params
  );
  return rows;
}

async function getDistinctBlocks() {
  const [rows] = await pool.query('SELECT DISTINCT block FROM rooms ORDER BY block ASC');
  return rows.map((r) => r.block);
}

async function findById(id, connection = pool, { forUpdate = false } = {}) {
  const lockSql = forUpdate ? 'FOR UPDATE' : '';
  const [rows] = await connection.query(
    `SELECT id, room_number, block, floor, room_type,
            total_capacity, current_occupancy,
            (total_capacity - current_occupancy) AS available_beds,
            status, created_at, updated_at
     FROM rooms
     WHERE id = ?
     LIMIT 1 ${lockSql}`,
    [id]
  );
  return rows[0] || null;
}

async function findStudentsInRoom(roomId) {
  const [rows] = await pool.query(
    `SELECT s.id, s.register_number, s.name, s.department, s.course, s.year_of_study,
            s.phone, s.status, ay.name AS academic_year_name, sra.assigned_at
     FROM students s
     LEFT JOIN academic_years ay ON ay.id = s.academic_year_id
     LEFT JOIN student_room_allocations sra
       ON sra.student_id = s.id AND sra.room_id = s.current_room_id AND sra.is_active = 1
     WHERE s.current_room_id = ?
     ORDER BY s.name ASC`,
    [roomId]
  );
  return rows;
}

async function findAllocationHistory(roomId) {
  const [rows] = await pool.query(
    `SELECT sra.id, sra.student_id, s.register_number, s.name AS student_name,
            sra.allocation_type, sra.assigned_at, sra.unassigned_at,
            sra.is_active, sra.remarks, w.name AS assigned_by_name
     FROM student_room_allocations sra
     JOIN students s ON s.id = sra.student_id
     JOIN wardens w ON w.id = sra.assigned_by
     WHERE sra.room_id = ?
     ORDER BY sra.assigned_at DESC, sra.id DESC
     LIMIT 50`,
    [roomId]
  );
  return rows;
}

async function create({ room_number, block, floor, room_type, total_capacity, status }) {
  const [rows] = await pool.query(
    `INSERT INTO rooms (room_number, block, floor, room_type, total_capacity, current_occupancy, status)
     VALUES (?, ?, ?, ?, ?, 0, ?)
     RETURNING id`,
    [room_number, block, floor, room_type, total_capacity, status]
  );
  return rows[0].id;
}

async function update(id, { room_number, block, floor, room_type, total_capacity, status }, connection = pool) {
  await connection.query(
    `UPDATE rooms
     SET room_number = ?, block = ?, floor = ?, room_type = ?, total_capacity = ?, status = ?
     WHERE id = ?`,
    [room_number, block, floor, room_type, total_capacity, status, id]
  );
}

async function updateOccupancyAndStatus(id, currentOccupancy, status, connection = pool) {
  await connection.query(
    `UPDATE rooms
     SET current_occupancy = ?, status = ?
     WHERE id = ?`,
    [currentOccupancy, status, id]
  );
}

async function countReferences(id, connection = pool) {
  const [[allocCount]] = await connection.query(
    'SELECT COUNT(*) AS cnt FROM student_room_allocations WHERE room_id = ?',
    [id]
  );
  const [[attCount]] = await connection.query(
    'SELECT COUNT(*) AS cnt FROM attendance WHERE room_id = ?',
    [id]
  );
  return {
    allocations: allocCount.cnt,
    attendance: attCount.cnt
  };
}

async function deleteById(id, connection = pool) {
  await connection.query('DELETE FROM rooms WHERE id = ?', [id]);
}

module.exports = {
  findAll,
  getDistinctBlocks,
  findById,
  findStudentsInRoom,
  findAllocationHistory,
  create,
  update,
  updateOccupancyAndStatus,
  countReferences,
  deleteById
};
