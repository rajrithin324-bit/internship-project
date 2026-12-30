const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { validateRoleUsername } = require('../routes/otpFlowRoutes');

const ALLOWED_PUBLIC_ROLES = ['DONOR', 'NGO', 'VOLUNTEER'];

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      name: user.name,
      locality: user.locality,
      is_profile_locked: user.is_profile_locked,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

exports.register = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role,
      mobile_number,
      organization_name,
      locality,
      latitude,
      longitude,
    } = req.body;

    if (!name || !email || !password || !role || !locality) {
      return res.status(400).json({ message: 'All required fields must be filled.' });
    }

    const normalizedRole = role.trim().toUpperCase();

    // 1. Block public ADMIN registration (WhatsApp-style: only existing Admin can promote)
    if (!ALLOWED_PUBLIC_ROLES.includes(normalizedRole)) {
      return res.status(403).json({
        message: 'Public registration is only allowed for Donor, NGO, or Volunteer roles.',
      });
    }

    // 2. Enforce strict username@role format
    const normalizedEmail = email.trim().toLowerCase();
    if (!validateRoleUsername(normalizedEmail, normalizedRole.toLowerCase())) {
      const expectedSuffix =
        normalizedRole === 'DONOR' ? '@donor' : `@${normalizedRole.toLowerCase()}`;
      return res.status(400).json({
        message: `Invalid username format for ${normalizedRole}. Use username${expectedSuffix}`,
      });
    }

    // 3. Optional check if mobile_number is passed during signup
    const cleanMobile = (mobile_number || '').trim();
    if (cleanMobile && cleanMobile.length < 10) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit mobile number.' });
    }

    const existing = await db.query('SELECT id FROM users WHERE LOWER(email) = $1', [
      normalizedEmail,
    ]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ message: 'This username/email is already registered.' });
    }

    const password_hash = await bcrypt.hash(password, 10);

    const result = await db.query(
      `INSERT INTO users (
         name, email, password_hash, role, organization_name, locality,
         mobile_number, latitude, longitude, is_profile_locked, is_available
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE, TRUE)
       RETURNING id, name, email, role, organization_name, locality,
                 mobile_number, is_profile_locked, is_available,
                 organisation_type, food_preference, gender, latitude, longitude`,
      [
        name.trim(),
        normalizedEmail,
        password_hash,
        normalizedRole,
        organization_name || name.trim(),
        locality.trim(),
        cleanMobile,
        latitude || 12.9010,
        longitude || 80.2279,
      ]
    );

    const user = result.rows[0];
    const token = generateToken(user);

    res.status(201).json({ user, token });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Server error during registration.' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email/Username and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const result = await db.query('SELECT * FROM users WHERE LOWER(email) = $1', [
      normalizedEmail,
    ]);
    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organization_name: user.organization_name,
      locality: user.locality,
      mobile_number: user.mobile_number || '',
      is_profile_locked: Boolean(user.is_profile_locked),
      is_available: Boolean(user.is_available),
      organisation_type: user.organisation_type || null,
      food_preference: user.food_preference || null,
      gender: user.gender || null,
      latitude: user.latitude,
      longitude: user.longitude,
    };

    const token = generateToken(safeUser);
    res.json({ user: safeUser, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error during login.' });
  }
};