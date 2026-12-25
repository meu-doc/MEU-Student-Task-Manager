// advisorRoutes.js - URLs under /api/advisor (Advisor only)
const express = require('express');
const advisor = require('../controllers/advisorController');
const { requireLogin, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireLogin, requireRole('Advisor'));

router.get('/students', advisor.listAssignedStudents);
router.get('/students/:id/report', advisor.getStudentProgress);
router.post('/students/:id/reports', advisor.generateReport);

module.exports = router;
