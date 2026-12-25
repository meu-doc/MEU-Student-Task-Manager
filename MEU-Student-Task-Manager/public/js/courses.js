// =============================================================
// courses.js - My Courses, Course Details (Student)
//              and Course Management (Admin)
// -------------------------------------------------------------
// API used:
//   GET    /api/courses        list courses
//   GET    /api/courses/:id    one course + its tasks
//   POST   /api/courses        add a course
//   PUT    /api/courses/:id    edit a course
//   DELETE /api/courses/:id    delete a course (its tasks are deleted too)
// =============================================================

let allCourses = [];        // courses loaded from the server
let editingCourseId = null; // null = adding a new course, a number = editing

// ---------- Shared: the Add / Edit Course pop-up ----------

function openCourseModal(course) {
  const form = document.getElementById('course-form');
  form.reset();
  form.querySelectorAll('.invalid').forEach(function (field) { field.classList.remove('invalid'); });
  setFormError('course-form-error', '');

  if (course) {
    editingCourseId = course.id;
    document.getElementById('course-modal-title').textContent = 'Edit Course';
    form.code.value = course.code;
    form.name.value = course.name;
    form.semester.value = course.semester;
    if (form.studentId) {
      form.studentId.value = course.studentId;
    }
  } else {
    editingCourseId = null;
    document.getElementById('course-modal-title').textContent = 'Add Course';
    form.semester.value = currentSemester();
  }
  openModal('course-modal');
  form.code.focus();
}

// Save the pop-up form, then call "afterSave" to reload the list
function setupCourseForm(afterSave) {
  const form = document.getElementById('course-form');

  form.querySelector('[data-close-modal]').addEventListener('click', function () {
    closeModal('course-modal');
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!checkRequiredFields(form)) {
      setFormError('course-form-error', 'Please fill in all required fields.');
      return;
    }

    const courseData = {
      code: form.code.value.trim(),
      name: form.name.value.trim(),
      semester: form.semester.value.trim()
    };
    if (form.studentId) {
      courseData.studentId = Number(form.studentId.value);
    }

    try {
      let result;
      if (editingCourseId) {
        result = await apiRequest('PUT', '/api/courses/' + editingCourseId, courseData);
      } else {
        result = await apiRequest('POST', '/api/courses', courseData);
      }
      closeModal('course-modal');
      showToast(result.message, 'success');
      afterSave();
    } catch (error) {
      setFormError('course-form-error', error.message);
    }
  });
}

// Ask for confirmation, then delete the course
async function deleteCourse(course, afterDelete) {
  const question = 'Delete "' + course.name + '"? This also deletes its ' + course.taskCount + ' associated task(s).';
  if (!window.confirm(question)) {
    return;
  }
  try {
    const result = await apiRequest('DELETE', '/api/courses/' + course.id);
    showToast(result.message, 'success');
    afterDelete();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function findCourse(courseId) {
  return allCourses.find(function (course) { return course.id === courseId; });
}

// ---------- My Courses (Student) ----------

// Text under the course name, e.g. "3 associated tasks · 1 in progress"
function courseSummaryText(course) {
  let text = course.taskCount + ' associated task' + (course.taskCount === 1 ? '' : 's');
  if (course.overdueCount > 0) {
    text += ' · ' + course.overdueCount + ' overdue';
  } else if (course.inProgressCount > 0) {
    text += ' · ' + course.inProgressCount + ' in progress';
  }
  return text;
}

async function loadMyCourses() {
  const grid = document.getElementById('courses-grid');
  try {
    const result = await apiRequest('GET', '/api/courses');
    allCourses = result.courses;
  } catch (error) {
    showToast(error.message, 'error');
    return;
  }

  if (allCourses.length === 0) {
    grid.innerHTML = '<p class="empty-state">You have not added any courses yet. Click "Add Course" to start.</p>';
    return;
  }

  grid.innerHTML = allCourses.map(function (course) {
    return '<article class="card course-card">' +
      '<div class="flex-col gap-md">' +
      '  <div class="card-header">' +
      '    <span class="badge badge-role">' + escapeHtml(course.code) + '</span>' +
      '    <span class="text-body-sm text-muted">' + escapeHtml(course.semester) + '</span>' +
      '  </div>' +
      '  <div class="flex-col">' +
      '    <h2 class="card-title">' + escapeHtml(course.name) + '</h2>' +
      '    <p class="text-body-sm text-muted">' + courseSummaryText(course) + '</p>' +
      '  </div>' +
      '</div>' +
      '<footer class="card-footer">' +
      '  <a href="course-details.html?id=' + course.id + '" class="link">View Details' +
      '    <span class="material-symbols-outlined icon-16" aria-hidden="true">arrow_forward</span></a>' +
      '  <div class="action-group">' +
      '    <button type="button" class="icon-btn" data-edit-course="' + course.id + '" aria-label="Edit ' + escapeHtml(course.name) + '">' +
      '      <span class="material-symbols-outlined icon-18" aria-hidden="true">edit</span></button>' +
      '    <button type="button" class="icon-btn danger" data-delete-course="' + course.id + '" aria-label="Delete ' + escapeHtml(course.name) + '">' +
      '      <span class="material-symbols-outlined icon-18" aria-hidden="true">delete</span></button>' +
      '  </div>' +
      '</footer>' +
      '</article>';
  }).join('');
}

async function startMyCoursesPage() {
  await initPage(['Student'], 'courses');
  setupCourseForm(loadMyCourses);

  document.getElementById('open-add-course-btn').addEventListener('click', function () {
    openCourseModal(null);
  });

  // One click listener for all edit/delete buttons in the grid
  document.getElementById('courses-grid').addEventListener('click', function (event) {
    const editButton = event.target.closest('[data-edit-course]');
    const deleteButton = event.target.closest('[data-delete-course]');
    if (editButton) {
      openCourseModal(findCourse(Number(editButton.dataset.editCourse)));
    }
    if (deleteButton) {
      deleteCourse(findCourse(Number(deleteButton.dataset.deleteCourse)), loadMyCourses);
    }
  });

  loadMyCourses();
}

// ---------- Course Details (Student) ----------

async function startCourseDetailsPage() {
  await initPage(['Student'], 'courses');
  const courseId = getQueryParam('id');

  try {
    const result = await apiRequest('GET', '/api/courses/' + courseId);
    const course = result.course;
    const tasks = result.tasks;

    document.title = course.name + ' — MEU Student Task Manager';
    document.getElementById('course-code').textContent = course.code;
    document.getElementById('course-semester').textContent = 'Semester: ' + course.semester;
    document.getElementById('course-name').textContent = course.name;
    document.getElementById('add-task-link').href = 'add-edit-task.html?courseId=' + course.id;
    document.getElementById('task-count').textContent = tasks.length + ' task' + (tasks.length === 1 ? '' : 's');

    const body = document.getElementById('course-tasks-body');
    if (tasks.length === 0) {
      body.innerHTML = '<tr><td colspan="5" class="empty-state">No tasks for this course yet.</td></tr>';
      return;
    }
    body.innerHTML = tasks.map(function (task) {
      return '<tr>' +
        '<td class="cell-text">' + escapeHtml(task.title) + '</td>' +
        '<td class="' + dueDateClass(task) + '">' + formatDate(task.dueDate) + '</td>' +
        '<td>' + priorityBadge(task.priority) + '</td>' +
        '<td>' + statusBadge(task, true) + '</td>' +
        '<td class="align-right"><a href="add-edit-task.html?id=' + task.id + '" class="link">Edit</a></td>' +
        '</tr>';
    }).join('');
  } catch (error) {
    document.getElementById('course-name').textContent = 'Course not found';
    showToast(error.message, 'error');
  }
}

// ---------- Course Management (Admin) ----------

async function loadAdminCourses() {
  const body = document.getElementById('admin-courses-body');
  try {
    const result = await apiRequest('GET', '/api/courses');
    allCourses = result.courses;
  } catch (error) {
    showToast(error.message, 'error');
    return;
  }

  if (allCourses.length === 0) {
    body.innerHTML = '<tr><td colspan="5" class="empty-state">No courses in the system yet.</td></tr>';
    return;
  }
  body.innerHTML = allCourses.map(function (course) {
    return '<tr>' +
      '<td class="cell-main">' + escapeHtml(course.name) + '</td>' +
      '<td><span class="badge badge-role">' + escapeHtml(course.code) + '</span></td>' +
      '<td>' + escapeHtml(course.semester) + '</td>' +
      '<td class="cell-text">' + escapeHtml(course.studentName) + '</td>' +
      '<td class="align-right"><div class="action-group">' +
      '  <button type="button" class="icon-btn" data-edit-course="' + course.id + '" aria-label="Edit ' + escapeHtml(course.name) + '">' +
      '    <span class="material-symbols-outlined icon-18" aria-hidden="true">edit</span></button>' +
      '  <button type="button" class="icon-btn danger" data-delete-course="' + course.id + '" aria-label="Delete ' + escapeHtml(course.name) + '">' +
      '    <span class="material-symbols-outlined icon-18" aria-hidden="true">delete</span></button>' +
      '</div></td>' +
      '</tr>';
  }).join('');
}

// Fill the "Associated Student" drop-down with all students
async function loadStudentOptions() {
  const select = document.querySelector('#course-form [name="studentId"]');
  try {
    const result = await apiRequest('GET', '/api/users?role=Student');
    result.users.forEach(function (student) {
      const option = document.createElement('option');
      option.value = student.id;
      option.textContent = student.fullName + ' (' + student.email + ')';
      select.appendChild(option);
    });
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function startCourseManagementPage() {
  await initPage(['Admin'], 'courses');
  setupCourseForm(loadAdminCourses);
  loadStudentOptions();

  document.getElementById('open-add-course-btn').addEventListener('click', function () {
    openCourseModal(null);
  });

  document.getElementById('admin-courses-body').addEventListener('click', function (event) {
    const editButton = event.target.closest('[data-edit-course]');
    const deleteButton = event.target.closest('[data-delete-course]');
    if (editButton) {
      openCourseModal(findCourse(Number(editButton.dataset.editCourse)));
    }
    if (deleteButton) {
      deleteCourse(findCourse(Number(deleteButton.dataset.deleteCourse)), loadAdminCourses);
    }
  });

  loadAdminCourses();
}

// ---------- Start the right page ----------
const coursesPage = document.body.dataset.page;
if (coursesPage === 'my-courses') {
  startMyCoursesPage();
} else if (coursesPage === 'course-details') {
  startCourseDetailsPage();
} else if (coursesPage === 'course-management') {
  startCourseManagementPage();
}
