import api from './api';

export async function fetchStudents(params = {}) {
  const res = await api.get('/students', { params });
  return res.data.students;
}

export async function fetchStudentProfile(id) {
  const res = await api.get(`/students/${id}`);
  return res.data;
}

export async function createStudent(payload) {
  const res = await api.post('/students', payload);
  return res.data;
}

export async function updateStudent(id, payload) {
  const res = await api.put(`/students/${id}`, payload);
  return res.data;
}

export async function toggleStudentStatus(id, status) {
  const res = await api.patch(`/students/${id}/status`, { status });
  return res.data;
}

export async function updateStudentRoom(id, payload) {
  const res = await api.post(`/students/${id}/room`, payload);
  return res.data;
}

export async function deleteStudent(id) {
  const res = await api.delete(`/students/${id}`);
  return res.data;
}
