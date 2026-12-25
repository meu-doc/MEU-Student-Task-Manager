// =============================================================
// validation.js - Small helper functions to check incoming data
// -------------------------------------------------------------
// The backend must never trust data sent by the browser, so
// controllers use these helpers before saving anything.
// =============================================================

// Allowed values (must match the ENUM columns in schema.sql)
const ROLES = ['Student', 'Advisor', 'Admin'];
const PRIORITIES = ['Low', 'Medium', 'High'];
const STATUSES = ['Pending', 'In Progress', 'Completed'];

// Turn any value into trimmed text ('' if it is missing)
function cleanText(value) {
  if (value === undefined || value === null) {
    return '';
  }
  return String(value).trim();
}

// Simple email check: something@something.something
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Date must look like YYYY-MM-DD and be a real calendar date
function isValidDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  // The "Z" (UTC) matters: without it, every date is rejected in Jordan (UTC+3)
  const date = new Date(text + 'T00:00:00Z');
  return !isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

// Password rule: at least 8 characters, with a letter and a number
function isStrongPassword(password) {
  return typeof password === 'string' &&
    password.length >= 8 &&
    /[A-Za-z]/.test(password) &&
    /[0-9]/.test(password);
}

// Convert a URL parameter like "12" into a positive whole number (or null)
function toId(value) {
  const number = Number(value);
  if (Number.isInteger(number) && number > 0) {
    return number;
  }
  return null;
}

module.exports = {
  ROLES,
  PRIORITIES,
  STATUSES,
  cleanText,
  isValidEmail,
  isValidDate,
  isStrongPassword,
  toId
};
