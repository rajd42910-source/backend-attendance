/**
 * AttendX Login Script
 * Handles login form submission and password toggle.
 */

// Redirect if already authenticated
if (isAuthenticated()) {
  redirectToDefaultPage();
}

// ===== TOAST =====
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const icons = {
    success: 'fa-check-circle',
    error: 'fa-times-circle',
    warning: 'fa-exclamation-circle',
    info: 'fa-info-circle',
  };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i><span class="toast-text">${message}</span>`;
  container.appendChild(toast);
  toast.addEventListener('click', () => removeToast(toast));
  setTimeout(() => removeToast(toast), 4000);
}

function removeToast(toast) {
  toast.classList.add('removing');
  setTimeout(() => toast.remove(), 300);
}

// ===== PASSWORD TOGGLE =====
const togglePassword = document.getElementById('toggle-password');
const passwordInput = document.getElementById('password');

togglePassword.addEventListener('click', togglePW);
togglePassword.addEventListener('keypress', e => { if (e.key === 'Enter') togglePW(); });

function togglePW() {
  const show = passwordInput.type === 'password';
  passwordInput.type = show ? 'text' : 'password';
  togglePassword.className = `fas ${show ? 'fa-eye-slash' : 'fa-eye'} input-toggle`;
}

// ===== LOGIN FORM =====
const loginForm    = document.getElementById('login-form');
const loginBtn     = document.getElementById('login-btn');
const btnText      = document.getElementById('btn-text');
const btnIcon      = document.getElementById('btn-icon');
const btnSpinner   = document.getElementById('btn-spinner');
const loginError   = document.getElementById('login-error');

function setLoading(loading) {
  loginBtn.disabled = loading;
  btnText.textContent = loading ? 'Signing in...' : 'Sign In';
  btnIcon.classList.toggle('hidden', loading);
  btnSpinner.classList.toggle('hidden', !loading);
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const employeeId = document.getElementById('employee-id').value.trim().toUpperCase();
  const password   = passwordInput.value;

  // Basic validation
  if (!employeeId) {
    showError('Please enter your Employee ID.');
    return;
  }
  if (!password) {
    showError('Please enter your password.');
    return;
  }

  hideError();
  setLoading(true);

  try {
    const data = await api.login(employeeId, password);
    setAuth(data.token, data.user);

    showToast(`Welcome, ${data.user.name}! 👋`, 'success');

    // Short delay for toast to show
    setTimeout(() => {
      redirectToDefaultPage();
    }, 600);
  } catch (error) {
    setLoading(false);
    showError(error.message);
  }
});

function showError(msg) {
  loginError.textContent = msg;
  loginError.style.display = 'block';
}

function hideError() {
  loginError.style.display = 'none';
}

// Register service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').then(reg => {
      reg.update();
    }).catch(err => {
      console.warn('SW registration failed:', err);
    });
  });
}
