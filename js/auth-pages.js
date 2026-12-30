/**
 * HUNTING HOUSE BD - LOGIN & REGISTRATION PAGE CONTROLLER
 * Handles client-side validation, API communication, JWT storage & role redirects.
 */
document.addEventListener('DOMContentLoaded', () => {
  const {
    getToken,
    getStoredUser,
    saveSession,
    getDashboardUrl,
    apiRequest,
    showToast
  } = window.HHBDAuth;

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const BD_PHONE_REGEX = /^(\+?8800?|0)?1[3-9]\d{7,8}$/;

  // Redirect already authenticated users away from login/register
  const existingToken = getToken();
  const existingUser = getStoredUser();
  if (existingToken && existingUser && existingUser.role) {
    apiRequest('/api/auth/me')
      .then((res) => {
        if (res.user) {
          saveSession(existingToken, res.user);
          window.location.href = getDashboardUrl(res.user.role);
        }
      })
      .catch(() => {
        window.HHBDAuth.clearSession();
      });
  }

  // Mobile Drawer Controls
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const closeDrawerBtn = document.getElementById('closeDrawerBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const mobileOverlay = document.getElementById('mobileOverlay');

  function closeDrawer() {
    if (mobileDrawer) mobileDrawer.classList.remove('open');
    if (mobileOverlay) mobileOverlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  if (mobileMenuBtn && mobileDrawer && mobileOverlay) {
    mobileMenuBtn.addEventListener('click', () => {
      mobileDrawer.classList.add('open');
      mobileOverlay.classList.add('open');
      document.body.style.overflow = 'hidden';
    });
  }
  if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', closeDrawer);
  if (mobileOverlay) mobileOverlay.addEventListener('click', closeDrawer);

  // Password visibility toggles
  document.querySelectorAll('.toggle-password-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const input = document.getElementById(targetId);
      const icon = btn.querySelector('i');
      if (!input) return;
      if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fa-regular fa-eye-slash';
      } else {
        input.type = 'password';
        icon.className = 'fa-regular fa-eye';
      }
    });
  });

  // Helper to show inline field errors & alert banner
  function setFieldError(inputEl, message) {
    const group = inputEl.closest('.form-group');
    if (!group) return;
    const errorEl = group.querySelector('.form-error');
    if (message) {
      group.classList.add('has-error');
      if (errorEl) errorEl.textContent = message;
    } else {
      group.classList.remove('has-error');
    }
  }

  function showFormAlert(alertEl, message, type = 'error') {
    if (!alertEl) return;
    alertEl.className = `auth-alert show ${type}`;
    alertEl.innerHTML = `
      <i class="fa-solid ${type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation'}"></i>
      <span></span>
    `;
    alertEl.querySelector('span').textContent = message;
  }

  function clearFormAlert(alertEl) {
    if (alertEl) {
      alertEl.className = 'auth-alert';
      alertEl.innerHTML = '';
    }
  }

  // ==========================================
  // 1. REGISTER PAGE LOGIC
  // ==========================================
  const registerForm = document.getElementById('registerPageForm');
  if (registerForm) {
    const alertBox = document.getElementById('registerAlert');
    const fullNameInput = document.getElementById('regFullName');
    const emailInput = document.getElementById('regEmail');
    const phoneInput = document.getElementById('regPhone');
    const addressInput = document.getElementById('regAddress');
    const passwordInput = document.getElementById('regPassword');
    const confirmPasswordInput = document.getElementById('regConfirmPassword');
    const submitBtn = document.getElementById('regSubmitBtn');

    // Preselect role if passed via ?role=owner or ?role=tenant
    const urlParams = new URLSearchParams(window.location.search);
    const queryRole = urlParams.get('role');
    if (queryRole === 'owner' || queryRole === 'tenant') {
      const targetRadio = document.querySelector(`input[name="role"][value="${queryRole}"]`);
      if (targetRadio) targetRadio.checked = true;
    }

    // Role choice visual toggle
    document.querySelectorAll('.role-choice').forEach((choice) => {
      choice.addEventListener('click', () => {
        document.querySelectorAll('.role-choice').forEach((c) => c.classList.remove('active'));
        choice.classList.add('active');
        const radio = choice.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;
      });
    });

    [fullNameInput, emailInput, phoneInput, addressInput, passwordInput, confirmPasswordInput].forEach((el) => {
      el.addEventListener('input', () => {
        setFieldError(el, '');
        clearFormAlert(alertBox);
      });
    });

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFormAlert(alertBox);

      const fullName = fullNameInput.value.trim();
      const email = emailInput.value.trim();
      const phone = phoneInput.value.replace(/[\s-]/g, '').trim();
      const address = addressInput.value.trim();
      const password = passwordInput.value;
      const confirmPassword = confirmPasswordInput.value;
      const role = document.querySelector('input[name="role"]:checked')?.value || '';

      let valid = true;

      if (fullName.length < 2) {
        setFieldError(fullNameInput, 'Full name must be at least 2 characters.');
        valid = false;
      }
      if (!EMAIL_REGEX.test(email)) {
        setFieldError(emailInput, 'Please enter a valid email address.');
        valid = false;
      }
      if (!BD_PHONE_REGEX.test(phone)) {
        setFieldError(phoneInput, 'Enter a valid BD phone number (e.g. 01712345678 or +8801712345678).');
        valid = false;
      }
      if (address.length < 5) {
        setFieldError(addressInput, 'Please enter your full address (at least 5 characters).');
        valid = false;
      }
      if (password.length < 6) {
        setFieldError(passwordInput, 'Password must be at least 6 characters.');
        valid = false;
      }
      if (password !== confirmPassword) {
        setFieldError(confirmPasswordInput, 'Passwords do not match.');
        valid = false;
      }
      if (!['owner', 'tenant'].includes(role)) {
        showFormAlert(alertBox, 'Please select a role: Owner or Tenant.');
        valid = false;
      }

      if (!valid) {
        showToast('Please fix the highlighted form errors.', 'error');
        return;
      }

      const origHtml = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating account...';

      try {
        const res = await apiRequest('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            email,
            phone,
            address,
            password,
            confirmPassword,
            role
          })
        });

        saveSession(res.token, res.user);
        showFormAlert(alertBox, res.message || 'Registration successful!', 'success');
        showToast('Account created! Redirecting to your dashboard...', 'success');

        setTimeout(() => {
          window.location.href = getDashboardUrl(res.user.role);
        }, 700);
      } catch (err) {
        const msg = err.message || 'Registration failed.';
        showFormAlert(alertBox, msg, 'error');
        if (err.data && err.data.errors) {
          if (err.data.errors.email) setFieldError(emailInput, err.data.errors.email);
          if (err.data.errors.phone) setFieldError(phoneInput, err.data.errors.phone);
        }
        showToast(msg, 'error');
        submitBtn.disabled = false;
        submitBtn.innerHTML = origHtml;
      }
    });
  }

  // ==========================================
  // 2. LOGIN PAGE LOGIC
  // ==========================================
  const loginForm = document.getElementById('loginPageForm');
  if (loginForm) {
    const alertBox = document.getElementById('loginAlert');
    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');
    const submitBtn = document.getElementById('loginSubmitBtn');

    [emailInput, passwordInput].forEach((el) => {
      el.addEventListener('input', () => {
        setFieldError(el, '');
        clearFormAlert(alertBox);
      });
    });

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFormAlert(alertBox);

      const email = emailInput.value.trim();
      const password = passwordInput.value;

      let valid = true;
      if (!EMAIL_REGEX.test(email)) {
        setFieldError(emailInput, 'Please enter a valid email address.');
        valid = false;
      }
      if (!password) {
        setFieldError(passwordInput, 'Please enter your password.');
        valid = false;
      }

      if (!valid) {
        showToast('Please enter valid login credentials.', 'error');
        return;
      }

      const origHtml = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing in...';

      try {
        const res = await apiRequest('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password })
        });

        saveSession(res.token, res.user);
        showFormAlert(alertBox, res.message || 'Login successful! Redirecting...', 'success');
        showToast(`Welcome back, ${res.user.fullName}!`, 'success');

        setTimeout(() => {
          window.location.href = getDashboardUrl(res.user.role);
        }, 600);
      } catch (err) {
        const msg = err.message || 'Invalid email or password.';
        showFormAlert(alertBox, msg, 'error');
        showToast(msg, 'error');
        submitBtn.disabled = false;
        submitBtn.innerHTML = origHtml;
      }
    });
  }
});
