// =============================================================
// main.js - Shared JavaScript used by every page
// -------------------------------------------------------------
// Every page loads this file first. It contains:
//   1. apiRequest()      - talk to the backend (fetch + JSON)
//   2. initPage()        - check login + role, then draw the header
//   3. renderHeader()    - the Stitch top navigation for each role
//   4. Small helpers     - dates, badges, messages, pop-ups, etc.
// =============================================================

// ---------- Navigation links for each role (from the Stitch designs) ----------
const NAV_LINKS = {
  Student: [
    { id: 'dashboard', label: 'Dashboard', href: 'student-dashboard.html' },
    { id: 'courses', label: 'My Courses', href: 'my-courses.html' },
    { id: 'tasks', label: 'My Tasks', href: 'my-tasks.html' },
    { id: 'calendar', label: 'Calendar', href: 'calendar.html' }
  ],
  Advisor: [
    { id: 'dashboard', label: 'Dashboard', href: 'advisor-dashboard.html' },
    { id: 'students', label: 'Students List', href: 'students-list.html' }
  ],
  Admin: [
    { id: 'dashboard', label: 'Dashboard', href: 'admin-dashboard.html' },
    { id: 'users', label: 'Users', href: 'user-management.html' },
    { id: 'courses', label: 'Courses', href: 'course-management.html' },
    { id: 'tasks', label: 'Tasks', href: 'task-management.html' }
  ]
};

// The MEU logo (graduation cap), copied from the Stitch SVG
const LOGO_SVG =
  '<svg width="20" height="20" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
  '<path d="M14 3L25 8.5L14 14L3 8.5L14 3Z" fill="#FFFFFF"></path>' +
  '<path d="M7 12.2V18.5C7 20.7 10.1 22.5 14 22.5C17.9 22.5 21 20.7 21 18.5V12.2L14 15.7L7 12.2Z" fill="#EAF1FA"></path>' +
  '<circle cx="23.5" cy="15.5" r="2" fill="#36A6A0"></circle>' +
  '<path d="M23.5 9.5V14" stroke="#36A6A0" stroke-width="1.8" stroke-linecap="round"></path>' +
  '</svg>';

// ---------- 1. Talking to the backend ----------

// Send a request to our API and return the JSON answer.
// If the server answers with an error, throw it so the page can show it.
async function apiRequest(method, url, data) {
  const options = {
    method: method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (data !== undefined) {
    options.body = JSON.stringify(data);
  }

  let response;
  try {
    response = await fetch(url, options);
  } catch (networkError) {
    throw new Error('Cannot reach the server. Is it running?');
  }

  const result = await response.json().catch(function () { return {}; });

  if (!response.ok) {
    const error = new Error(result.error || 'Request failed.');
    error.status = response.status;
    throw error;
  }
  return result;
}

// ---------- 2. Page start-up: login check + header ----------

// The dashboard page for each role
function dashboardUrlFor(role) {
  return NAV_LINKS[role][0].href;
}

// Every protected page calls this first:
//   const user = await initPage(['Student'], 'tasks');
// - Not logged in        -> go to the login page
// - Wrong role for page  -> go to the user's own dashboard
// - Otherwise            -> draw the header and return the user
async function initPage(allowedRoles, activeNavId) {
  let user;
  try {
    const result = await apiRequest('GET', '/api/auth/me');
    user = result.user;
  } catch (error) {
    window.location.href = 'login.html';
    return new Promise(function () {}); // stop here while the browser leaves
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    window.location.href = dashboardUrlFor(user.role);
    return new Promise(function () {});
  }

  renderHeader(user, activeNavId);
  return user;
}

// ---------- 3. The top header (Stitch design) ----------
function renderHeader(user, activeNavId) {
  const header = document.getElementById('app-header');
  if (!header) {
    return;
  }

  const links = NAV_LINKS[user.role];
  let desktopLinks = '';
  let mobileLinks = '';
  links.forEach(function (link) {
    const activeClass = link.id === activeNavId ? ' active' : '';
    const current = link.id === activeNavId ? ' aria-current="page"' : '';
    desktopLinks += '<a href="' + link.href + '" class="nav-link' + activeClass + '"' + current + '>' + link.label + '</a>';
    mobileLinks += '<a href="' + link.href + '" class="nav-link' + activeClass + '">' + link.label + '</a>';
  });

  // Students have a notification bell. Advisors/Admins show a role badge.
  let roleArea = '';
  if (user.role === 'Student') {
    roleArea =
      '<a href="notifications.html" class="header-icon-btn" aria-label="Notifications">' +
      '<span class="material-symbols-outlined icon-20" aria-hidden="true">notifications</span>' +
      '<span id="unread-dot" class="unread-dot" hidden></span></a>';
  } else {
    roleArea = '<span class="badge badge-role header-role">' + user.role + '</span>';
  }

  const avatarClass = user.role === 'Student' ? 'avatar' : 'avatar dark';

  header.className = 'app-header';
  header.innerHTML =
    '<div class="header-inner">' +
    '  <a href="' + dashboardUrlFor(user.role) + '" class="brand">' +
    '    <span class="brand-logo">' + LOGO_SVG + '</span>' +
    '    <span class="brand-name">MEU Student Task Manager</span>' +
    '  </a>' +
    '  <nav class="main-nav" aria-label="Primary navigation">' + desktopLinks + '</nav>' +
    '  <div class="header-actions">' +
         roleArea +
    '    <a href="profile.html" class="profile-link">' +
    '      <span class="' + avatarClass + '" aria-hidden="true">' + escapeHtml(getInitials(user.fullName)) + '</span>' +
    '      <span class="user-name">' + escapeHtml(user.fullName) + '</span>' +
    '    </a>' +
    '    <button type="button" id="logout-btn" class="header-icon-btn" aria-label="Log out" title="Log out">' +
    '      <span class="material-symbols-outlined icon-20" aria-hidden="true">logout</span>' +
    '    </button>' +
    '  </div>' +
    '</div>' +
    '<nav class="mobile-nav" aria-label="Mobile navigation">' + mobileLinks + '</nav>';

  document.getElementById('logout-btn').addEventListener('click', logout);

  if (user.role === 'Student') {
    refreshUnreadDot();
  }
}

// Show the teal dot on the bell if there are unread notifications
async function refreshUnreadDot() {
  const dot = document.getElementById('unread-dot');
  if (!dot) {
    return;
  }
  try {
    const result = await apiRequest('GET', '/api/notifications/unread-count');
    dot.hidden = result.unread === 0;
  } catch (error) {
    dot.hidden = true;
  }
}

async function logout() {
  try {
    await apiRequest('POST', '/api/auth/logout');
  } finally {
    window.location.href = 'login.html';
  }
}

// ---------- 4. Small helpers ----------

// Make text safe before putting it inside innerHTML
// (stops users from injecting HTML/JavaScript through task titles, names...)
function escapeHtml(text) {
  return String(text === null || text === undefined ? '' : text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// "Hala alfayez" -> "HA"
function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/);
  const first = parts[0] ? parts[0][0] : '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

// "2026-12-15" -> "Dec 15, 2026"
function formatDate(dateText) {
  if (!dateText) {
    return '';
  }
  const parts = dateText.substring(0, 10).split('-');
  return MONTH_NAMES[Number(parts[1]) - 1].substring(0, 3) + ' ' + parts[2] + ', ' + parts[0];
}

// "2026-12-14 09:05:00" -> "Dec 14, 2026 · 09:05 AM"
function formatDateTime(dateTimeText) {
  if (!dateTimeText) {
    return '';
  }
  const time = dateTimeText.substring(11, 16).split(':');
  let hours = Number(time[0]);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return formatDate(dateTimeText) + ' · ' + String(hours).padStart(2, '0') + ':' + time[1] + ' ' + suffix;
}

// Today's date as "YYYY-MM-DD" (local time)
function todayText() {
  const now = new Date();
  return now.getFullYear() + '-' +
    String(now.getMonth() + 1).padStart(2, '0') + '-' +
    String(now.getDate()).padStart(2, '0');
}

// "Monday, December 14, 2026"
function longTodayText() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
}

// Semester name from today's date: Sep-Jan = Fall, Feb-Jun = Spring, Jul-Aug = Summer
function currentSemester() {
  const now = new Date();
  const month = now.getMonth() + 1;
  let year = now.getFullYear();
  if (month === 1) {
    return 'Fall ' + (year - 1);
  }
  if (month >= 2 && month <= 6) {
    return 'Spring ' + year;
  }
  if (month === 7 || month === 8) {
    return 'Summer ' + year;
  }
  return 'Fall ' + year;
}

// ---------- Badges (same colors as the Stitch screens) ----------

// "In Progress" -> "badge-in-progress"
function badgeClassFor(value) {
  return 'badge-' + String(value).toLowerCase().replace(/\s+/g, '-');
}

function priorityBadge(priority) {
  return '<span class="badge ' + badgeClassFor(priority) + '">' + escapeHtml(priority) + '</span>';
}

// Overdue tasks show "Overdue" instead of their stored status.
// Pass showStoredStatus = true to always show the saved status
// (My Tasks and Course Details mark overdue tasks with a red date instead).
function statusBadge(task, showStoredStatus) {
  const label = task.isOverdue && !showStoredStatus ? 'Overdue' : task.status;
  return '<span class="badge ' + badgeClassFor(label) + '">' + escapeHtml(label) + '</span>';
}

// Date cell color: red if overdue, gray if completed, normal otherwise
function dueDateClass(task) {
  if (task.isOverdue) {
    return 'cell-date late';
  }
  if (task.status === 'Completed') {
    return 'cell-date past';
  }
  return 'cell-date';
}

// Progress bar color used by the advisor pages
function progressColorClass(percent) {
  if (percent < 40) {
    return 'error';
  }
  if (percent < 75) {
    return 'primary';
  }
  return '';
}

// ---------- Donut chart (SVG, same as Stitch) ----------
// Draws: light track, navy arc (completed + pending), teal arc (completed)
function donutChartSvg(stats) {
  const circumference = 2 * Math.PI * 64; // radius 64 -> 402.12
  const total = stats.total || 1;
  const completedLength = (stats.completed / total) * circumference;
  const activeLength = ((stats.completed + stats.pending) / total) * circumference;

  let svg = '<svg viewBox="0 0 160 160" role="img" aria-label="' + stats.completionRate + '% of tasks completed">' +
    '<circle cx="80" cy="80" r="64" fill="none" stroke="#EAF1FA" stroke-width="16"></circle>';
  if (activeLength > 0) {
    svg += '<circle cx="80" cy="80" r="64" fill="none" stroke="#243B64" stroke-width="16" stroke-dasharray="' +
      activeLength.toFixed(1) + ' ' + circumference.toFixed(2) + '" stroke-linecap="round"></circle>';
  }
  if (completedLength > 0) {
    svg += '<circle cx="80" cy="80" r="64" fill="none" stroke="#36A6A0" stroke-width="16" stroke-dasharray="' +
      completedLength.toFixed(1) + ' ' + circumference.toFixed(2) + '" stroke-linecap="round"></circle>';
  }
  return svg + '</svg>';
}

// ---------- Messages ----------

// Small message at the bottom-right corner. type: 'success' or 'error'
function showToast(message, type) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icon = type === 'error' ? 'error' : 'check_circle';
  const toast = document.createElement('div');
  toast.className = 'banner toast' + (type === 'error' ? ' error' : '');
  toast.setAttribute('role', 'status');
  toast.innerHTML = '<span class="material-symbols-outlined icon-18" aria-hidden="true">' + icon + '</span>' +
    '<span>' + escapeHtml(message) + '</span>';
  container.appendChild(toast);

  // Remove it after 4 seconds
  setTimeout(function () { toast.remove(); }, 4000);
}

// Show an error banner inside a form (or hide it when message is empty)
function setFormError(elementId, message) {
  const box = document.getElementById(elementId);
  if (!box) {
    return;
  }
  box.hidden = !message;
  const textElement = box.querySelector('[data-message]');
  if (textElement) {
    textElement.textContent = message || '';
  }
}

// Mark empty required fields in red. Returns true if all are filled.
function checkRequiredFields(form) {
  let allFilled = true;
  form.querySelectorAll('[required]').forEach(function (field) {
    const empty = field.value.trim() === '';
    field.classList.toggle('invalid', empty);
    if (empty) {
      allFilled = false;
    }
  });
  return allFilled;
}

// Remove the red border as soon as the user types again
document.addEventListener('input', function (event) {
  if (event.target.classList && event.target.classList.contains('invalid')) {
    event.target.classList.remove('invalid');
  }
});

// ---------- Pop-up forms (modals) ----------
function openModal(modalId) {
  document.getElementById(modalId).hidden = false;
}

function closeModal(modalId) {
  document.getElementById(modalId).hidden = true;
}

// Close a pop-up with the Escape key or by clicking the dark background
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape') {
    document.querySelectorAll('.modal-overlay').forEach(function (overlay) {
      overlay.hidden = true;
    });
  }
});

document.addEventListener('click', function (event) {
  if (event.target.classList && event.target.classList.contains('modal-overlay')) {
    event.target.hidden = true;
  }
});

// ---------- Show / hide password (eye button) ----------
function setupPasswordToggles() {
  document.querySelectorAll('[data-password-toggle]').forEach(function (button) {
    button.addEventListener('click', function () {
      const input = button.parentElement.querySelector('input');
      const icon = button.querySelector('.material-symbols-outlined');
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      icon.textContent = isHidden ? 'visibility_off' : 'visibility';
      button.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
    });
  });
}

// Read "?id=5" from the page address
function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}
