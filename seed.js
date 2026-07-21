/**
 * AttendX Database Seeder
 * Connects to PostgreSQL, initializes default accounts & offices.
 */

const fs       = require('fs');
const path     = require('path');
const { Client } = require('pg');
const bcrypt   = require('bcryptjs');
const crypto   = require('crypto');
require('dotenv').config();

async function seed() {
  console.log('🌱 Starting AttendX database seeding...');

  let client;
  try {
    const isCloudDb = process.env.NODE_ENV === 'production' || 
                      (process.env.DATABASE_URL && (process.env.DATABASE_URL.includes('sslmode=') || process.env.DATABASE_URL.includes('neon.tech')));

    client = new Client({
      connectionString: process.env.DATABASE_URL,
      ssl: isCloudDb ? { rejectUnauthorized: false } : false
    });
    await client.connect();

    // NOTE: The provided SQL schema may be MySQL-specific and could fail on PostgreSQL.
    // If your Neon DB already has tables, you can skip running the schema file.
    // 4. Seed default offices
    const officesRes = await client.query('SELECT id FROM offices WHERE name = $1', ['Head Office']);
    let officeId;
    if (officesRes.rows.length === 0) {
      const qrSecret = crypto.randomBytes(32).toString('hex');
      const result = await client.query(
        `INSERT INTO offices (name, address, latitude, longitude, radius_meters, qr_secret)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        ['Head Office', '123 Business Park, Bangalore', 12.971598, 77.594562, 200, qrSecret]
      );
      officeId = result.rows[0].id;
      console.log(`✅ Default Office 'Head Office' created (ID: ${officeId}).`);
    } else {
      officeId = officesRes.rows[0].id;
      console.log('ℹ️ Head Office already exists.');
    }

    // 5. Seed default employees
    const adminPassHash = await bcrypt.hash('Admin@123', 10);
    const empPassHash   = await bcrypt.hash('Emp@123', 10);

    // Admin
    const adminsRes = await client.query('SELECT id FROM employees WHERE employee_id = $1', ['ADMIN001']);
    if (adminsRes.rows.length === 0) {
      await client.query(
        `INSERT INTO employees (employee_id, name, email, password_hash, role, department, phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        ['ADMIN001', 'Admin User', 'admin@attendx.com', adminPassHash, 'admin', 'Management', '+91 9999999999']
      );
      console.log('✅ Test Admin account created: ID: ADMIN001, Pass: Admin@123');
    } else {
      console.log('ℹ️ Admin account ADMIN001 already exists.');
    }

    // Employee
    const employeesRes = await client.query('SELECT id FROM employees WHERE employee_id = $1', ['EMP001']);
    if (employeesRes.rows.length === 0) {
      await client.query(
        `INSERT INTO employees (employee_id, name, email, password_hash, role, department, phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        ['EMP001', 'John Doe', 'john.doe@attendx.com', empPassHash, 'employee', 'Engineering', '+91 8888888888']
      );
      console.log('✅ Test Employee account created: ID: EMP001, Pass: Emp@123');
    } else {
      console.log('ℹ️ Employee account EMP001 already exists.');
    }

    console.log('\n✨ Database seeding completed successfully!\n');

  } catch (err) {
    console.error('❌ Seeding failed:', err.message || err);
  } finally {
    if (client) {
      await client.end();
    }
  }
}

// Run seeder directly
seed();
