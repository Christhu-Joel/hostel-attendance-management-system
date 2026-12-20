import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { fetchReport } from '../services/reportService';
import { fetchAcademicYears } from '../services/academicYearService';
import { fetchRooms } from '../services/roomService';
import { fetchStudents } from '../services/studentService';
import { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import {
  exportReportToExcel,
  exportReportToPDF,
  formatDateDisplay
} from '../utils/exportReport';

const REPORT_TYPES = [
  { value: 'daily', label: 'Daily Attendance Report' },
  { value: 'weekly', label: 'Weekly Attendance Report' },
  { value: 'monthly', label: 'Monthly Attendance Report' },
  { value: 'academic_year', label: 'Academic-Year Attendance Report' },
  { value: 'student_wise', label: 'Student-Wise Attendance Report' },
  { value: 'room_wise', label: 'Room-Wise Attendance Report' },
  { value: 'present_students', label: 'Present Students Report' },
  { value: 'absent_students', label: 'Absent Students Report' },
  { value: 'overall_percentage', label: 'Overall Attendance Percentage Report' },
  { value: 'room_occupancy', label: 'Room Occupancy Report' }
];

function getColumnsForReport(type) {
  switch (type) {
    case 'daily':
    case 'weekly':
    case 'monthly':
      return [
        { key: 'period_label', header: 'Period' },
        { key: 'total_records', header: 'Total Marked' },
        { key: 'present_count', header: 'Present' },
        { key: 'absent_count', header: 'Absent' },
        { key: 'attendance_percentage', header: 'Attendance %' }
      ];
    case 'academic_year':
      return [
        { key: 'academic_year_name', header: 'Academic Year' },
        { key: 'status', header: 'Status' },
        { key: 'total_records', header: 'Total Marked' },
        { key: 'present_count', header: 'Present' },
        { key: 'absent_count', header: 'Absent' },
        { key: 'attendance_percentage', header: 'Attendance %' }
      ];
    case 'student_wise':
    case 'overall_percentage':
      return [
        { key: 'register_number', header: 'Reg. No' },
        { key: 'student_name', header: 'Student Name' },
        { key: 'department', header: 'Department' },
        { key: 'room_label', header: 'Room' },
        { key: 'total_days', header: 'Total Days' },
        { key: 'present_days', header: 'Present' },
        { key: 'absent_days', header: 'Absent' },
        { key: 'attendance_percentage', header: 'Attendance %' }
      ];
    case 'room_wise':
      return [
        { key: 'block', header: 'Block' },
        { key: 'room_number', header: 'Room No' },
        { key: 'current_occupancy', header: 'Occupancy' },
        { key: 'total_records', header: 'Total Records' },
        { key: 'present_count', header: 'Present' },
        { key: 'absent_count', header: 'Absent' },
        { key: 'attendance_percentage', header: 'Attendance %' }
      ];
    case 'present_students':
    case 'absent_students':
      return [
        { key: 'attendance_date_fmt', header: 'Date' },
        { key: 'register_number', header: 'Reg. No' },
        { key: 'student_name', header: 'Student Name' },
        { key: 'department', header: 'Department' },
        { key: 'room_label', header: 'Room' },
        { key: 'status', header: 'Status' },
        { key: 'remarks', header: 'Remarks' }
      ];
    case 'room_occupancy':
      return [
        { key: 'block', header: 'Block' },
        { key: 'floor', header: 'Floor' },
        { key: 'room_number', header: 'Room No' },
        { key: 'room_type', header: 'Type' },
        { key: 'total_capacity', header: 'Capacity' },
        { key: 'current_occupancy', header: 'Occupied' },
        { key: 'available_beds', header: 'Available Beds' },
        { key: 'occupancy_percentage', header: 'Occupancy %' },
        { key: 'status', header: 'Status' }
      ];
    default:
      return [];
  }
}

export default function ReportsPage() {
  const { showToast } = useToast();
  const [reportType, setReportType] = useState('daily');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [studentId, setStudentId] = useState('');

  const [academicYears, setAcademicYears] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [students, setStudents] = useState([]);

  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchAcademicYears(), fetchRooms(), fetchStudents()])
      .then(([years, roomData, studentList]) => {
        setAcademicYears(years);
        setRooms(roomData.rooms);
        setStudents(studentList);
      })
      .catch(() => {});
  }, []);

  const runReport = async () => {
    setLoading(true);
    try {
      const data = await fetchReport({
        type: reportType,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        academicYearId: academicYearId || undefined,
        roomId: roomId || undefined,
        studentId: studentId || undefined
      });
      setReportData(data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runReport();
  }, [reportType, startDate, endDate, academicYearId, roomId, studentId]);

  const activeTitle =
    REPORT_TYPES.find((r) => r.value === reportType)?.label || 'Hostel Report';
  const columns = getColumnsForReport(reportType);

  const normalizedRows = (reportData?.rows || []).map((r) => ({
    ...r,
    room_label: r.room_number ? `${r.room_block || r.block}-${r.room_number}` : 'Unassigned',
    attendance_date_fmt: r.attendance_date ? formatDateDisplay(r.attendance_date) : '-',
    attendance_percentage:
      r.attendance_percentage !== undefined ? `${r.attendance_percentage}%` : undefined,
    occupancy_percentage:
      r.occupancy_percentage !== undefined ? `${r.occupancy_percentage}%` : undefined,
    remarks: r.remarks || '-'
  }));

  const handleExportPDF = () => {
    if (normalizedRows.length === 0) return;
    exportReportToPDF({
      title: activeTitle,
      subtitle: `Generated on ${new Date().toLocaleString()}`,
      columns,
      rows: normalizedRows,
      filename: `${reportType}-report.pdf`
    });
  };

  const handleExportExcel = () => {
    if (normalizedRows.length === 0) return;
    exportReportToExcel({
      title: activeTitle,
      columns,
      rows: normalizedRows,
      filename: `${reportType}-report.xlsx`
    });
  };

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Reports &amp; Analytics</h3>
          <p className="text-muted small mb-0">
            Generate database-backed hostel attendance and room occupancy reports.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2 no-print">
          <button
            className="btn btn-outline-danger btn-sm"
            disabled={normalizedRows.length === 0}
            onClick={handleExportPDF}
          >
            <i className="bi bi-file-earmark-pdf me-1" />
            Export PDF
          </button>
          <button
            className="btn btn-outline-success btn-sm"
            disabled={normalizedRows.length === 0}
            onClick={handleExportExcel}
          >
            <i className="bi bi-file-earmark-excel me-1" />
            Export Excel
          </button>
          <button
            className="btn btn-outline-secondary btn-sm"
            disabled={normalizedRows.length === 0}
            onClick={() => window.print()}
          >
            <i className="bi bi-printer me-1" />
            Print
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card card-clean bg-white mb-4 no-print">
        <div className="card-body">
          <div className="row g-2">
            <div className="col-md-4">
              <label className="form-label small fw-medium">Report Type</label>
              <select
                className="form-select"
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
              >
                {REPORT_TYPES.map((rt) => (
                  <option key={rt.value} value={rt.value}>
                    {rt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-medium">Start Date</label>
              <input
                type="date"
                className="form-control"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-medium">End Date</label>
              <input
                type="date"
                className="form-control"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-medium">Academic Year</label>
              <select
                className="form-select"
                value={academicYearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
              >
                <option value="">All Academic Years</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name} ({y.status})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-medium">Filter by Room</label>
              <select
                className="form-select"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
              >
                <option value="">All Rooms</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Block {r.block} — {r.room_number}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-medium">Filter by Student</label>
              <select
                className="form-select"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              >
                <option value="">All Students</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.register_number} — {st.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-2 d-flex align-items-end">
              <button
                type="button"
                className="btn btn-outline-secondary w-100"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  setAcademicYearId('');
                  setRoomId('');
                  setStudentId('');
                }}
              >
                Reset Filters
              </button>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Generating report from MySQL..." />
      ) : (
        <>
          {/* Summary KPIs */}
          {reportType === 'room_occupancy' ? (
            <div className="row g-3 mb-4">
              <div className="col-sm-6 col-xl-3">
                <StatCard title="Total Rooms" value={reportData?.summary?.totalRooms ?? 0} icon="bi-door-open" color="primary" />
              </div>
              <div className="col-sm-6 col-xl-3">
                <StatCard title="Total Capacity" value={reportData?.summary?.totalCapacity ?? 0} icon="bi-grid" color="info" />
              </div>
              <div className="col-sm-6 col-xl-3">
                <StatCard title="Occupied Beds" value={reportData?.summary?.totalOccupied ?? 0} icon="bi-person-check" color="warning" />
              </div>
              <div className="col-sm-6 col-xl-3">
                <StatCard title="Occupancy Rate" value={`${reportData?.summary?.occupancyPercentage ?? 0}%`} icon="bi-percent" color="success" />
              </div>
            </div>
          ) : (
            <div className="row g-3 mb-4">
              <div className="col-sm-6 col-xl-3">
                <StatCard title="Total Records" value={reportData?.summary?.total ?? 0} icon="bi-list-check" color="primary" />
              </div>
              <div className="col-sm-6 col-xl-3">
                <StatCard title="Present Count" value={reportData?.summary?.present ?? 0} icon="bi-check-circle" color="success" />
              </div>
              <div className="col-sm-6 col-xl-3">
                <StatCard title="Absent Count" value={reportData?.summary?.absent ?? 0} icon="bi-x-circle" color="danger" />
              </div>
              <div className="col-sm-6 col-xl-3">
                <StatCard title="Attendance %" value={`${reportData?.summary?.percentage ?? 0}%`} icon="bi-percent" color="warning" />
              </div>
            </div>
          )}

          {/* Chart */}
          {reportData?.chartData?.length > 0 && (
            <div className="card card-clean bg-white mb-4">
              <div className="card-header bg-white py-3">
                <h6 className="fw-bold mb-0">{activeTitle} — Visual Breakdown</h6>
              </div>
              <div className="card-body">
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <BarChart data={reportData.chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      {reportType === 'room_occupancy' ? (
                        <>
                          <Bar dataKey="occupied" name="Occupied" fill="#0d6efd" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="available" name="Available" fill="#198754" radius={[4, 4, 0, 0]} />
                        </>
                      ) : (
                        <>
                          <Bar dataKey="present" name="Present" fill="#198754" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="absent" name="Absent" fill="#dc3545" radius={[4, 4, 0, 0]} />
                        </>
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* Table */}
          <div className="card card-clean bg-white">
            <div className="card-header bg-white py-3">
              <h6 className="fw-bold mb-0">{activeTitle}</h6>
            </div>
            <div className="card-body p-0">
              {normalizedRows.length === 0 ? (
                <EmptyState
                  icon="bi-file-earmark-text"
                  title="No matching records"
                  subtitle="Adjust the report type or filters to view database records."
                />
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0 small">
                    <thead className="table-light">
                      <tr>
                        {columns.map((col) => (
                          <th key={col.key}>{col.header}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {normalizedRows.map((row, idx) => (
                        <tr key={row.id || row.student_id || row.room_id || row.period_key || idx}>
                          {columns.map((col) => (
                            <td key={col.key}>{row[col.key] ?? '-'}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
