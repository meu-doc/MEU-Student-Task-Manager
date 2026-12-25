// =============================================================
// auth.js - Middleware that protects private API routes
// -------------------------------------------------------------
// requireLogin : the user must be logged in (has a session)
//                and the account must still be active.
// requireRole  : the logged-in user must have one of the given roles.
//
// These checks run on the SERVER, so hiding buttons in the browser
// is not the only protection.
// =============================================================

const db = require('../config/database');

async function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Please log in first.' });
  }

  // Read the user again from the database on every request, so a
  // deactivated account or a changed role takes effect immediately.
  const [rows] = await db.query(
    'SELECT user_id, full_name, email, university_id, role, is_active FROM user WHERE user_id = ?',
    [req.session.userId]
  );
  const user = rows[0];

  if (!user || !user.is_active) {
    req.session.destroy(function () {});
    return res.status(401).json({ error: 'Your session has ended. Please log in again.' });
  }

  req.user = user; // controllers can now use req.user
  next();
}

// Example: router.get('/', requireLogin, requireRole('Admin'), handler)
function requireRole(...allowedRoles) {
  return function (req, res, next) {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this.' });
    }
    next();
  };
}

module.exports = { requireLogin, requireRole };
