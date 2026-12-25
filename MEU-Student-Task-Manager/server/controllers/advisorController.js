// =============================================================
// advisorController.js - Advisor features (read-only + reports)
// -------------------------------------------------------------
// An advisor can ONLY see students linked to them in the
// ADVISOR_STUDENT table. Any other student returns 403 Forbidden.
// =============================================================

const db = require('../config/database');
const { toId } = require('../utils/validation');
const { calculateTaskStats } = require('../utils/taskStats');
const { TASK_SELECT_SQL, formatTask } = require('./taskController');

// Is this student assigned to this advisor?
async function isAssigned(advisorId, studentId) {
  const [rows] = await db.query(
    'SELECT 1 FROM advisor_student WHERE advisor_id = ? AND student_id = ?',
    [advisorId, studentId]
  );
  return rows.length > 0;
}

// All students of one advisor, each with task statistics.
// Used by the Students List page and the Advisor Dashboard.
async function getAssignedStudentsWithStats(advisorId) {
  const [students] = await db.query(
    'SELECT u.user_id, u.full_name, u.email, u.university_id, u.is_active ' +
    'FROM advisor_student a JOIN user u ON u.user_id = a.student_id ' +
    'WHERE a.advisor_id = ? ORDER BY u.full_name',
    [advisorId]
  );
  if (students.length === 0) {
    return [];
  }

  // Load the tasks of all these students in ONE query
  const studentIds = students.map(function (s) { return s.user_id; });
  const [taskRows] = await db.query(
    TASK_SELECT_SQL + 'WHERE c.student_id IN (' + db.placeholders(studentIds) + ')', studentIds);

  return students.map(function (student) {
    const studentTasks = taskRows.filter(function (t) { return t.student_id === student.user_id; });
    return {
      id: student.user_id,
      fullName: student.full_name,
      email: student.email,
      universityId: student.university_id,
      isActive: Boolean(student.is_active),
      stats: calculateTaskStats(studentTasks)
    };
  });
}

// GET /api/advisor/students
async function listAssignedStudents(req, res) {
  const students = await getAssignedStudentsWithStats(req.user.user_id);
  res.json({ students: students });
}

function formatReport(row) {
  if (!row) {
    return null;
  }
  return {
    id: row.report_id,
    total: row.total_tasks,
    completed: row.completed_tasks,
    pending: row.pending_tasks,
    overdue: row.overdue_tasks,
    completionRate: Number(row.completion_rate),
    generatedAt: row.generated_at
  };
}

// Shared check for the two report routes below.
// Returns the student row, or sends an error and returns null.
async function loadAssignedStudent(req, res) {
  const studentId = toId(req.params.id);
  const [rows] = await db.query(
    "SELECT user_id, full_name, email, university_id FROM user WHERE user_id = ? AND role = 'Student'",
    [studentId]
  );
  if (rows.length === 0) {
    res.status(404).json({ error: 'Student not found.' });
    return null;
  }
  if (!(await isAssigned(req.user.user_id, studentId))) {
    res.status(403).json({ error: 'This student is not assigned to you.' });
    return null;
  }
  return rows[0];
}

// GET /api/advisor/students/:id/report
// Live statistics, the full task list, and the latest saved report.
async function getStudentProgress(req, res) {
  const student = await loadAssignedStudent(req, res);
  if (!student) {
    return;
  }

  const [taskRows] = await db.query(
    TASK_SELECT_SQL + 'WHERE c.student_id = ? ORDER BY t.due_date', [student.user_id]);
  const [reports] = await db.query(
    'SELECT * FROM progress_report WHERE student_id = ? AND advisor_id = ? ' +
    'ORDER BY generated_at DESC, report_id DESC LIMIT 1',
    [student.user_id, req.user.user_id]
  );

  res.json({
    student: {
      id: student.user_id,
      fullName: student.full_name,
      email: student.email,
      universityId: student.university_id
    },
    stats: calculateTaskStats(taskRows),
    tasks: taskRows.map(formatTask),
    latestReport: formatReport(reports[0])
  });
}

// POST /api/advisor/students/:id/reports  -> save a snapshot report
async function generateReport(req, res) {
  const student = await loadAssignedStudent(req, res);
  if (!student) {
    return;
  }

  const [taskRows] = await db.query(TASK_SELECT_SQL + 'WHERE c.student_id = ?', [student.user_id]);
  const stats = calculateTaskStats(taskRows);
  const exactRate = stats.total === 0 ? 0 : (stats.completed / stats.total) * 100;

  const [insert] = await db.query(
    'INSERT INTO progress_report (student_id, advisor_id, total_tasks, completed_tasks, ' +
    'pending_tasks, overdue_tasks, completion_rate) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [student.user_id, req.user.user_id, stats.total, stats.completed, stats.pending, stats.overdue, exactRate.toFixed(2)]
  );
  const [rows] = await db.query('SELECT * FROM progress_report WHERE report_id = ?', [insert.insertId]);

  res.status(201).json({ message: 'Progress report generated.', report: formatReport(rows[0]) });
}

module.exports = {
  listAssignedStudents,
  getStudentProgress,
  generateReport,
  getAssignedStudentsWithStats
};
