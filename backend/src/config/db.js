const { Pool } = require('pg');
require('dotenv').config();

if (!process.env.DATABASE_URL) {
  console.error('❌ FATAL ERROR: DATABASE_URL is missing in .env');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

const initTables = async () => {
  const schema = `
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(20) CHECK (role IN ('DONOR', 'NGO', 'VOLUNTEER', 'ADMIN')) NOT NULL,
      organization_name VARCHAR(150),
      locality VARCHAR(100) NOT NULL,
      is_available BOOLEAN DEFAULT true,
      latitude DECIMAL(9, 6) DEFAULT 12.9010,
      longitude DECIMAL(9, 6) DEFAULT 80.2279,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS food_listings (
      id SERIAL PRIMARY KEY,
      donor_id INT REFERENCES users(id) ON DELETE CASCADE,
      title VARCHAR(150) NOT NULL,
      food_type VARCHAR(20) CHECK (food_type IN ('VEG', 'NON_VEG')) NOT NULL,
      total_servings INT CHECK (total_servings > 0) NOT NULL,
      remaining_servings INT CHECK (remaining_servings >= 0) NOT NULL,
      prepared_at TIMESTAMP NOT NULL,
      consume_by_deadline TIMESTAMP NOT NULL,
      pickup_address TEXT NOT NULL,
      locality VARCHAR(100) NOT NULL,
      latitude DECIMAL(9, 6) DEFAULT 12.9010,
      longitude DECIMAL(9, 6) DEFAULT 80.2279,
      pickup_otp VARCHAR(6) NOT NULL,
      delivery_otp VARCHAR(6) NOT NULL,
      pickup_attempts INT DEFAULT 0,
      delivery_attempts INT DEFAULT 0,
      otp_expires_at TIMESTAMP,
      status VARCHAR(20) CHECK (status IN ('AVAILABLE', 'REQUESTED', 'ACCEPTED', 'COLLECTED', 'DISTRIBUTED', 'CANCELLED')) DEFAULT 'AVAILABLE',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS donation_requests (
      id SERIAL PRIMARY KEY,
      listing_id INT REFERENCES food_listings(id) ON DELETE CASCADE,
      ngo_id INT REFERENCES users(id) ON DELETE CASCADE,
      volunteer_id INT REFERENCES users(id) ON DELETE SET NULL,
      claimed_servings INT NOT NULL,
      request_note TEXT,
      status VARCHAR(20) CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')) DEFAULT 'PENDING',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS status_history (
      id SERIAL PRIMARY KEY,
      listing_id INT REFERENCES food_listings(id) ON DELETE CASCADE,
      changed_by INT REFERENCES users(id),
      new_status VARCHAR(20) NOT NULL,
      remarks TEXT,
      changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Safe migrations for existing cloud tables (data delete aagama columns add aagum)
    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_available BOOLEAN DEFAULT true;
    ALTER TABLE food_listings ALTER COLUMN pickup_otp TYPE VARCHAR(6);
    ALTER TABLE food_listings ALTER COLUMN delivery_otp TYPE VARCHAR(6);
    ALTER TABLE food_listings ADD COLUMN IF NOT EXISTS pickup_attempts INT DEFAULT 0;
    ALTER TABLE food_listings ADD COLUMN IF NOT EXISTS delivery_attempts INT DEFAULT 0;
    ALTER TABLE food_listings ADD COLUMN IF NOT EXISTS otp_expires_at TIMESTAMP;
  `;

  try {
    await pool.query(schema);
    console.log('✅ PostgreSQL connected & all 4 ANNAM tables + security columns verified!');
  } catch (err) {
    console.error('❌ Database initialization failed:', err.message);
  }
};

initTables();

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
