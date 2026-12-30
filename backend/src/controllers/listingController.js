const db = require('../config/db');

const BIKE_SPEED_KMH = 25;
const PICKUP_BUFFER_MINS = 15;
const MAX_MATCH_DISTANCE_KM = 8; // Strict rule: Volunteer must be within 8km of Donor OR NGO

const LOCALITY_COORDS = {
  Sholinganallur: { lat: 12.9010, lng: 80.2279 },
  Semmancheri: { lat: 12.8685, lng: 80.2266 },
  Thoraipakkam: { lat: 12.9416, lng: 80.2362 },
  Velachery: { lat: 12.9815, lng: 80.2180 },
  Adyar: { lat: 13.0012, lng: 80.2565 },
  Tambaram: { lat: 12.9249, lng: 80.1000 },
};

const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (val) => (val * Math.PI) / 180;
  const R = 6371;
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

const getUrgencyPriority = (deadline) => {
  const minsLeft = (new Date(deadline) - new Date()) / 60000;
  if (minsLeft <= 120) return 'CRITICAL';
  if (minsLeft <= 240) return 'HIGH';
  return 'NORMAL';
};

// 1. Donor publishes surplus food (OTP generated only when NGO/Volunteer is assigned)
exports.createListing = async (req, res) => {
  try {
    const {
      title,
      food_type,
      quantity_servings,
      hours_valid,
      consume_by_deadline,
      pickup_address,
      locality,
      latitude,
      longitude,
    } = req.body;

    const now = new Date();
    let deadlineDate;
    if (Number(hours_valid) > 0) {
      deadlineDate = new Date(now.getTime() + Number(hours_valid) * 60 * 60 * 1000);
    } else if (consume_by_deadline) {
      const parsed = new Date(consume_by_deadline);
      deadlineDate =
        !isNaN(parsed.getTime()) && parsed > now
          ? parsed
          : new Date(now.getTime() + 4 * 60 * 60 * 1000);
    } else {
      deadlineDate = new Date(now.getTime() + 4 * 60 * 60 * 1000);
    }

    const coords = LOCALITY_COORDS[locality] || LOCALITY_COORDS.Sholinganallur;
    const finalLat = latitude || coords.lat;
    const finalLng = longitude || coords.lng;

    const result = await db.query(
      `INSERT INTO food_listings 
       (donor_id, title, food_type, total_servings, remaining_servings, prepared_at, consume_by_deadline, pickup_address, locality, latitude, longitude, pickup_otp, delivery_otp)
       VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9, $10, '', '')
       RETURNING *`,
      [
        req.user.id,
        title,
        food_type,
        quantity_servings,
        now.toISOString(),
        deadlineDate.toISOString(),
        pickup_address,
        locality,
        finalLat,
        finalLng,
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

// 2. Donor fetches own listings (sees ONLY pickup_otp, NOT delivery_otp)
exports.getDonorListings = async (req, res) => {
  try {
    const listingsRes = await db.query(
      `SELECT fl.id, fl.donor_id, fl.title, fl.food_type, fl.total_servings, fl.remaining_servings,
              fl.prepared_at, fl.consume_by_deadline, fl.pickup_address, fl.locality,
              fl.latitude, fl.longitude, fl.status, fl.pickup_otp, fl.created_at,
              u.organization_name AS donor_name, u.mobile_number AS donor_mobile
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

// 3. NGO discovers active listings (NO OTPs exposed here) + sorted by distance
exports.getAvailableListings = async (req, res) => {
  try {
    const ngoCoords = LOCALITY_COORDS[req.user?.locality] || LOCALITY_COORDS.Velachery;
    const { ngoLat = ngoCoords.lat, ngoLng = ngoCoords.lng } = req.query;

    const result = await db.query(
      `SELECT fl.id, fl.donor_id, fl.title, fl.food_type, fl.total_servings, fl.remaining_servings,
              fl.prepared_at, fl.consume_by_deadline, fl.pickup_address, fl.locality,
              fl.latitude, fl.longitude, fl.status, fl.created_at,
              u.organization_name AS donor_name, u.mobile_number AS donor_mobile
       FROM food_listings fl
       JOIN users u ON fl.donor_id = u.id
       WHERE fl.status IN ('AVAILABLE', 'REQUESTED')
         AND fl.remaining_servings > 0
         AND fl.consume_by_deadline > NOW()`
    );

    const nowMs = Date.now();

    const ranked = result.rows
      .map((item) => {
        const distance_km = calculateDistanceKm(
          Number(ngoLat),
          Number(ngoLng),
          Number(item.latitude),
          Number(item.longitude)
        );
        const mins_left = Math.max(
          0,
          Math.round((new Date(item.consume_by_deadline).getTime() - nowMs) / 60000)
        );
        const est_travel_mins =
          Math.ceil((distance_km / BIKE_SPEED_KMH) * 60) + PICKUP_BUFFER_MINS;

        return {
          ...item,
          quantity_servings: item.remaining_servings,
          distance_km,
          est_travel_mins,
          mins_left,
          is_reachable: mins_left >= est_travel_mins,
          urgency: getUrgencyPriority(item.consume_by_deadline),
        };
      })
      .sort((a, b) => a.distance_km - b.distance_km);

    res.json(ranked);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch available food.' });
  }
};

// 3b. STRICT Volunteer Matching: only volunteers near Donor OR NGO (<= 8 km)
exports.getNearbyVolunteers = async (req, res) => {
  try {
    const { listingId } = req.params;
    const listingRes = await db.query(
      `SELECT id, title, locality, latitude, longitude, pickup_address, status
       FROM food_listings WHERE id = $1`,
      [listingId]
    );
    if (listingRes.rows.length === 0) {
      return res.status(404).json({ message: 'Listing not found.' });
    }
    const listing = listingRes.rows[0];
    const ngoCoords = LOCALITY_COORDS[req.user?.locality] || LOCALITY_COORDS.Velachery;

    const volRes = await db.query(
      `SELECT id, name, email, mobile_number, locality, latitude, longitude, is_available
       FROM users
       WHERE role = 'VOLUNTEER' AND is_available = TRUE`
    );

    const volunteers = volRes.rows
      .map((v) => {
        const vCoords = LOCALITY_COORDS[v.locality] || { lat: v.latitude, lng: v.longitude };
        const distToDonor = calculateDistanceKm(
          Number(vCoords.lat),
          Number(vCoords.lng),
          Number(listing.latitude),
          Number(listing.longitude)
        );
        const distToNgo = calculateDistanceKm(
          Number(vCoords.lat),
          Number(vCoords.lng),
          Number(ngoCoords.lat),
          Number(ngoCoords.lng)
        );
        const nearest_km = Math.min(distToDonor, distToNgo);
        const nearest_to = distToDonor <= distToNgo ? 'Donor' : 'NGO';

        return {
          ...v,
          distance_to_donor_km: distToDonor,
          distance_to_ngo_km: distToNgo,
          nearest_km,
          nearest_to,
          is_suggested: true,
        };
      })
      .filter((v) => v.nearest_km <= MAX_MATCH_DISTANCE_KM)
      .sort((a, b) => a.nearest_km - b.nearest_km);

    res.json({ listing, volunteers });
  } catch (err) {
    console.error('Nearby volunteers error:', err);
    res.status(500).json({ message: 'Failed to fetch registered volunteers.' });
  }
};

// 4. NGO requests donation & assigns real Volunteer -> Generates OTP #1 (pickup_otp)
exports.requestDonation = async (req, res) => {
  try {
    const { id } = req.params;
    const { claimed_servings, request_note, volunteer_name, volunteer_phone } = req.body;

    const listingRes = await db.query('SELECT * FROM food_listings WHERE id = $1', [id]);
    if (listingRes.rows.length === 0) {
      return res.status(404).json({ message: 'Listing not found.' });
    }

    const listing = listingRes.rows[0];
    const servingsToClaim = Number(claimed_servings) || listing.remaining_servings;

    if (servingsToClaim > listing.remaining_servings) {
      return res.status(400).json({ message: 'Requested servings exceed available quantity.' });
    }

    const formattedNote = [
      volunteer_name ? `Volunteer: ${volunteer_name.trim()}` : null,
      volunteer_phone ? `Phone: ${volunteer_phone.trim()}` : null,
      request_note ? `Note: ${request_note.trim()}` : null,
    ]
      .filter(Boolean)
      .join(' | ');

    const finalNote = formattedNote || 'Ready for immediate pickup';

    // Generate OTP #1 (pickup_otp) when volunteer is assigned
    const pickup_otp = String(Math.floor(1000 + Math.random() * 9000));

    const reqRes = await db.query(
      `INSERT INTO donation_requests (listing_id, ngo_id, claimed_servings, request_note)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [id, req.user.id, servingsToClaim, finalNote]
    );

    await db.query(
      `UPDATE food_listings SET status = 'REQUESTED', pickup_otp = $1 WHERE id = $2`,
      [pickup_otp, id]
    );
    await db.query(
      `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
       VALUES ($1, $2, 'REQUESTED', $3)`,
      [id, req.user.id, `Volunteer assigned & ${servingsToClaim} servings requested (${finalNote})`]
    );

    res.status(201).json(reqRes.rows[0]);
  } catch (err) {
    console.error('Request donation error:', err);
    res.status(500).json({ message: 'Failed to submit donation request.' });
  }
};

// 5. Donor approves/rejects NGO request (returns ONLY pickup_otp to Donor)
exports.respondToRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { decision } = req.body;

    const reqRes = await db.query('SELECT * FROM donation_requests WHERE id = $1', [requestId]);
    if (reqRes.rows.length === 0) return res.status(404).json({ message: 'Request not found.' });

    const donationReq = reqRes.rows[0];
    const listingRes = await db.query('SELECT * FROM food_listings WHERE id = $1', [donationReq.listing_id]);
    const listing = listingRes.rows[0];

    if (decision === 'ACCEPT') {
      const pickup_otp = listing.pickup_otp || String(Math.floor(1000 + Math.random() * 9000));
      await db.query(`UPDATE donation_requests SET status = 'ACCEPTED' WHERE id = $1`, [requestId]);
      await db.query(
        `UPDATE food_listings 
         SET remaining_servings = GREATEST(remaining_servings - $1, 0),
             status = 'ACCEPTED',
             pickup_otp = $2
         WHERE id = $3`,
        [donationReq.claimed_servings, pickup_otp, donationReq.listing_id]
      );
      await db.query(
        `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
         VALUES ($1, $2, 'ACCEPTED', 'NGO request approved; volunteer pickup unlocked with 4-digit Pickup OTP.')`,
        [donationReq.listing_id, req.user.id]
      );
      return res.json({
        message: 'Request accepted successfully.',
        pickup_otp,
      });
    } else {
      await db.query(`UPDATE donation_requests SET status = 'REJECTED' WHERE id = $1`, [requestId]);
      await db.query(
        `UPDATE food_listings SET status = 'AVAILABLE', pickup_otp = '' WHERE id = $1`,
        [donationReq.listing_id]
      );
      await db.query(
        `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
         VALUES ($1, $2, 'AVAILABLE', 'Request declined by donor; re-opened for NGOs.')`,
        [donationReq.listing_id, req.user.id]
      );
      return res.json({ message: 'Request rejected successfully.' });
    }
  } catch (err) {
    res.status(500).json({ message: 'Failed to respond to request.' });
  }
};

// 6. Rapido-style 2-OTP Verification (One-time use)
exports.updateHandoverStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, otp, remarks } = req.body; // 'COLLECTED' or 'DISTRIBUTED'

    const listingRes = await db.query('SELECT * FROM food_listings WHERE id = $1', [id]);
    if (listingRes.rows.length === 0) return res.status(404).json({ message: 'Listing not found.' });

    const listing = listingRes.rows[0];

    if (status === 'COLLECTED') {
      if (!listing.pickup_otp) {
        return res.status(400).json({ message: 'No active Pickup OTP found (already used or expired).' });
      }
      if (String(otp || '').trim() !== String(listing.pickup_otp).trim()) {
        return res.status(400).json({ message: 'Invalid 4-digit Pickup OTP.' });
      }

      const delivery_otp = String(Math.floor(1000 + Math.random() * 9000));
      await db.query(
        `UPDATE food_listings SET status = 'COLLECTED', pickup_otp = '', delivery_otp = $1 WHERE id = $2`,
        [delivery_otp, id]
      );
      await db.query(
        `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
         VALUES ($1, $2, 'COLLECTED', $3)`,
        [id, req.user.id, remarks || 'Food picked up and verified with Donor Pickup OTP.']
      );

      return res.json({
        message: 'Pickup verified! Delivery OTP has been generated for the NGO.',
        status: 'COLLECTED',
      });
    }

    if (status === 'DISTRIBUTED') {
      if (!listing.delivery_otp) {
        return res.status(400).json({ message: 'No active Delivery OTP found (already used or pickup not verified).' });
      }
      if (String(otp || '').trim() !== String(listing.delivery_otp).trim()) {
        return res.status(400).json({ message: 'Invalid 4-digit Delivery OTP.' });
      }

      await db.query(
        `UPDATE food_listings SET status = 'DISTRIBUTED', delivery_otp = '' WHERE id = $1`,
        [id]
      );
      await db.query(
        `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
         VALUES ($1, $2, 'DISTRIBUTED', $3)`,
        [id, req.user.id, remarks || 'Food safely delivered and verified with NGO Delivery OTP.']
      );

      return res.json({
        message: 'Delivery verified! Donor & NGO updated to DISTRIBUTED.',
        status: 'DISTRIBUTED',
      });
    }

    // For intermediate ride statuses like 'RIDE_STARTED' or 'REACHED_LOCATION'
    await db.query(
      `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
       VALUES ($1, $2, $3, $4)`,
      [id, req.user.id, status, remarks || `Status updated to ${status}.`]
    );

    res.json({ message: `Status updated to ${status}`, status });
  } catch (err) {
    console.error('Handover error:', err);
    res.status(500).json({ message: 'Failed to update handover status.' });
  }
};

// 7. Volunteer fetches active tasks + completed ratings
exports.getVolunteerTasks = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT fl.id, fl.donor_id, fl.title, fl.food_type, fl.total_servings, fl.remaining_servings,
              fl.prepared_at, fl.consume_by_deadline, fl.pickup_address, fl.locality,
              fl.latitude, fl.longitude, fl.status, fl.created_at,
              u.organization_name AS donor_name, u.mobile_number AS donor_mobile,
              (SELECT sh.remarks FROM status_history sh
               WHERE sh.listing_id = fl.id AND sh.remarks LIKE 'NGO Report:%'
               ORDER BY sh.changed_at DESC LIMIT 1) AS ngo_report
       FROM food_listings fl
       JOIN users u ON fl.donor_id = u.id
       WHERE fl.status IN ('ACCEPTED', 'RIDE_STARTED', 'REACHED_LOCATION', 'COLLECTED', 'IN_TRANSIT', 'DISTRIBUTED')
       ORDER BY fl.created_at DESC`
    );

    const tasks = result.rows.map((item) => ({
      ...item,
      quantity_servings: item.remaining_servings,
    }));

    res.json(tasks);
  } catch (err) {
    console.error('Get volunteer tasks error:', err);
    res.status(500).json({ message: 'Failed to fetch volunteer tasks.' });
  }
};

// 8. NGO fetches its active & completed deliveries (with reported status from DB)
exports.getNgoDeliveries = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT fl.id, fl.donor_id, fl.title, fl.food_type, fl.total_servings, fl.remaining_servings,
              fl.prepared_at, fl.consume_by_deadline, fl.pickup_address, fl.locality,
              fl.status, fl.delivery_otp, fl.created_at,
              u.organization_name AS donor_name, u.mobile_number AS donor_mobile,
              dr.claimed_servings, dr.request_note,
              (SELECT sh.remarks FROM status_history sh
               WHERE sh.listing_id = fl.id AND sh.remarks LIKE 'NGO Report:%'
               ORDER BY sh.changed_at DESC LIMIT 1) AS ngo_report
       FROM donation_requests dr
       JOIN food_listings fl ON dr.listing_id = fl.id
       JOIN users u ON fl.donor_id = u.id
       WHERE dr.ngo_id = $1
         AND fl.status IN ('ACCEPTED', 'COLLECTED', 'IN_TRANSIT', 'DISTRIBUTED')
       ORDER BY fl.created_at DESC`,
      [req.user.id]
    );

    const deliveries = result.rows.map((item) => {
      const hasReport = Boolean(item.ngo_report);
      const ratingMatch = item.ngo_report?.match(/Volunteer Rating:\s*(\d)\/5/);
      return {
        ...item,
        quantity_servings: item.claimed_servings || item.total_servings,
        reported: hasReport,
        rating: ratingMatch ? Number(ratingMatch[1]) : null,
      };
    });

    res.json(deliveries);
  } catch (err) {
    console.error('Get NGO deliveries error:', err);
    res.status(500).json({ message: 'Failed to fetch NGO deliveries.' });
  }
};

// 9. NGO submits Delivery Report, Volunteer Rating (1-5), or Complaint -> updates Donor Audit Trail
exports.submitDeliveryReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, issue_type, report_note } = req.body; // issue_type: 'NO_ISSUE' | 'COMPLAINT'

    const listingRes = await db.query('SELECT * FROM food_listings WHERE id = $1', [id]);
    if (listingRes.rows.length === 0) {
      return res.status(404).json({ message: 'Listing not found.' });
    }

    const cleanRating = Math.min(5, Math.max(1, Number(rating) || 5));
    const statusLabel = issue_type === 'COMPLAINT' ? 'COMPLAINT REPORTED' : 'RECEIVED SUCCESSFULLY (No issues)';
    const remarks = `NGO Report: ${statusLabel} | Volunteer Rating: ${cleanRating}/5${report_note ? ` | Note: ${report_note.trim()}` : ''}`;

    await db.query(
      `INSERT INTO status_history (listing_id, changed_by, new_status, remarks)
       VALUES ($1, $2, 'DISTRIBUTED', $3)`,
      [id, req.user.id, remarks]
    );

    res.json({
      message: 'Report sent to Donor & Volunteer rating saved!',
      rating: cleanRating,
      issue_type: issue_type || 'NO_ISSUE',
    });
  } catch (err) {
    console.error('Delivery report error:', err);
    res.status(500).json({ message: 'Failed to submit delivery report.' });
  }
};