/**
 * AttendX Backend Server
 * Express app that serves the frontend and API.
 */

const express = require('express');
const cors    = require('cors');
const path    = require('path');
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 3000;

// ===== MIDDLEWARE =====
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const fs = require('fs');

// Resolve frontend directory across possible project structure layouts
const candidatePaths = [
  path.join(__dirname, 'public'),
  path.join(__dirname, 'frontend'),
  path.join(__dirname, '../frontend'),
  path.join(__dirname, '../../frontend')
];
const frontendDir = candidatePaths.find(p => fs.existsSync(p)) || path.join(__dirname, '../frontend');

// ===== SERVE FRONTEND =====
app.use(express.static(frontendDir));

// ===== API ROUTES =====
app.use('/api/auth',       require('./routes/auth'));
app.use('/api/attendance', require('./routes/attendance'));
app.use('/api/employee',   require('./routes/employee'));
app.use('/api/admin',      require('./routes/admin'));

// ===== HEALTH CHECK =====
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ===== ROOT & SPA FALLBACK =====
app.get('/', (req, res) => {
  const loginPath = path.join(frontendDir, 'login.html');
  if (fs.existsSync(loginPath)) {
    return res.sendFile(loginPath);
  }
  res.json({ message: 'AttendX API Server is running', health: '/api/health' });
});

app.get('*', (req, res) => {
  const loginPath = path.join(frontendDir, 'login.html');
  if (fs.existsSync(loginPath)) {
    return res.sendFile(loginPath);
  }
  res.json({ message: 'AttendX API Server is running', health: '/api/health' });
});

// ===== GLOBAL ERROR HANDLER =====
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  res.status(500).json({ message: 'Internal server error' });
});

// ===== START =====
app.listen(PORT, () => {
  console.log('\n🚀 AttendX Server started!');
  console.log(`   URL:      http://localhost:${PORT}`);
  console.log(`   Frontend: http://localhost:${PORT}/login.html`);
  console.log(`   API:      http://localhost:${PORT}/api`);
  console.log(`   Health:   http://localhost:${PORT}/api/health\n`);
});

module.exports = app;
