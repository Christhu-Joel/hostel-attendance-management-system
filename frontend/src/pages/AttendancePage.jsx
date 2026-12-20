import React, { useEffect, useState } from 'react';
import {
  fetchDailySheet,
  markDailyAttendance,
  fetchAttendanceHistory,
  editAttendanceRecord,
  fetchAttendanceAuditLogs
} from '../services/attendanceService';
import { fetchAcademicYears } from '../services/academicYearService';
import { fetchRooms } from '../services/roomService';
import { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import { formatDateDisplay, formatDateTimeDisplay } from '../utils/exportReport';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export default function AttendancePage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('mark'); // 'mark' | 'history'

  const [academicYears, setAcademicYears] = useState([]);
  const [rooms, setRooms] = useState([]);

  // Mark sheet state
  const [date, setDate] = useState(TODAY_ISO);
  const [academicYearId, setAcademicYearId] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [sheet, setSheet] = useState(null);
  const [sheetLoading, setSheetLoading] = useState(true);
  const [draftStatuses, setDraftStatuses] = useState({}); // { [studentId]: { status, remarks } }
  const [allowArchivedOverride, setAllowArchivedOverride] = useState(false);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  // History state
  const [histDate, setHistDate] = useState('');
  const [histStartDate, setHistStartDate] = useState('');
  const [histEndDate, setHistEndDate] = useState('');
  const [histYearId, setHistYearId] = useState('');
  const [histRoomId, setHistRoomId] = useState('');
  const [histStatus, setHistStatus] = useState('');
  const [histSearch, setHistSearch] = useState('');
  const debouncedHistSearch = useDebounce(histSearch, 300);
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Edit & Audit modals
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ status: 'PRESENT', remarks: '', editReason: '' });
  const [auditModal, setAuditModal] = useState(null); // { record, logs }
  const [auditLoading, setAuditLoading] = useState(false);

  useEffect(() => {
    Promise.all([fetchAcademicYears(), fetchRooms()])
      .then(([years, roomData]) => {
        setAcademicYears(years);
        setRooms(roomData.rooms);
        const active = years.find((y) => y.status === 'ACTIVE');
        if (active) {
          setAcademicYearId(String(active.id));
        } else if (years[0]) {
          setAcademicYearId(String(years[0].id));
        }
      })
      .catch((err) => showToast(getApiErrorMessage(err), 'danger'));
  }, []);

  const loadDailySheet = async () => {
    if (!academicYearId) return;
    setSheetLoading(true);
    try {
      const data = await fetchDailySheet({
        date,
        academicYearId,
        roomId: roomFilter,
        search: debouncedSearch
      });
      setSheet(data);

      // Initialize draft entries only for unmarked students
      const nextDraft = {};
      for (const st of data.students) {
        if (!st.attendance_id) {
          nextDraft[st.student_id] = { status: 'PRESENT', remarks: '' };
        }
      }
      setDraftStatuses(nextDraft);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setSheetLoading(false);
    }
  };

  useEffect(() => {
    if (academicYearId) {
      loadDailySheet();
    }
  }, [date, academicYearId, roomFilter, debouncedSearch]);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const list = await fetchAttendanceHistory({
        date: histDate,
        startDate: histStartDate,
        endDate: histEndDate,
        academicYearId: histYearId,
        roomId: histRoomId,
        status: histStatus,
        search: debouncedHistSearch
      });
      setHistoryRecords(list);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'history') {
      loadHistory();
    }
  }, [
    activeTab,
    histDate,
    histStartDate,
    histEndDate,
    histYearId,
    histRoomId,
    histStatus,
    debouncedHistSearch
  ]);

  const selectedYearObj = academicYears.find((y) => String(y.id) === String(academicYearId));
  const isArchivedYear = selectedYearObj?.status === 'ARCHIVED';

  const unmarkedStudents = sheet ? sheet.students.filter((s) => !s.attendance_id) : [];

  const setAllUnmarked = (status) => {
    const next = { ...draftStatuses };
    for (const st of unmarkedStudents) {
      next[st.student_id] = { ...(next[st.student_id] || {}), status };
    }
    setDraftStatuses(next);
  };

  const handleConfirmSave = async () => {
    const entries = unmarkedStudents.map((st) => ({
      student_id: st.student_id,
      status: draftStatuses[st.student_id]?.status || 'PRESENT',
      remarks: draftStatuses[st.student_id]?.remarks || ''
    }));

    setSaving(true);
    try {
      const res = await markDailyAttendance({
        date,
        academicYearId: Number(academicYearId),
        entries,
        allowArchivedOverride
      });
      showToast(res.message);
      setShowSaveConfirm(false);
      await loadDailySheet();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (rec) => {
    setEditTarget(rec);
    setEditForm({
      status: rec.attendance_status || rec.status,
      remarks: rec.attendance_remarks ?? rec.remarks ?? '',
      editReason: ''
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const recordId = editTarget.attendance_id || editTarget.id;
    setSaving(true);
    try {
      const res = await editAttendanceRecord(recordId, editForm);
      showToast(res.message);
      setEditTarget(null);
      await loadDailySheet();
      if (activeTab === 'history') {
        await loadHistory();
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setSaving(false);
    }
  };

  const openAuditModal = async (attendanceId) => {
    setAuditLoading(true);
    setAuditModal({ record: null, logs: [] });
    try {
      const data = await fetchAttendanceAuditLogs(attendanceId);
      setAuditModal(data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
      setAuditModal(null);
    } finally {
      setAuditLoading(false);
    }
  };

  const draftPresentCount = unmarkedStudents.filter(
    (s) => (draftStatuses[s.student_id]?.status || 'PRESENT') === 'PRESENT'
  ).length;
  const draftAbsentCount = unmarkedStudents.length - draftPresentCount;

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h3 className="fw-bold mb-1">Attendance Management</h3>
          <p className="text-muted small mb-0">
            Mark daily attendance for active students and maintain full edit audit logs.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button
            className={`nav-link fw-semibold ${activeTab === 'mark' ? 'active' : ''}`}
            onClick={() => setActiveTab('mark')}
          >
            <i className="bi bi-check2-square me-1" />
            Daily Attendance Marking
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link fw-semibold ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <i className="bi bi-clock-history me-1" />
            Attendance History &amp; Audit
          </button>
        </li>
      </ul>

      {activeTab === 'mark' && (
        <>
          {/* Controls */}
          <div className="card card-clean bg-white mb-4">
            <div className="card-body">
              <div className="row g-2 align-items-end">
                <div className="col-md-3">
                  <label className="form-label small fw-medium">Attendance Date</label>
                  <input
                    type="date"
                    className="form-control"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-medium">Academic Year</label>
                  <select
                    className="form-select"
                    value={academicYearId}
                    onChange={(e) => {
                      setAcademicYearId(e.target.value);
                      setAllowArchivedOverride(false);
                    }}
                  >
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name} ({y.status})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-medium">Filter by Room</label>
                  <select
                    className="form-select"
                    value={roomFilter}
                    onChange={(e) => setRoomFilter(e.target.value)}
                  >
                    <option value="">All Rooms</option>
                    <option value="UNASSIGNED">Unassigned</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        Block {r.block} — {r.room_number}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-medium">Search Student</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Name or Reg. No..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              {isArchivedYear && (
                <div className="alert alert-warning mt-3 mb-0 py-2">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <span className="small fw-medium">
                      <i className="bi bi-exclamation-triangle me-1" />
                      Selected academic year ({selectedYearObj?.name}) is <strong>ARCHIVED</strong>.
                      Marking attendance is blocked unless explicitly permitted by the Warden.
                    </span>
                    <div className="form-check mb-0">
                      <input
                        id="archivedOverride"
                        type="checkbox"
                        className="form-check-input"
                        checked={allowArchivedOverride}
                        onChange={(e) => setAllowArchivedOverride(e.target.checked)}
                      />
                      <label htmlFor="archivedOverride" className="form-check-label small fw-semibold">
                        Permit Archived Year Attendance
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Completion Banner */}
          {sheet && (
            <div className="card card-clean bg-white mb-4">
              <div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-3">
                <div className="d-flex flex-wrap gap-3 align-items-center">
                  <div>
                    <span className="text-muted small d-block">Completion Status</span>
                    {sheet.completion.isComplete ? (
                      <span className="badge text-bg-success">
                        All {sheet.completion.totalActive} Active Student(s) Marked
                      </span>
                    ) : (
                      <span className="badge text-bg-warning">
                        {sheet.completion.markedCount} / {sheet.completion.totalActive} Marked (
                        {sheet.completion.unmarkedCount} Pending)
                      </span>
                    )}
                  </div>
                  <div className="vr d-none d-sm-block" />
                  <div className="small">
                    Saved Present: <strong className="text-success">{sheet.completion.presentCount}</strong>{' '}
                    | Saved Absent: <strong className="text-danger">{sheet.completion.absentCount}</strong>
                  </div>
                </div>

                {unmarkedStudents.length > 0 && (
                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-success"
                      onClick={() => setAllUnmarked('PRESENT')}
                    >
                      Mark Pending Present
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => setAllUnmarked('ABSENT')}
                    >
                      Mark Pending Absent
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary fw-semibold"
                      disabled={isArchivedYear && !allowArchivedOverride}
                      onClick={() => setShowSaveConfirm(true)}
                    >
                      <i className="bi bi-save me-1" />
                      Save Attendance ({unmarkedStudents.length})
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Attendance Sheet Table */}
          <div className="card card-clean bg-white">
            <div className="card-body p-0">
              {sheetLoading ? (
                <LoadingSpinner label="Loading daily attendance sheet..." />
              ) : !sheet || sheet.students.length === 0 ? (
                <EmptyState
                  icon="bi-people"
                  title="No active students found"
                  subtitle="Ensure active students exist for the selected academic year and filter."
                />
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0 small">
                    <thead className="table-light">
                      <tr>
                        <th>Reg. No</th>
                        <th>Student Name</th>
                        <th>Room</th>
                        <th>Course</th>
                        <th>Attendance Status</th>
                        <th>Remarks</th>
                        <th className="text-end">Action / Audit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sheet.students.map((st) => {
                        const isMarked = Boolean(st.attendance_id);
                        const draft = draftStatuses[st.student_id] || {
                          status: 'PRESENT',
                          remarks: ''
                        };

                        return (
                          <tr key={st.student_id}>
                            <td className="fw-semibold">{st.register_number}</td>
                            <td className="fw-medium">{st.student_name}</td>
                            <td>
                              {st.room_number ? `${st.room_block}-${st.room_number}` : 'Unassigned'}
                            </td>
                            <td>
                              {st.department} ({st.course})
                            </td>
                            <td>
                              {isMarked ? (
                                <StatusBadge status={st.attendance_status} />
                              ) : (
                                <div className="btn-group btn-group-sm" role="group">
                                  <button
                                    type="button"
                                    className={`btn ${
                                      draft.status === 'PRESENT'
                                        ? 'btn-success'
                                        : 'btn-outline-success'
                                    }`}
                                    onClick={() =>
                                      setDraftStatuses({
                                        ...draftStatuses,
                                        [st.student_id]: { ...draft, status: 'PRESENT' }
                                      })
                                    }
                                  >
                                    PRESENT
                                  </button>
                                  <button
                                    type="button"
                                    className={`btn ${
                                      draft.status === 'ABSENT'
                                        ? 'btn-danger'
                                        : 'btn-outline-danger'
                                    }`}
                                    onClick={() =>
                                      setDraftStatuses({
                                        ...draftStatuses,
                                        [st.student_id]: { ...draft, status: 'ABSENT' }
                                      })
                                    }
                                  >
                                    ABSENT
                                  </button>
                                </div>
                              )}
                            </td>
                            <td>
                              {isMarked ? (
                                <span>{st.attendance_remarks || '-'}</span>
                              ) : (
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Optional remark..."
                                  value={draft.remarks}
                                  onChange={(e) =>
                                    setDraftStatuses({
                                      ...draftStatuses,
                                      [st.student_id]: { ...draft, remarks: e.target.value }
                                    })
                                  }
                                />
                              )}
                            </td>
                            <td className="text-end">
                              {isMarked ? (
                                <div className="btn-group btn-group-sm">
                                  <button
                                    className="btn btn-outline-primary"
                                    onClick={() => openEditModal(st)}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    className="btn btn-outline-secondary"
                                    onClick={() => openAuditModal(st.attendance_id)}
                                    title="View Audit Log"
                                  >
                                    Logs
                                  </button>
                                </div>
                              ) : (
                                <span className="badge text-bg-light border text-muted">Pending</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {activeTab === 'history' && (
        <>
          <div className="card card-clean bg-white mb-4">
            <div className="card-body">
              <div className="row g-2">
                <div className="col-md-2">
                  <label className="form-label small fw-medium">Exact Date</label>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={histDate}
                    onChange={(e) => setHistDate(e.target.value)}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium">From Date</label>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={histStartDate}
                    onChange={(e) => setHistStartDate(e.target.value)}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium">To Date</label>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={histEndDate}
                    onChange={(e) => setHistEndDate(e.target.value)}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium">Academic Year</label>
                  <select
                    className="form-select form-select-sm"
                    value={histYearId}
                    onChange={(e) => setHistYearId(e.target.value)}
                  >
                    <option value="">All Years</option>
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium">Room</label>
                  <select
                    className="form-select form-select-sm"
                    value={histRoomId}
                    onChange={(e) => setHistRoomId(e.target.value)}
                  >
                    <option value="">All Rooms</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.block}-{r.room_number}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium">Status</label>
                  <select
                    className="form-select form-select-sm"
                    value={histStatus}
                    onChange={(e) => setHistStatus(e.target.value)}
                  >
                    <option value="">All</option>
                    <option value="PRESENT">PRESENT</option>
                    <option value="ABSENT">ABSENT</option>
                  </select>
                </div>
                <div className="col-md-10 mt-2">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Search student name, register number, or room..."
                    value={histSearch}
                    onChange={(e) => setHistSearch(e.target.value)}
                  />
                </div>
                <div className="col-md-2 mt-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary w-100"
                    onClick={() => {
                      setHistDate('');
                      setHistStartDate('');
                      setHistEndDate('');
                      setHistYearId('');
                      setHistRoomId('');
                      setHistStatus('');
                      setHistSearch('');
                    }}
                  >
                    Clear Filters
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="card card-clean bg-white">
            <div className="card-body p-0">
              {historyLoading ? (
                <LoadingSpinner label="Loading attendance history..." />
              ) : historyRecords.length === 0 ? (
                <EmptyState icon="bi-calendar-x" title="No attendance records found" />
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0 small">
                    <thead className="table-light">
                      <tr>
                        <th>Date</th>
                        <th>Student</th>
                        <th>Room</th>
                        <th>Academic Year</th>
                        <th>Status</th>
                        <th>Remarks</th>
                        <th>Marked By</th>
                        <th>Edits</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyRecords.map((rec) => (
                        <tr key={rec.id}>
                          <td className="fw-semibold">{formatDateDisplay(rec.attendance_date)}</td>
                          <td>
                            <div className="fw-medium">{rec.student_name}</div>
                            <div className="text-muted">{rec.register_number}</div>
                          </td>
                          <td>
                            {rec.room_number ? `${rec.room_block}-${rec.room_number}` : 'Unassigned'}
                          </td>
                          <td>{rec.academic_year_name}</td>
                          <td>
                            <StatusBadge status={rec.status} />
                          </td>
                          <td>{rec.remarks || '-'}</td>
                          <td>{rec.marked_by_name}</td>
                          <td>
                            {rec.edit_count > 0 ? (
                              <span className="badge text-bg-warning">{rec.edit_count}</span>
                            ) : (
                              '0'
                            )}
                          </td>
                          <td className="text-end">
                            <div className="btn-group btn-group-sm">
                              <button
                                className="btn btn-outline-primary"
                                onClick={() => openEditModal(rec)}
                              >
                                Edit
                              </button>
                              <button
                                className="btn btn-outline-secondary"
                                onClick={() => openAuditModal(rec.id)}
                              >
                                Audit
                              </button>
                            </div>
                          </td>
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

      {/* Save Confirmation Modal */}
      <ConfirmModal
        show={showSaveConfirm}
        title="Confirm Daily Attendance Submission"
        message={`Save attendance for ${unmarkedStudents.length} pending student(s) on ${formatDateDisplay(
          date
        )} (${selectedYearObj?.name || ''})? Summary: ${draftPresentCount} Present, ${draftAbsentCount} Absent. Existing marked records will not be altered.`}
        confirmLabel="Confirm & Save Attendance"
        confirmVariant="primary"
        loading={saving}
        onConfirm={handleConfirmSave}
        onCancel={() => setShowSaveConfirm(false)}
      />

      {/* Edit Attendance Modal */}
      {editTarget && (
        <>
          <div className="modal-backdrop fade show" />
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    Edit Attendance — {editTarget.student_name}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setEditTarget(null)}
                    disabled={saving}
                  />
                </div>
                <form onSubmit={handleSaveEdit}>
                  <div className="modal-body">
                    <div className="mb-3 small text-muted">
                      Date: <strong>{formatDateDisplay(editTarget.attendance_date || date)}</strong>{' '}
                      • Register No: <strong>{editTarget.register_number}</strong>
                    </div>
                    <div className="mb-3">
                      <label className="form-label fw-medium">Attendance Status *</label>
                      <select
                        className="form-select"
                        value={editForm.status}
                        onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      >
                        <option value="PRESENT">PRESENT</option>
                        <option value="ABSENT">ABSENT</option>
                      </select>
                    </div>
                    <div className="mb-3">
                      <label className="form-label fw-medium">Remarks</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editForm.remarks}
                        onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="form-label fw-medium">Reason for Edit (Audit Log) *</label>
                      <textarea
                        className="form-control"
                        rows={2}
                        required
                        minLength={3}
                        placeholder="Explain why this attendance record is being modified..."
                        value={editForm.editReason}
                        onChange={(e) => setEditForm({ ...editForm, editReason: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setEditTarget(null)}
                      disabled={saving}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving && <span className="spinner-border spinner-border-sm me-2" />}
                      Save Edit &amp; Log Audit
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Audit Logs Modal */}
      {auditModal && (
        <>
          <div className="modal-backdrop fade show" />
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">Attendance Audit History</h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setAuditModal(null)}
                  />
                </div>
                <div className="modal-body">
                  {auditLoading ? (
                    <LoadingSpinner label="Loading audit trail..." />
                  ) : auditModal.logs.length === 0 ? (
                    <EmptyState
                      icon="bi-shield-check"
                      title="No edits recorded"
                      subtitle="This attendance record has not been modified since initial entry."
                    />
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered mb-0 small">
                        <thead className="table-light">
                          <tr>
                            <th>Edited At</th>
                            <th>Previous</th>
                            <th>Updated</th>
                            <th>Reason</th>
                            <th>Edited By</th>
                          </tr>
                        </thead>
                        <tbody>
                          {auditModal.logs.map((log) => (
                            <tr key={log.id}>
                              <td>{formatDateTimeDisplay(log.edited_at)}</td>
                              <td>
                                <StatusBadge status={log.previous_status} />
                                {log.previous_remarks && (
                                  <div className="text-muted mt-1">{log.previous_remarks}</div>
                                )}
                              </td>
                              <td>
                                <StatusBadge status={log.new_status} />
                                {log.new_remarks && (
                                  <div className="text-muted mt-1">{log.new_remarks}</div>
                                )}
                              </td>
                              <td>{log.edit_reason}</td>
                              <td>{log.edited_by_name}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setAuditModal(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
