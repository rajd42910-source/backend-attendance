/**
 * Employee Model
 * Direct DB query handlers for employees.
 */

const db = require('../db');
const bcrypt = require('bcryptjs');

const Employee = {
  // Find employee by employee_id code (e.g. EMP001)
  async findByEmployeeId(employeeId) {
    const { rows } = await db.query('SELECT * FROM employees WHERE employee_id = $1', [employeeId]);
    return rows[0] || null;
  },

  // Find employee by email
  async findByEmail(email) {
    const { rows } = await db.query('SELECT * FROM employees WHERE email = $1', [email]);
    return rows[0] || null;
  },

  // Find employee by database primary key ID
  async findById(id) {
    const { rows } = await db.query('SELECT * FROM employees WHERE id = $1', [id]);
    return rows[0] || null;
  },

  // List all employees
  async findAll() {
    const { rows } = await db.query('SELECT id, employee_id, name, email, role, department, phone, is_active, created_at FROM employees ORDER BY id DESC');
    return rows;
  },

  // Create new employee
  async create({ employeeId, name, email, password, role, department, phone }) {
    const passwordHash = await bcrypt.hash(password, 10);
    const res = await db.query(
      `INSERT INTO employees (employee_id, name, email, password_hash, role, department, phone) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [employeeId, name, email, passwordHash, role || 'employee', department || null, phone || null]
    );
    return res.rows[0].id;
  },

  // Update existing employee
  async update(id, { name, email, password, role, department, phone, is_active }) {
    const fields = [];
    const values = [];

    if (name !== undefined) { values.push(name); fields.push(`name = $${values.length}`); }
    if (email !== undefined) { values.push(email); fields.push(`email = $${values.length}`); }
    if (role !== undefined) { values.push(role); fields.push(`role = $${values.length}`); }
    if (department !== undefined) { values.push(department); fields.push(`department = $${values.length}`); }
    if (phone !== undefined) { values.push(phone); fields.push(`phone = $${values.length}`); }
    if (is_active !== undefined) { values.push(is_active); fields.push(`is_active = $${values.length}`); }

    if (password) {
      const passwordHash = await bcrypt.hash(password, 10);
      values.push(passwordHash);
      fields.push(`password_hash = $${values.length}`);
    }

    if (fields.length === 0) return false;

    values.push(id);
    const res = await db.query(
      `UPDATE employees SET ${fields.join(', ')} WHERE id = $${values.length}`,
      values
    );
    return res.rowCount > 0;
  },

  // Deactivate/soft-delete employee
  async deactivate(id) {
    const res = await db.query('UPDATE employees SET is_active = FALSE WHERE id = $1', [id]);
    return res.rowCount > 0;
  }
};

module.exports = Employee;
