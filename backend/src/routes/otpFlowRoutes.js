const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const pool = require('../config/db');

const generateOTP = () => crypto.randomInt(1000, 9999).toString();

function validateRoleUsername(username, role) {
  const normalized = (username || '').trim().toLowerCase();
  if (role === 'donor') {
    return normalized.endsWith('@donor') || normalized.endsWith('@donar');
  }
  if (role === 'ngo') return normalized.endsWith('@ngo');
  if (role === 'volunteer') return normalized.endsWith('@volunteer');
  return false;
}

// 1. Save & Lock Profile (Donor / NGO / Volunteer) + Mobile Number + GPS
router.post('/profile/lock', async (req, res) => {
  try {
    const {
      user_id,
      name,
      mobile_number,
      organisation_name,
      organisation_type,
      food_preference,
      gender,
      latitude,
      longitude,
    } = req.body;

    if (!mobile_number || mobile_number.trim().length < 10) {
      return res.status(400).json({ error: 'Valid 10-digit mobile number is required.' });
    }

    const result = await pool.query(
      `UPDATE users
       SET name = COALESCE($1, name),
           mobile_number = $2,
           organisation_name = $3,
           organisation_type = $4,
           food_preference = $5,
           gender = $6,
           latitude = $7,
           longitude = $8,
           is_profile_locked = TRUE
       WHERE id = $9
       RETURNING id, name, mobile_number, is_profile_locked, organisation_name, organisation_type, food_preference, gender, latitude, longitude`,
      [
        name,
        mobile_number.trim(),
        organisation_name || null,
        organisation_type || null,
        food_preference || null,
        gender || null,
        latitude || null,
        longitude || null,
        user_id,
      ]
    );

    res.json({ message: 'Profile saved and locked.', user: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Volunteer Toggle Availability
router.post('/volunteer/availability', async (req, res) => {
  try {
    const { user_id, is_available, latitude, longitude } = req.body;
    const result = await pool.query(
      `UPDATE users
       SET is_available = $1,
           latitude = COALESCE($2, latitude),
           longitude = COALESCE($3, longitude)
       WHERE id = $4
       RETURNING id, name, is_available, latitude, longitude`,
      [Boolean(is_available), latitude || null, longitude || null, user_id]
    );
    res.json({ message: 'Availability updated.', volunteer: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. NGO Fetches Available Real Volunteers
router.get('/volunteers/available', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, mobile_number, gender, is_available, latitude, longitude
       FROM users
       WHERE role = 'volunteer' AND is_available = TRUE`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. NGO Accepts Food Request & Assigns Volunteer -> Generates Dual 4-Digit OTPs
router.post('/requests/:id/assign', async (req, res) => {
  try {
    const { id } = req.params;
    const { ngo_id, volunteer_id } = req.body;

    const ngoOtp = generateOTP();
    const donorOtp = generateOTP();

    const result = await pool.query(
      `UPDATE donation_requests
       SET accepted_ngo_id = $1,
           assigned_volunteer_id = $2,
           status = 'ASSIGNED',
           ngo_arrival_otp = $3,
           donor_pickup_otp = $4,
           ngo_otp_verified = FALSE,
           donor_otp_verified = FALSE
       WHERE id = $5
       RETURNING id, status, accepted_ngo_id, assigned_volunteer_id`,
      [ngo_id, volunteer_id, ngoOtp, donorOtp, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: 'Donation request not found.' });
    }

    const vol = await pool.query(
      `SELECT name, mobile_number, latitude, longitude FROM users WHERE id = $1`,
      [volunteer_id]
    );

    res.json({
      message: 'Food accepted & Volunteer assigned. OTPs generated.',
      request: result.rows[0],
      acceptReceipt: {
        volunteerName: vol.rows[0]?.name,
        volunteerMobile: vol.rows[0]?.mobile_number,
      },
      debugOtps: { ngoOtp, donorOtp },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. NGO Verifies Volunteer Arrival OTP
router.post('/requests/:id/verify-ngo-otp', async (req, res) => {
  try {
    const { id } = req.params;
    const { otp } = req.body;

    const check = await pool.query(
      `SELECT ngo_arrival_otp FROM donation_requests WHERE id = $1`,
      [id]
    );
    if (!check.rows.length || check.rows[0].ngo_arrival_otp !== String(otp).trim()) {
      return res.status(400).json({ error: 'Invalid NGO OTP!' });
    }

    await pool.query(
      `UPDATE donation_requests SET ngo_otp_verified = TRUE, status = 'NGO_VERIFIED' WHERE id = $1`,
      [id]
    );
    res.json({ message: 'Volunteer verified at NGO! Proceed to Donor location.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Donor Verifies Volunteer Pickup OTP -> Starts Live Tracking
router.post('/requests/:id/verify-donor-otp', async (req, res) => {
  try {
    const { id } = req.params;
    const { otp } = req.body;

    const check = await pool.query(
      `SELECT donor_pickup_otp FROM donation_requests WHERE id = $1`,
      [id]
    );
    if (!check.rows.length || check.rows[0].donor_pickup_otp !== String(otp).trim()) {
      return res.status(400).json({ error: 'Invalid Donor Pickup OTP!' });
    }

    await pool.query(
      `UPDATE donation_requests SET donor_otp_verified = TRUE, status = 'IN_TRANSIT' WHERE id = $1`,
      [id]
    );
    res.json({ message: 'Donor OTP verified! Food handed over & Live tracking started.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Volunteer Live GPS Location Update
router.post('/requests/:id/track-location', async (req, res) => {
  try {
    const { id } = req.params;
    const { lat, lng } = req.body;

    await pool.query(
      `UPDATE donation_requests
       SET vol_live_lat = $1, vol_live_lng = $2, last_tracked_at = NOW()
       WHERE id = $3 AND status = 'IN_TRANSIT'`,
      [lat, lng, id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. NGO Confirms Food Delivered Safely
router.post('/requests/:id/mark-delivered', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      `UPDATE donation_requests SET status = 'DELIVERED' WHERE id = $1`,
      [id]
    );
    res.json({ message: 'Food received safely! Donor has been notified.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
module.exports.validateRoleUsername = validateRoleUsername;