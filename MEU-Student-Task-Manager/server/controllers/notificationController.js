// =============================================================
// notificationController.js - Notifications
// -------------------------------------------------------------
// Notifications are created in two ways:
//   1. When something happens (e.g. a task is marked Completed),
//      using createNotification().
//   2. Deadline checks: each time a student opens their dashboard or
//      notifications, generateDeadlineNotifications() adds a reminder
//      for tasks due today/tomorrow and an alert for overdue tasks
//      (only once per task).
// =============================================================

const db = require('../config/database');
const { toId } = require('../utils/validation');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-12-12" -> "Dec 12, 2026"
function formatDate(dateText) {
  const parts = dateText.split('-');
  return MONTHS[Number(parts[1]) - 1] + ' ' + parts[2] + ', ' + parts[0];
}

// Save one notification for a user
async function createNotification(userId, taskId, type, message) {
  await db.query(
    'INSERT INTO notification (user_id, task_id, type, message) VALUES (?, ?, ?, ?)',
    [userId, taskId, type, message]
  );
}

// Has this task already received a notification of this type?
async function alreadyNotified(taskId, type) {
  const [rows] = await db.query(
    'SELECT notification_id FROM notification WHERE task_id = ? AND type = ?',
    [taskId, type]
  );
  return rows.length > 0;
}

// Create due-soon reminders and overdue alerts for one student
async function generateDeadlineNotifications(studentId) {
  const [tasks] = await db.query(
    'SELECT t.task_id, t.title, t.due_date, c.course_code, ' +
    "       CAST(julianday(t.due_date) - julianday('now', 'localtime', 'start of day') AS INTEGER) AS days_left " +
    'FROM task t JOIN course c ON c.course_id = t.course_id ' +
    "WHERE c.student_id = ? AND t.status <> 'Completed' AND t.due_date <= date('now', 'localtime', '+1 day')",
    [studentId]
  );

  for (const task of tasks) {
    const label = '"' + task.title + '" (' + task.course_code + ')';
    const daysLeft = Number(task.days_left);

    if (daysLeft < 0) {
      if (!(await alreadyNotified(task.task_id, 'Overdue'))) {
        await createNotification(studentId, task.task_id, 'Overdue',
          'Overdue alert: ' + label + ' was due ' + formatDate(task.due_date));
      }
    } else if (!(await alreadyNotified(task.task_id, 'Reminder'))) {
      const when = daysLeft === 0 ? 'today' : 'tomorrow';
      await createNotification(studentId, task.task_id, 'Reminder',
        'Task due ' + when + ': ' + label);
    }
  }
}

// GET /api/notifications
async function listNotifications(req, res) {
  if (req.user.role === 'Student') {
    await generateDeadlineNotifications(req.user.user_id);
  }
  const [rows] = await db.query(
    'SELECT * FROM notification WHERE user_id = ? ORDER BY created_at DESC, notification_id DESC',
    [req.user.user_id]
  );
  res.json({
    notifications: rows.map(function (n) {
      return {
        id: n.notification_id,
        type: n.type,
        message: n.message,
        isRead: Boolean(n.is_read),
        createdAt: n.created_at
      };
    })
  });
}

// GET /api/notifications/unread-count   (for the red dot on the bell)
async function getUnreadCount(req, res) {
  if (req.user.role === 'Student') {
    await generateDeadlineNotifications(req.user.user_id);
  }
  const [rows] = await db.query(
    'SELECT COUNT(*) AS unread FROM notification WHERE user_id = ? AND is_read = 0',
    [req.user.user_id]
  );
  res.json({ unread: Number(rows[0].unread) });
}

// PATCH /api/notifications/:id/read
async function markAsRead(req, res) {
  // "AND user_id = ?" makes sure users can only change their own notifications
  const [result] = await db.query(
    'UPDATE notification SET is_read = 1 WHERE notification_id = ? AND user_id = ?',
    [toId(req.params.id), req.user.user_id]
  );
  if (result.affectedRows === 0) {
    return res.status(404).json({ error: 'Notification not found.' });
  }
  res.json({ message: 'Notification marked as read.' });
}

// PATCH /api/notifications/read-all
async function markAllAsRead(req, res) {
  await db.query('UPDATE notification SET is_read = 1 WHERE user_id = ?', [req.user.user_id]);
  res.json({ message: 'All notifications marked as read.' });
}

module.exports = {
  createNotification,
  generateDeadlineNotifications,
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead
};
