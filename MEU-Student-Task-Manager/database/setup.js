// =============================================================
// setup.js - Database setup ("system setup")
// -------------------------------------------------------------
// Run with:   npm run db:setup            (tables + admin only)
//        or:  npm run db:setup:sample     (tables + admin + test data)
//
// You usually do not even need to run it: the first time you run
// "npm start", the server sees the database is empty and calls
// setupDatabase(true) by itself.
//
// What it does:
//   1. Runs database/schema.sql  (deletes and recreates the tables).
//   2. Optionally runs database/sample-data.sql (test data).
//   3. Creates the initial Admin account from the .env file
//      (ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD), with a hashed password.
// =============================================================

require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('../server/config/database');

function runSqlFile(fileName) {
  const sql = fs.readFileSync(path.join(__dirname, fileName), 'utf8');
  db.runScript(sql);
  console.log('Ran ' + fileName);
}

async function createAdminAccount() {
  const name = process.env.ADMIN_NAME || 'System Administrator';
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password || password.length < 8) {
    console.log('Admin NOT created: set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in .env,');
    console.log('then run: npm run db:setup:sample');
    return;
  }

  // Never store the plain password: store a bcrypt hash instead
  const passwordHash = await bcrypt.hash(password, 10);

  await db.query(
    'INSERT INTO user (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [name, email.toLowerCase(), passwordHash, 'Admin']
  );
  console.log('Admin account created: ' + email);
}

async function setupDatabase(withSampleData) {
  runSqlFile('schema.sql');
  if (withSampleData) {
    runSqlFile('sample-data.sql');
  }
  await createAdminAccount();
  console.log('Database ready: ' + db.DB_FILE);
}

module.exports = { setupDatabase };

// Only runs when started from the command line (npm run db:setup...),
// not when app.js imports this file.
if (require.main === module) {
  // "--sample" on the command line means: also load the test data
  setupDatabase(process.argv.includes('--sample')).catch(function (error) {
    console.error('Database setup failed:', error.message);
    process.exit(1);
  });
}
