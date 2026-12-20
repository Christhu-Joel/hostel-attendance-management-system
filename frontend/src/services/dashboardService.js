import api from './api';

export async function fetchDashboard(date = '') {
  const params = date ? { date } : {};
  const res = await api.get('/dashboard', { params });
  return res.data.data;
}
