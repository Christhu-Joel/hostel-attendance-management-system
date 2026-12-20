import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { fetchDashboard } from '../services/dashboardService';
import { getApiErrorMessage } from '../services/api';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { formatDateDisplay, formatDateTimeDisplay } from '../utils/exportReport';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchDashboard();
      setData(result);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard statistics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingSpinner label="Loading hostel dashboard..." />;

  if (error) {
    return (
      <div className="alert alert-danger d-flex align-items-center justify-content-between">
        <span>{error}</span>
        <button className="btn btn-sm btn-outline-danger" onClick={loadDashboard}>
          Retry
        </button>
      </div>
    );
  }

  const s = data.summary;

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Hostel Operations Dashboard</h3>
          <p className="text-muted small mb-0">
            Real-time database overview for {formatDateDisplay(data.todayDate)}
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/attendance" className="btn btn-primary btn-sm">
            <i className="bi bi-calendar2-check me-1" />
            Mark Today&apos;s Attendance
          </Link>
          <button className="btn btn-outline-secondary btn-sm" onClick={loadDashboard}>
            <i className="bi bi-arrow-clockwise me-1" />
            Refresh
          </button>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard
            title="Total Students"
            value={s.totalStudents}
            subtitle={`Active: ${s.activeStudents} | Inactive: ${s.inactiveStudents}`}
            icon="bi-people-fill"
            color="primary"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            title="Rooms & Capacity"
            value={`${s.occupiedRooms} / ${s.totalRooms}`}
            subtitle={`Available Rooms: ${s.availableRooms} | Beds: ${s.currentRoomOccupancy}/${s.totalRoomCapacity}`}
            icon="bi-door-open-fill"
            color="info"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            title="Today's Attendance"
            value={`${s.presentToday} / ${s.markedToday}`}
            subtitle={`Present: ${s.presentToday} | Absent: ${s.absentToday}`}
            icon="bi-person-check-fill"
            color="success"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            title="Attendance Rate"
            value={`${s.attendancePercentage}%`}
            subtitle={s.markedToday > 0 ? 'Based on marked students today' : 'No attendance marked today'}
            icon="bi-graph-up-arrow"
            color="warning"
          />
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="row g-3 mb-4">
        <div className="col-lg-7">
          <div className="card card-clean h-100 bg-white">
            <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
              <h6 className="fw-bold mb-0">Daily Attendance Trends (Last 14 Days)</h6>
              <span className="badge text-bg-light border text-dark">Present vs Absent</span>
            </div>
            <div className="card-body">
              {data.dailyTrends.length === 0 ? (
                <EmptyState
                  icon="bi-bar-chart"
                  title="No attendance trends yet"
                  subtitle="Start marking daily attendance to see 14-day trends."
                />
              ) : (
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <AreaChart data={data.dailyTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="present"
                        name="Present"
                        stroke="#198754"
                        fill="#198754"
                        fillOpacity={0.2}
                      />
                      <Area
                        type="monotone"
                        dataKey="absent"
                        name="Absent"
                        stroke="#dc3545"
                        fill="#dc3545"
                        fillOpacity={0.2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="card card-clean h-100 bg-white">
            <div className="card-header bg-white py-3">
              <h6 className="fw-bold mb-0">Room Occupancy by Block</h6>
            </div>
            <div className="card-body">
              {data.roomOccupancyByBlock.length === 0 ? (
                <EmptyState
                  icon="bi-building"
                  title="No rooms created yet"
                  subtitle="Create hostel rooms to monitor block capacity."
                />
              ) : (
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <BarChart data={data.roomOccupancyByBlock}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="block" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="currentOccupancy" name="Occupied Beds" fill="#0d6efd" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="availableBeds" name="Available Beds" fill="#adb5bd" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row 2 + Recent Activity */}
      <div className="row g-3 mb-4">
        <div className="col-lg-6">
          <div className="card card-clean h-100 bg-white">
            <div className="card-header bg-white py-3">
              <h6 className="fw-bold mb-0">Monthly Attendance Chart</h6>
            </div>
            <div className="card-body">
              {data.monthlyAttendance.length === 0 ? (
                <EmptyState
                  icon="bi-calendar3"
                  title="No monthly records yet"
                  subtitle="Monthly statistics will appear once attendance is recorded."
                />
              ) : (
                <div style={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer>
                    <BarChart data={data.monthlyAttendance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="present" name="Present" fill="#198754" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="absent" name="Absent" fill="#dc3545" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card card-clean h-100 bg-white">
            <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
              <h6 className="fw-bold mb-0">Recent Attendance Activity</h6>
              <Link to="/attendance" className="btn btn-sm btn-link text-decoration-none p-0">
                View All
              </Link>
            </div>
            <div className="card-body p-0">
              {data.recentActivity.length === 0 ? (
                <EmptyState
                  icon="bi-clock-history"
                  title="No attendance activity"
                  subtitle="Marked records will show here."
                />
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0 small">
                    <thead className="table-light">
                      <tr>
                        <th>Student</th>
                        <th>Room</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Updated</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentActivity.map((act) => (
                        <tr key={act.id}>
                          <td>
                            <div className="fw-semibold">{act.student_name}</div>
                            <div className="text-muted">{act.register_number}</div>
                          </td>
                          <td>
                            {act.room_number ? `${act.room_block}-${act.room_number}` : 'Unassigned'}
                          </td>
                          <td>{formatDateDisplay(act.attendance_date)}</td>
                          <td>
                            <StatusBadge status={act.status} />
                          </td>
                          <td className="text-muted">{formatDateTimeDisplay(act.updated_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Academic Year Overview */}
      <div className="card card-clean bg-white">
        <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
          <h6 className="fw-bold mb-0">Academic-Year Overview</h6>
          <Link to="/academic-years" className="btn btn-sm btn-outline-primary">
            Manage Academic Years
          </Link>
        </div>
        <div className="card-body p-0">
          {data.academicYearOverview.length === 0 ? (
            <EmptyState icon="bi-calendar-range" title="No academic years configured" />
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Academic Year</th>
                    <th>Duration</th>
                    <th>Status</th>
                    <th>Students (Active / Total)</th>
                    <th>Attendance Marked</th>
                    <th>Overall Attendance %</th>
                  </tr>
                </thead>
                <tbody>
                  {data.academicYearOverview.map((yr) => (
                    <tr key={yr.id}>
                      <td className="fw-semibold">{yr.name}</td>
                      <td>
                        {formatDateDisplay(yr.start_date)} to {formatDateDisplay(yr.end_date)}
                      </td>
                      <td>
                        <StatusBadge status={yr.status} />
                      </td>
                      <td>
                        {yr.active_students} / {yr.total_students}
                      </td>
                      <td>{yr.total_attendance_records}</td>
                      <td>
                        <span className="fw-semibold">{yr.attendance_percentage}%</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
