/**
 * Admin Routes
 * Handles employee and office CRUD, QR management, and reports.
 */

const express = require('express');
const router  = express.Router();
const crypto  = require('crypto');
const Employee   = require('../models/employee');
const Attendance = require('../models/attendance');
const db         = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// Apply admin guard to all routes in this file
router.use(authenticateToken);
router.use(requireAdmin);

// ===========================
// EMPLOYEE CRUD
// ===========================

// @route   GET /api/admin/employees
// @desc    Get all employees
router.get('/employees', async (req, res) => {
  try {
    const list = await Employee.findAll();
    res.json({ employees: list });
  } catch (err) {
    console.error('Admin get employees error:', err.message);
    res.status(500).json({ message: 'Failed to retrieve employees' });
  }
});

// @route   POST /api/admin/employees
// @desc    Create a new employee
router.post('/employees', async (req, res) => {
  const { employeeId, name, email, password, role, department, phone } = req.body;

  if (!employeeId || !name || !email || !password) {
    return res.status(400).json({ message: 'Employee ID, name, email, and password are required' });
  }

  try {
    // Check if employee_id already exists
    const existingById = await Employee.findByEmployeeId(employeeId);
    if (existingById) {
      return res.status(400).json({ message: 'Employee ID already registered' });
    }

    // Check if email already exists
    const existingByEmail = await Employee.findByEmail(email);
    if (existingByEmail) {
      return res.status(400).json({ message: 'Email address already registered' });
    }

    const insertId = await Employee.create({
      employeeId,
      name,
      email,
      password,
      role,
      department,
      phone
    });

    res.status(201).json({ message: 'Employee created successfully', id: insertId });
  } catch (err) {
    console.error('Admin create employee error:', err.message);
    res.status(500).json({ message: 'Failed to create employee' });
  }
});

// @route   PUT /api/admin/employees/:id
// @desc    Update an employee
router.put('/employees/:id', async (req, res) => {
  const { id } = req.params;
  const { name, email, password, role, department, phone, is_active } = req.body;

  try {
    const existingUser = await Employee.findById(id);
    if (!existingUser) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // If email is changing, verify uniqueness
    if (email && email !== existingUser.email) {
      const emailCheck = await Employee.findByEmail(email);
      if (emailCheck) {
        return res.status(400).json({ message: 'Email address already in use' });
      }
    }

    const success = await Employee.update(id, {
      name,
      email,
      password,
      role,
      department,
      phone,
      is_active
    });

    if (!success) {
      return res.status(400).json({ message: 'No changes made or update failed' });
    }

    res.json({ message: 'Employee updated successfully' });
  } catch (err) {
    console.error('Admin update employee error:', err.message);
    res.status(500).json({ message: 'Failed to update employee' });
  }
});

// @route   DELETE /api/admin/employees/:id
// @desc    Deactivate an employee
router.delete('/employees/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const success = await Employee.deactivate(id);
    if (!success) {
      return res.status(404).json({ message: 'Employee not found or already inactive' });
    }
    res.json({ message: 'Employee deactivated successfully' });
  } catch (err) {
    console.error('Admin deactivate employee error:', err.message);
    res.status(500).json({ message: 'Failed to deactivate employee' });
  }
});

// ===========================
// OFFICE CRUD
// ===========================

// @route   GET /api/admin/offices
// @desc    Get all offices
router.get('/offices', async (req, res) => {
  try {
    const { rows: offices } = await db.query('SELECT * FROM offices ORDER BY id DESC');
    res.json({ offices });
  } catch (err) {
    console.error('Admin get offices error:', err.message);
    res.status(500).json({ message: 'Failed to retrieve offices' });
  }
});

// @route   POST /api/admin/offices
// @desc    Create a new office location
router.post('/offices', async (req, res) => {
  const { name, address, latitude, longitude, radius_meters } = req.body;

  if (!name || latitude === undefined || longitude === undefined) {
    return res.status(400).json({ message: 'Name, latitude, and longitude are required' });
  }

  try {
    // Generate a unique QR secret
    const qrSecret = crypto.randomBytes(32).toString('hex');

    const result = await db.query(
      `INSERT INTO offices (name, address, latitude, longitude, radius_meters, qr_secret)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [name, address || null, latitude, longitude, radius_meters || 200, qrSecret]
    );

    res.status(201).json({ message: 'Office created successfully', id: result.rows[0].id });
  } catch (err) {
    console.error('Admin create office error:', err.message);
    res.status(500).json({ message: 'Failed to create office' });
  }
});

// @route   PUT /api/admin/offices/:id
// @desc    Update an office
router.put('/offices/:id', async (req, res) => {
  const { id } = req.params;
  const { name, address, latitude, longitude, radius_meters } = req.body;

  try {
    const result = await db.query(
      `UPDATE offices 
       SET name = $1, address = $2, latitude = $3, longitude = $4, radius_meters = $5
       WHERE id = $6`,
      [name, address || null, latitude, longitude, radius_meters, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Office not found' });
    }

    res.json({ message: 'Office updated successfully' });
  } catch (err) {
    console.error('Admin update office error:', err.message);
    res.status(500).json({ message: 'Failed to update office' });
  }
});

// @route   DELETE /api/admin/offices/:id
// @desc    Deactivate an office
router.delete('/offices/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await db.query('UPDATE offices SET is_active = FALSE WHERE id = $1', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Office not found or already inactive' });
    }
    res.json({ message: 'Office deactivated successfully' });
  } catch (err) {
    console.error('Admin delete office error:', err.message);
    res.status(500).json({ message: 'Failed to deactivate office' });
  }
});

// ===========================
// QR MANAGEMENT
// ===========================

// @route   GET /api/admin/offices/:id/qr
// @desc    Get office QR secret payload
router.get('/offices/:id/qr', async (req, res) => {
  const { id } = req.params;

  try {
    const { rows: offices } = await db.query('SELECT name, qr_secret FROM offices WHERE id = $1', [id]);
    if (!offices || offices.length === 0) {
      return res.status(404).json({ message: 'Office not found' });
    }
    res.json({
      qrPayload: offices[0].qr_secret,
      office: { name: offices[0].name }
    });
  } catch (err) {
    console.error('Admin get QR error:', err.message);
    res.status(500).json({ message: 'Failed to get office QR payload' });
  }
});

// @route   POST /api/admin/offices/:id/regenerate-qr
// @desc    Regenerate office QR secret payload
router.post('/offices/:id/regenerate-qr', async (req, res) => {
  const { id } = req.params;
  const newSecret = crypto.randomBytes(32).toString('hex');

  try {
    const result = await db.query('UPDATE offices SET qr_secret = $1 WHERE id = $2', [newSecret, id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Office not found' });
    }
    res.json({ qrPayload: newSecret });
  } catch (err) {
    console.error('Admin regenerate QR error:', err.message);
    res.status(500).json({ message: 'Failed to regenerate office QR' });
  }
});

// ===========================
// REPORTS & STATS
// ===========================

// @route   GET /api/admin/attendance
// @desc    Get daily attendance report with filters
router.get('/attendance', async (req, res) => {
  const { date } = req.query;
  const queryDate = date || new Date().toISOString().split('T')[0];

  try {
    const records = await Attendance.findAdminAttendance({ date: queryDate });
    res.json({ records });
  } catch (err) {
    console.error('Admin attendance report error:', err.message);
    res.status(500).json({ message: 'Failed to retrieve attendance logs' });
  }
});

// @route   GET /api/admin/stats
// @desc    Get dashboard totals for today
router.get('/stats', async (req, res) => {
  try {
    const stats = await Attendance.getAdminStats();
    res.json(stats);
  } catch (err) {
    console.error('Admin stats error:', err.message);
    res.status(500).json({ message: 'Failed to calculate stats' });
  }
});

// @route   GET /api/admin/employees/:id/history
// @desc    Get attendance history of a specific employee for Admin
router.get('/employees/:id/history', async (req, res) => {
  const { id } = req.params;
  const { from, to, limit = 20, page = 1 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const { records, total } = await Attendance.findHistory(id, {
      from,
      to,
      limit: parseInt(limit),
      offset
    });

    res.json({
      records,
      total,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (err) {
    console.error('Admin fetch employee history error:', err.message);
    res.status(500).json({ message: 'Failed to retrieve employee attendance history' });
  }
});

module.exports = router;
