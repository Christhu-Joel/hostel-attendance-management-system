const { pool } = require('../config/db');

async function getDashboardStats(todayDate) {
  const [[studentStats]] = await pool.query(
    `SELECT COUNT(*) AS total_students,
            SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active_students,
            SUM(CASE WHEN status = 'INACTIVE' THEN 1 ELSE 0 END) AS inactive_students
     FROM students`
  );

  const [[roomStats]] = await pool.query(
    `SELECT COUNT(*) AS total_rooms,
            SUM(CASE WHEN current_occupancy > 0 THEN 1 ELSE 0 END) AS occupied_rooms,
            SUM(CASE WHEN status = 'AVAILABLE' AND current_occupancy < total_capacity THEN 1 ELSE 0 END) AS available_rooms,
            COALESCE(SUM(total_capacity), 0) AS total_capacity,
            COALESCE(SUM(current_occupancy), 0) AS current_occupancy
     FROM rooms`
  );

  const [[todayStats]] = await pool.query(
    `SELECT COUNT(*) AS total_marked,
            SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END) AS present_today,
            SUM(CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END) AS absent_today
     FROM attendance
     WHERE attendance_date = ?`,
    [todayDate]
  );

  const [recentActivity] = await pool.query(
    `SELECT a.id, a.attendance_date, a.status, a.updated_at, a.created_at,
            s.id AS student_id, s.register_number, s.name AS student_name,
            r.room_number, r.block AS room_block,
            w.name AS marked_by_name
     FROM attendance a
     JOIN students s ON s.id = a.student_id
     LEFT JOIN rooms r ON r.id = a.room_id
     JOIN wardens w ON w.id = a.marked_by
     ORDER BY a.updated_at DESC, a.id DESC
     LIMIT 10`
  );

  const [dailyTrends] = await pool.query(
    `SELECT DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS date,
            SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present,
            SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent,
            COUNT(*) AS total
     FROM attendance a
     WHERE a.attendance_date >= DATE_SUB(?, INTERVAL 13 DAY)
       AND a.attendance_date <= ?
     GROUP BY a.attendance_date
     ORDER BY a.attendance_date ASC`,
    [todayDate, todayDate]
  );

  const [monthlyAttendance] = await pool.query(
    `SELECT DATE_FORMAT(a.attendance_date, '%Y-%m') AS month,
            DATE_FORMAT(a.attendance_date, '%b %Y') AS label,
            SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present,
            SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent,
            COUNT(*) AS total
     FROM attendance a
     WHERE a.attendance_date >= DATE_SUB(?, INTERVAL 11 MONTH)
     GROUP BY DATE_FORMAT(a.attendance_date, '%Y-%m'), DATE_FORMAT(a.attendance_date, '%b %Y')
     ORDER BY month ASC`,
    [todayDate]
  );

  const [roomOccupancyByBlock] = await pool.query(
    `SELECT block,
            COUNT(*) AS total_rooms,
            COALESCE(SUM(total_capacity), 0) AS total_capacity,
            COALESCE(SUM(current_occupancy), 0) AS current_occupancy,
            COALESCE(SUM(total_capacity - current_occupancy), 0) AS available_beds
     FROM rooms
     GROUP BY block
     ORDER BY block ASC`
  );

  const [academicYearOverview] = await pool.query(
    `SELECT ay.id, ay.name, ay.start_date, ay.end_date, ay.status,
            COUNT(DISTINCT s.id) AS total_students,
            COUNT(DISTINCT CASE WHEN s.status = 'ACTIVE' THEN s.id END) AS active_students,
            COUNT(a.id) AS total_attendance_records,
            SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present_records,
            SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent_records
     FROM academic_years ay
     LEFT JOIN students s ON s.academic_year_id = ay.id
     LEFT JOIN attendance a ON a.academic_year_id = ay.id
     GROUP BY ay.id, ay.name, ay.start_date, ay.end_date, ay.status
     ORDER BY ay.status = 'ACTIVE' DESC, ay.start_date DESC`
  );

  const totalStudents = Number(studentStats.total_students || 0);
  const activeStudents = Number(studentStats.active_students || 0);
  const inactiveStudents = Number(studentStats.inactive_students || 0);
  const presentToday = Number(todayStats.present_today || 0);
  const absentToday = Number(todayStats.absent_today || 0);
  const markedToday = Number(todayStats.total_marked || 0);

  const attendancePercentage =
    markedToday > 0 ? Number(((presentToday / markedToday) * 100).toFixed(1)) : 0;

  return {
    todayDate,
    summary: {
      totalStudents,
      activeStudents,
      inactiveStudents,
      totalRooms: Number(roomStats.total_rooms || 0),
      occupiedRooms: Number(roomStats.occupied_rooms || 0),
      availableRooms: Number(roomStats.available_rooms || 0),
      totalRoomCapacity: Number(roomStats.total_capacity || 0),
      currentRoomOccupancy: Number(roomStats.current_occupancy || 0),
      presentToday,
      absentToday,
      markedToday,
      attendancePercentage
    },
    recentActivity,
    dailyTrends: dailyTrends.map((d) => ({
      date: d.date,
      present: Number(d.present || 0),
      absent: Number(d.absent || 0),
      total: Number(d.total || 0),
      percentage: Number(d.total) > 0 ? Number(((Number(d.present) / Number(d.total)) * 100).toFixed(1)) : 0
    })),
    monthlyAttendance: monthlyAttendance.map((m) => ({
      month: m.month,
      label: m.label,
      present: Number(m.present || 0),
      absent: Number(m.absent || 0),
      total: Number(m.total || 0),
      percentage: Number(m.total) > 0 ? Number(((Number(m.present) / Number(m.total)) * 100).toFixed(1)) : 0
    })),
    roomOccupancyByBlock: roomOccupancyByBlock.map((b) => ({
      block: b.block,
      totalRooms: Number(b.total_rooms || 0),
      totalCapacity: Number(b.total_capacity || 0),
      currentOccupancy: Number(b.current_occupancy || 0),
      availableBeds: Number(b.available_beds || 0)
    })),
    academicYearOverview: academicYearOverview.map((y) => {
      const totalRec = Number(y.total_attendance_records || 0);
      const presRec = Number(y.present_records || 0);
      return {
        ...y,
        total_students: Number(y.total_students || 0),
        active_students: Number(y.active_students || 0),
        total_attendance_records: totalRec,
        present_records: presRec,
        absent_records: Number(y.absent_records || 0),
        attendance_percentage: totalRec > 0 ? Number(((presRec / totalRec) * 100).toFixed(1)) : 0
      };
    })
  };
}

module.exports = {
  getDashboardStats
};
