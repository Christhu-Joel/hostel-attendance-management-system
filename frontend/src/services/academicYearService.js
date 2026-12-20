import api from './api';

export async function fetchAcademicYears() {
  const res = await api.get('/academic-years');
  return res.data.academicYears;
}

export async function fetchActiveAcademicYear() {
  const res = await api.get('/academic-years/active');
  return res.data.academicYear;
}

export async function createAcademicYear(payload) {
  const res = await api.post('/academic-years', payload);
  return res.data;
}

export async function updateAcademicYear(id, payload) {
  const res = await api.put(`/academic-years/${id}`, payload);
  return res.data;
}

export async function activateAcademicYear(id) {
  const res = await api.patch(`/academic-years/${id}/activate`);
  return res.data;
}

export async function archiveAcademicYear(id) {
  const res = await api.patch(`/academic-years/${id}/archive`);
  return res.data;
}
