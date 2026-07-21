/**
 * Employee Profile Routes
 * Allows users to fetch and update their profile details.
 */

const express = require('express');
const router  = express.Router();
const Employee = require('../models/employee');
const { authenticateToken } = require('../middleware/auth');

// @route   GET /api/employee/profile
// @desc    Get current employee's profile details
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = await Employee.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    res.json({
      id: user.id,
      employeeId: user.employee_id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      phone: user.phone,
      is_active: user.is_active,
    });
  } catch (err) {
    console.error('Fetch profile error:', err.message);
    res.status(500).json({ message: 'Failed to retrieve profile' });
  }
});

// @route   PUT /api/employee/profile
// @desc    Update current employee's profile info
router.put('/profile', authenticateToken, async (req, res) => {
  const { name, email, phone, password } = req.body;

  try {
    // Prevent updating role or employee_id through profile endpoint
    const updateData = { name, email, phone };
    if (password) {
      updateData.password = password;
    }

    const success = await Employee.update(req.user.id, updateData);
    if (!success) {
      return res.status(400).json({ message: 'Profile update failed or no changes made' });
    }

    const updatedUser = await Employee.findById(req.user.id);
    res.json({
      message: 'Profile updated successfully',
      user: {
        id: updatedUser.id,
        employeeId: updatedUser.employee_id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        department: updatedUser.department,
      }
    });
  } catch (err) {
    console.error('Update profile error:', err.message);
    res.status(500).json({ message: 'Server error updating profile' });
  }
});

module.exports = router;
