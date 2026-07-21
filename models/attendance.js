/**
 * Attendance Model
 * DB handlers for marking and retrieving attendance.
 */

const db = require('../db');

function getDateString(dateValue = new Date()) {
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().split('T')[0];
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const Attendance = {
  // Find employee's attendance record for a given date
  async findToday(employeeId, attendanceDate = getDateString()) {
    const targetDate = attendanceDate || getDateString();
    const { rows } = await db.query(
      `SELECT a.*, o.name AS office_name 
       FROM attendance a
       LEFT JOIN offices o ON a.office_id = o.id
       WHERE a.employee_id = $1 AND a.date = $2`,
      [employeeId, targetDate]
    );
    return rows[0] || null;
  },

  // Find history for employee with optional date range and pagination
  async findHistory(employeeId, { from, to, limit = 20, offset = 0 }) {
    let query = `
      SELECT a.*, o.name AS office_name 
      FROM attendance a
      LEFT JOIN offices o ON a.office_id = o.id
      WHERE a.employee_id = $1
    `;
    const params = [employeeId];

    if (from && to) {
      query += ' AND a.date BETWEEN $2 AND $3';
      params.push(from, to);
    }

    // Determine parameter indices for LIMIT/OFFSET
    const limitIndex = params.length + 1;
    const offsetIndex = params.length + 2;
    query += ` ORDER BY a.date DESC, a.check_in DESC LIMIT $${limitIndex} OFFSET $${offsetIndex}`;
    params.push(parseInt(limit), parseInt(offset));

    const recordsRes = await db.query(query, params);
    const records = recordsRes.rows;

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) AS total FROM attendance WHERE employee_id = $1';
    const countParams = [employeeId];
    if (from && to) {
      countQuery += ' AND date BETWEEN $2 AND $3';
      countParams.push(from, to);
    }
    const countRes = await db.query(countQuery, countParams);

    return {
      records,
      total: parseInt(countRes.rows[0].total, 10) || 0
    };
  },

  // Check in: inserts new row
  async checkIn(employeeId, officeId, latitude, longitude, attendanceDate = getDateString()) {
    const targetDate = attendanceDate || getDateString();
    
    // Determine status (Late if checking in after 09:15 AM local time)
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const isLate = (hours > 9) || (hours === 9 && minutes > 15);
    const status = isLate ? 'late' : 'present';

    const res = await db.query(
      `INSERT INTO attendance (employee_id, office_id, date, check_in, in_lat, in_lng, status)
       VALUES ($1, $2, $3, NOW(), $4, $5, $6) RETURNING id`,
      [employeeId, officeId, targetDate, latitude, longitude, status]
    );
    return res.rows[0].id;
  },

  // Check out: updates existing row
  async checkOut(attendanceId, latitude, longitude) {
    const res = await db.query(
      `UPDATE attendance 
       SET check_out = NOW(), 
           out_lat = $1, 
           out_lng = $2, 
           duration_minutes = FLOOR(EXTRACT(EPOCH FROM NOW() - check_in)/60)
       WHERE id = $3`,
      [latitude, longitude, attendanceId]
    );
    return res.rowCount > 0;
  },

  // Admin: Get all attendance records for a specific date
  async findAdminAttendance({ date }) {
    const { rows } = await db.query(
      `SELECT a.id, a.date, a.check_in, a.check_out, a.duration_minutes, a.status,
              e.name AS employee_name, e.employee_id AS emp_id, e.department,
              o.name AS office_name
       FROM attendance a
       JOIN employees e ON a.employee_id = e.id
       LEFT JOIN offices o ON a.office_id = o.id
       WHERE a.date = $1
       ORDER BY a.check_in DESC`,
      [date]
    );
    return rows;
  },

  // Admin: Get today's overview stats
  async getAdminStats() {
    const today = new Date().toISOString().split('T')[0];

    // Total employees (active)
    const totalRes = await db.query('SELECT COUNT(*) AS totalemployees FROM employees WHERE is_active = TRUE');
    const totalEmployees = parseInt(totalRes.rows[0].totalemployees, 10) || 0;

    // Present today (status present or late)
    const presentRes = await db.query(
      "SELECT COUNT(*) AS todaypresent FROM attendance WHERE date = $1 AND (status = 'present' OR status = 'late')",
      [today]
    );
    const todayPresent = parseInt(presentRes.rows[0].todaypresent, 10) || 0;

    // Late today
    const lateRes = await db.query("SELECT COUNT(*) AS todaylate FROM attendance WHERE date = $1 AND status = 'late'", [today]);
    const todayLate = parseInt(lateRes.rows[0].todaylate, 10) || 0;

    // Absent is active employees minus present today
    const todayAbsent = Math.max(0, totalEmployees - todayPresent);

    return {
      totalEmployees,
      todayPresent,
      todayLate,
      todayAbsent
    };
  }
};

module.exports = Attendance;
