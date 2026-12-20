import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { forgotPassword, resetPassword } from '../services/authService';
import { getApiErrorMessage } from '../services/api';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devTokenNotice, setDevTokenNotice] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      showToast('Welcome back, Warden.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setError('');
    setDevTokenNotice('');
    setSubmitting(true);
    try {
      const res = await forgotPassword(email.trim());
      showToast(res.message);
      if (res.devResetToken) {
        setDevTokenNotice(res.devResetToken);
        setResetToken(res.devResetToken);
      }
      setMode('reset');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await resetPassword({ token: resetToken.trim(), newPassword });
      showToast(res.message);
      setPassword('');
      setNewPassword('');
      setResetToken('');
      setDevTokenNotice('');
      setMode('login');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-backdrop d-flex align-items-center justify-content-center p-3">
      <div className="card border-0 shadow-lg" style={{ maxWidth: 440, width: '100%' }}>
        <div className="card-body p-4 p-sm-5">
          <div className="text-center mb-4">
            <div className="d-inline-flex align-items-center justify-content-center bg-primary bg-opacity-10 text-primary rounded-circle mb-3" style={{ width: 64, height: 64 }}>
              <i className="bi bi-building-check fs-2" />
            </div>
            <h4 className="fw-bold text-dark mb-1">Hostel Attendance System</h4>
            <p className="text-muted small mb-0">
              {mode === 'login' && 'Warden Portal — Authorized Access Only'}
              {mode === 'forgot' && 'Request Password Reset'}
              {mode === 'reset' && 'Set New Warden Password'}
            </p>
          </div>

          {error && <div className="alert alert-danger py-2 small">{error}</div>}
          {devTokenNotice && (
            <div className="alert alert-info py-2 small">
              <strong>Development Reset Token:</strong> <code>{devTokenNotice}</code>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin}>
              <div className="mb-3">
                <label className="form-label fw-medium">Warden Email</label>
                <div className="input-group">
                  <span className="input-group-text bg-white">
                    <i className="bi bi-envelope text-muted" />
                  </span>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="Warden email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label fw-medium">Password</label>
                <div className="input-group">
                  <span className="input-group-text bg-white">
                    <i className="bi bi-lock text-muted" />
                  </span>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="Enter your password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>

              <div className="d-flex justify-content-end mb-3">
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-decoration-none"
                  onClick={() => {
                    setError('');
                    setMode('forgot');
                  }}
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                className="btn btn-primary w-100 py-2 fw-semibold"
                disabled={submitting}
              >
                {submitting && <span className="spinner-border spinner-border-sm me-2" />}
                Sign In as Warden
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot}>
              <div className="mb-3">
                <label className="form-label fw-medium">Registered Warden Email</label>
                <input
                  type="email"
                  className="form-control"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary w-100 py-2 fw-semibold mb-2"
                disabled={submitting}
              >
                {submitting && <span className="spinner-border spinner-border-sm me-2" />}
                Generate Reset Token
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary w-100"
                onClick={() => {
                  setError('');
                  setMode('login');
                }}
              >
                Back to Login
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset}>
              <div className="mb-3">
                <label className="form-label fw-medium">Reset Token</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-medium">New Strong Password</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <div className="form-text">
                  Minimum 8 characters with uppercase, lowercase, and a digit.
                </div>
              </div>
              <button
                type="submit"
                className="btn btn-primary w-100 py-2 fw-semibold mb-2"
                disabled={submitting}
              >
                {submitting && <span className="spinner-border spinner-border-sm me-2" />}
                Reset Password
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary w-100"
                onClick={() => {
                  setError('');
                  setMode('login');
                }}
              >
                Back to Login
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
