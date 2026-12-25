// notificationRoutes.js - URLs under /api/notifications (own notifications only)
const express = require('express');
const notifications = require('../controllers/notificationController');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();

router.use(requireLogin);

router.get('/', notifications.listNotifications);
router.get('/unread-count', notifications.getUnreadCount);
router.patch('/read-all', notifications.markAllAsRead);
router.patch('/:id/read', notifications.markAsRead);

module.exports = router;
