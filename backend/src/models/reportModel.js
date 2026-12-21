const { pool } = require('../config/db');

function buildAttendanceFilter({ startDate, endDate, academicYearId, roomId, studentId }) {
  const conditions = [];
  const params = [];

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
  if (studentId) {
    conditions.push('a.student_id = ?');
    params.push(Number(studentId));
  }

  return {
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params
  };
}

async function getAttendanceBreakdown(filters, forcedStatus = null) {
  const { whereClause, params } = buildAttendanceFilter(filters);
  let finalWhere = whereClause;
  const finalParams = [...params];

  if (forcedStatus) {
    finalWhere = finalWhere ? `${finalWhere} AND a.status = ?` : 'WHERE a.status = ?';
    finalParams.push(forcedStatus);
  }

  const [rows] = await pool.query(
    `SELECT a.id, TO_CHAR(a.attendance_date, 'YYYY-MM-DD') AS attendance_date,
            a.status, a.remarks,
            s.id AS student_id, s.register_number, s.name AS student_name, s.department,
            r.room_number, r.block AS room_block,
            ay.name AS academic_year_name,
            w.name AS marked_by_name
     FROM attendance a
     JOIN students s ON s.id = a.student_id
     LEFT JOIN rooms r ON r.id = a.room_id
     JOIN academic_years ay ON ay.id = a.academic_year_id
     JOIN wardens w ON w.id = a.marked_by
     ${finalWhere}
     ORDER BY a.attendance_date DESC, r.room_number ASC, s.name ASC`,
    finalParams
  );
  return rows;
}

async function getDateGroupedReport(filters, mode = 'daily') {
  const { whereClause, params } = buildAttendanceFilter(filters);

  let groupExpr = "TO_CHAR(a.attendance_date, 'YYYY-MM-DD')";
  let labelExpr = "TO_CHAR(a.attendance_date, 'YYYY-MM-DD')";

  if (mode === 'weekly') {
    groupExpr = "TO_CHAR(a.attendance_date, 'IYYY-\"W\"IW')";
    labelExpr = "CONCAT('Week ', TO_CHAR(a.attendance_date, 'IW'), ' (', TO_CHAR(a.attendance_date, 'IYYY'), ')')";
  } else if (mode === 'monthly') {
    groupExpr = "TO_CHAR(a.attendance_date, 'YYYY-MM')";
    labelExpr = "TO_CHAR(a.attendance_date, 'Mon YYYY')";
  }

  const [rows] = await pool.query(
    `SELECT ${groupExpr} AS period_key,
            ${labelExpr} AS period_label,
            COUNT(*) AS total_records,
            SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present_count,
            SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent_count,
            ROUND(
              (SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(*), 0)) * 100,
              2
            ) AS attendance_percentage
     FROM attendance a
     ${whereClause}
     GROUP BY period_key, period_label
     ORDER BY period_key DESC`,
    params
  );
  return rows;
}

async function getAcademicYearReport(filters) {
  const { whereClause, params } = buildAttendanceFilter(filters);
  const [rows] = await pool.query(
    `SELECT ay.id AS academic_year_id, ay.name AS academic_year_name,
            ay.start_date, ay.end_date, ay.status,
            COUNT(a.id) AS total_records,
            SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present_count,
            SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent_count,
            CASE WHEN COUNT(a.id) > 0
              THEN ROUND((SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(a.id), 0)) * 100, 2)
              ELSE 0
            END AS attendance_percentage
     FROM academic_years ay
     LEFT JOIN attendance a ON a.academic_year_id = ay.id
     ${whereClause ? whereClause.replace(/^WHERE/, 'AND') : ''}
     GROUP BY ay.id, ay.name, ay.start_date, ay.end_date, ay.status
     ORDER BY ay.status = 'ACTIVE' DESC, ay.start_date DESC`,
    params
  );
  return rows;
}

async function getStudentWiseReport(filters) {
  const attConditions = [];
  const params = [];

  if (filters.startDate) {
    attConditions.push('a.attendance_date >= ?');
    params.push(filters.startDate);
  }
  if (filters.endDate) {
    attConditions.push('a.attendance_date <= ?');
    params.push(filters.endDate);
  }
  if (filters.academicYearId) {
    attConditions.push('a.academic_year_id = ?');
    params.push(Number(filters.academicYearId));
  }

  const joinFilter = attConditions.length > 0 ? `AND ${attConditions.join(' AND ')}` : '';

  const studentConditions = [];
  if (filters.academicYearId) {
    studentConditions.push('s.academic_year_id = ?');
    params.push(Number(filters.academicYearId));
  }
  if (filters.roomId) {
    studentConditions.push('s.current_room_id = ?');
    params.push(Number(filters.roomId));
  }
  if (filters.studentId) {
    studentConditions.push('s.id = ?');
    params.push(Number(filters.studentId));
  }

  const studentWhere = studentConditions.length > 0 ? `WHERE ${studentConditions.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT s.id AS student_id, s.register_number, s.name AS student_name,
            s.department, s.course, s.year_of_study, s.status AS student_status,
            r.room_number, r.block AS room_block,
            ay.name AS academic_year_name,
            COUNT(a.id) AS total_days,
            SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present_days,
            SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent_days,
            CASE WHEN COUNT(a.id) > 0
              THEN ROUND((SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(a.id), 0)) * 100, 2)
              ELSE 0
            END AS attendance_percentage
     FROM students s
     LEFT JOIN rooms r ON r.id = s.current_room_id
     JOIN academic_years ay ON ay.id = s.academic_year_id
     LEFT JOIN attendance a ON a.student_id = s.id ${joinFilter}
     ${studentWhere}
     GROUP BY s.id, s.register_number, s.name, s.department, s.course,
              s.year_of_study, s.status, r.room_number, r.block, ay.name
     ORDER BY s.name ASC`,
    params
  );
  return rows;
}

async function getRoomWiseReport(filters) {
  const attConditions = [];
  const params = [];

  if (filters.startDate) {
    attConditions.push('a.attendance_date >= ?');
    params.push(filters.startDate);
  }
  if (filters.endDate) {
    attConditions.push('a.attendance_date <= ?');
    params.push(filters.endDate);
  }
  if (filters.academicYearId) {
    attConditions.push('a.academic_year_id = ?');
    params.push(Number(filters.academicYearId));
  }

  const joinFilter = attConditions.length > 0 ? `AND ${attConditions.join(' AND ')}` : '';

  const roomWhere = filters.roomId ? 'WHERE r.id = ?' : '';
  if (filters.roomId) params.push(Number(filters.roomId));

  const [rows] = await pool.query(
    `SELECT r.id AS room_id, r.block, r.floor, r.room_number, r.room_type,
            r.total_capacity, r.current_occupancy,
            COUNT(a.id) AS total_records,
            SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present_count,
            SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent_count,
            CASE WHEN COUNT(a.id) > 0
              THEN ROUND((SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(a.id), 0)) * 100, 2)
              ELSE 0
            END AS attendance_percentage
     FROM rooms r
     LEFT JOIN attendance a ON a.room_id = r.id ${joinFilter}
     ${roomWhere}
     GROUP BY r.id, r.block, r.floor, r.room_number, r.room_type, r.total_capacity, r.current_occupancy
     ORDER BY r.block ASC, r.room_number ASC`,
    params
  );
  return rows;
}

async function getRoomOccupancyReport(filters) {
  const roomWhere = filters.roomId ? 'WHERE r.id = ?' : '';
  const params = filters.roomId ? [Number(filters.roomId)] : [];

  const [rows] = await pool.query(
    `SELECT r.id AS room_id, r.block, r.floor, r.room_number, r.room_type,
            r.total_capacity, r.current_occupancy,
            (r.total_capacity - r.current_occupancy) AS available_beds,
            r.status,
            ROUND((r.current_occupancy::numeric / NULLIF(r.total_capacity, 0)) * 100, 2) AS occupancy_percentage
     FROM rooms r
     ${roomWhere}
     ORDER BY r.block ASC, r.floor ASC, r.room_number ASC`,
    params
  );
  return rows;
}

module.exports = {
  getAttendanceBreakdown,
  getDateGroupedReport,
  getAcademicYearReport,
  getStudentWiseReport,
  getRoomWiseReport,
  getRoomOccupancyReport
};
