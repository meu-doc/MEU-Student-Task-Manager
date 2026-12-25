// =============================================================
// dashboardController.js - Data for the three dashboards
// =============================================================

const db = require('../config/database');
const { calculateTaskStats } = require('../utils/taskStats');
const { TASK_SELECT_SQL, formatTask } = require('./taskController');
const { getAssignedStudentsWithStats } = require('./advisorController');
const { generateDeadlineNotifications } = require('./notificationController');

// Sort helper: newest first by a date-time text field
function newestFirst(a, b) {
  return a.date < b.date ? 1 : -1;
}

// GET /api/dashboard/student
async function getStudentDashboard(req, res) {
  const studentId = req.user.user_id;
  await generateDeadlineNotifications(studentId);

  const [taskRows] = await db.query(TASK_SELECT_SQL + 'WHERE c.student_id = ? ORDER BY t.due_date', [studentId]);
  const [courseRows] = await db.query('SELECT COUNT(*) AS total FROM course WHERE student_id = ?', [studentId]);
  const tasks = taskRows.map(formatTask);

  // Upcoming: not completed, due from today up to 7 days ahead
  const [upcomingRows] = await db.query(
    TASK_SELECT_SQL +
    "WHERE c.student_id = ? AND t.status <> 'Completed' " +
    "AND t.due_date BETWEEN date('now', 'localtime') AND date('now', 'localtime', '+7 day') " +
    'ORDER BY t.due_date LIMIT 5',
    [studentId]
  );

  // Recent: the tasks changed most recently
  const recent = tasks.slice().sort(function (a, b) {
    return a.updatedAt < b.updatedAt ? 1 : -1;
  }).slice(0, 5);

  res.json({
    stats: calculateTaskStats(taskRows),
    courseCount: Number(courseRows[0].total),
    upcoming: upcomingRows.map(formatTask),
    recent: recent
  });
}

// GET /api/dashboard/advisor
async function getAdvisorDashboard(req, res) {
  const students = await getAssignedStudentsWithStats(req.user.user_id);

  // Add up the statistics of all assigned students
  const totals = { completed: 0, pending: 0, inProgress: 0, overdue: 0, total: 0 };
  students.forEach(function (s) {
    totals.completed += s.stats.completed;
    totals.pending += s.stats.pending;
    totals.inProgress += s.stats.inProgress;
    totals.overdue += s.stats.overdue;
    totals.total += s.stats.total;
  });

  // Recent activity: latest changed tasks of assigned students
  let recentActivity = [];
  if (students.length > 0) {
    const ids = students.map(function (s) { return s.id; });
    const [rows] = await db.query(
      TASK_SELECT_SQL + 'WHERE c.student_id IN (' + db.placeholders(ids) + ') ORDER BY t.updated_at DESC LIMIT 5', ids);
    recentActivity = rows.map(formatTask);
  }

  res.json({
    studentCount: students.length,
    totals: totals,
    students: students,
    recentActivity: recentActivity
  });
}

// GET /api/dashboard/admin
async function getAdminDashboard(req, res) {
  const [roleRows] = await db.query(
    'SELECT role, COUNT(*) AS total, SUM(is_active) AS active FROM user GROUP BY role');
  const [courseRows] = await db.query('SELECT COUNT(*) AS total FROM course');
  const [taskRows] = await db.query(TASK_SELECT_SQL);

  const users = { Student: 0, Advisor: 0, Admin: 0, total: 0, active: 0 };
  roleRows.forEach(function (row) {
    users[row.role] = Number(row.total);
    users.total += Number(row.total);
    users.active += Number(row.active);
  });

  // Recent system activity (the 2 latest of each kind), built from the created/updated dates
  // already stored in the USER, COURSE and TASK tables.
  const [newUsers] = await db.query(
    'SELECT full_name, email, role, created_at FROM user ORDER BY created_at DESC LIMIT 2');
  const [changedCourses] = await db.query(
    'SELECT course_code, course_name, created_at, updated_at FROM course ORDER BY updated_at DESC LIMIT 2');
  const [changedTasks] = await db.query(
    'SELECT t.title, t.created_at, t.updated_at, c.course_code FROM task t ' +
    'JOIN course c ON c.course_id = t.course_id ORDER BY t.updated_at DESC LIMIT 2');

  let activity = [];
  newUsers.forEach(function (u) {
    activity.push({ category: 'Users', title: 'New ' + u.role + ' Account Created',
      details: 'Added ' + u.full_name + ' (' + u.email + ')', date: u.created_at });
  });
  changedCourses.forEach(function (c) {
    const isNew = c.created_at === c.updated_at;
    activity.push({ category: 'Courses', title: isNew ? 'Course Record Created' : 'Course Record Updated',
      details: c.course_code + ' · ' + c.course_name, date: c.updated_at });
  });
  changedTasks.forEach(function (t) {
    const isNew = t.created_at === t.updated_at;
    activity.push({ category: 'Tasks', title: isNew ? 'Task Record Created' : 'Task Record Updated',
      details: '"' + t.title + '" in ' + t.course_code, date: t.updated_at });
  });
  activity = activity.sort(newestFirst).slice(0, 5);

  res.json({
    users: users,
    courseCount: Number(courseRows[0].total),
    taskStats: calculateTaskStats(taskRows),
    recentActivity: activity
  });
}

module.exports = { getStudentDashboard, getAdvisorDashboard, getAdminDashboard };
