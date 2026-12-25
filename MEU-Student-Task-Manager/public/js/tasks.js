// =============================================================
// tasks.js - My Tasks and Add/Edit Task (Student)
//            and Task Management (Admin)
// -------------------------------------------------------------
// API used:
//   GET    /api/tasks         list tasks
//   GET    /api/tasks/:id     one task (for editing)
//   POST   /api/tasks         create a task
//   PUT    /api/tasks/:id     update a task (including its status)
//   DELETE /api/tasks/:id     delete a task
// =============================================================

let allTasks = []; // tasks loaded from the server

// ---------- Shared: search + filters ----------

// Return only the tasks that match the search box and both drop-downs
function filterTasks(tasks, searchText, statusFilter, priorityFilter) {
  const query = searchText.trim().toLowerCase();

  return tasks.filter(function (task) {
    const searchableText = (task.title + ' ' + task.courseCode + ' ' + task.courseName + ' ' + task.studentName).toLowerCase();
    const matchesSearch = query === '' || searchableText.includes(query);

    let matchesStatus = statusFilter === 'all' || task.status === statusFilter;
    if (statusFilter === 'Overdue') {
      matchesStatus = task.isOverdue;
    }

    const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;
    return matchesSearch && matchesStatus && matchesPriority;
  });
}

// Re-draw the table whenever the user types or changes a filter
function setupFilters(searchInputId, drawTable) {
  const searchInput = document.getElementById(searchInputId);
  const statusSelect = document.getElementById('filter-status');
  const prioritySelect = document.getElementById('filter-priority');

  function applyFilters() {
    drawTable(filterTasks(allTasks, searchInput.value, statusSelect.value, prioritySelect.value));
  }

  searchInput.addEventListener('input', applyFilters);
  statusSelect.addEventListener('change', applyFilters);
  prioritySelect.addEventListener('change', applyFilters);
  return applyFilters;
}

// Ask for confirmation, then delete
async function deleteTask(taskId, afterDelete) {
  const task = allTasks.find(function (t) { return t.id === taskId; });
  if (!window.confirm('Delete the task "' + task.title + '"?')) {
    return;
  }
  try {
    const result = await apiRequest('DELETE', '/api/tasks/' + taskId);
    showToast(result.message, 'success');
    afterDelete();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Edit + delete icon buttons used in both tables
function taskActionButtons(task) {
  return '<div class="action-group">' +
    '<a href="add-edit-task.html?id=' + task.id + '" class="icon-btn" aria-label="Edit ' + escapeHtml(task.title) + '">' +
    '  <span class="material-symbols-outlined icon-18" aria-hidden="true">edit</span></a>' +
    '<button type="button" class="icon-btn danger" data-delete-task="' + task.id + '" aria-label="Delete ' + escapeHtml(task.title) + '">' +
    '  <span class="material-symbols-outlined icon-18" aria-hidden="true">delete</span></button>' +
    '</div>';
}

// ---------- My Tasks (Student) ----------

function drawMyTasksTable(tasks) {
  const body = document.getElementById('tasks-table-body');
  if (tasks.length === 0) {
    const message = allTasks.length === 0 ? 'You have no tasks yet. Click "Add Task" to create one.' : 'No tasks match your search.';
    body.innerHTML = '<tr><td colspan="6" class="empty-state">' + message + '</td></tr>';
    return;
  }
  body.innerHTML = tasks.map(function (task) {
    return '<tr>' +
      '<td class="cell-text">' + escapeHtml(task.title) + '</td>' +
      '<td>' + escapeHtml(task.courseCode) + '</td>' +
      '<td class="' + dueDateClass(task) + '">' + formatDate(task.dueDate) + '</td>' +
      '<td>' + priorityBadge(task.priority) + '</td>' +
      '<td>' + statusBadge(task, true) + '</td>' +
      '<td class="align-right">' + taskActionButtons(task) + '</td>' +
      '</tr>';
  }).join('');
}

async function startMyTasksPage() {
  await initPage(['Student'], 'tasks');
  const applyFilters = setupFilters('task-search', drawMyTasksTable);

  async function loadTasks() {
    try {
      const result = await apiRequest('GET', '/api/tasks');
      allTasks = result.tasks;
      applyFilters();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  document.getElementById('tasks-table-body').addEventListener('click', function (event) {
    const button = event.target.closest('[data-delete-task]');
    if (button) {
      deleteTask(Number(button.dataset.deleteTask), loadTasks);
    }
  });

  loadTasks();
}

// ---------- Task Management (Admin) ----------

function drawAdminTasksTable(tasks) {
  const body = document.getElementById('admin-tasks-body');
  if (tasks.length === 0) {
    body.innerHTML = '<tr><td colspan="7" class="empty-state">No tasks found.</td></tr>';
    return;
  }
  body.innerHTML = tasks.map(function (task) {
    return '<tr>' +
      '<td class="cell-main">' + escapeHtml(task.title) + '</td>' +
      '<td class="cell-text">' + escapeHtml(task.studentName) + '</td>' +
      '<td>' + escapeHtml(task.courseCode) + '</td>' +
      '<td class="' + dueDateClass(task) + '">' + formatDate(task.dueDate) + '</td>' +
      '<td>' + priorityBadge(task.priority) + '</td>' +
      '<td>' + statusBadge(task) + '</td>' +
      '<td class="align-right">' + taskActionButtons(task) + '</td>' +
      '</tr>';
  }).join('');
}

async function startTaskManagementPage() {
  await initPage(['Admin'], 'tasks');
  const applyFilters = setupFilters('admin-task-search', drawAdminTasksTable);

  async function loadTasks() {
    try {
      const result = await apiRequest('GET', '/api/tasks');
      allTasks = result.tasks;
      applyFilters();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  document.getElementById('admin-tasks-body').addEventListener('click', function (event) {
    const button = event.target.closest('[data-delete-task]');
    if (button) {
      deleteTask(Number(button.dataset.deleteTask), loadTasks);
    }
  });

  loadTasks();
}

// ---------- Add / Edit Task (Student, and Admin for editing) ----------

// Fill the Course drop-down: "SE 320 — Software Engineering"
function fillCourseOptions(courses) {
  const select = document.querySelector('#task-form [name="courseId"]');
  courses.forEach(function (course) {
    const option = document.createElement('option');
    option.value = course.id;
    option.textContent = course.code + ' — ' + course.name;
    select.appendChild(option);
  });
}

async function startAddEditTaskPage() {
  const user = await initPage(['Student', 'Admin'], 'tasks');
  const form = document.getElementById('task-form');
  const taskId = getQueryParam('id');
  const isAdmin = user.role === 'Admin';
  const listPage = isAdmin ? 'task-management.html' : 'my-tasks.html';

  // Admins come from Task Management, so the links go back there
  document.getElementById('back-link').href = listPage;
  document.getElementById('cancel-link').href = listPage;
  document.getElementById('back-link-text').textContent = isAdmin ? 'Back to Task Management' : 'Back to My Tasks';

  if (isAdmin && !taskId) {
    // The admin Task Management screen has no "Add Task" in the design
    window.location.href = listPage;
    return;
  }

  try {
    const courseResult = await apiRequest('GET', '/api/courses');
    let courses = courseResult.courses;

    if (taskId) {
      // ----- Edit mode: load the task and fill the form -----
      const taskResult = await apiRequest('GET', '/api/tasks/' + taskId);
      const task = taskResult.task;
      // A task can only move between courses of the same student
      courses = courses.filter(function (c) { return c.studentId === task.studentId; });
      fillCourseOptions(courses);

      document.getElementById('task-form-title').textContent = isAdmin
        ? 'Edit Task · ' + task.studentName
        : 'Edit Task';
      form.title.value = task.title;
      form.description.value = task.description;
      form.courseId.value = task.courseId;
      form.dueDate.value = task.dueDate;
      form.priority.value = task.priority;
      form.status.value = task.status;
    } else {
      // ----- Add mode -----
      fillCourseOptions(courses);
      document.getElementById('task-form-title').textContent = 'Add Task';
      if (courses.length === 0) {
        setFormError('task-form-error', 'You need to add a course before you can add tasks.');
      }
      // Coming from Course Details? Pre-select that course.
      if (getQueryParam('courseId')) {
        form.courseId.value = getQueryParam('courseId');
      }
    }
  } catch (error) {
    setFormError('task-form-error', error.message);
    document.getElementById('save-task-btn').disabled = true;
    return;
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    setFormError('task-form-error', '');
    setFormError('task-saved-banner', '');

    if (!checkRequiredFields(form)) {
      setFormError('task-form-error', 'Please fill in the task title, course and due date.');
      return;
    }

    const taskData = {
      title: form.title.value.trim(),
      description: form.description.value.trim(),
      courseId: Number(form.courseId.value),
      dueDate: form.dueDate.value,
      priority: form.priority.value,
      status: form.status.value
    };

    const button = document.getElementById('save-task-btn');
    button.disabled = true;
    try {
      if (taskId) {
        await apiRequest('PUT', '/api/tasks/' + taskId, taskData);
        setFormError('task-saved-banner', 'Task updated successfully.');
      } else {
        await apiRequest('POST', '/api/tasks', taskData);
        setFormError('task-saved-banner', 'Task saved to your task list.');
        form.reset(); // ready for the next new task
      }
      // Go back to the list after a short moment so the user sees the message
      setTimeout(function () { window.location.href = listPage; }, 900);
    } catch (error) {
      setFormError('task-form-error', error.message);
      button.disabled = false;
    }
  });
}

// ---------- Start the right page ----------
const tasksPage = document.body.dataset.page;
if (tasksPage === 'my-tasks') {
  startMyTasksPage();
} else if (tasksPage === 'task-management') {
  startTaskManagementPage();
} else if (tasksPage === 'add-edit-task') {
  startAddEditTaskPage();
}
