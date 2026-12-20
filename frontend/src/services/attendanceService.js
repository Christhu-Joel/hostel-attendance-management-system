import api from './api';

export async function fetchDailySheet(params = {}) {
  const res = await api.get('/attendance/sheet', { params });
  return res.data;
}

export async function markDailyAttendance(payload) {
  const res = await api.post('/attendance/mark', payload);
  return res.data;
}

export async function fetchAttendanceHistory(params = {}) {
  const res = await api.get('/attendance/history', { params });
  return res.data.records;
}

export async function editAttendanceRecord(id, payload) {
  const res = await api.put(`/attendance/${id}`, payload);
  return res.data;
}

export async function fetchAttendanceAuditLogs(id) {
  const res = await api.get(`/attendance/${id}/audit-logs`);
  return res.data;
}
