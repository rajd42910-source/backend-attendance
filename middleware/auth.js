/**
 * AttendX Auth Middleware
 * Validates JWT access token and checks permissions.
 */

const jwt = require('jsonwebtoken');
const db  = require('../db');

// Main Authentication Middleware
async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token      = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Authentication token required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'change-this-to-a-long-random-string-in-production');

    // Retrieve full user from database to ensure they still exist and are active
    const { rows: users } = await db.query(
      'SELECT id, employee_id, name, email, role, department, is_active FROM employees WHERE id = $1',
      [decoded.id]
    );

    if (!users || users.length === 0) {
      return res.status(401).json({ message: 'User no longer exists' });
    }

    const user = users[0];
    if (!user.is_active) {
      return res.status(403).json({ message: 'Account is deactivated' });
    }

    // Attach to request
    req.user = {
      id: user.id,
      employeeId: user.employee_id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department
    };

    next();
  } catch (err) {
    console.error('JWT Error:', err.message);
    return res.status(401).json({ message: 'Invalid or expired session token' });
  }
}

// Role authorization: Admin only
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Admin role required.' });
  }
  next();
}

module.exports = {
  authenticateToken,
  requireAdmin
};
