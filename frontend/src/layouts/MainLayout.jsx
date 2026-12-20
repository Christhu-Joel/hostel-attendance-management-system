import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchActiveAcademicYear } from '../services/academicYearService';
import ChangePasswordModal from '../components/ChangePasswordModal';

const SIDEBAR_MODULES = [
  { to: '/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
  { to: '/students', label: 'Students', icon: 'bi-people' },
  { to: '/rooms', label: 'Rooms', icon: 'bi-door-open' },
  { to: '/attendance', label: 'Attendance', icon: 'bi-calendar2-check' },
  { to: '/reports', label: 'Reports', icon: 'bi-file-earmark-bar-graph' },
  { to: '/academic-years', label: 'Academic Years', icon: 'bi-calendar-range' }
];

export default function MainLayout() {
  const { warden, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeYear, setActiveYear] = useState(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchActiveAcademicYear()
      .then((year) => {
        if (mounted) setActiveYear(year);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderNavLinks = (onNavigate) => (
    <nav className="nav flex-column sidebar-nav px-3 py-3 flex-grow-1">
      {SIDEBAR_MODULES.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
        >
          <i className={`bi ${item.icon}`} />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar sidebar-desktop no-print">
        <div className="sidebar-brand">
          <div className="d-flex align-items-center gap-2 text-white">
            <i className="bi bi-building-check fs-4 text-info" />
            <div>
              <div className="fw-bold lh-sm">Hostel Warden</div>
              <small className="text-white-50">Attendance System</small>
            </div>
          </div>
        </div>
        {renderNavLinks(undefined)}
        <div className="p-3 border-top border-white border-opacity-10 small text-white-50">
          <div>Role: <strong className="text-white">WARDEN</strong></div>
          <div className="text-truncate">{warden?.email}</div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="d-lg-none no-print">
          <div
            className="modal-backdrop fade show"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className="sidebar position-fixed top-0 start-0"
            style={{ zIndex: 1055 }}
          >
            <div className="sidebar-brand d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-2 text-white">
                <i className="bi bi-building-check fs-4 text-info" />
                <span className="fw-bold">Hostel Warden</span>
              </div>
              <button
                type="button"
                className="btn-close btn-close-white"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              />
            </div>
            {renderNavLinks(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="main-content-wrapper">
        <header className="top-navbar px-3 px-lg-4 py-2 d-flex align-items-center justify-content-between no-print">
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-lg-none"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <i className="bi bi-list fs-5" />
            </button>
            <span className="badge text-bg-light border text-dark px-2 py-1">
              <i className="bi bi-calendar-event me-1 text-primary" />
              Active Year: {activeYear ? activeYear.name : 'Not Set'}
            </span>
          </div>

          <div className="d-flex align-items-center gap-2">
            <div className="d-none d-sm-block text-end me-2">
              <div className="small fw-semibold text-dark lh-1">{warden?.name}</div>
              <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                Hostel Warden
              </span>
            </div>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setShowPasswordModal(true)}
              title="Change Password"
            >
              <i className="bi bi-key me-1" />
              <span className="d-none d-md-inline">Password</span>
            </button>
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={handleLogout}
            >
              <i className="bi bi-box-arrow-right me-1" />
              Logout
            </button>
          </div>
        </header>

        <main className="p-3 p-lg-4 flex-grow-1">
          <Outlet />
        </main>
      </div>

      <ChangePasswordModal
        show={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
      />
    </div>
  );
}
