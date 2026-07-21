/**
 * Attendance Routes
 * Handles QR verification, GPS check-in/out, and history queries.
 */

const express = require('express');
const router  = express.Router();
const Attendance = require('../models/attendance');
const db         = require('../db');
const { authenticateToken } = require('../middleware/auth');

// Helper: Haversine distance in meters
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) *
    Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// @route   POST /api/attendance/scan
// @desc    Scan office QR and register check-in or check-out
router.post('/scan', authenticateToken, async (req, res) => {
  const { qrPayload, latitude, longitude, attendanceDate } = req.body;

  if (!qrPayload || latitude === undefined || longitude === undefined) {
    return res.status(400).json({ message: 'QR payload and GPS coordinates are required' });
  }

  try {
    // 1. Find active office with matching QR secret
    const { rows: offices } = await db.query(
      'SELECT id, name, latitude, longitude, radius_meters, is_active FROM offices WHERE qr_secret = $1',
      [qrPayload]
    );

    if (!offices || offices.length === 0 || !offices[0].is_active) {
      return res.status(400).json({ message: 'Invalid or inactive office QR code.' });
    }

    const office = offices[0];

    // 2. Verify GPS location radius
    const distance = getDistance(
      parseFloat(latitude),
      parseFloat(longitude),
      parseFloat(office.latitude),
      parseFloat(office.longitude)
    );

    if (distance > office.radius_meters) {
      return res.status(400).json({
        message: `Location verification failed. You are ${Math.round(distance)}m away from "${office.name}". Allowed radius is ${office.radius_meters}m.`
      });
    }

    const targetDate = attendanceDate || new Date().toISOString().split('T')[0];

    // 3. Determine check-in vs check-out state
    const existingRecord = await Attendance.findToday(req.user.id, targetDate);

    if (!existingRecord) {
      // Perform Check-in
      await Attendance.checkIn(req.user.id, office.id, latitude, longitude, targetDate);
      return res.json({
        message: `Checked In successfully at ${office.name}! Have a great day.`,
        event: 'check_in',
        attendanceDate: targetDate
      });
    }

    if (existingRecord.check_in && !existingRecord.check_out) {
      // Perform Check-out
      await Attendance.checkOut(existingRecord.id, latitude, longitude);
      return res.json({
        message: `Checked Out successfully! Thank you.`,
        event: 'check_out',
        attendanceDate: targetDate
      });
    }

    // Already checked in and out today
    return res.status(400).json({
      message: 'You have already checked in and checked out for today.'
    });

  } catch (err) {
    console.error('Scan attendance error:', err.message);
    res.status(500).json({ message: 'Failed to record attendance. Please try again.' });
  }
});

// @route   GET /api/attendance/today
// @desc    Get today's attendance details for current employee
router.get('/today', authenticateToken, async (req, res) => {
  try {
    const attendanceDate = req.query.date || new Date().toISOString().split('T')[0];
    const attendance = await Attendance.findToday(req.user.id, attendanceDate);
    res.json({ attendance });
  } catch (err) {
    console.error('Fetch today attendance error:', err.message);
    res.status(500).json({ message: 'Failed to retrieve today\'s attendance status' });
  }
});

// @route   GET /api/attendance/history
// @desc    Get paginated personal attendance history
router.get('/history', authenticateToken, async (req, res) => {
  const { from, to, limit = 20, page = 1 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const { records, total } = await Attendance.findHistory(req.user.id, {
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
    console.error('Fetch history error:', err.message);
    res.status(500).json({ message: 'Failed to retrieve history' });
  }
});

module.exports = router;
