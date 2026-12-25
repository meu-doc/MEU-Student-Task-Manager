// userRoutes.js - URLs under /api/users (Admin only)
const express = require('express');
const users = require('../controllers/userController');
const { requireLogin, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireLogin, requireRole('Admin'));

router.get('/', users.listUsers);
router.post('/', users.createUser);
router.put('/:id', users.updateUser);
router.patch('/:id/status', users.setUserStatus);

module.exports = router;
