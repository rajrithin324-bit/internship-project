const db = require('../config/db');

// Haversine formula to compute exact distance in km between two coordinates
const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (val) => (val * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
};

// Compute spoilage urgency priority based on remaining consume-by window
const getUrgencyPriority = (deadline) => {
  const minsLeft = (new Date(deadline) - new Date()) / 60000;
  if (minsLeft <= 120) return 'CRITICAL';
  if (minsLeft <= 240) return 'HIGH';
  return 'NORMAL';
};

// 1. Donor publishes surplus food (real DB record)
exports.createListing = async (req, res) => {
  try {
    const {
      title,
      food_type,
      quantity_servings,
      consume_by_deadline,
      pickup_address,
      locality,
      latitude,
      longitude,
    } = req.body;

    const pickup_otp = String(Math.floor(1000 + Math.random() * 9000));
    const delivery_otp = String(Math.floor(1000 + Math.random() * 9000));
    const now = new Date();

    const result = await db.query(
      `INSERT INTO food_listings 
       (donor_id, title, food_type, total_servings, remaining_servings, prepared_at, consume_by_deadline, pickup_address, locality, latitude, longitude, pickup_otp, delivery_otp)
       VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        req.user.id,
        title,
        food_type,
        quantity_servings,
        now,
        consume_by_deadline,
        pickup_address,
        locality,
        latitude || 12.9010,
        longitude || 80.2279,
        pickup_otp,
        delivery_otp,
      ]
    );

    const listing = result.rows[0];

    await db.query(
      `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
       VALUES ($1, $2, 'AVAILABLE', $3)`,
      [listing.id, req.user.id, `Published ${quantity_servings} servings with hygiene declaration.`]
    );

    res.status(201).json({ ...listing, quantity_servings: listing.remaining_servings });
  } catch (err) {
    console.error('Create listing error:', err);
    res.status(500).json({ message: 'Failed to create listing.' });
  }
};

// 2. Donor fetches own listings + audit trail + NGO request details
exports.getDonorListings = async (req, res) => {
  try {
    const listingsRes = await db.query(
      `SELECT fl.*, u.organization_name AS donor_name, u.mobile_number AS donor_mobile
       FROM food_listings fl
       JOIN users u ON fl.donor_id = u.id
       WHERE fl.donor_id = $1
       ORDER BY fl.created_at DESC`,
      [req.user.id]
    );

    const enriched = await Promise.all(
      listingsRes.rows.map(async (item) => {
        const hist = await db.query(
          `SELECT sh.*, u.name AS changed_by_name
           FROM status_history sh
           LEFT JOIN users u ON sh.changed_by = u.id
           WHERE sh.listing_id = $1 ORDER BY sh.changed_at ASC`,
          [item.id]
        );
        const reqs = await db.query(
          `SELECT dr.*, u.organization_name AS ngo_name, u.mobile_number AS ngo_mobile
           FROM donation_requests dr
           JOIN users u ON dr.ngo_id = u.id
           WHERE dr.listing_id = $1 AND dr.status = 'PENDING' LIMIT 1`,
          [item.id]
        );
        return {
          ...item,
          quantity_servings: item.remaining_servings,
          history: hist.rows,
          pending_request: reqs.rows[0] || null,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch donor listings.' });
  }
};

// 3. NGO discovers active non-expired listings with distance & urgency ranking
exports.getAvailableListings = async (req, res) => {
  try {
    const { ngoLat = 12.9386, ngoLng = 80.2377 } = req.query;

    const result = await db.query(
      `SELECT fl.*, u.organization_name AS donor_name, u.mobile_number AS donor_mobile
       FROM food_listings fl
       JOIN users u ON fl.donor_id = u.id
       WHERE fl.status IN ('AVAILABLE', 'REQUESTED')
         AND fl.remaining_servings > 0
         AND fl.consume_by_deadline > NOW()`
    );

    const ranked = result.rows
      .map((item) => ({
        ...item,
        quantity_servings: item.remaining_servings,
        distance_km: calculateDistanceKm(
          Number(ngoLat),
          Number(ngoLng),
          Number(item.latitude),
          Number(item.longitude)
        ),
        urgency: getUrgencyPriority(item.consume_by_deadline),
      }))
      .sort((a, b) => new Date(a.consume_by_deadline) - new Date(b.consume_by_deadline));

    res.json(ranked);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch available food.' });
  }
};

// 4. NGO requests donation (supports partial split servings)
exports.requestDonation = async (req, res) => {
  try {
    const { id } = req.params;
    const { claimed_servings, request_note } = req.body;

    const listingRes = await db.query('SELECT * FROM food_listings WHERE id = $1', [id]);
    if (listingRes.rows.length === 0) {
      return res.status(404).json({ message: 'Listing not found.' });
    }

    const listing = listingRes.rows[0];
    const servingsToClaim = Number(claimed_servings) || listing.remaining_servings;

    if (servingsToClaim > listing.remaining_servings) {
      return res.status(400).json({ message: 'Requested servings exceed available quantity.' });
    }

    const reqRes = await db.query(
      `INSERT INTO donation_requests (listing_id, ngo_id, claimed_servings, request_note)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [id, req.user.id, servingsToClaim, request_note || 'Ready for immediate pickup']
    );

    await db.query(`UPDATE food_listings SET status = 'REQUESTED' WHERE id = $1`, [id]);
    await db.query(
      `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
       VALUES ($1, $2, 'REQUESTED', $3)`,
      [id, req.user.id, `Requested ${servingsToClaim} servings: ${request_note || ''}`]
    );

    res.status(201).json(reqRes.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Failed to submit donation request.' });
  }
};

// 5. Donor approves or rejects NGO request
exports.respondToRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { decision } = req.body; // 'ACCEPT' or 'REJECT'

    const reqRes = await db.query('SELECT * FROM donation_requests WHERE id = $1', [requestId]);
    if (reqRes.rows.length === 0) return res.status(404).json({ message: 'Request not found.' });

    const donationReq = reqRes.rows[0];

    if (decision === 'ACCEPT') {
      await db.query(`UPDATE donation_requests SET status = 'ACCEPTED' WHERE id = $1`, [requestId]);
      await db.query(
        `UPDATE food_listings 
         SET remaining_servings = GREATEST(remaining_servings - $1, 0),
             status = 'ACCEPTED'
         WHERE id = $2`,
        [donationReq.claimed_servings, donationReq.listing_id]
      );
      await db.query(
        `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
         VALUES ($1, $2, 'ACCEPTED', 'NGO request approved; volunteer pickup unlocked.')`,
        [donationReq.listing_id, req.user.id]
      );
    } else {
      await db.query(`UPDATE donation_requests SET status = 'REJECTED' WHERE id = $1`, [requestId]);
      await db.query(`UPDATE food_listings SET status = 'AVAILABLE' WHERE id = $1`, [donationReq.listing_id]);
      await db.query(
        `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
         VALUES ($1, $2, 'AVAILABLE', 'Request declined by donor; re-opened for NGOs.')`,
        [donationReq.listing_id, req.user.id]
      );
    }

    res.json({ message: `Request ${decision.toLowerCase()}ed successfully.` });
  } catch (err) {
    res.status(500).json({ message: 'Failed to respond to request.' });
  }
};

// 6. Volunteer updates handover status with 4-digit OTP check
exports.updateHandoverStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, otp, remarks } = req.body; // 'COLLECTED' or 'DISTRIBUTED'

    const listingRes = await db.query('SELECT * FROM food_listings WHERE id = $1', [id]);
    if (listingRes.rows.length === 0) return res.status(404).json({ message: 'Listing not found.' });

    const listing = listingRes.rows[0];

    if (otp) {
      const expectedOtp = status === 'COLLECTED' ? listing.pickup_otp : listing.delivery_otp;
      if (String(otp).trim() !== String(expectedOtp).trim()) {
        return res.status(400).json({ message: 'Invalid 4-digit handover OTP.' });
      }
    }

    await db.query(`UPDATE food_listings SET status = $1 WHERE id = $2`, [status, id]);
    await db.query(
      `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
       VALUES ($1, $2, $3, $4)`,
      [id, req.user.id, status, remarks || `Status verified and updated to ${status}.`]
    );

    res.json({ message: `Listing updated to ${status}` });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update handover status.' });
  }
};