import React, { useEffect, useState } from 'react';
import {
  fetchAcademicYears,
  createAcademicYear,
  updateAcademicYear,
  activateAcademicYear,
  archiveAcademicYear
} from '../services/academicYearService';
import { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import { formatDateDisplay } from '../utils/exportReport';

const EMPTY_FORM = { name: '', start_date: '', end_date: '', activate: false };

export default function AcademicYearsPage() {
  const { showToast } = useToast();
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingYear, setEditingYear] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'activate' | 'archive', year }

  const loadYears = async () => {
    setLoading(true);
    try {
      const list = await fetchAcademicYears();
      setYears(list);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadYears();
  }, []);

  const openCreateModal = () => {
    setEditingYear(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (yr) => {
    setEditingYear(yr);
    setForm({
      name: yr.name,
      start_date: String(yr.start_date).slice(0, 10),
      end_date: String(yr.end_date).slice(0, 10),
      activate: false
    });
    setFormError('');
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editingYear) {
        await updateAcademicYear(editingYear.id, form);
        showToast('Academic year updated successfully.');
      } else {
        await createAcademicYear(form);
        showToast('Academic year created successfully.');
      }
      setShowModal(false);
      await loadYears();
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmStatus = async () => {
    if (!confirmAction) return;
    setSubmitting(true);
    try {
      if (confirmAction.type === 'activate') {
        const res = await activateAcademicYear(confirmAction.year.id);
        showToast(res.message);
      } else {
        const res = await archiveAcademicYear(confirmAction.year.id);
        showToast(res.message);
      }
      setConfirmAction(null);
      await loadYears();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Academic Year Management</h3>
          <p className="text-muted small mb-0">
            Only one academic year can be active at a time. Archiving preserves all student and attendance history.
          </p>
        </div>
        <button className="btn btn-primary" onClick={openCreateModal}>
          <i className="bi bi-plus-lg me-1" />
          New Academic Year
        </button>
      </div>

      <div className="card card-clean bg-white">
        <div className="card-body p-0">
          {loading ? (
            <LoadingSpinner label="Loading academic years..." />
          ) : years.length === 0 ? (
            <EmptyState
              icon="bi-calendar-range"
              title="No academic years found"
              subtitle="Create your first academic year to begin managing students and attendance."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Academic Year</th>
                    <th>Start Date</th>
                    <th>End Date</th>
                    <th>Status</th>
                    <th>Students Linked</th>
                    <th>Attendance Records</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {years.map((yr) => (
                    <tr key={yr.id}>
                      <td className="fw-semibold">{yr.name}</td>
                      <td>{formatDateDisplay(yr.start_date)}</td>
                      <td>{formatDateDisplay(yr.end_date)}</td>
                      <td>
                        <StatusBadge status={yr.status} />
                      </td>
                      <td>{yr.student_count}</td>
                      <td>{yr.attendance_count}</td>
                      <td className="text-end">
                        <div className="btn-group btn-group-sm">
                          <button
                            className="btn btn-outline-primary"
                            onClick={() => openEditModal(yr)}
                            title="Edit Academic Year"
                          >
                            <i className="bi bi-pencil" />
                          </button>
                          {yr.status !== 'ACTIVE' ? (
                            <button
                              className="btn btn-outline-success"
                              onClick={() => setConfirmAction({ type: 'activate', year: yr })}
                            >
                              Activate
                            </button>
                          ) : (
                            <button
                              className="btn btn-outline-warning"
                              onClick={() => setConfirmAction({ type: 'archive', year: yr })}
                            >
                              Archive
                            </button>
                          )}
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

      {/* Create/Edit Modal */}
      {showModal && (
        <>
          <div className="modal-backdrop fade show" />
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    {editingYear ? 'Edit Academic Year' : 'Create Academic Year'}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setShowModal(false)}
                    disabled={submitting}
                  />
                </div>
                <form onSubmit={handleSave}>
                  <div className="modal-body">
                    {formError && <div className="alert alert-danger py-2 small">{formError}</div>}
                    <div className="mb-3">
                      <label className="form-label fw-medium">Academic Year Name *</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g., 2026-2027"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                      />
                    </div>
                    <div className="row g-3">
                      <div className="col-sm-6">
                        <label className="form-label fw-medium">Start Date *</label>
                        <input
                          type="date"
                          className="form-control"
                          required
                          value={form.start_date}
                          onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                        />
                      </div>
                      <div className="col-sm-6">
                        <label className="form-label fw-medium">End Date *</label>
                        <input
                          type="date"
                          className="form-control"
                          required
                          value={form.end_date}
                          onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                        />
                      </div>
                    </div>
                    {!editingYear && (
                      <div className="form-check mt-3">
                        <input
                          id="activateYearCheck"
                          type="checkbox"
                          className="form-check-input"
                          checked={form.activate}
                          onChange={(e) => setForm({ ...form, activate: e.target.checked })}
                        />
                        <label htmlFor="activateYearCheck" className="form-check-label small">
                          Set as Active Academic Year immediately (archives currently active year)
                        </label>
                      </div>
                    )}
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
                      {editingYear ? 'Save Changes' : 'Create Year'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
      )}

      <ConfirmModal
        show={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'activate'
            ? 'Activate Academic Year?'
            : 'Archive Academic Year?'
        }
        message={
          confirmAction?.type === 'activate'
            ? `Activating "${confirmAction?.year?.name}" will automatically archive the currently active academic year while preserving all records.`
            : `Archiving "${confirmAction?.year?.name}" preserves all linked student and attendance records and blocks new attendance marking unless explicitly overridden.`
        }
        confirmLabel={confirmAction?.type === 'activate' ? 'Activate Year' : 'Archive Year'}
        confirmVariant={confirmAction?.type === 'activate' ? 'success' : 'warning'}
        loading={submitting}
        onConfirm={handleConfirmStatus}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
