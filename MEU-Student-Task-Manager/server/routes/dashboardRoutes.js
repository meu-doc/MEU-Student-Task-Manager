// dashboardRoutes.js - URLs under /api/dashboard (one per role)
const express = require('express');
const dashboard = require('../controllers/dashboardController');
const { requireLogin, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireLogin);

router.get('/student', requireRole('Student'), dashboard.getStudentDashboard);
router.get('/advisor', requireRole('Advisor'), dashboard.getAdvisorDashboard);
router.get('/admin', requireRole('Admin'), dashboard.getAdminDashboard);

module.exports = router;
