import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchStudentProfile } from '../services/studentService';
import { getApiErrorMessage } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import StatCard from '../components/StatCard';
import { formatDateDisplay, formatDateTimeDisplay } from '../utils/exportReport';

export default function StudentProfilePage() {
  const { id } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchStudentProfile(id)
      .then((data) => {
        if (mounted) setProfile(data);
      })
      .catch((err) => {
        if (mounted) setError(getApiErrorMessage(err, 'Failed to load student profile.'));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) return <LoadingSpinner label="Loading student profile..." />;
  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!profile) return null;

  const { student, allocations, attendanceSummary, attendanceHistory } = profile;

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <Link to="/students" className="btn btn-sm btn-outline-secondary mb-2">
            <i className="bi bi-arrow-left me-1" />
            Back to Students
          </Link>
          <h3 className="fw-bold mb-0">{student.name}</h3>
          <div className="text-muted small">
            Register No: <strong>{student.register_number}</strong> • Academic Year:{' '}
            <strong>{student.academic_year_name}</strong>
          </div>
        </div>
        <StatusBadge status={student.status} />
      </div>

      {/* Attendance KPIs */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard title="Total Days Marked" value={attendanceSummary.totalDays} icon="bi-calendar-check" color="primary" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard title="Days Present" value={attendanceSummary.presentDays} icon="bi-check-circle" color="success" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard title="Days Absent" value={attendanceSummary.absentDays} icon="bi-x-circle" color="danger" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard title="Attendance %" value={`${attendanceSummary.attendancePercentage}%`} icon="bi-percent" color="warning" />
        </div>
      </div>

      <div className="row g-3 mb-4">
        {/* Personal & Academic Info */}
        <div className="col-lg-5">
          <div className="card card-clean bg-white h-100">
            <div className="card-header bg-white py-3">
              <h6 className="fw-bold mb-0">Student Information</h6>
            </div>
            <div className="card-body">
              <dl className="row mb-0 small">
                <dt className="col-5 text-muted">Gender</dt>
                <dd className="col-7">{student.gender}</dd>
                <dt className="col-5 text-muted">Date of Birth</dt>
                <dd className="col-7">{formatDateDisplay(student.date_of_birth)}</dd>
                <dt className="col-5 text-muted">Phone</dt>
                <dd className="col-7">{student.phone}</dd>
                <dt className="col-5 text-muted">Parent / Guardian</dt>
                <dd className="col-7">{student.parent_name}</dd>
                <dt className="col-5 text-muted">Guardian Contact</dt>
                <dd className="col-7">{student.parent_contact}</dd>
                <dt className="col-5 text-muted">Department</dt>
                <dd className="col-7">{student.department}</dd>
                <dt className="col-5 text-muted">Course / Year</dt>
                <dd className="col-7">
                  {student.course} (Year {student.year_of_study})
                </dd>
                <dt className="col-5 text-muted">Current Room</dt>
                <dd className="col-7">
                  {student.room_number
                    ? `Block ${student.room_block} — Room ${student.room_number}`
                    : 'Unassigned'}
                </dd>
                <dt className="col-5 text-muted">Admission Date</dt>
                <dd className="col-7">{formatDateDisplay(student.admission_date)}</dd>
              </dl>
            </div>
          </div>
        </div>

        {/* Room Allocation History */}
        <div className="col-lg-7">
          <div className="card card-clean bg-white h-100">
            <div className="card-header bg-white py-3">
              <h6 className="fw-bold mb-0">Room Allocation History</h6>
            </div>
            <div className="card-body p-0">
              {allocations.length === 0 ? (
                <EmptyState icon="bi-door-open" title="No room allocations recorded" />
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0 small">
                    <thead className="table-light">
                      <tr>
                        <th>Room</th>
                        <th>Type</th>
                        <th>Assigned At</th>
                        <th>Unassigned At</th>
                        <th>Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allocations.map((al) => (
                        <tr key={al.id}>
                          <td className="fw-semibold">
                            Block {al.block} — {al.room_number}
                          </td>
                          <td>
                            <span className="badge text-bg-light border text-dark">
                              {al.allocation_type}
                            </span>
                          </td>
                          <td>{formatDateTimeDisplay(al.assigned_at)}</td>
                          <td>
                            {al.unassigned_at ? (
                              formatDateTimeDisplay(al.unassigned_at)
                            ) : (
                              <span className="badge text-bg-success">Current</span>
                            )}
                          </td>
                          <td>{al.remarks || '-'}</td>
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

      {/* Individual Attendance History */}
      <div className="card card-clean bg-white">
        <div className="card-header bg-white py-3">
          <h6 className="fw-bold mb-0">Individual Attendance History</h6>
        </div>
        <div className="card-body p-0">
          {attendanceHistory.length === 0 ? (
            <EmptyState
              icon="bi-calendar-x"
              title="No attendance records yet"
              subtitle="Attendance marked for this student will appear here."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>Date</th>
                    <th>Academic Year</th>
                    <th>Room</th>
                    <th>Status</th>
                    <th>Remarks</th>
                    <th>Marked By</th>
                    <th>Edits</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceHistory.map((att) => (
                    <tr key={att.id}>
                      <td className="fw-semibold">{formatDateDisplay(att.attendance_date)}</td>
                      <td>{att.academic_year_name}</td>
                      <td>
                        {att.room_number ? `${att.room_block}-${att.room_number}` : 'Unassigned'}
                      </td>
                      <td>
                        <StatusBadge status={att.status} />
                      </td>
                      <td>{att.remarks || '-'}</td>
                      <td>{att.marked_by_name}</td>
                      <td>
                        {att.edit_count > 0 ? (
                          <span className="badge text-bg-warning">{att.edit_count} edit(s)</span>
                        ) : (
                          '-'
                        )}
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
