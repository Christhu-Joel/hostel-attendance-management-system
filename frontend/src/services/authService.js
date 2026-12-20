import api from './api';

export async function forgotPassword(email) {
  const res = await api.post('/auth/forgot-password', { email });
  return res.data;
}

export async function resetPassword({ token, newPassword }) {
  const res = await api.post('/auth/reset-password', { token, newPassword });
  return res.data;
}

export async function changePassword({ currentPassword, newPassword }) {
  const res = await api.post('/auth/change-password', { currentPassword, newPassword });
  return res.data;
}
