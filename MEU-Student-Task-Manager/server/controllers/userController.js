// =============================================================
// userController.js - User Management (Admin only)
// =============================================================

const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { ROLES, cleanText, isValidEmail, isStrongPassword, toId } = require('../utils/validation');

// Convert one database row into the shape the frontend uses
function formatUser(row) {
  return {
    id: row.user_id,
    fullName: row.full_name,
    email: row.email,
    universityId: row.university_id,
    role: row.role,
    isActive: Boolean(row.is_active),
    // "1,2" -> [1, 2]   (advisors assigned to a student)
    advisorIds: row.advisor_ids ? row.advisor_ids.split(',').map(Number) : []
  };
}

// GET /api/users            -> all users
// GET /api/users?role=Advisor -> only one role (used to fill drop-downs)
async function listUsers(req, res) {
  let sql =
    'SELECT u.user_id, u.full_name, u.email, u.university_id, u.role, u.is_active, ' +
    '       GROUP_CONCAT(a.advisor_id) AS advisor_ids ' +
    'FROM user u ' +
    'LEFT JOIN advisor_student a ON a.student_id = u.user_id ';
  const params = [];

  if (ROLES.includes(req.query.role)) {
    sql += 'WHERE u.role = ? ';
    params.push(req.query.role);
  }
  sql += 'GROUP BY u.user_id ORDER BY u.role, u.full_name';

  const [rows] = await db.query(sql, params);
  res.json({ users: rows.map(formatUser) });
}

// Read and check the form data sent for create/update.
// Returns { error } or { data }.
async function readUserForm(body, isNewUser, userIdBeingEdited) {
  const data = {
    fullName: cleanText(body.fullName),
    email: cleanText(body.email).toLowerCase(),
    universityId: cleanText(body.universityId) || null,
    role: cleanText(body.role),
    password: body.password || '',
    advisorIds: Array.isArray(body.advisorIds) ? body.advisorIds.map(toId).filter(Boolean) : []
  };

  if (!data.fullName || data.fullName.length > 100) {
    return { error: 'Full name is required (max 100 characters).' };
  }
  if (!isValidEmail(data.email)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (!ROLES.includes(data.role)) {
    return { error: 'Please choose a valid role.' };
  }
  if (data.role === 'Student' && !data.universityId) {
    return { error: 'University ID is required for students.' };
  }
  if (data.universityId && !/^[0-9]{6,12}$/.test(data.universityId)) {
    return { error: 'University ID must be 6 to 12 digits.' };
  }
  // A password is required for new users. When editing, an empty
  // password means "keep the current password".
  if ((isNewUser || data.password) && !isStrongPassword(data.password)) {
    return { error: 'Password must be at least 8 characters and include a letter and a number.' };
  }

  // Email and university ID must be unique
  const [duplicates] = await db.query(
    'SELECT user_id FROM user WHERE (email = ? OR (university_id IS NOT NULL AND university_id = ?)) AND user_id <> ?',
    [data.email, data.universityId, userIdBeingEdited || 0]
  );
  if (duplicates.length > 0) {
    return { error: 'Another account already uses this email or university ID.' };
  }

  // Only students have advisors, and each id must really be an advisor
  if (data.role !== 'Student') {
    data.advisorIds = [];
  }
  if (data.advisorIds.length > 0) {
    const [advisors] = await db.query(
      "SELECT user_id FROM user WHERE role = 'Advisor' AND user_id IN (" + db.placeholders(data.advisorIds) + ')',
      data.advisorIds
    );
    if (advisors.length !== data.advisorIds.length) {
      return { error: 'One of the selected advisors is not valid.' };
    }
  }

  return { data: data };
}

// Replace a student's advisor list in the ADVISOR_STUDENT table
async function saveAdvisorAssignments(studentId, advisorIds) {
  await db.query('DELETE FROM advisor_student WHERE student_id = ?', [studentId]);
  for (const advisorId of advisorIds) {
    await db.query('INSERT INTO advisor_student (advisor_id, student_id) VALUES (?, ?)', [advisorId, studentId]);
  }
}

// POST /api/users
async function createUser(req, res) {
  const result = await readUserForm(req.body, true, null);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  const data = result.data;

  const passwordHash = await bcrypt.hash(data.password, 10);
  const [insert] = await db.query(
    'INSERT INTO user (full_name, email, university_id, password_hash, role) VALUES (?, ?, ?, ?, ?)',
    [data.fullName, data.email, data.universityId, passwordHash, data.role]
  );
  await saveAdvisorAssignments(insert.insertId, data.advisorIds);

  res.status(201).json({ message: data.role + ' account created.', id: insert.insertId });
}

// PUT /api/users/:id
async function updateUser(req, res) {
  const userId = toId(req.params.id);
  const [found] = await db.query('SELECT user_id, role FROM user WHERE user_id = ?', [userId]);
  if (found.length === 0) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const result = await readUserForm(req.body, false, userId);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  const data = result.data;

  // An admin cannot remove their own admin role (to avoid locking everyone out)
  if (userId === req.user.user_id && data.role !== 'Admin') {
    return res.status(400).json({ error: 'You cannot change your own role.' });
  }

  await db.query(
    'UPDATE user SET full_name = ?, email = ?, university_id = ?, role = ? WHERE user_id = ?',
    [data.fullName, data.email, data.universityId, data.role, userId]
  );
  if (data.password) {
    const passwordHash = await bcrypt.hash(data.password, 10);
    await db.query('UPDATE user SET password_hash = ? WHERE user_id = ?', [passwordHash, userId]);
  }

  // If the user is no longer a student/advisor, remove old links
  if (data.role !== 'Student') {
    await db.query('DELETE FROM advisor_student WHERE student_id = ?', [userId]);
  }
  if (data.role !== 'Advisor') {
    await db.query('DELETE FROM advisor_student WHERE advisor_id = ?', [userId]);
  }
  if (data.role === 'Student') {
    await saveAdvisorAssignments(userId, data.advisorIds);
  }

  res.json({ message: 'User updated.' });
}

// PATCH /api/users/:id/status   body: { isActive: true/false }
async function setUserStatus(req, res) {
  const userId = toId(req.params.id);
  const isActive = req.body.isActive === true;

  if (userId === req.user.user_id) {
    return res.status(400).json({ error: 'You cannot deactivate your own account.' });
  }

  const [result] = await db.query('UPDATE user SET is_active = ? WHERE user_id = ?', [isActive, userId]);
  if (result.affectedRows === 0) {
    return res.status(404).json({ error: 'User not found.' });
  }
  res.json({ message: isActive ? 'Account activated.' : 'Account deactivated.' });
}

module.exports = { listUsers, createUser, updateUser, setUserStatus };
