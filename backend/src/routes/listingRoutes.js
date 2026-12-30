const express = require('express');
const router = express.Router();
const { verifyToken, allowRoles } = require('../middleware/authMiddleware');
const {
  createListing,
  getDonorListings,
  getAvailableListings,
  getNearbyVolunteers,
  requestDonation,
  respondToRequest,
  updateHandoverStatus,
  getVolunteerTasks,
  getNgoDeliveries,
  submitDeliveryReport,
} = require('../controllers/listingController');

router.post('/', verifyToken, allowRoles('DONOR'), createListing);
router.get('/my', verifyToken, allowRoles('DONOR'), getDonorListings);
router.get('/available', verifyToken, getAvailableListings);
router.get('/volunteer/tasks', verifyToken, allowRoles('VOLUNTEER'), getVolunteerTasks);
router.get('/ngo/deliveries', verifyToken, allowRoles('NGO'), getNgoDeliveries);
router.get('/:listingId/volunteers/nearby', verifyToken, getNearbyVolunteers);
router.post('/:id/request', verifyToken, allowRoles('NGO'), requestDonation);
router.post('/:id/report', verifyToken, allowRoles('NGO'), submitDeliveryReport);
router.patch('/requests/:requestId/respond', verifyToken, allowRoles('DONOR'), respondToRequest);
router.patch('/:id/status', verifyToken, allowRoles('VOLUNTEER', 'NGO', 'DONOR'), updateHandoverStatus);

module.exports = router;