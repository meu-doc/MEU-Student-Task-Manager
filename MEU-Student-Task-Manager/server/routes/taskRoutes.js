// taskRoutes.js - URLs under /api/tasks (Students: own tasks, Admin: all)
const express = require('express');
const tasks = require('../controllers/taskController');
const { requireLogin, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireLogin, requireRole('Student', 'Admin'));

router.get('/', tasks.listTasks);
router.get('/:id', tasks.getTask);
router.post('/', tasks.createTask);
router.put('/:id', tasks.updateTask);
router.patch('/:id/status', tasks.updateTaskStatus);
router.delete('/:id', tasks.deleteTask);

module.exports = router;
