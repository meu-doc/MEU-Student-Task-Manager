// courseRoutes.js - URLs under /api/courses (Students: own courses, Admin: all)
const express = require('express');
const courses = require('../controllers/courseController');
const { requireLogin, requireRole } = require('../middleware/auth');

const router = express.Router();

// Advisors cannot manage courses, so only Student and Admin may enter
router.use(requireLogin, requireRole('Student', 'Admin'));

router.get('/', courses.listCourses);
router.get('/:id', courses.getCourse);
router.post('/', courses.createCourse);
router.put('/:id', courses.updateCourse);
router.delete('/:id', courses.deleteCourse);

module.exports = router;
