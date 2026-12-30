const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const path = require('path');
const db = require('../config/db');
const { validateRoleUsername } = require('../routes/otpFlowRoutes');

const ALLOWED_PUBLIC_ROLES = ['DONOR', 'NGO', 'VOLUNTEER'];

const LOCALITY_COORDS = {
  Sholinganallur: { lat: 12.9010, lng: 80.2279 },
  Thoraipakkam: { lat: 12.9416, lng: 80.2362 },
  Velachery: { lat: 12.9815, lng: 80.2180 },
  Adyar: { lat: 13.0012, lng: 80.2565 },
  Tambaram: { lat: 12.9249, lng: 80.1000 },
};

const pendingRegistrationOtps = new Map();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, ''),
  },
});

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
      contact_email,
      password,
      role,
      mobile_number,
      organization_name,
      locality,
      latitude,
      longitude,
    } = req.body;

    if (!name || !email || !contact_email || !password || !role || !locality) {
      return res.status(400).json({ message: 'All required fields including Gmail ID must be filled.' });
    }

    const normalizedRole = role.trim().toUpperCase();
    if (!ALLOWED_PUBLIC_ROLES.includes(normalizedRole)) {
      return res.status(403).json({
        message: 'Public registration is only allowed for Donor, NGO, or Volunteer roles.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!validateRoleUsername(normalizedEmail, normalizedRole.toLowerCase())) {
      const expectedSuffix =
        normalizedRole === 'DONOR' ? '@donor' : `@${normalizedRole.toLowerCase()}`;
      return res.status(400).json({
        message: `Invalid username format for ${normalizedRole}. Use username${expectedSuffix}`,
      });
    }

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
    const coords = LOCALITY_COORDS[locality.trim()] || LOCALITY_COORDS.Sholinganallur;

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
        latitude || coords.lat,
        longitude || coords.lng,
      ]
    );

    const user = result.rows[0];
    const token = generateToken(user);

    const otp = String(Math.floor(1000 + Math.random() * 9000));
    pendingRegistrationOtps.set(normalizedEmail, {
      otp,
      expiresAt: Date.now() + 10 * 60 * 1000,
      user,
      token,
    });

    const logoPath = path.join(__dirname, '../assets/logo.png');

    const info = await transporter.sendMail({
      from: `"ANNAM Food Network" <${process.env.GMAIL_USER}>`,
      to: contact_email.trim(),
      subject: `${otp} is your ANNAM verification code`,
      text: `Hello ${name.trim()},\n\nYour ANNAM verification code is: ${otp}\nThis code is valid for 10 minutes.\n\nIf you did not request this, please ignore this email.\n\n– Team ANNAM`,
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f4f6f8; padding: 32px 16px; margin: 0;">
          <div style="max-width: 480px; margin: 0 auto; background-color: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 2px 8px rgba(0,0,0,0.04);">
            <div style="background-color: #059669; padding: 24px 20px; text-align: center;">
              <img src="cid:annamlogo" alt="ANNAM Logo" width="56" height="56" style="display: block; margin: 0 auto 10px auto; border-radius: 50%;" />
              <h1 style="color: #ffffff; margin: 0; font-size: 20px; letter-spacing: 1px; font-weight: 700;">ANNAM</h1>
              <p style="color: #d1fae5; margin: 4px 0 0 0; font-size: 12px;">Surplus Food Redistribution Network</p>
            </div>
            <div style="padding: 28px 24px; color: #1e293b;">
              <p style="margin: 0 0 12px 0; font-size: 15px;">Hello <strong>${name.trim()}</strong>,</p>
              <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #475569;">
                Thank you for registering with <strong>ANNAM</strong>. Please use the verification code below to complete your account setup:
              </p>
              <div style="background-color: #f0fdf4; border: 1.5px dashed #059669; border-radius: 10px; padding: 16px; text-align: center; margin: 20px 0;">
                <span style="font-size: 32px; font-weight: 800; letter-spacing: 10px; color: #065f46; font-family: monospace;">${otp}</span>
              </div>
              <p style="margin: 0 0 6px 0; font-size: 13px; color: #64748b;">
                This code expires in <strong>10 minutes</strong>. Do not share it with anyone.
              </p>
              <p style="margin: 0; font-size: 12px; color: #94a3b8;">
                If you didn't request this email, you can safely ignore it.
              </p>
            </div>
            <div style="background-color: #f8fafc; padding: 14px 24px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0; font-size: 11px; color: #94a3b8;">
                &copy; 2026 ANNAM &bull; Automated Verification Email
              </p>
            </div>
          </div>
        </div>
      `,
      attachments: [
        {
          filename: 'logo.png',
          path: logoPath,
          cid: 'annamlogo',
        },
      ],
    });

    console.log('✅ Gmail OTP sent:', info.response);

    res.status(201).json({
      requires_otp: true,
      email: normalizedEmail,
      contact_email: contact_email.trim(),
      message: 'OTP sent to your Gmail!',
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Server error during registration or email sending.' });
  }
};

exports.verifyRegistrationOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();

    const record = pendingRegistrationOtps.get(normalizedEmail);
    if (!record) {
      return res.status(400).json({ message: 'No pending OTP found for this account. Please register again.' });
    }

    if (Date.now() > record.expiresAt) {
      pendingRegistrationOtps.delete(normalizedEmail);
      return res.status(400).json({ message: 'OTP expired. Please register again.' });
    }

    if (String(otp).trim() !== String(record.otp).trim()) {
      return res.status(400).json({ message: 'Invalid 4-digit OTP. Please check your Gmail.' });
    }

    pendingRegistrationOtps.delete(normalizedEmail);
    res.json({
      verified: true,
      message: 'Account verified successfully!',
      user: record.user,
      token: record.token,
    });
  } catch (err) {
    console.error('Verify OTP error:', err);
    res.status(500).json({ message: 'Failed to verify OTP.' });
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