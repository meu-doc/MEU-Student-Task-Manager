// authRoutes.js - URLs under /api/auth
const express = require('express');
const auth = require('../controllers/authController');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();

router.post('/login', auth.login);
router.post('/logout', auth.logout);
router.post('/register', auth.register);
router.post('/forgot-password', auth.forgotPassword);
router.post('/reset-password', auth.resetPassword);
router.get('/me', requireLogin, auth.getCurrentUser);

module.exports = router;
