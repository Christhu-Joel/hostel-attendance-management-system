import React, { useEffect, useState } from 'react';
import {
  fetchRooms,
  fetchRoomDetails,
  createRoom,
  updateRoom,
  deleteRoom,
  assignStudentToRoom,
  transferStudentRoom,
  unassignStudentFromRoom
} from '../services/roomService';
import { fetchStudents } from '../services/studentService';
import { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import StatCard from '../components/StatCard';

const EMPTY_ROOM_FORM = {
  room_number: '',
  block: '',
  floor: '',
  room_type: 'DOUBLE',
  total_capacity: 2,
  status: 'AVAILABLE'
};

export default function RoomsPage() {
  const { showToast } = useToast();
  const [rooms, setRooms] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [blockFilter, setBlockFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  // Room detail & allocation modal
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [unassignedStudents, setUnassignedStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [allocRemarks, setAllocRemarks] = useState('');
  const [transferTarget, setTransferTarget] = useState(null); // { student, targetRoomId, remarks }

  const loadRooms = async () => {
    setLoading(true);
    try {
      const data = await fetchRooms({
        search: debouncedSearch,
        block: blockFilter,
        status: statusFilter,
        availability: availabilityFilter
      });
      setRooms(data.rooms);
      setBlocks(data.blocks);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRooms();
  }, [debouncedSearch, blockFilter, statusFilter, availabilityFilter]);

  const openCreateModal = () => {
    setEditingRoom(null);
    setRoomForm(EMPTY_ROOM_FORM);
    setFormError('');
    setShowRoomModal(true);
  };

  const openEditModal = (room) => {
    setEditingRoom(room);
    setRoomForm({
      room_number: room.room_number,
      block: room.block,
      floor: room.floor,
      room_type: room.room_type,
      total_capacity: room.total_capacity,
      status: room.status
    });
    setFormError('');
    setShowRoomModal(true);
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editingRoom) {
        await updateRoom(editingRoom.id, roomForm);
        showToast('Room updated successfully.');
      } else {
        await createRoom(roomForm);
        showToast('Room created successfully.');
      }
      setShowRoomModal(false);
      await loadRooms();
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await deleteRoom(deleteTarget.id);
      showToast('Room deleted successfully.');
      setDeleteTarget(null);
      await loadRooms();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const openRoomDetails = async (roomId) => {
    setDetailLoading(true);
    setDetailData({ room: { id: roomId }, students: [], allocations: [] });
    try {
      const [details, activeStudents] = await Promise.all([
        fetchRoomDetails(roomId),
        fetchStudents({ status: 'ACTIVE', roomId: 'UNASSIGNED' })
      ]);
      setDetailData(details);
      setUnassignedStudents(activeStudents);
      setSelectedStudentId('');
      setAllocRemarks('');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
      setDetailData(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAssignStudent = async (e) => {
    e.preventDefault();
    if (!selectedStudentId || !detailData?.room?.id) return;
    setSubmitting(true);
    try {
      await assignStudentToRoom(detailData.room.id, {
        student_id: Number(selectedStudentId),
        remarks: allocRemarks
      });
      showToast('Student assigned to room.');
      await Promise.all([openRoomDetails(detailData.room.id), loadRooms()]);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnassignStudent = async (studentId) => {
    setSubmitting(true);
    try {
      await unassignStudentFromRoom(studentId);
      showToast('Student unassigned from room.');
      await Promise.all([openRoomDetails(detailData.room.id), loadRooms()]);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransferStudent = async (e) => {
    e.preventDefault();
    if (!transferTarget?.targetRoomId) return;
    setSubmitting(true);
    try {
      await transferStudentRoom({
        student_id: transferTarget.student.id,
        target_room_id: Number(transferTarget.targetRoomId),
        remarks: transferTarget.remarks
      });
      showToast('Student transferred successfully.');
      const currentRoomId = detailData?.room?.id;
      setTransferTarget(null);
      await Promise.all([
        currentRoomId ? openRoomDetails(currentRoomId) : Promise.resolve(),
        loadRooms()
      ]);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const totalCapacity = rooms.reduce((sum, r) => sum + Number(r.total_capacity || 0), 0);
  const totalOccupied = rooms.reduce((sum, r) => sum + Number(r.current_occupancy || 0), 0);
  const totalAvailableBeds = rooms.reduce((sum, r) => sum + Number(r.available_beds || 0), 0);
  const occupiedCount = rooms.filter((r) => r.current_occupancy > 0).length;

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Room Management</h3>
          <p className="text-muted small mb-0">
            Manage hostel rooms, capacities, bed availability, and student allocations.
          </p>
        </div>
        <button className="btn btn-primary" onClick={openCreateModal}>
          <i className="bi bi-plus-lg me-1" />
          Add Room
        </button>
      </div>

      {/* Summary Cards */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard title="Rooms Listed" value={rooms.length} subtitle={`Occupied: ${occupiedCount}`} icon="bi-door-closed" color="primary" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard title="Total Capacity" value={totalCapacity} subtitle="Hostel bed capacity" icon="bi-grid-3x3-gap" color="info" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard title="Occupied Beds" value={totalOccupied} subtitle="Currently allocated" icon="bi-person-workspace" color="warning" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard title="Available Beds" value={totalAvailableBeds} subtitle="Open for allocation" icon="bi-check-circle" color="success" />
        </div>
      </div>

      {/* Filters */}
      <div className="card card-clean bg-white mb-4">
        <div className="card-body">
          <div className="row g-2">
            <div className="col-md-4">
              <input
                type="text"
                className="form-control"
                placeholder="Search room number, block, or floor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <select
                className="form-select"
                value={blockFilter}
                onChange={(e) => setBlockFilter(e.target.value)}
              >
                <option value="">All Blocks</option>
                {blocks.map((b) => (
                  <option key={b} value={b}>
                    Block {b}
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
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="FULL">FULL</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
              </select>
            </div>
            <div className="col-md-3">
              <select
                className="form-select"
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
              >
                <option value="">All Occupancy</option>
                <option value="AVAILABLE_BEDS">Has Available Beds</option>
                <option value="OCCUPIED">Occupied Rooms</option>
                <option value="EMPTY">Empty Rooms</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card card-clean bg-white">
        <div className="card-body p-0">
          {loading ? (
            <LoadingSpinner label="Loading hostel rooms..." />
          ) : rooms.length === 0 ? (
            <EmptyState
              icon="bi-door-open"
              title="No rooms match your filters"
              subtitle="Add a new room or adjust your filter criteria."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Block / Room</th>
                    <th>Floor</th>
                    <th>Type</th>
                    <th>Capacity</th>
                    <th>Occupied</th>
                    <th>Available Beds</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((r) => (
                    <tr key={r.id}>
                      <td className="fw-semibold">
                        Block {r.block} — {r.room_number}
                      </td>
                      <td>{r.floor}</td>
                      <td>{r.room_type}</td>
                      <td>{r.total_capacity}</td>
                      <td>{r.current_occupancy}</td>
                      <td>
                        <span
                          className={`fw-semibold ${
                            r.available_beds > 0 ? 'text-success' : 'text-muted'
                          }`}
                        >
                          {r.available_beds}
                        </span>
                      </td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="text-end">
                        <div className="btn-group btn-group-sm">
                          <button
                            className="btn btn-outline-info"
                            onClick={() => openRoomDetails(r.id)}
                            title="View Occupancy & Allocate Students"
                          >
                            <i className="bi bi-people me-1" />
                            Manage
                          </button>
                          <button
                            className="btn btn-outline-primary"
                            onClick={() => openEditModal(r)}
                            title="Edit Room"
                          >
                            <i className="bi bi-pencil" />
                          </button>
                          <button
                            className="btn btn-outline-danger"
                            onClick={() => setDeleteTarget(r)}
                            title="Delete Room"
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

      {/* Add/Edit Room Modal */}
      {showRoomModal && (
        <>
          <div className="modal-backdrop fade show" />
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    {editingRoom ? 'Edit Room Details' : 'Add New Room'}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setShowRoomModal(false)}
                    disabled={submitting}
                  />
                </div>
                <form onSubmit={handleSaveRoom}>
                  <div className="modal-body">
                    {formError && <div className="alert alert-danger py-2 small">{formError}</div>}
                    <div className="row g-3">
                      <div className="col-sm-6">
                        <label className="form-label fw-medium">Block *</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g., A"
                          required
                          value={roomForm.block}
                          onChange={(e) => setRoomForm({ ...roomForm, block: e.target.value })}
                        />
                      </div>
                      <div className="col-sm-6">
                        <label className="form-label fw-medium">Room Number *</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g., 101"
                          required
                          value={roomForm.room_number}
                          onChange={(e) =>
                            setRoomForm({ ...roomForm, room_number: e.target.value })
                          }
                        />
                      </div>
                      <div className="col-sm-6">
                        <label className="form-label fw-medium">Floor *</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g., Ground / 1st"
                          required
                          value={roomForm.floor}
                          onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
                        />
                      </div>
                      <div className="col-sm-6">
                        <label className="form-label fw-medium">Room Type *</label>
                        <select
                          className="form-select"
                          value={roomForm.room_type}
                          onChange={(e) => setRoomForm({ ...roomForm, room_type: e.target.value })}
                        >
                          <option value="SINGLE">SINGLE</option>
                          <option value="DOUBLE">DOUBLE</option>
                          <option value="TRIPLE">TRIPLE</option>
                          <option value="DORMITORY">DORMITORY</option>
                          <option value="OTHER">OTHER</option>
                        </select>
                      </div>
                      <div className="col-sm-6">
                        <label className="form-label fw-medium">Total Capacity *</label>
                        <input
                          type="number"
                          min={editingRoom ? Math.max(1, editingRoom.current_occupancy) : 1}
                          className="form-control"
                          required
                          value={roomForm.total_capacity}
                          onChange={(e) =>
                            setRoomForm({ ...roomForm, total_capacity: Number(e.target.value) })
                          }
                        />
                      </div>
                      <div className="col-sm-6">
                        <label className="form-label fw-medium">Status</label>
                        <select
                          className="form-select"
                          value={roomForm.status}
                          onChange={(e) => setRoomForm({ ...roomForm, status: e.target.value })}
                        >
                          <option value="AVAILABLE">AVAILABLE</option>
                          <option value="MAINTENANCE">MAINTENANCE</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setShowRoomModal(false)}
                      disabled={submitting}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      {submitting && <span className="spinner-border spinner-border-sm me-2" />}
                      {editingRoom ? 'Update Room' : 'Create Room'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Room Details & Student Allocation Modal */}
      {detailData && (
        <>
          <div className="modal-backdrop fade show" />
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    Room Details — Block {detailData.room.block} / {detailData.room.room_number}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setDetailData(null)}
                  />
                </div>
                <div className="modal-body">
                  {detailLoading ? (
                    <LoadingSpinner label="Loading room occupants..." />
                  ) : (
                    <>
                      <div className="d-flex flex-wrap gap-3 mb-3 p-3 bg-light rounded">
                        <div>
                          <small className="text-muted d-block">Floor</small>
                          <strong>{detailData.room.floor}</strong>
                        </div>
                        <div>
                          <small className="text-muted d-block">Type</small>
                          <strong>{detailData.room.room_type}</strong>
                        </div>
                        <div>
                          <small className="text-muted d-block">Occupancy</small>
                          <strong>
                            {detailData.room.current_occupancy} / {detailData.room.total_capacity}
                          </strong>
                        </div>
                        <div>
                          <small className="text-muted d-block">Available Beds</small>
                          <strong className="text-success">{detailData.room.available_beds}</strong>
                        </div>
                        <div>
                          <small className="text-muted d-block">Status</small>
                          <StatusBadge status={detailData.room.status} />
                        </div>
                      </div>

                      {detailData.room.status === 'AVAILABLE' &&
                        detailData.room.available_beds > 0 && (
                          <form onSubmit={handleAssignStudent} className="border rounded p-3 mb-4">
                            <h6 className="fw-semibold mb-2">Assign Unassigned Active Student</h6>
                            <div className="row g-2 align-items-end">
                              <div className="col-md-5">
                                <label className="form-label small mb-1">Student</label>
                                <select
                                  className="form-select form-select-sm"
                                  required
                                  value={selectedStudentId}
                                  onChange={(e) => setSelectedStudentId(e.target.value)}
                                >
                                  <option value="">Select unassigned active student...</option>
                                  {unassignedStudents.map((st) => (
                                    <option key={st.id} value={st.id}>
                                      {st.register_number} — {st.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-md-5">
                                <label className="form-label small mb-1">Remarks (optional)</label>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="e.g., Bed #1"
                                  value={allocRemarks}
                                  onChange={(e) => setAllocRemarks(e.target.value)}
                                />
                              </div>
                              <div className="col-md-2">
                                <button
                                  type="submit"
                                  className="btn btn-sm btn-success w-100"
                                  disabled={submitting}
                                >
                                  Assign
                                </button>
                              </div>
                            </div>
                          </form>
                        )}

                      <h6 className="fw-semibold mb-2">Currently Assigned Students</h6>
                      {detailData.students.length === 0 ? (
                        <EmptyState
                          icon="bi-person-x"
                          title="No students currently assigned"
                          subtitle="Use the assignment form above to allocate students to this room."
                        />
                      ) : (
                        <div className="table-responsive mb-3">
                          <table className="table table-sm table-bordered mb-0">
                            <thead className="table-light">
                              <tr>
                                <th>Reg. No</th>
                                <th>Name</th>
                                <th>Department</th>
                                <th>Phone</th>
                                <th className="text-end">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {detailData.students.map((st) => (
                                <tr key={st.id}>
                                  <td className="fw-medium">{st.register_number}</td>
                                  <td>{st.name}</td>
                                  <td>{st.department}</td>
                                  <td>{st.phone}</td>
                                  <td className="text-end">
                                    <div className="btn-group btn-group-sm">
                                      <button
                                        className="btn btn-outline-primary"
                                        onClick={() =>
                                          setTransferTarget({
                                            student: st,
                                            targetRoomId: '',
                                            remarks: ''
                                          })
                                        }
                                        disabled={submitting}
                                      >
                                        Transfer
                                      </button>
                                      <button
                                        className="btn btn-outline-danger"
                                        onClick={() => handleUnassignStudent(st.id)}
                                        disabled={submitting}
                                      >
                                        Unassign
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setDetailData(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Transfer Modal */}
      {transferTarget && (
        <>
          <div className="modal-backdrop fade show" style={{ zIndex: 1060 }} />
          <div className="modal fade show d-block" tabIndex="-1" style={{ zIndex: 1065 }}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    Transfer {transferTarget.student.name}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setTransferTarget(null)}
                  />
                </div>
                <form onSubmit={handleTransferStudent}>
                  <div className="modal-body">
                    <div className="mb-3">
                      <label className="form-label fw-medium">Target Room *</label>
                      <select
                        className="form-select"
                        required
                        value={transferTarget.targetRoomId}
                        onChange={(e) =>
                          setTransferTarget({ ...transferTarget, targetRoomId: e.target.value })
                        }
                      >
                        <option value="">Select available room...</option>
                        {rooms
                          .filter(
                            (r) =>
                              r.id !== detailData?.room?.id &&
                              r.status === 'AVAILABLE' &&
                              r.available_beds > 0
                          )
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              Block {r.block} — {r.room_number} ({r.available_beds} bed(s) free)
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label fw-medium">Transfer Remarks</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Optional reason for room transfer"
                        value={transferTarget.remarks}
                        onChange={(e) =>
                          setTransferTarget({ ...transferTarget, remarks: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setTransferTarget(null)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      Confirm Transfer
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
        title="Delete Room?"
        message={`Are you sure you want to delete Block ${deleteTarget?.block} — Room ${deleteTarget?.room_number}? Rooms with assigned students or historical records cannot be deleted.`}
        confirmLabel="Delete Room"
        loading={submitting}
        onConfirm={handleDeleteRoom}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
