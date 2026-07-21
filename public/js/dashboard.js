/**
 * AttendX Dashboard Script
 * Orchestrates the live clock, attendance display, and QR scan flow.
 */

// ===== AUTH GUARD =====
if (!requireAuth()) { throw new Error('Not authenticated'); }

const user = getUser();
if (user?.role === 'admin') {
  window.location.href = 'admin.html';
}

// ===== USER SETUP =====
if (user) {
  const initials = user.name
    ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';
  document.getElementById('user-avatar').textContent    = initials;
  document.getElementById('profile-avatar').textContent = initials;
  document.getElementById('employee-name').textContent  = user.name || 'Employee';
  document.getElementById('employee-id-display').textContent = user.employeeId || '';
  document.getElementById('employee-dept-badge').textContent = user.department || 'Staff';

  if (user.role === 'admin') {
    document.getElementById('nav-admin').classList.remove('hidden');
  }
}

// ===== LIVE CLOCK =====
function updateClock() {
  const now = new Date();
  document.getElementById('current-time').textContent = now.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
  document.getElementById('current-date').textContent = now.toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
}
updateClock();
setInterval(updateClock, 1000);

// ===== TOAST =====
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const icons = {
    success: 'fa-check-circle',
    error:   'fa-times-circle',
    warning: 'fa-exclamation-circle',
    info:    'fa-info-circle',
  };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i><span class="toast-text">${message}</span>`;
  container.appendChild(toast);
  toast.addEventListener('click', () => removeToast(toast));
  setTimeout(() => removeToast(toast), 5000);
}

function removeToast(toast) {
  toast.classList.add('removing');
  setTimeout(() => toast.remove(), 300);
}

// ===== HELPERS =====
function parseDateValue(value) {
  if (!value) return null;
  if (value instanceof Date) return value;

  const raw = String(value).trim();
  if (!raw) return null;

  const normalized = raw.replace(' ', 'T');
  const parsed = new Date(normalized);
  if (!Number.isNaN(parsed.getTime())) return parsed;

  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function fmtTime(dt) {
  const parsed = parseDateValue(dt);
  if (!parsed) return '—';
  return parsed.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function fmtDateLabel(dt) {
  const parsed = parseDateValue(dt);
  if (!parsed) return '—';
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtDuration(mins) {
  if (!mins) return '—';
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

// ===== ATTENDANCE UI =====
async function loadTodayAttendance() {
  try {
    const { attendance } = await api.getTodayAttendance(getAttendanceDate());
    renderAttendanceUI(attendance);
  } catch (err) {
    console.warn('Attendance load failed:', err.message);
  }
}

function renderAttendanceUI(attendance) {
  const statusEl   = document.getElementById('status-indicator');
  const statusText = document.getElementById('status-text');
  const checkInEl  = document.getElementById('today-checkin');
  const checkOutEl = document.getElementById('today-checkout');
  const durationEl = document.getElementById('today-duration');
  const scanHint   = document.getElementById('scan-hint');
  const activityEl = document.getElementById('activity-list');

  // Defaults
  checkInEl.textContent  = '—';
  checkOutEl.textContent = '—';
  durationEl.textContent = '—';

  if (!attendance) {
    statusEl.className = 'status-indicator status-neutral';
    statusText.textContent = 'Not Checked In';
    scanHint.textContent = 'Tap to check in';
    activityEl.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-calendar-alt"></i>
        <h3>No activity yet</h3>
        <p>Scan the QR code to check in</p>
      </div>`;
    return;
  }

  if (attendance.check_in) {
    checkInEl.textContent = fmtTime(attendance.check_in);
    statusEl.className = 'status-indicator status-in';
    statusText.textContent = attendance.status === 'late' ? 'Checked In (Late)' : 'Checked In';
    scanHint.textContent = 'Tap to check out';
  }

  if (attendance.check_out) {
    checkOutEl.textContent = fmtTime(attendance.check_out);
    durationEl.textContent = fmtDuration(attendance.duration_minutes);
    statusEl.className = 'status-indicator status-out';
    statusText.textContent = 'Checked Out';
    scanHint.textContent = 'Attendance complete for today';
  }

  // Activity list
  activityEl.innerHTML = '';

  if (attendance.check_in) {
    activityEl.innerHTML += `
      <div class="activity-item fade-in">
        <div class="activity-icon in"><i class="fas fa-sign-in-alt"></i></div>
        <div class="activity-info">
          <div class="activity-title">Checked In</div>
          <div class="activity-time">${fmtTime(attendance.check_in)}${attendance.office_name ? ' · ' + attendance.office_name : ''}</div>
        </div>
        <span class="badge badge-${attendance.status === 'late' ? 'late' : 'present'}">${attendance.status === 'late' ? 'Late' : 'On Time'}</span>
      </div>`;
  }

  if (attendance.check_out) {
    activityEl.innerHTML += `
      <div class="activity-item fade-in">
        <div class="activity-icon out"><i class="fas fa-sign-out-alt"></i></div>
        <div class="activity-info">
          <div class="activity-title">Checked Out</div>
          <div class="activity-time">${fmtTime(attendance.check_out)}</div>
        </div>
        <div class="activity-duration">${fmtDuration(attendance.duration_minutes)}</div>
      </div>`;
  }

  if (!attendance.check_in) {
    activityEl.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-calendar-alt"></i>
        <h3>No activity yet</h3>
        <p>Scan the QR code to check in</p>
      </div>`;
  }
}

// ===== SCANNER MODAL =====
const scanBtn      = document.getElementById('scan-qr-btn');
const scannerModal = document.getElementById('scanner-modal');
const closeBtn     = document.getElementById('close-scanner');
const scanStatus   = document.getElementById('scan-status');
const photoInput   = document.getElementById('photo-input');

scanBtn.addEventListener('click', openScannerModal);
closeBtn.addEventListener('click', closeScannerModal);
photoInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  scanStatus.innerHTML = `
    <div class="flex items-center gap-3 justify-center" style="padding:12px;">
      <div class="spinner" style="border-top-color:var(--primary);width:22px;height:22px;border-width:2px;"></div>
      <span class="text-sm">Reading QR from photo...</span>
    </div>`;

  try {
    await scanImageFile(file, handleQRResult);
  } catch (err) {
    scanStatus.innerHTML = `
      <div class="card" style="background:rgba(255,71,87,0.1);border-color:rgba(255,71,87,0.3);text-align:center;padding:16px;">
        <i class="fas fa-times-circle text-danger" style="font-size:24px;margin-bottom:8px;display:block;"></i>
        <p class="text-sm text-danger fw-600">${err.message}</p>
      </div>`;
  } finally {
    e.target.value = '';
  }
});

// Close on backdrop click
scannerModal.addEventListener('click', (e) => {
  if (e.target === scannerModal) closeScannerModal();
});

async function openScannerModal() {
  scanStatus.innerHTML = `
    <div class="card" style="background:rgba(109,106,248,0.08);border-color:rgba(109,106,248,0.25);text-align:center;padding:14px;">
      <i class="fas fa-camera text-info" style="font-size:22px;margin-bottom:6px;display:block;"></i>
      <p class="text-sm fw-600">Starting your webcam…</p>
      <p class="text-xs text-muted" style="margin-top:4px;">Keep the QR code centered and steady.</p>
    </div>`;
  scannerModal.classList.add('active');

  setTimeout(async () => {
    try {
      await startScanner(handleQRResult);
      scanStatus.innerHTML = `
        <div class="card" style="background:rgba(33,200,122,0.08);border-color:rgba(33,200,122,0.25);text-align:center;padding:14px;">
          <i class="fas fa-qrcode text-success" style="font-size:22px;margin-bottom:6px;display:block;"></i>
          <p class="text-sm fw-600">Camera ready</p>
          <p class="text-xs text-muted" style="margin-top:4px;">Point your webcam at the QR code and wait for it to read.</p>
        </div>`;
    } catch (err) {
      scanStatus.innerHTML = `
        <div class="card" style="background:rgba(255,71,87,0.1);border-color:rgba(255,71,87,0.3);text-align:center;padding:16px;">
          <i class="fas fa-exclamation-triangle text-danger" style="font-size:24px;margin-bottom:8px;display:block;"></i>
          <p class="text-sm text-danger fw-600">${err.message}</p>
          <p class="text-xs text-muted" style="margin-top:6px;">You can still use a photo instead.</p>
        </div>`;
    }
  }, 180);
}

async function closeScannerModal() {
  await stopScanner();
  scannerModal.classList.remove('active');
  scanStatus.innerHTML = '';
}

async function handleQRResult(qrText) {
  // Step 1: Getting location
  scanStatus.innerHTML = `
    <div class="flex items-center gap-3 justify-center" style="padding:12px;">
      <div class="spinner" style="border-top-color:var(--primary);width:22px;height:22px;border-width:2px;"></div>
      <span class="text-sm">Getting your location...</span>
    </div>`;

  let location;
  try {
    location = await getLocation();
  } catch (err) {
    scanStatus.innerHTML = `
      <div class="card" style="background:rgba(255,71,87,0.1);border-color:rgba(255,71,87,0.3);text-align:center;padding:16px;">
        <i class="fas fa-map-marker-slash text-danger" style="font-size:24px;margin-bottom:8px;display:block;"></i>
        <p class="text-sm text-danger fw-600">${err.message}</p>
      </div>`;
    // Restart scanner after 3s
    setTimeout(() => retryScanner(), 3500);
    return;
  }

  // Step 2: Submitting
  scanStatus.innerHTML = `
    <div class="flex items-center gap-3 justify-center" style="padding:12px;">
      <div class="spinner" style="border-top-color:var(--accent);width:22px;height:22px;border-width:2px;"></div>
      <span class="text-sm">Submitting attendance...</span>
    </div>`;

  try {
    const result = await api.scanAttendance(
      qrText,
      location.latitude,
      location.longitude,
      getAttendanceDate()
    );
    await closeScannerModal();
    const markedDate = result.attendanceDate || getAttendanceDate();
    showToast(`${result.message || 'Attendance marked!'} • ${fmtDateLabel(markedDate)}`, 'success');
    await loadTodayAttendance();
  } catch (err) {
    scanStatus.innerHTML = `
      <div class="card" style="background:rgba(255,71,87,0.1);border-color:rgba(255,71,87,0.3);text-align:center;padding:16px;">
        <i class="fas fa-times-circle text-danger" style="font-size:24px;margin-bottom:8px;display:block;"></i>
        <p class="text-sm text-danger fw-600">${err.message}</p>
        <p class="text-xs text-muted" style="margin-top:6px;">Retrying in 3s...</p>
      </div>`;
    setTimeout(() => retryScanner(), 3500);
  }
}

async function retryScanner() {
  if (!scannerModal.classList.contains('active')) return;
  scanStatus.innerHTML = '';
  try {
    await startScanner(handleQRResult);
  } catch (err) {
    scanStatus.innerHTML = `<p class="text-sm text-danger text-center">${err.message}</p>`;
  }
}

// ===== INIT =====
loadTodayAttendance();

// Register service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch(() => {});
  });
}
