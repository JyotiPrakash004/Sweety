const API_BASE = import.meta.env.VITE_API_URL || '';

function getToken() {
  return localStorage.getItem('sweety_token');
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const error = new Error(data?.error || 'Request failed.');
    error.status = res.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  register: (body) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/api/auth/me'),
  listReadings: (params = {}) => {
    const search = new URLSearchParams();
    if (params.date) search.set('date', params.date);
    if (params.page) search.set('page', String(params.page));
    if (params.limit) search.set('limit', String(params.limit));
    const qs = search.toString();
    return request(`/api/readings${qs ? `?${qs}` : ''}`);
  },
  createReading: (body) =>
    request('/api/readings', { method: 'POST', body: JSON.stringify(body) }),
  updateReading: (id, body) =>
    request(`/api/readings/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteReading: (id) =>
    request(`/api/readings/${id}`, { method: 'DELETE' }),
  getReport: (type, date, patientId) => {
    const search = new URLSearchParams({ type, date });
    if (patientId) search.set('patientId', String(patientId));
    return request(`/api/reports?${search.toString()}`);
  },
  listPatients: () => request('/api/doctor/patients'),
  assignPatient: (email) =>
    request('/api/doctor/patients', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  unassignPatient: (patientId) =>
    request(`/api/doctor/patients/${patientId}`, { method: 'DELETE' }),
};
