// =============================================================
// database.js - Connection to the SQLite database
// -------------------------------------------------------------
// SQLite keeps the whole database in ONE file inside the project:
//
//     database/meu_task_manager.db
//
// There is no database server to install and no database password.
// We use "node:sqlite", which is built into Node.js 22.13 or newer,
// so no extra package is needed either.
//
// Every controller imports this module and runs queries with:
//
//     const [rows] = await db.query('SELECT ... WHERE id = ?', [id]);
//
// The "?" placeholders are filled in safely by SQLite
// (parameterized queries), which prevents SQL injection.
// =============================================================

const path = require('path');

let DatabaseSync;
try {
  DatabaseSync = require('node:sqlite').DatabaseSync;
} catch (error) {
  console.error('This project needs Node.js 22.13 or newer (it uses the built-in "node:sqlite").');
  console.error('You have Node.js ' + process.version + '. Download the LTS version from https://nodejs.org');
  process.exit(1);
}

const DB_FILE = path.join(__dirname, '..', '..', 'database', 'meu_task_manager.db');

// Opens the file, or creates an empty one the first time
const connection = new DatabaseSync(DB_FILE);

// SQLite does not check foreign keys unless we turn this on
// (needed for ON DELETE CASCADE, e.g. deleting a course deletes its tasks)
connection.exec('PRAGMA foreign_keys = ON');

// SQLite only accepts numbers, text, null and binary data.
// true/false become 1/0 and undefined becomes null.
function toSqliteValue(value) {
  if (value === true) return 1;
  if (value === false) return 0;
  if (value === undefined) return null;
  return value;
}

// Runs one SQL statement and returns the result in an array:
//   - SELECT:                    [rows]   (an array of row objects)
//   - INSERT / UPDATE / DELETE:  [result] with result.insertId and result.affectedRows
// It returns a Promise, so controllers can keep using "await".
async function query(sql, params) {
  const statement = connection.prepare(sql);
  const values = (params || []).map(toSqliteValue);

  if (/^\s*(SELECT|WITH|PRAGMA)/i.test(sql)) {
    return [statement.all(...values)];
  }

  const info = statement.run(...values);
  return [{ insertId: Number(info.lastInsertRowid), affectedRows: Number(info.changes) }];
}

// Runs a whole SQL file (many statements, no parameters)
function runScript(sql) {
  connection.exec(sql);
}

// Builds "?, ?, ?" for a list of values, used with IN (...)
function placeholders(list) {
  return list.map(function () { return '?'; }).join(', ');
}

// True when the error comes from a UNIQUE rule (for example, the
// same course code twice in one semester, or an email already used)
function isDuplicateError(error) {
  return /UNIQUE constraint failed/i.test(error.message || '');
}

module.exports = { query, runScript, placeholders, isDuplicateError, DB_FILE };
