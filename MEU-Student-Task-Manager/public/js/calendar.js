// =============================================================
// calendar.js - Monthly calendar of the student's tasks
// -------------------------------------------------------------
// 1. Load all tasks once:  GET /api/tasks
// 2. Group them by due date: { "2026-12-15": [task, task], ... }
// 3. Draw one month at a time; the arrows move to the previous /
//    next month. Clicking a task opens it for editing.
// =============================================================

let tasksByDate = {};       // due date -> list of tasks
let shownYear = 0;          // the month currently on screen
let shownMonth = 0;         // 0 = January ... 11 = December

// Group tasks by their due date
function groupTasksByDate(tasks) {
  const groups = {};
  tasks.forEach(function (task) {
    if (!groups[task.dueDate]) {
      groups[task.dueDate] = [];
    }
    groups[task.dueDate].push(task);
  });
  return groups;
}

// Color of a task pill: done = teal-gray, high = red, others = blue
function taskPillClass(task) {
  if (task.status === 'Completed') {
    return 'calendar-task done';
  }
  if (task.priority === 'High') {
    return 'calendar-task high';
  }
  return 'calendar-task';
}

// "2026", 11, 5 -> "2026-12-05"
function dateKey(year, month, day) {
  return year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
}

function renderCalendar() {
  const grid = document.getElementById('calendar-grid');
  document.getElementById('calendar-month-label').textContent = MONTH_NAMES[shownMonth] + ' ' + shownYear;

  const firstWeekday = new Date(shownYear, shownMonth, 1).getDay();      // 0 = Sunday
  const daysInMonth = new Date(shownYear, shownMonth + 1, 0).getDate();  // day 0 of next month = last day
  const totalCells = firstWeekday + daysInMonth > 35 ? 42 : 35;           // 5 or 6 weeks
  const today = todayText();

  let html = '';
  for (let cell = 0; cell < totalCells; cell++) {
    const day = cell - firstWeekday + 1;

    // Empty cells before the 1st and after the last day
    if (day < 1 || day > daysInMonth) {
      html += '<div class="calendar-day empty"></div>';
      continue;
    }

    const key = dateKey(shownYear, shownMonth, day);
    const numberClass = key === today ? 'day-number today' : 'day-number';
    html += '<div class="calendar-day"><div><span class="' + numberClass + '">' + day + '</span></div>';

    (tasksByDate[key] || []).forEach(function (task) {
      const status = task.isOverdue ? 'Overdue' : task.status;
      html += '<a href="add-edit-task.html?id=' + task.id + '" class="' + taskPillClass(task) + '" title="' + escapeHtml(task.title) + '">' +
        '<div class="task-name">' + escapeHtml(task.title) + '</div>' +
        '<div class="task-meta">' + escapeHtml(task.courseCode) + ' · ' + status + '</div></a>';
    });
    html += '</div>';
  }
  grid.innerHTML = html;
}

// Move forward (+1) or backward (-1) by one month
function changeMonth(step) {
  shownMonth += step;
  if (shownMonth < 0) {
    shownMonth = 11;
    shownYear--;
  } else if (shownMonth > 11) {
    shownMonth = 0;
    shownYear++;
  }
  renderCalendar();
}

async function startCalendarPage() {
  await initPage(['Student'], 'calendar');

  const now = new Date();
  shownYear = now.getFullYear();
  shownMonth = now.getMonth();

  document.getElementById('prev-month-btn').addEventListener('click', function () { changeMonth(-1); });
  document.getElementById('next-month-btn').addEventListener('click', function () { changeMonth(1); });

  try {
    const result = await apiRequest('GET', '/api/tasks');
    tasksByDate = groupTasksByDate(result.tasks);
  } catch (error) {
    showToast(error.message, 'error');
  }
  renderCalendar();
}

startCalendarPage();
