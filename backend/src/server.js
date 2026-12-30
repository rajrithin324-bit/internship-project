const express = require('express');
const cors = require('cors');
require('dotenv').config();
require('./config/db'); // Initializes PostgreSQL connection & tables

const authRoutes = require('./routes/authRoutes');
const listingRoutes = require('./routes/listingRoutes');
const otpFlowRoutes = require('./routes/otpFlowRoutes');

const app = express();

app.use(cors());
app.use(express.json());

// Health check route
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', service: 'ANNAM Surplus Food API' });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/flow', otpFlowRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 ANNAM Backend Server running on http://localhost:${PORT}`);
});