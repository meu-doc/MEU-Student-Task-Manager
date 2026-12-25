// =============================================================
// users.js - User Management page (Admin)
// -------------------------------------------------------------
// GET   /api/users              list all users
// POST  /api/users              create a user (any role)
// PUT   /api/users/:id          edit a user, role and advisors
// PATCH /api/users/:id/status   activate / deactivate an account
// =============================================================

let allUsers = [];
let editingUserId = null;
let loggedInAdminId = null;

// ---------- Table + filters ----------

function drawUsersTable() {
  const query = document.getElementById('user-search').value.trim().toLowerCase();
  const role = document.getElementById('filter-role').value;
  const status = document.getElementById('filter-account-status').value;

  const users = allUsers.filter(function (user) {
    const matchesSearch = user.fullName.toLowerCase().includes(query) || user.email.toLowerCase().includes(query);
    const matchesRole = role === 'all' || user.role === role;
    const userStatus = user.isActive ? 'Active' : 'Inactive';
    const matchesStatus = status === 'all' || userStatus === status;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const body = document.getElementById('users-table-body');
  if (users.length === 0) {
    body.innerHTML = '<tr><td colspan="5" class="empty-state">No users found.</td></tr>';
    return;
  }

  body.innerHTML = users.map(function (user) {
    const statusBadgeHtml = user.isActive
      ? '<span class="badge badge-active">Active</span>'
      : '<span class="badge badge-inactive">Inactive</span>';

    // Admins cannot deactivate themselves
    let toggleButton = '';
    if (user.id !== loggedInAdminId) {
      toggleButton = user.isActive
        ? '<button type="button" class="btn-tiny btn-outline" data-toggle-status="' + user.id + '">Deactivate</button>'
        : '<button type="button" class="btn-tiny btn-outline text-accent" data-toggle-status="' + user.id + '">Activate</button>';
    }

    return '<tr>' +
      '<td class="cell-main">' + escapeHtml(user.fullName) + '</td>' +
      '<td>' + escapeHtml(user.email) + '</td>' +
      '<td><span class="badge badge-role">' + user.role + '</span></td>' +
      '<td>' + statusBadgeHtml + '</td>' +
      '<td class="align-right"><div class="action-group gap-sm">' +
      '  <button type="button" class="btn-tiny btn-text" data-edit-user="' + user.id + '">Edit</button>' +
      toggleButton +
      '</div></td>' +
      '</tr>';
  }).join('');
}

async function loadUsers() {
  try {
    const result = await apiRequest('GET', '/api/users');
    allUsers = result.users;
    drawUsersTable();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ---------- Activate / deactivate ----------

async function toggleUserStatus(userId) {
  const user = allUsers.find(function (u) { return u.id === userId; });
  const action = user.isActive ? 'Deactivate' : 'Activate';
  if (!window.confirm(action + ' the account of ' + user.fullName + '?')) {
    return;
  }
  try {
    const result = await apiRequest('PATCH', '/api/users/' + userId + '/status', { isActive: !user.isActive });
    showToast(result.message, 'success');
    loadUsers();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ---------- Add / Edit User pop-up ----------

// Draw one checkbox per advisor
function drawAdvisorCheckboxes(selectedIds) {
  const advisors = allUsers.filter(function (u) { return u.role === 'Advisor'; });
  const box = document.getElementById('advisor-checkboxes');

  if (advisors.length === 0) {
    box.innerHTML = '<span class="text-body-sm text-muted">No advisor accounts yet.</span>';
    return;
  }
  box.innerHTML = advisors.map(function (advisor) {
    const checked = selectedIds.includes(advisor.id) ? ' checked' : '';
    return '<label class="checkbox-label"><input type="checkbox" name="advisorIds" value="' + advisor.id + '"' + checked + '>' +
      '<span>' + escapeHtml(advisor.fullName) + '</span></label>';
  }).join('');
}

// Show the University ID and advisor list only for students
function updateRoleFields() {
  const form = document.getElementById('user-form');
  const isStudent = form.role.value === 'Student';
  document.getElementById('university-id-field').hidden = !isStudent;
  document.getElementById('advisors-field').hidden = !isStudent;
  form.universityId.required = isStudent;
}

function openUserModal(user) {
  const form = document.getElementById('user-form');
  form.reset();
  form.querySelectorAll('.invalid').forEach(function (field) { field.classList.remove('invalid'); });
  setFormError('user-form-error', '');

  if (user) {
    editingUserId = user.id;
    document.getElementById('user-modal-title').textContent = 'Edit User';
    document.getElementById('user-modal-subtitle').textContent = 'Update account details, role and advisors.';
    document.getElementById('password-label').textContent = 'New Password (optional)';
    form.password.placeholder = 'Leave empty to keep current password';
    form.password.required = false;
    form.fullName.value = user.fullName;
    form.email.value = user.email;
    form.role.value = user.role;
    form.universityId.value = user.universityId || '';
    drawAdvisorCheckboxes(user.advisorIds);
  } else {
    editingUserId = null;
    document.getElementById('user-modal-title').textContent = 'Add User';
    document.getElementById('user-modal-subtitle').textContent = 'Create a student, advisor, or administrator account.';
    document.getElementById('password-label').textContent = 'Password';
    form.password.placeholder = 'At least 8 characters';
    form.password.required = true;
    drawAdvisorCheckboxes([]);
  }
  updateRoleFields();
  openModal('user-modal');
  form.fullName.focus();
}

function setupUserForm() {
  const form = document.getElementById('user-form');
  form.role.addEventListener('change', updateRoleFields);
  form.querySelector('[data-close-modal]').addEventListener('click', function () {
    closeModal('user-modal');
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!checkRequiredFields(form)) {
      setFormError('user-form-error', 'Please fill in all required fields.');
      return;
    }

    // Collect the ticked advisor checkboxes: [1, 2]
    const advisorIds = [];
    form.querySelectorAll('[name="advisorIds"]:checked').forEach(function (box) {
      advisorIds.push(Number(box.value));
    });

    const userData = {
      fullName: form.fullName.value.trim(),
      email: form.email.value.trim(),
      role: form.role.value,
      universityId: form.role.value === 'Student' ? form.universityId.value.trim() : '',
      password: form.password.value,
      advisorIds: advisorIds
    };

    try {
      let result;
      if (editingUserId) {
        result = await apiRequest('PUT', '/api/users/' + editingUserId, userData);
      } else {
        result = await apiRequest('POST', '/api/users', userData);
      }
      closeModal('user-modal');
      showToast(result.message, 'success');
      loadUsers();
    } catch (error) {
      setFormError('user-form-error', error.message);
    }
  });
}

// ---------- Start ----------
async function startUserManagementPage() {
  const admin = await initPage(['Admin'], 'users');
  loggedInAdminId = admin.id;
  setupUserForm();

  document.getElementById('open-add-user-btn').addEventListener('click', function () {
    openUserModal(null);
  });
  document.getElementById('user-search').addEventListener('input', drawUsersTable);
  document.getElementById('filter-role').addEventListener('change', drawUsersTable);
  document.getElementById('filter-account-status').addEventListener('change', drawUsersTable);

  document.getElementById('users-table-body').addEventListener('click', function (event) {
    const editButton = event.target.closest('[data-edit-user]');
    const toggleButton = event.target.closest('[data-toggle-status]');
    if (editButton) {
      const user = allUsers.find(function (u) { return u.id === Number(editButton.dataset.editUser); });
      openUserModal(user);
    }
    if (toggleButton) {
      toggleUserStatus(Number(toggleButton.dataset.toggleStatus));
    }
  });

  loadUsers();
}

startUserManagementPage();
