import api from './api';

export async function fetchRooms(params = {}) {
  const res = await api.get('/rooms', { params });
  return res.data;
}

export async function fetchRoomDetails(id) {
  const res = await api.get(`/rooms/${id}`);
  return res.data;
}

export async function createRoom(payload) {
  const res = await api.post('/rooms', payload);
  return res.data;
}

export async function updateRoom(id, payload) {
  const res = await api.put(`/rooms/${id}`, payload);
  return res.data;
}

export async function deleteRoom(id) {
  const res = await api.delete(`/rooms/${id}`);
  return res.data;
}

export async function assignStudentToRoom(roomId, payload) {
  const res = await api.post(`/rooms/${roomId}/assign`, payload);
  return res.data;
}

export async function transferStudentRoom(payload) {
  const res = await api.post('/rooms/transfer', payload);
  return res.data;
}

export async function unassignStudentFromRoom(studentId) {
  const res = await api.post('/rooms/unassign', { student_id: studentId });
  return res.data;
}
