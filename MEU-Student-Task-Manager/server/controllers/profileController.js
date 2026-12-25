// =============================================================
// profileController.js - The logged-in user's own profile
// =============================================================

const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { cleanText, isValidEmail, isStrongPassword } = require('../utils/validation');
const { publicUser } = require('./authController');

// PUT /api/profile   body: { fullName, email }
async function updateProfile(req, res) {
  const fullName = cleanText(req.body.fullName);
  const email = cleanText(req.body.email).toLowerCase();

  if (!fullName || fullName.length > 100) {
    return res.status(400).json({ error: 'Full name is required (max 100 characters).' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  // The email must not belong to another account
  const [existing] = await db.query(
    'SELECT user_id FROM user WHERE email = ? AND user_id <> ?',
    [email, req.user.user_id]
  );
  if (existing.length > 0) {
    return res.status(409).json({ error: 'This email is already used by another account.' });
  }

  await db.query('UPDATE user SET full_name = ?, email = ? WHERE user_id = ?',
    [fullName, email, req.user.user_id]);

  const updatedUser = Object.assign({}, req.user, { full_name: fullName, email: email });
  res.json({ message: 'Profile updated.', user: publicUser(updatedUser) });
}

// PUT /api/profile/password   body: { currentPassword, newPassword, confirmPassword }
async function changePassword(req, res) {
  const currentPassword = req.body.currentPassword || '';
  const newPassword = req.body.newPassword || '';

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Please fill in all password fields.' });
  }
  if (!isStrongPassword(newPassword)) {
    return res.status(400).json({ error: 'New password must be at least 8 characters and include a letter and a number.' });
  }
  if (newPassword !== req.body.confirmPassword) {
    return res.status(400).json({ error: 'New passwords do not match.' });
  }

  const [rows] = await db.query('SELECT password_hash FROM user WHERE user_id = ?', [req.user.user_id]);
  const matches = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!matches) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await db.query('UPDATE user SET password_hash = ? WHERE user_id = ?', [passwordHash, req.user.user_id]);
  res.json({ message: 'Password updated successfully.' });
}

module.exports = { updateProfile, changePassword };
