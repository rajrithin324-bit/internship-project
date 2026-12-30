const express = require('express');
const router = express.Router();
const { register, login, verifyRegistrationOtp } = require('../controllers/authController');

router.post('/register', register);
router.post('/login', login);
router.post('/verify-registration-otp', verifyRegistrationOtp);

module.exports = router;