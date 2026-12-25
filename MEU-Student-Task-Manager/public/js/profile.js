// =============================================================
// profile.js - Profile page (all roles)
// -------------------------------------------------------------
// Shows the logged-in user's details, lets them edit their name and
// email (PUT /api/profile) and change their password
// (PUT /api/profile/password).
// =============================================================

let currentUser = null;

// Put the user's details on the page
function showProfile(user) {
  document.getElementById('profile-avatar').textContent = getInitials(user.fullName);
  document.getElementById('profile-avatar').className = user.role === 'Student' ? 'avatar large' : 'avatar large dark';
  document.getElementById('profile-display-name').textContent = user.fullName;
  document.getElementById('profile-display-email').textContent = user.email;
  document.getElementById('profile-role-badge').textContent = user.role;
  document.getElementById('profile-dd-name').textContent = user.fullName;
  document.getElementById('profile-dd-email').textContent = user.email;
  document.getElementById('profile-dd-role').textContent = user.role;
}

// Switch between the read-only view and the edit form
function setEditMode(isEditing) {
  document.getElementById('profile-readonly-view').hidden = isEditing;
  document.getElementById('profile-edit-form').hidden = !isEditing;
  document.getElementById('edit-profile-btn').hidden = isEditing;
  setFormError('profile-error', '');
}

function setupProfileForm() {
  const form = document.getElementById('profile-edit-form');

  document.getElementById('edit-profile-btn').addEventListener('click', function () {
    form.fullName.value = currentUser.fullName;
    form.email.value = currentUser.email;
    setEditMode(true);
  });

  document.getElementById('cancel-edit-btn').addEventListener('click', function () {
    setEditMode(false);
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!checkRequiredFields(form)) {
      setFormError('profile-error', 'Full name and email are required.');
      return;
    }
    try {
      const result = await apiRequest('PUT', '/api/profile', {
        fullName: form.fullName.value.trim(),
        email: form.email.value.trim()
      });
      currentUser = result.user;
      showProfile(currentUser);
      renderHeader(currentUser, null); // update the name in the header too
      setEditMode(false);
      showToast(result.message, 'success');
    } catch (error) {
      setFormError('profile-error', error.message);
    }
  });
}

function setupPasswordForm() {
  const form = document.getElementById('change-password-form');

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    setFormError('password-error', '');

    if (!checkRequiredFields(form)) {
      setFormError('password-error', 'Please fill in all password fields.');
      return;
    }
    if (form.newPassword.value !== form.confirmPassword.value) {
      form.confirmPassword.classList.add('invalid');
      setFormError('password-error', 'New passwords do not match.');
      return;
    }

    try {
      const result = await apiRequest('PUT', '/api/profile/password', {
        currentPassword: form.currentPassword.value,
        newPassword: form.newPassword.value,
        confirmPassword: form.confirmPassword.value
      });
      form.reset();
      showToast(result.message, 'success');
    } catch (error) {
      setFormError('password-error', error.message);
    }
  });
}

async function startProfilePage() {
  // null = every role may open this page
  currentUser = await initPage(null, null);
  showProfile(currentUser);
  setupProfileForm();
  setupPasswordForm();
  setupPasswordToggles();
}

startProfilePage();
