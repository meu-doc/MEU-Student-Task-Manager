// =============================================================
// taskController.js - Tasks
// -------------------------------------------------------------
// Students manage ONLY tasks in their own courses.
// Admins can view, edit and delete every task.
// =============================================================

const db = require('../config/database');
const { PRIORITIES, STATUSES, cleanText, isValidDate, toId } = require('../utils/validation');
const { OVERDUE_SQL } = require('../utils/taskStats');
const { findCourseForUser } = require('./courseController');
const { createNotification } = require('./notificationController');

// Every task query joins the course (code/name) and the student (name)
const TASK_SELECT_SQL =
  'SELECT t.*, c.course_code, c.course_name, c.student_id, u.full_name AS student_name, ' +
  OVERDUE_SQL + ' AS is_overdue ' +
  'FROM task t ' +
  'JOIN course c ON c.course_id = t.course_id ' +
  'JOIN user u ON u.user_id = c.student_id ';

function formatTask(row) {
  return {
    id: row.task_id,
    courseId: row.course_id,
    courseCode: row.course_code,
    courseName: row.course_name,
    studentId: row.student_id,
    studentName: row.student_name,
    title: row.title,
    description: row.description || '',
    dueDate: row.due_date,
    priority: row.priority,
    status: row.status,
    isOverdue: Boolean(row.is_overdue),
    updatedAt: row.updated_at
  };
}

// Find one task, only if this user may see it
async function findTaskForUser(taskId, user) {
  const [rows] = await db.query(TASK_SELECT_SQL + 'WHERE t.task_id = ?', [taskId]);
  const task = rows[0];
  if (!task) {
    return null;
  }
  if (user.role === 'Student' && task.student_id !== user.user_id) {
    return null;
  }
  return task;
}

// When a task becomes Completed, tell the student
async function notifyIfCompleted(oldStatus, newStatus, task) {
  if (oldStatus !== 'Completed' && newStatus === 'Completed') {
    await createNotification(
      task.student_id,
      task.task_id,
      'Completed',
      'Task marked as Completed: "' + task.title + '" (' + task.course_code + ')'
    );
  }
}

// GET /api/tasks   (optional ?courseId=5)
async function listTasks(req, res) {
  let sql = TASK_SELECT_SQL + 'WHERE 1 = 1 ';
  const params = [];

  if (req.user.role === 'Student') {
    sql += 'AND c.student_id = ? ';
    params.push(req.user.user_id);
  }
  if (toId(req.query.courseId)) {
    sql += 'AND t.course_id = ? ';
    params.push(toId(req.query.courseId));
  }
  sql += 'ORDER BY t.due_date, t.task_id';

  const [rows] = await db.query(sql, params);
  res.json({ tasks: rows.map(formatTask) });
}

// GET /api/tasks/:id
async function getTask(req, res) {
  const task = await findTaskForUser(toId(req.params.id), req.user);
  if (!task) {
    return res.status(404).json({ error: 'Task not found.' });
  }
  res.json({ task: formatTask(task) });
}

// Check the task form. Returns { error } or { data }.
async function readTaskForm(body, user) {
  const data = {
    title: cleanText(body.title),
    description: cleanText(body.description),
    courseId: toId(body.courseId),
    dueDate: cleanText(body.dueDate),
    priority: cleanText(body.priority) || 'Medium',
    status: cleanText(body.status) || 'Pending'
  };

  if (!data.title || data.title.length > 200) {
    return { error: 'Task title is required (max 200 characters).' };
  }
  if (data.description.length > 2000) {
    return { error: 'Description is too long (max 2000 characters).' };
  }
  if (!isValidDate(data.dueDate)) {
    return { error: 'Please choose a valid due date.' };
  }
  if (!PRIORITIES.includes(data.priority)) {
    return { error: 'Priority must be Low, Medium or High.' };
  }
  if (!STATUSES.includes(data.status)) {
    return { error: 'Status must be Pending, In Progress or Completed.' };
  }
  // The course must exist AND belong to this student (admins: any course)
  const course = await findCourseForUser(data.courseId, user);
  if (!course) {
    return { error: 'Please choose one of your courses.' };
  }
  data.course = course;
  return { data: data };
}

// POST /api/tasks
async function createTask(req, res) {
  const result = await readTaskForm(req.body, req.user);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  const d = result.data;

  const [insert] = await db.query(
    'INSERT INTO task (course_id, title, description, due_date, priority, status, completed_at) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ' + (d.status === 'Completed' ? "datetime('now', 'localtime')" : 'NULL') + ')',
    [d.courseId, d.title, d.description || null, d.dueDate, d.priority, d.status]
  );
  res.status(201).json({ message: 'Task created.', id: insert.insertId });
}

// PUT /api/tasks/:id   (edit all fields)
async function updateTask(req, res) {
  const task = await findTaskForUser(toId(req.params.id), req.user);
  if (!task) {
    return res.status(404).json({ error: 'Task not found.' });
  }
  const result = await readTaskForm(req.body, req.user);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  const d = result.data;

  // An admin may only move a task to another course of the SAME student
  if (d.course.student_id !== task.student_id) {
    return res.status(400).json({ error: 'A task can only be moved to a course of the same student.' });
  }

  await db.query(
    'UPDATE task SET course_id = ?, title = ?, description = ?, due_date = ?, priority = ?, status = ?, ' +
    "completed_at = CASE WHEN ? = 'Completed' THEN COALESCE(completed_at, datetime('now', 'localtime')) ELSE NULL END " +
    'WHERE task_id = ?',
    [d.courseId, d.title, d.description || null, d.dueDate, d.priority, d.status, d.status, task.task_id]
  );
  await notifyIfCompleted(task.status, d.status, Object.assign({}, task, { title: d.title }));

  res.json({ message: 'Task updated.' });
}

// PATCH /api/tasks/:id/status   body: { status }
async function updateTaskStatus(req, res) {
  const task = await findTaskForUser(toId(req.params.id), req.user);
  if (!task) {
    return res.status(404).json({ error: 'Task not found.' });
  }
  const status = cleanText(req.body.status);
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Status must be Pending, In Progress or Completed.' });
  }

  await db.query(
    "UPDATE task SET status = ?, " +
    "completed_at = CASE WHEN ? = 'Completed' THEN COALESCE(completed_at, datetime('now', 'localtime')) ELSE NULL END " +
    'WHERE task_id = ?',
    [status, status, task.task_id]
  );
  await notifyIfCompleted(task.status, status, task);

  res.json({ message: 'Task status updated to ' + status + '.' });
}

// DELETE /api/tasks/:id
async function deleteTask(req, res) {
  const task = await findTaskForUser(toId(req.params.id), req.user);
  if (!task) {
    return res.status(404).json({ error: 'Task not found.' });
  }
  await db.query('DELETE FROM task WHERE task_id = ?', [task.task_id]);
  res.json({ message: 'Task deleted.' });
}

module.exports = {
  listTasks,
  getTask,
  createTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
  formatTask,
  TASK_SELECT_SQL
};
