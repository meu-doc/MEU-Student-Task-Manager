// =============================================================
// students.js - Advisor pages: Students List and Progress Report
// -------------------------------------------------------------
// GET  /api/advisor/students               assigned students + statistics
// GET  /api/advisor/students/:id/report    one student's progress (read-only)
// POST /api/advisor/students/:id/reports   save a progress report
//
// The server returns 403 if the student is not assigned to this advisor.
// =============================================================

let assignedStudents = [];

// ---------- Students List ----------

function drawStudentsTable(students) {
  const body = document.getElementById('students-table-body');
  if (students.length === 0) {
    const message = assignedStudents.length === 0 ? 'No students are assigned to you yet.' : 'No students match your search.';
    body.innerHTML = '<tr><td colspan="7" class="empty-state">' + message + '</td></tr>';
    return;
  }

  body.innerHTML = students.map(function (student) {
    const s = student.stats;
    return '<tr>' +
      '<td class="cell-main">' + escapeHtml(student.fullName) + '</td>' +
      '<td>' + escapeHtml(student.email) + '</td>' +
      '<td><div class="flex-row">' +
      '  <div class="progress thin"><div class="progress-fill ' + progressColorClass(s.completionRate) +
      '" style="width: ' + s.completionRate + '%"></div></div>' +
      '  <span class="text-label-md tabular">' + s.completionRate + '%</span>' +
      '</div></td>' +
      '<td class="cell-text align-right tabular">' + s.completed + '</td>' +
      '<td class="cell-text align-right tabular">' + s.pending + '</td>' +
      '<td class="cell-text align-right tabular text-error">' + s.overdue + '</td>' +
      '<td class="align-right"><a href="student-progress-report.html?id=' + student.id +
      '" class="btn btn-secondary btn-small">View Progress</a></td>' +
      '</tr>';
  }).join('');
}

async function startStudentsListPage() {
  await initPage(['Advisor'], 'students');

  // Search by name or email (filters the rows already loaded)
  document.getElementById('student-search').addEventListener('input', function (event) {
    const query = event.target.value.trim().toLowerCase();
    drawStudentsTable(assignedStudents.filter(function (student) {
      return student.fullName.toLowerCase().includes(query) || student.email.toLowerCase().includes(query);
    }));
  });

  try {
    const result = await apiRequest('GET', '/api/advisor/students');
    assignedStudents = result.students;
    drawStudentsTable(assignedStudents);
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ---------- Student Progress Report ----------

// Show the "Progress report generated ..." banner for a saved report
function showReportBanner(studentName, report) {
  if (!report) {
    return;
  }
  document.getElementById('report-banner-text').textContent =
    'Progress report generated for ' + studentName + ' (' + Math.round(report.completionRate) + '% completion · ' +
    report.completed + ' completed, ' + report.pending + ' pending, ' + report.overdue + ' overdue).';
  document.getElementById('report-banner-date').textContent = formatDateTime(report.generatedAt);
  document.getElementById('report-generated-banner').hidden = false;
}

function showProgress(data) {
  const student = data.student;
  const stats = data.stats;

  document.getElementById('student-avatar').textContent = getInitials(student.fullName);
  document.getElementById('student-name').textContent = student.fullName;
  document.getElementById('student-meta').textContent =
    student.email + ' · ' + currentSemester() + ' · Read-Only Progress Report';

  document.getElementById('metric-total').textContent = stats.total;
  document.getElementById('metric-completed').textContent = stats.completed;
  document.getElementById('metric-pending').textContent = stats.pending;
  document.getElementById('metric-overdue').textContent = stats.overdue;
  document.getElementById('metric-rate').textContent = stats.completionRate + '%';

  document.getElementById('progress-chart').innerHTML = donutChartSvg(stats);
  document.getElementById('chart-percent').textContent = stats.completionRate + '%';
  document.getElementById('legend-completed').textContent = stats.completed + ' tasks';
  document.getElementById('legend-pending').textContent = stats.pending + ' tasks';
  document.getElementById('legend-overdue').textContent = stats.overdue + ' tasks';

  const body = document.getElementById('report-tasks-body');
  if (data.tasks.length === 0) {
    body.innerHTML = '<tr><td colspan="5" class="empty-state">This student has no tasks yet.</td></tr>';
  } else {
    body.innerHTML = data.tasks.map(function (task) {
      return '<tr>' +
        '<td class="cell-text">' + escapeHtml(task.title) + '</td>' +
        '<td>' + escapeHtml(task.courseCode) + '</td>' +
        '<td class="' + dueDateClass(task) + '">' + formatDate(task.dueDate) + '</td>' +
        '<td>' + priorityBadge(task.priority) + '</td>' +
        '<td>' + statusBadge(task) + '</td>' +
        '</tr>';
    }).join('');
  }

  showReportBanner(student.fullName, data.latestReport);
}

async function startProgressReportPage() {
  await initPage(['Advisor'], 'students');
  const studentId = getQueryParam('id');
  let studentName = '';

  try {
    const data = await apiRequest('GET', '/api/advisor/students/' + studentId + '/report');
    studentName = data.student.fullName;
    showProgress(data);
  } catch (error) {
    // 403 = not your student, 404 = no such student
    document.getElementById('student-name').textContent = 'Report not available';
    document.getElementById('student-meta').textContent = error.message;
    document.getElementById('generate-report-btn').disabled = true;
    return;
  }

  document.getElementById('generate-report-btn').addEventListener('click', async function () {
    try {
      const result = await apiRequest('POST', '/api/advisor/students/' + studentId + '/reports');
      showReportBanner(studentName, result.report);
      showToast(result.message, 'success');
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}

// ---------- Start the right page ----------
const studentsPage = document.body.dataset.page;
if (studentsPage === 'students-list') {
  startStudentsListPage();
} else if (studentsPage === 'student-progress-report') {
  startProgressReportPage();
}
