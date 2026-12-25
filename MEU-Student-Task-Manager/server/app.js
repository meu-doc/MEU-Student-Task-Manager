// =============================================================
// app.js - The main entry point of the backend server
// -------------------------------------------------------------
// This file:
//   1. Loads settings (port, secrets) from the .env file.
//   2. Creates the Express application.
//   3. Sets up login sessions (a cookie that remembers who is logged in).
//   4. Serves the frontend files (HTML, CSS, JS) from /public.
//   5. Connects every /api/... URL to its route file.
//   6. Handles "not found" and unexpected errors.
//   7. Starts listening for requests.
// =============================================================

// Load variables from the .env file into process.env
require('dotenv').config({ quiet: true });

const path = require('path');
const express = require('express');
const session = require('express-session');
const db = require('./config/database');
const { setupDatabase } = require('../database/setup');

const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const userRoutes = require('./routes/userRoutes');
const courseRoutes = require('./routes/courseRoutes');
const taskRoutes = require('./routes/taskRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const advisorRoutes = require('./routes/advisorRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

const app = express();
const PORT = process.env.PORT || 3000;
const publicFolder = path.join(__dirname, '..', 'public');

if (!process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET is missing in .env. Copy .env.example to .env first.');
  process.exit(1);
}

// -------------------------------------------------------------
// Middleware (runs for every request, in this order)
// -------------------------------------------------------------

// Read JSON data sent in request bodies (req.body)
app.use(express.json());

// Login sessions. The browser keeps only a random session ID in a
// cookie; the user ID is stored on the server.
app.use(session({
  name: 'meu.sid',
  secret: process.env.SESSION_SECRET,  // signs the cookie so it cannot be faked
  resave: false,
  saveUninitialized: false,            // no cookie until the user logs in
  cookie: {
    httpOnly: true,                    // JavaScript in the page cannot read the cookie
    sameSite: 'lax',                   // basic protection against cross-site requests
    secure: process.env.NODE_ENV === 'production' // HTTPS-only when deployed
  }
}));

// Serve every file inside /public.
// Example: public/css/style.css -> http://localhost:3000/css/style.css
app.use(express.static(publicFolder));

// -------------------------------------------------------------
// API routes
// -------------------------------------------------------------

// Health check: quick way to confirm the server is running
app.get('/api/health', function (req, res) {
  res.json({ status: 'ok', message: 'MEU Student Task Manager server is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/users', userRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/advisor', advisorRoutes);
app.use('/api/dashboard', dashboardRoutes);

// -------------------------------------------------------------
// 404 handler: no file or route matched the request
// -------------------------------------------------------------
app.use(function (req, res) {
  if (req.path.startsWith('/api/')) {
    res.status(404).json({ error: 'API route not found' });
  } else {
    res.status(404).send('Page not found');
  }
});

// -------------------------------------------------------------
// Error handler: catches unexpected errors (for example, the
// database tables are missing). Express 5 sends errors from async
// controllers here automatically.
// -------------------------------------------------------------
app.use(function (error, req, res, next) {
  // Broken JSON sent by the browser
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON data.' });
  }
  console.error('Error on ' + req.method + ' ' + req.originalUrl + ': ' + explainDatabaseError(error));
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
});

// Explain the most common database problems in plain words
function explainDatabaseError(error) {
  if (/no such table/i.test(error.message || '')) {
    return 'The tables are missing. Run: npm run db:setup:sample';
  }
  if (/database is locked/i.test(error.message || '')) {
    return 'The database file is busy. Close other programs that opened database/meu_task_manager.db.';
  }
  return error.message;
}

app.listen(PORT, async function () {
  console.log('Server is running at http://localhost:' + PORT);

  // First start: the database file is empty, so create the tables
  // and the test data automatically.
  try {
    const [tables] = await db.query("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'user'");
    if (tables.length === 0) {
      console.log('Empty database found. Creating tables and test data...');
      await setupDatabase(true);
    }
    const [rows] = await db.query('SELECT COUNT(*) AS total FROM user');
    console.log('Connected to SQLite database (' + rows[0].total + ' users).');
  } catch (error) {
    console.error('DATABASE PROBLEM: ' + explainDatabaseError(error));
  }
});
