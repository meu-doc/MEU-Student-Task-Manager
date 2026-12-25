// =============================================================
// dashboard.js - Student, Advisor and Admin dashboards
// -------------------------------------------------------------
// Each dashboard asks one API route for its numbers:
//   Student -> GET /api/dashboard/student
//   Advisor -> GET /api/dashboard/advisor
//   Admin   -> GET /api/dashboard/admin
// and then fills the Stitch cards, lists and charts.
// =============================================================

// Small helper: put text into an element by its id
function setText(id, text) {
  document.getElementById(id).textContent = text;
}

// "1 task" / "5 tasks"
function plural(count, word) {
  return count + ' ' + word + (count === 1 ? '' : 's');
}

// ---------- Student dashboard ----------
async function startStudentDashboard() {
  const user = await initPage(['Student'], 'dashboard');
  const firstName = user.fullName.split(' ')[0];
  setText('welcome-title', 'Welcome back, ' + firstName);
  setText('welcome-subtitle', currentSemester() + ' Semester · ' + longTodayText());

  try {
    const data = await apiRequest('GET', '/api/dashboard/student');
    const stats = data.stats;

    // Summary cards
    setText('stat-total', stats.total);
    setText('stat-total-note', 'Across ' + plural(data.courseCount, 'course'));
    setText('stat-completed', stats.completed);
    setText('stat-completed-note', stats.completionRate + '% done');
    setText('stat-pending', stats.pending);
    setText('stat-pending-note', stats.inProgress + ' in progress');
    setText('stat-overdue', stats.overdue);
    setText('stat-overdue-note', stats.overdue > 0 ? 'Needs attention' : 'All on track');

    renderUpcomingDeadlines(data.upcoming);
    renderRecentTasks(data.recent);

    // Donut chart + legend
    setText('completion-subtitle', 'Overall ' + currentSemester() + ' progress');
    document.getElementById('completion-chart').innerHTML = donutChartSvg(stats);
    setText('completion-percent', stats.completionRate + '%');
    setText('legend-completed', plural(stats.completed, 'task'));
    setText('legend-pending', plural(stats.pending, 'task'));
    setText('legend-overdue', plural(stats.overdue, 'task'));
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderUpcomingDeadlines(tasks) {
  const list = document.getElementById('upcoming-list');
  if (tasks.length === 0) {
    list.innerHTML = '<li class="empty-state">No deadlines in the next 7 days.</li>';
    return;
  }
  list.innerHTML = tasks.map(function (task) {
    return '<li class="list-row">' +
      '<div class="flex-col">' +
      '  <a href="add-edit-task.html?id=' + task.id + '" class="list-title">' + escapeHtml(task.title) + '</a>' +
      '  <span class="text-body-sm text-muted">' + escapeHtml(task.courseCode + ' · ' + task.courseName) + '</span>' +
      '</div>' +
      '<div class="flex-row shrink-0">' + priorityBadge(task.priority) +
      '  <span class="text-body-sm tabular">' + formatDate(task.dueDate) + '</span>' +
      '</div></li>';
  }).join('');
}

function renderRecentTasks(tasks) {
  const body = document.getElementById('recent-tasks-body');
  if (tasks.length === 0) {
    body.innerHTML = '<tr><td colspan="4" class="empty-state">No tasks yet. Click "Add Task" to create one.</td></tr>';
    return;
  }
  body.innerHTML = tasks.map(function (task) {
    return '<tr>' +
      '<td class="cell-text">' + escapeHtml(task.title) + '</td>' +
      '<td>' + escapeHtml(task.courseCode) + '</td>' +
      '<td class="' + dueDateClass(task) + '">' + formatDate(task.dueDate) + '</td>' +
      '<td>' + statusBadge(task) + '</td>' +
      '</tr>';
  }).join('');
}

// ---------- Advisor dashboard ----------
async function startAdvisorDashboard() {
  const user = await initPage(['Advisor'], 'dashboard');
  setText('welcome-title', 'Welcome back, ' + user.fullName);
  setText('welcome-subtitle', 'Academic Advising Overview · ' + currentSemester() + ' · ' + longTodayText());

  try {
    const data = await apiRequest('GET', '/api/dashboard/advisor');
    const totals = data.totals;
    const rate = totals.total === 0 ? 0 : Math.round((totals.completed / totals.total) * 100);

    setText('stat-students', data.studentCount);
    setText('stat-students-note', currentSemester() + ' cohort');
    setText('stat-completed', totals.completed);
    setText('stat-completed-note', rate + '% completion');
    setText('stat-pending', totals.pending);
    setText('stat-pending-note', totals.inProgress + ' in progress');
    setText('stat-overdue', totals.overdue);

    renderStudentProgressList(data.students);
    renderAdvisorActivity(data.recentActivity);
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderStudentProgressList(students) {
  const list = document.getElementById('progress-list');
  if (students.length === 0) {
    list.innerHTML = '<li class="empty-state">No students are assigned to you yet.</li>';
    return;
  }
  list.innerHTML = students.map(function (student) {
    const s = student.stats;
    const percentClass = s.completionRate < 40 ? 'progress-percent text-error' : 'progress-percent';
    return '<li class="list-row tall">' +
      '<div class="flex-col progress-name">' +
      '  <a href="student-progress-report.html?id=' + student.id + '" class="list-title">' + escapeHtml(student.fullName) + '</a>' +
      '  <span class="text-body-sm text-muted tabular">' + s.completed + ' of ' + plural(s.total, 'task') +
      ' completed · ' + s.overdue + ' overdue</span>' +
      '</div>' +
      '<div class="progress-row">' +
      '  <div class="progress"><div class="progress-fill ' + progressColorClass(s.completionRate) +
      '" style="width: ' + s.completionRate + '%"></div></div>' +
      '  <span class="' + percentClass + '">' + s.completionRate + '%</span>' +
      '</div></li>';
  }).join('');
}

function renderAdvisorActivity(tasks) {
  const list = document.getElementById('activity-list');
  if (tasks.length === 0) {
    list.innerHTML = '<li class="empty-state">No recent activity.</li>';
    return;
  }
  list.innerHTML = tasks.map(function (task) {
    let description = '"' + task.title + '" (' + task.courseCode + ')';
    if (task.status === 'Completed') {
      description = 'Finished ' + description;
    } else if (task.isOverdue) {
      description += ' passed deadline';
    } else {
      description += ' is ' + task.status.toLowerCase();
    }
    return '<li class="list-stack">' +
      '<div class="card-header">' +
      '  <span class="list-name">' + escapeHtml(task.studentName) + '</span>' + statusBadge(task) +
      '</div>' +
      '<p class="text-body-sm text-muted">' + escapeHtml(description) + '</p>' +
      '<span class="text-body-sm text-muted tabular">' + formatDateTime(task.updatedAt) + '</span>' +
      '</li>';
  }).join('');
}

// ---------- Admin dashboard ----------
async function startAdminDashboard() {
  const user = await initPage(['Admin'], 'dashboard');
  setText('welcome-title', 'Welcome back, ' + user.fullName);
  setText('welcome-subtitle', 'System Administration Overview · ' + currentSemester() + ' · ' + longTodayText());

  try {
    const data = await apiRequest('GET', '/api/dashboard/admin');
    const users = data.users;
    const tasks = data.taskStats;

    setText('stat-users', users.total);
    setText('stat-students', users.Student);
    setText('stat-advisors', users.Advisor);
    setText('stat-courses', data.courseCount);
    setText('stat-tasks', tasks.total);

    // Task Status Overview donut
    setText('task-chart-subtitle', 'Distribution across ' + plural(tasks.total, 'system task'));
    document.getElementById('task-status-chart').innerHTML = donutChartSvg(tasks);
    setText('task-completion-percent', tasks.completionRate + '%');
    setText('legend-completed', tasks.completed);
    setText('legend-pending', tasks.pending);
    setText('legend-overdue', tasks.overdue);

    // Users by Role bars
    setText('role-chart-subtitle', plural(users.total, 'registered account') + ' across MEU');
    setText('active-accounts', users.active + ' / ' + users.total);
    renderRoleBars(users);

    renderAdminActivity(data.recentActivity);
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderRoleBars(users) {
  const rows = [
    { label: 'Students', count: users.Student, color: 'primary' },  // navy bar
    { label: 'Advisors', count: users.Advisor, color: '' },         // teal bar
    { label: 'Administrators', count: users.Admin, color: 'dark' }  // dark navy bar
  ];

  document.getElementById('role-bars').innerHTML = rows.map(function (row) {
    const percent = users.total === 0 ? 0 : Math.round((row.count / users.total) * 100);
    return '<div class="flex-col">' +
      '<div class="legend-row"><span class="text-label-md">' + row.label + '</span>' +
      '<span class="text-label-md tabular">' + row.count + ' (' + percent + '%)</span></div>' +
      '<div class="progress thick"><div class="progress-fill ' + row.color + '" style="width: ' +
      Math.max(percent, 2) + '%"></div></div>' +
      '</div>';
  }).join('');
}

function renderAdminActivity(items) {
  const list = document.getElementById('activity-list');
  if (items.length === 0) {
    list.innerHTML = '<li class="empty-state">No activity yet.</li>';
    return;
  }
  list.innerHTML = items.map(function (item) {
    const badgeClass = item.category === 'Tasks' ? 'badge-status' : 'badge-info';
    return '<li class="list-stack">' +
      '<div class="card-header">' +
      '  <span class="list-name">' + escapeHtml(item.title) + '</span>' +
      '  <span class="badge ' + badgeClass + '">' + item.category + '</span>' +
      '</div>' +
      '<p class="text-body-sm text-muted">' + escapeHtml(item.details) + '</p>' +
      '<span class="text-body-sm text-muted tabular">' + formatDateTime(item.date) + '</span>' +
      '</li>';
  }).join('');
}

// ---------- Start the right dashboard ----------
const dashboardPage = document.body.dataset.page;
if (dashboardPage === 'student-dashboard') {
  startStudentDashboard();
} else if (dashboardPage === 'advisor-dashboard') {
  startAdvisorDashboard();
} else if (dashboardPage === 'admin-dashboard') {
  startAdminDashboard();
}
