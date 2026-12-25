// =============================================================
// auth.js - Login, Student registration and Forgot Password pages
// -------------------------------------------------------------
// Data flow for login:
//   form -> apiRequest('POST', '/api/auth/login') -> server checks the
//   password hash in MySQL -> creates a session cookie -> we redirect
//   the user to the dashboard of their role.
// =============================================================

// ---------- Login page ----------
function setupLoginPage() {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const switchLink = document.getElementById('switch-mode-link');
  let isRegisterMode = false;

  // If the user is already logged in, skip the login page
  apiRequest('GET', '/api/auth/me')
    .then(function (result) { window.location.href = dashboardUrlFor(result.user.role); })
    .catch(function () { /* not logged in: stay on this page */ });

  // Switch between "Login" and "Create an account"
  switchLink.addEventListener('click', function (event) {
    event.preventDefault();
    showRegisterMode(!isRegisterMode);
  });

  function showRegisterMode(registerMode) {
    isRegisterMode = registerMode;
    loginForm.hidden = registerMode;
    registerForm.hidden = !registerMode;
    document.getElementById('auth-subtitle').textContent = registerMode
      ? 'Create your student account with your university email and ID'
      : 'Sign in with your university account to continue';
    document.getElementById('switch-text').textContent = registerMode ? 'Already have an account?' : 'New student?';
    switchLink.textContent = registerMode ? 'Back to Login' : 'Create an account';
    setFormError('auth-error', '');
  }

  // ---- Login form ----
  loginForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    setFormError('auth-error', '');
    setFormError('auth-success', '');

    if (!checkRequiredFields(loginForm)) {
      setFormError('auth-error', 'Please enter your email (or university ID) and password.');
      return;
    }

    const button = document.getElementById('login-btn');
    button.disabled = true;
    try {
      const result = await apiRequest('POST', '/api/auth/login', {
        identifier: loginForm.identifier.value.trim(),
        password: loginForm.password.value,
        remember: loginForm.remember.checked
      });
      // Role-based redirection
      window.location.href = dashboardUrlFor(result.user.role);
    } catch (error) {
      setFormError('auth-error', error.message);
      button.disabled = false;
    }
  });

  // ---- Registration form ----
  registerForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    setFormError('auth-error', '');

    if (!checkRequiredFields(registerForm)) {
      setFormError('auth-error', 'Please fill in all fields.');
      return;
    }
    if (registerForm.password.value !== registerForm.confirmPassword.value) {
      registerForm.confirmPassword.classList.add('invalid');
      setFormError('auth-error', 'Passwords do not match.');
      return;
    }

    const button = document.getElementById('register-btn');
    button.disabled = true;
    try {
      const result = await apiRequest('POST', '/api/auth/register', {
        fullName: registerForm.fullName.value.trim(),
        email: registerForm.email.value.trim(),
        universityId: registerForm.universityId.value.trim(),
        password: registerForm.password.value,
        confirmPassword: registerForm.confirmPassword.value
      });
      // Go back to the login form and pre-fill the email
      loginForm.identifier.value = registerForm.email.value.trim();
      registerForm.reset();
      showRegisterMode(false);
      setFormError('auth-success', result.message);
    } catch (error) {
      setFormError('auth-error', error.message);
    }
    button.disabled = false;
  });
}

// ---------- Forgot Password page ----------
function setupForgotPasswordPage() {
  const emailForm = document.getElementById('forgot-password-form');
  const resetForm = document.getElementById('reset-password-form');
  const token = getQueryParam('token');

  // Opened from the reset link? Show step 2 (new password).
  if (token) {
    emailForm.hidden = true;
    resetForm.hidden = false;
    document.getElementById('forgot-title').textContent = 'Reset Password';
    document.getElementById('forgot-text').textContent = 'Choose a new password for your university account.';
  }

  // Step 1: request a reset link
  emailForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    setFormError('forgot-error', '');
    setFormError('reset-confirmation', '');

    if (!checkRequiredFields(emailForm)) {
      setFormError('forgot-error', 'Please enter your email address.');
      return;
    }

    const button = document.getElementById('send-reset-btn');
    button.disabled = true;
    try {
      const result = await apiRequest('POST', '/api/auth/forgot-password', {
        email: emailForm.email.value.trim()
      });
      setFormError('reset-confirmation', result.message);
    } catch (error) {
      setFormError('forgot-error', error.message);
    }
    button.disabled = false;
  });

  // Step 2: save the new password
  resetForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    setFormError('forgot-error', '');

    if (!checkRequiredFields(resetForm)) {
      setFormError('forgot-error', 'Please fill in both password fields.');
      return;
    }
    if (resetForm.password.value !== resetForm.confirmPassword.value) {
      resetForm.confirmPassword.classList.add('invalid');
      setFormError('forgot-error', 'Passwords do not match.');
      return;
    }

    const button = document.getElementById('save-password-btn');
    button.disabled = true;
    try {
      const result = await apiRequest('POST', '/api/auth/reset-password', {
        token: token,
        password: resetForm.password.value,
        confirmPassword: resetForm.confirmPassword.value
      });
      resetForm.hidden = true;
      setFormError('reset-confirmation', result.message);
    } catch (error) {
      setFormError('forgot-error', error.message);
      button.disabled = false;
    }
  });
}

// ---------- Start the right page ----------
setupPasswordToggles();

if (document.getElementById('login-form')) {
  setupLoginPage();
}
if (document.getElementById('forgot-password-form')) {
  setupForgotPasswordPage();
}
