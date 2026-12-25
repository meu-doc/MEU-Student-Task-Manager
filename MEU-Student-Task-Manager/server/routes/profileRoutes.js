// profileRoutes.js - URLs under /api/profile (any logged-in user)
const express = require('express');
const profile = require('../controllers/profileController');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();

router.use(requireLogin); // every route below needs a login

router.put('/', profile.updateProfile);
router.put('/password', profile.changePassword);

module.exports = router;
