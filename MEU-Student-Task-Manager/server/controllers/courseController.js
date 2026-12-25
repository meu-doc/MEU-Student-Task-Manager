// =============================================================
// courseController.js - Courses
// -------------------------------------------------------------
// Students manage ONLY their own courses.
// Admins manage all courses (and choose which student owns one).
// =============================================================

const db = require('../config/database');
const { cleanText, toId } = require('../utils/validation');
const { OVERDUE_SQL } = require('../utils/taskStats');

function formatCourse(row) {
  return {
    id: row.course_id,
    studentId: row.student_id,
    studentName: row.student_name,
    code: row.course_code,
    name: row.course_name,
    semester: row.semester,
    taskCount: Number(row.task_count || 0),
    inProgressCount: Number(row.in_progress_count || 0),
    overdueCount: Number(row.overdue_count || 0)
  };
}

// Course list query with task counts for each course
const COURSE_LIST_SQL =
  'SELECT c.*, u.full_name AS student_name, ' +
  '       COUNT(t.task_id) AS task_count, ' +
  "       SUM(t.status = 'In Progress') AS in_progress_count, " +
  '       SUM(' + OVERDUE_SQL + ') AS overdue_count ' +
  'FROM course c ' +
  'JOIN user u ON u.user_id = c.student_id ' +
  'LEFT JOIN task t ON t.course_id = c.course_id ';

// Find one course, but only if this user is allowed to see it.
// Students: only their own. Admins: any course.
async function findCourseForUser(courseId, user) {
  const [rows] = await db.query(
    'SELECT c.*, u.full_name AS student_name FROM course c ' +
    'JOIN user u ON u.user_id = c.student_id WHERE c.course_id = ?',
    [courseId]
  );
  const course = rows[0];
  if (!course) {
    return null;
  }
  if (user.role === 'Student' && course.student_id !== user.user_id) {
    return null; // treat other students' courses as "not found"
  }
  return course;
}

// GET /api/courses
async function listCourses(req, res) {
  let sql = COURSE_LIST_SQL;
  const params = [];
  if (req.user.role === 'Student') {
    sql += 'WHERE c.student_id = ? ';
    params.push(req.user.user_id);
  }
  sql += 'GROUP BY c.course_id ORDER BY c.course_code';

  const [rows] = await db.query(sql, params);
  res.json({ courses: rows.map(formatCourse) });
}

// GET /api/courses/:id   -> one course and its tasks
async function getCourse(req, res) {
  const course = await findCourseForUser(toId(req.params.id), req.user);
  if (!course) {
    return res.status(404).json({ error: 'Course not found.' });
  }

  const [tasks] = await db.query(
    'SELECT t.*, ' + OVERDUE_SQL + ' AS is_overdue FROM task t WHERE t.course_id = ? ORDER BY t.due_date',
    [course.course_id]
  );

  res.json({
    course: formatCourse(course),
    tasks: tasks.map(function (t) {
      return {
        id: t.task_id,
        title: t.title,
        dueDate: t.due_date,
        priority: t.priority,
        status: t.status,
        isOverdue: Boolean(t.is_overdue)
      };
    })
  });
}

// Check the course form. Returns { error } or { data }.
async function readCourseForm(body, user) {
  const data = {
    code: cleanText(body.code).toUpperCase(),
    name: cleanText(body.name),
    semester: cleanText(body.semester),
    studentId: user.user_id // students always own their own courses
  };

  if (!data.code || data.code.length > 20) {
    return { error: 'Course code is required (max 20 characters).' };
  }
  if (!data.name || data.name.length > 150) {
    return { error: 'Course name is required (max 150 characters).' };
  }
  if (!data.semester || data.semester.length > 30) {
    return { error: 'Semester is required (for example: Fall 2026).' };
  }

  // Admins must choose which student the course belongs to
  if (user.role === 'Admin') {
    data.studentId = toId(body.studentId);
    const [students] = await db.query(
      "SELECT user_id FROM user WHERE user_id = ? AND role = 'Student'",
      [data.studentId]
    );
    if (students.length === 0) {
      return { error: 'Please choose a valid student.' };
    }
  }
  return { data: data };
}

// POST /api/courses
async function createCourse(req, res) {
  const result = await readCourseForm(req.body, req.user);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  const d = result.data;

  try {
    const [insert] = await db.query(
      'INSERT INTO course (student_id, course_code, course_name, semester) VALUES (?, ?, ?, ?)',
      [d.studentId, d.code, d.name, d.semester]
    );
    res.status(201).json({ message: 'Course added.', id: insert.insertId });
  } catch (error) {
    if (db.isDuplicateError(error)) {
      return res.status(409).json({ error: 'This course already exists for this student in that semester.' });
    }
    throw error;
  }
}

// PUT /api/courses/:id
async function updateCourse(req, res) {
  const course = await findCourseForUser(toId(req.params.id), req.user);
  if (!course) {
    return res.status(404).json({ error: 'Course not found.' });
  }
  const result = await readCourseForm(req.body, req.user);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  const d = result.data;

  try {
    await db.query(
      'UPDATE course SET student_id = ?, course_code = ?, course_name = ?, semester = ? WHERE course_id = ?',
      [d.studentId, d.code, d.name, d.semester, course.course_id]
    );
    res.json({ message: 'Course updated.' });
  } catch (error) {
    if (db.isDuplicateError(error)) {
      return res.status(409).json({ error: 'This course already exists for this student in that semester.' });
    }
    throw error;
  }
}

// DELETE /api/courses/:id
// The database deletes the course's tasks automatically (ON DELETE CASCADE).
async function deleteCourse(req, res) {
  const course = await findCourseForUser(toId(req.params.id), req.user);
  if (!course) {
    return res.status(404).json({ error: 'Course not found.' });
  }
  await db.query('DELETE FROM course WHERE course_id = ?', [course.course_id]);
  res.json({ message: 'Course and its tasks were deleted.' });
}

module.exports = {
  listCourses,
  getCourse,
  createCourse,
  updateCourse,
  deleteCourse,
  findCourseForUser
};
