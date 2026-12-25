// =============================================================
// authController.js - Login, logout, registration, password reset
// =============================================================

const crypto = require('crypto');   // built-in Node module (random tokens)
const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { cleanText, isValidEmail, isStrongPassword } = require('../utils/validation');

// Only university emails can register as students
const UNIVERSITY_EMAIL_DOMAIN = '@meu.edu.jo';
// How long a password reset link stays valid
const RESET_LINK_MINUTES = 30;

// The safe user details we send to the browser (never the password hash)
function publicUser(user) {
  return {
    id: user.user_id,
    fullName: user.full_name,
    email: user.email,
    universityId: user.university_id,
    role: user.role
  };
}

// POST /api/auth/login   body: { identifier, password, remember }
// "identifier" can be the email OR the university ID.
async function login(req, res) {
  const identifier = cleanText(req.body.identifier).toLowerCase();
  const password = req.body.password || '';

  if (!identifier || !password) {
    return res.status(400).json({ error: 'Email (or university ID) and password are required.' });
  }

  const [rows] = await db.query(
    'SELECT * FROM user WHERE email = ? OR university_id = ?',
    [identifier, identifier]
  );
  const user = rows[0];

  // Same message for "no such user" and "wrong password", so attackers
  // cannot find out which emails exist.
  const passwordMatches = user ? await bcrypt.compare(password, user.password_hash) : false;
  if (!user || !passwordMatches) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  if (!user.is_active) {
    return res.status(403).json({ error: 'This account has been deactivated. Please contact the administrator.' });
  }

  // Create a fresh session (protects against session fixation)
  req.session.regenerate(function (error) {
    if (error) {
      return res.status(500).json({ error: 'Could not start a session.' });
    }
    req.session.userId = user.user_id;

    // "Remember me": keep the login for 7 days. Otherwise the cookie
    // is deleted when the browser closes.
    if (req.body.remember) {
      req.session.cookie.maxAge = 7 * 24 * 60 * 60 * 1000;
    }

    res.json({ message: 'Login successful.', user: publicUser(user) });
  });
}

// POST /api/auth/logout
function logout(req, res) {
  req.session.destroy(function () {
    res.clearCookie('meu.sid');
    res.json({ message: 'You have been logged out.' });
  });
}

// GET /api/auth/me  -> who is logged in? (used by every page)
function getCurrentUser(req, res) {
  res.json({ user: publicUser(req.user) });
}

// POST /api/auth/register   body: { fullName, email, universityId, password, confirmPassword }
// Students create their own account with their university email and ID.
async function register(req, res) {
  const fullName = cleanText(req.body.fullName);
  const email = cleanText(req.body.email).toLowerCase();
  const universityId = cleanText(req.body.universityId);
  const password = req.body.password || '';

  if (!fullName || !email || !universityId || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  if (!isValidEmail(email) || !email.endsWith(UNIVERSITY_EMAIL_DOMAIN)) {
    return res.status(400).json({ error: 'Please use your university email (' + UNIVERSITY_EMAIL_DOMAIN + ').' });
  }
  if (!/^[0-9]{6,12}$/.test(universityId)) {
    return res.status(400).json({ error: 'University ID must be 6 to 12 digits.' });
  }
  if (!isStrongPassword(password)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and include a letter and a number.' });
  }
  if (password !== req.body.confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const [existing] = await db.query(
    'SELECT user_id FROM user WHERE email = ? OR university_id = ?',
    [email, universityId]
  );
  if (existing.length > 0) {
    return res.status(409).json({ error: 'An account with this email or university ID already exists.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  // The role is always Student here. Only an admin can create advisors/admins.
  await db.query(
    'INSERT INTO user (full_name, email, university_id, password_hash, role) VALUES (?, ?, ?, ?, ?)',
    [fullName, email, universityId, passwordHash, 'Student']
  );

  res.status(201).json({ message: 'Account created. You can now log in.' });
}

// Store only a SHA-256 hash of the reset token (like a password)
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// POST /api/auth/forgot-password   body: { email }
async function forgotPassword(req, res) {
  const email = cleanText(req.body.email).toLowerCase();
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const [rows] = await db.query('SELECT user_id FROM user WHERE email = ? AND is_active = 1', [email]);

  if (rows.length > 0) {
    const token = crypto.randomBytes(32).toString('hex');
    await db.query(
      "UPDATE user SET reset_token_hash = ?, reset_token_expires = datetime('now', 'localtime', '+' || ? || ' minutes') " +
      'WHERE user_id = ?',
      [hashToken(token), RESET_LINK_MINUTES, rows[0].user_id]
    );

    // PROTOTYPE LIMITATION: there is no email service yet, so the reset
    // link is printed in the server terminal instead of being emailed.
    const link = req.protocol + '://' + req.get('host') + '/pages/forgot-password.html?token=' + token;
    console.log('[Password reset] Link for ' + email + ': ' + link);
  }

  // Same answer whether the email exists or not (privacy)
  res.json({ message: 'If an account exists for that email, password reset instructions have been sent.' });
}

// POST /api/auth/reset-password   body: { token, password, confirmPassword }
async function resetPassword(req, res) {
  const token = cleanText(req.body.token);
  const password = req.body.password || '';

  if (!token) {
    return res.status(400).json({ error: 'The reset link is missing or invalid.' });
  }
  if (!isStrongPassword(password)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and include a letter and a number.' });
  }
  if (password !== req.body.confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const [rows] = await db.query(
    "SELECT user_id FROM user WHERE reset_token_hash = ? AND reset_token_expires > datetime('now', 'localtime')",
    [hashToken(token)]
  );
  if (rows.length === 0) {
    return res.status(400).json({ error: 'This reset link is invalid or has expired. Please request a new one.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  // Save the new password and remove the token so it cannot be used twice
  await db.query(
    'UPDATE user SET password_hash = ?, reset_token_hash = NULL, reset_token_expires = NULL WHERE user_id = ?',
    [passwordHash, rows[0].user_id]
  );

  res.json({ message: 'Your password has been reset. You can now log in.' });
}

module.exports = {
  login,
  logout,
  getCurrentUser,
  register,
  forgotPassword,
  resetPassword,
  publicUser
};
