import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchStudents,
  createStudent,
  updateStudent,
  toggleStudentStatus,
  updateStudentRoom,
  deleteStudent
} from '../services/studentService';
import { fetchRooms } from '../services/roomService';
import { fetchAcademicYears } from '../services/academicYearService';
import { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import { formatDateDisplay } from '../utils/exportReport';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

const EMPTY_STUDENT_FORM = {
  register_number: '',
  name: '',
  gender: 'MALE',
  date_of_birth: '',
  phone: '',
  parent_name: '',
  parent_contact: '',
  department: '',
  course: '',
  year_of_study: 1,
  academic_year_id: '',
  current_room_id: '',
  admission_date: TODAY_ISO,
  status: 'ACTIVE'
};

export default function StudentsPage() {
  const { showToast } = useToast();
  const [students, setStudents] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [showModal, setShowModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(EMPTY_STUDENT_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [roomModalStudent, setRoomModalStudent] = useState(null);
  const [targetRoomId, setTargetRoomId] = useState('');
  const [roomRemarks, setRoomRemarks] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadMetadata = async () => {
    try {
      const [roomData, years] = await Promise.all([fetchRooms(), fetchAcademicYears()]);
      setRooms(roomData.rooms);
      setAcademicYears(years);
    } catch {
      // Errors surfaced during student load if needed
    }
  };

  const loadStudents = async () => {
    setLoading(true);
    try {
      const list = await fetchStudents({
        search: debouncedSearch,
        roomId: roomFilter,
        academicYearId: yearFilter,
        status: statusFilter
      });
      setStudents(list);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetadata();
  }, []);

  useEffect(() => {
    loadStudents();
  }, [debouncedSearch, roomFilter, yearFilter, statusFilter]);

  const openCreateModal = () => {
    const activeYear = academicYears.find((y) => y.status === 'ACTIVE');
    setEditingStudent(null);
    setForm({
      ...EMPTY_STUDENT_FORM,
      academic_year_id: activeYear ? String(activeYear.id) : ''
    });
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (st) => {
    setEditingStudent(st);
    setForm({
      register_number: st.register_number,
      name: st.name,
      gender: st.gender,
      date_of_birth: String(st.date_of_birth).slice(0, 10),
      phone: st.phone,
      parent_name: st.parent_name,
      parent_contact: st.parent_contact,
      department: st.department,
      course: st.course,
      year_of_study: st.year_of_study,
      academic_year_id: String(st.academic_year_id),
      current_room_id: st.current_room_id ? String(st.current_room_id) : '',
      admission_date: String(st.admission_date).slice(0, 10),
      status: st.status
    });
    setFormError('');
    setShowModal(true);
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editingStudent) {
        await updateStudent(editingStudent.id, form);
        showToast('Student details updated successfully.');
      } else {
        await createStudent(form);
        showToast('Student added successfully.');
      }
      setShowModal(false);
      await Promise.all([loadStudents(), loadMetadata()]);
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (st) => {
    const nextStatus = st.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await toggleStudentStatus(st.id, nextStatus);
      showToast(res.message);
      await Promise.all([loadStudents(), loadMetadata()]);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    }
  };

  const openRoomModal = (st) => {
    setRoomModalStudent(st);
    setTargetRoomId(st.current_room_id ? String(st.current_room_id) : '');
    setRoomRemarks('');
  };

  const handleRoomAllocationSave = async (e) => {
    e.preventDefault();
    if (!roomModalStudent) return;
    setSubmitting(true);
    try {
      await updateStudentRoom(roomModalStudent.id, {
        room_id: targetRoomId ? Number(targetRoomId) : null,
        remarks: roomRemarks
      });
      showToast('Student room allocation updated.');
      setRoomModalStudent(null);
      await Promise.all([loadStudents(), loadMetadata()]);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await deleteStudent(deleteTarget.id);
      showToast('Student deleted successfully.');
      setDeleteTarget(null);
      await Promise.all([loadStudents(), loadMetadata()]);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const availableRoomsForCreate = rooms.filter(
    (r) => r.status === 'AVAILABLE' && r.available_beds > 0
  );

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Student Management</h3>
          <p className="text-muted small mb-0">
            Register students, manage room assignments, and view individual attendance history.
          </p>
        </div>
        <button className="btn btn-primary" onClick={openCreateModal}>
          <i className="bi bi-person-plus me-1" />
          Add Student
        </button>
      </div>

      {/* Filters */}
      <div className="card card-clean bg-white mb-4">
        <div className="card-body">
          <div className="row g-2">
            <div className="col-md-4">
              <input
                type="text"
                className="form-control"
                placeholder="Search name, register no, phone, department..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="col-md-3">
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
              <select
                className="form-select"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
              >
                <option value="">All Academic Years</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name} ({y.status})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card card-clean bg-white">
        <div className="card-body p-0">
          {loading ? (
            <LoadingSpinner label="Loading students..." />
          ) : students.length === 0 ? (
            <EmptyState
              icon="bi-people"
              title="No students found"
              subtitle="Add a new student or clear your search filters."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>Register No</th>
                    <th>Student Name</th>
                    <th>Course &amp; Year</th>
                    <th>Academic Year</th>
                    <th>Room</th>
                    <th>Contact</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((st) => (
                    <tr key={st.id}>
                      <td className="fw-semibold">{st.register_number}</td>
                      <td>
                        <Link
                          to={`/students/${st.id}`}
                          className="fw-semibold text-decoration-none"
                        >
                          {st.name}
                        </Link>
                        <div className="text-muted">Admitted: {formatDateDisplay(st.admission_date)}</div>
                      </td>
                      <td>
                        <div>{st.department}</div>
                        <div className="text-muted">
                          {st.course} (Yr {st.year_of_study})
                        </div>
                      </td>
                      <td>{st.academic_year_name}</td>
                      <td>
                        {st.room_number ? (
                          <span className="badge text-bg-light border text-dark">
                            {st.room_block}-{st.room_number}
                          </span>
                        ) : (
                          <span className="text-muted">Unassigned</span>
                        )}
                      </td>
                      <td>
                        <div>{st.phone}</div>
                        <div className="text-muted">Parent: {st.parent_contact}</div>
                      </td>
                      <td>
                        <StatusBadge status={st.status} />
                      </td>
                      <td className="text-end">
                        <div className="btn-group btn-group-sm">
                          <Link
                            to={`/students/${st.id}`}
                            className="btn btn-outline-info"
                            title="View Profile & Attendance History"
                          >
                            <i className="bi bi-eye" />
                          </Link>
                          <button
                            className="btn btn-outline-primary"
                            onClick={() => openEditModal(st)}
                            title="Edit Student"
                          >
                            <i className="bi bi-pencil" />
                          </button>
                          <button
                            className="btn btn-outline-secondary"
                            onClick={() => openRoomModal(st)}
                            disabled={st.status !== 'ACTIVE'}
                            title="Assign / Transfer / Unassign Room"
                          >
                            <i className="bi bi-door-open" />
                          </button>
                          <button
                            className={`btn btn-outline-${
                              st.status === 'ACTIVE' ? 'warning' : 'success'
                            }`}
                            onClick={() => handleToggleStatus(st)}
                            title={st.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          >
                            <i
                              className={`bi ${
                                st.status === 'ACTIVE' ? 'bi-person-dash' : 'bi-person-check'
                              }`}
                            />
                          </button>
                          <button
                            className="btn btn-outline-danger"
                            onClick={() => setDeleteTarget(st)}
                            title="Delete Student"
                          >
                            <i className="bi bi-trash" />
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

      {/* Add/Edit Student Modal */}
      {showModal && (
        <>
          <div className="modal-backdrop fade show" />
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    {editingStudent ? 'Edit Student Details' : 'Register New Student'}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setShowModal(false)}
                    disabled={submitting}
                  />
                </div>
                <form onSubmit={handleSaveStudent}>
                  <div className="modal-body">
                    {formError && <div className="alert alert-danger py-2 small">{formError}</div>}
                    <div className="row g-3">
                      <div className="col-md-4">
                        <label className="form-label fw-medium">Register Number *</label>
                        <input
                          type="text"
                          className="form-control"
                          required
                          value={form.register_number}
                          onChange={(e) => setForm({ ...form, register_number: e.target.value })}
                        />
                      </div>
                      <div className="col-md-5">
                        <label className="form-label fw-medium">Student Full Name *</label>
                        <input
                          type="text"
                          className="form-control"
                          required
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                        />
                      </div>
                      <div className="col-md-3">
                        <label className="form-label fw-medium">Gender *</label>
                        <select
                          className="form-select"
                          value={form.gender}
                          onChange={(e) => setForm({ ...form, gender: e.target.value })}
                        >
                          <option value="MALE">MALE</option>
                          <option value="FEMALE">FEMALE</option>
                          <option value="OTHER">OTHER</option>
                        </select>
                      </div>

                      <div className="col-md-4">
                        <label className="form-label fw-medium">Date of Birth *</label>
                        <input
                          type="date"
                          className="form-control"
                          required
                          value={form.date_of_birth}
                          onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label fw-medium">Student Phone *</label>
                        <input
                          type="tel"
                          className="form-control"
                          required
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label fw-medium">Admission Date *</label>
                        <input
                          type="date"
                          className="form-control"
                          required
                          value={form.admission_date}
                          onChange={(e) => setForm({ ...form, admission_date: e.target.value })}
                        />
                      </div>

                      <div className="col-md-6">
                        <label className="form-label fw-medium">Parent / Guardian Name *</label>
                        <input
                          type="text"
                          className="form-control"
                          required
                          value={form.parent_name}
                          onChange={(e) => setForm({ ...form, parent_name: e.target.value })}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label fw-medium">Parent / Guardian Contact *</label>
                        <input
                          type="tel"
                          className="form-control"
                          required
                          value={form.parent_contact}
                          onChange={(e) => setForm({ ...form, parent_contact: e.target.value })}
                        />
                      </div>

                      <div className="col-md-5">
                        <label className="form-label fw-medium">Department *</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g., Computer Science"
                          required
                          value={form.department}
                          onChange={(e) => setForm({ ...form, department: e.target.value })}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label fw-medium">Course *</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g., B.Sc CS"
                          required
                          value={form.course}
                          onChange={(e) => setForm({ ...form, course: e.target.value })}
                        />
                      </div>
                      <div className="col-md-3">
                        <label className="form-label fw-medium">Year of Study *</label>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          className="form-control"
                          required
                          value={form.year_of_study}
                          onChange={(e) =>
                            setForm({ ...form, year_of_study: Number(e.target.value) })
                          }
                        />
                      </div>

                      <div className="col-md-4">
                        <label className="form-label fw-medium">Academic Year *</label>
                        <select
                          className="form-select"
                          required
                          value={form.academic_year_id}
                          onChange={(e) => setForm({ ...form, academic_year_id: e.target.value })}
                        >
                          <option value="">Select Academic Year...</option>
                          {academicYears.map((y) => (
                            <option key={y.id} value={y.id}>
                              {y.name} ({y.status})
                            </option>
                          ))}
                        </select>
                      </div>

                      {!editingStudent && (
                        <div className="col-md-5">
                          <label className="form-label fw-medium">Assign Room (Optional)</label>
                          <select
                            className="form-select"
                            value={form.current_room_id}
                            onChange={(e) =>
                              setForm({ ...form, current_room_id: e.target.value })
                            }
                          >
                            <option value="">Unassigned</option>
                            {availableRoomsForCreate.map((r) => (
                              <option key={r.id} value={r.id}>
                                Block {r.block} — {r.room_number} ({r.available_beds} bed(s) free)
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className={editingStudent ? 'col-md-4' : 'col-md-3'}>
                        <label className="form-label fw-medium">Status *</label>
                        <select
                          className="form-select"
                          value={form.status}
                          onChange={(e) => setForm({ ...form, status: e.target.value })}
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setShowModal(false)}
                      disabled={submitting}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      {submitting && <span className="spinner-border spinner-border-sm me-2" />}
                      {editingStudent ? 'Save Changes' : 'Register Student'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Room Assignment / Transfer Modal */}
      {roomModalStudent && (
        <>
          <div className="modal-backdrop fade show" />
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    Room Allocation — {roomModalStudent.name}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setRoomModalStudent(null)}
                  />
                </div>
                <form onSubmit={handleRoomAllocationSave}>
                  <div className="modal-body">
                    <p className="small text-muted mb-3">
                      Current Room:{' '}
                      <strong>
                        {roomModalStudent.room_number
                          ? `Block ${roomModalStudent.room_block} — ${roomModalStudent.room_number}`
                          : 'Unassigned'}
                      </strong>
                    </p>
                    <div className="mb-3">
                      <label className="form-label fw-medium">Select Room</label>
                      <select
                        className="form-select"
                        value={targetRoomId}
                        onChange={(e) => setTargetRoomId(e.target.value)}
                      >
                        <option value="">-- Unassign from Room --</option>
                        {rooms
                          .filter(
                            (r) =>
                              r.id === roomModalStudent.current_room_id ||
                              (r.status === 'AVAILABLE' && r.available_beds > 0)
                          )
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              Block {r.block} — {r.room_number} ({r.available_beds} bed(s) free)
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label fw-medium">Remarks (Optional)</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Allocation or transfer note"
                        value={roomRemarks}
                        onChange={(e) => setRoomRemarks(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setRoomModalStudent(null)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      Update Allocation
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
      )}

      <ConfirmModal
        show={Boolean(deleteTarget)}
        title="Delete Student Record?"
        message={`Are you sure you want to delete ${deleteTarget?.name} (${deleteTarget?.register_number})? Students with historical attendance or room allocations cannot be deleted—deactivate them instead.`}
        confirmLabel="Delete Student"
        loading={submitting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
