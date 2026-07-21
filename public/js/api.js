/**
 * AttendX API Client
 * Central API helper with JWT auth management.
 */

// ===== CONFIG =====
 const API_BASE = "https://attendance-app-backend-1.onrender.com/api";

// ===== AUTH STORAGE =====
function getToken()   { return localStorage.getItem('attendx_token'); }
function getUser()    { const u = localStorage.getItem('attendx_user'); return u ? JSON.parse(u) : null; }
function setAuth(token, user) {
  localStorage.setItem('attendx_token', token);
  localStorage.setItem('attendx_user', JSON.stringify(user));
}
function clearAuth()  { localStorage.removeItem('attendx_token'); localStorage.removeItem('attendx_user'); }
function isAuthenticated() { return !!getToken(); }

function getHomePage() {
  const user = getUser();
  if (user && user.role === 'admin') return 'admin.html';
  return 'dashboard.html';
}

function redirectToDefaultPage() {
  window.location.href = getHomePage();
}

function requireAuth() {
  if (!isAuthenticated()) { window.location.href = 'login.html'; return false; }
  return true;
}

function getAttendanceDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function requireAdmin() {
  const user = getUser();
  if (!user || user.role !== 'admin') { redirectToDefaultPage(); return false; }
  return true;
}

function logout() {
  clearAuth();
  window.location.href = 'login.html';
}

// ===== CORE FETCH =====
async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });

    if (res.status === 401) {
      clearAuth();
      window.location.href = 'login.html';
      return;
    }

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
    return data;
  } catch (err) {
    if (err.name === 'TypeError') throw new Error('Cannot connect to server. Make sure the backend is running.');
    throw err;
  }
}

// ===== API METHODS =====
const api = {
  // --- Auth ---
  login: (employeeId, password) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ employeeId, password }) }),

  getMe: () => apiRequest('/auth/me'),

  // --- Attendance ---
  scanAttendance: (qrPayload, latitude, longitude, attendanceDate = getAttendanceDate()) =>
    apiRequest('/attendance/scan', {
      method: 'POST',
      body: JSON.stringify({ qrPayload, latitude, longitude, attendanceDate })
    }),

  getTodayAttendance: (attendanceDate = getAttendanceDate()) =>
    apiRequest(`/attendance/today${attendanceDate ? '?date=' + encodeURIComponent(attendanceDate) : ''}`),

  getHistory: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/attendance/history${qs ? '?' + qs : ''}`);
  },

  // --- Employee ---
  getProfile: () => apiRequest('/employee/profile'),

  updateProfile: (data) =>
    apiRequest('/employee/profile', { method: 'PUT', body: JSON.stringify(data) }),

  // --- Admin: Employees ---
  getEmployees: () => apiRequest('/admin/employees'),

  createEmployee: (data) =>
    apiRequest('/admin/employees', { method: 'POST', body: JSON.stringify(data) }),

  updateEmployee: (id, data) =>
    apiRequest(`/admin/employees/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  deleteEmployee: (id) =>
    apiRequest(`/admin/employees/${id}`, { method: 'DELETE' }),

  getEmployeeHistory: (id, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/admin/employees/${id}/history${qs ? '?' + qs : ''}`);
  },

  // --- Admin: Offices ---
  getOffices: () => apiRequest('/admin/offices'),

  createOffice: (data) =>
    apiRequest('/admin/offices', { method: 'POST', body: JSON.stringify(data) }),

  updateOffice: (id, data) =>
    apiRequest(`/admin/offices/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  deleteOffice: (id) =>
    apiRequest(`/admin/offices/${id}`, { method: 'DELETE' }),

  getOfficeQR: (id) => apiRequest(`/admin/offices/${id}/qr`),

  regenerateQR: (id) =>
    apiRequest(`/admin/offices/${id}/regenerate-qr`, { method: 'POST' }),

  // --- Admin: Reports ---
  getAdminAttendance: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/admin/attendance${qs ? '?' + qs : ''}`);
  },

  getAdminStats: () => apiRequest('/admin/stats'),
};
