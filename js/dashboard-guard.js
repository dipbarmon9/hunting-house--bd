/**
 * HUNTING HOUSE BD - DASHBOARD AUTH GUARD
 * Verifies JWT session against /api/auth/me, enforces role access,
 * populates user profile info, and wires Logout buttons.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const {
    getToken,
    saveSession,
    clearSession,
    getDashboardUrl,
    apiRequest,
    logout
  } = window.HHBDAuth;

  const requiredRole = document.body.getAttribute('data-required-role');
  const token = getToken();

  if (!token) {
    window.location.href = 'login.html';
    return;
  }

  try {
    const res = await apiRequest('/api/auth/me');
    const user = res.user;

    if (!user) {
      clearSession();
      window.location.href = 'login.html';
      return;
    }

    // Redirect if user visits a different role's dashboard
    if (requiredRole && user.role !== requiredRole) {
      window.location.href = getDashboardUrl(user.role);
      return;
    }

    saveSession(token, user);

    // Populate profile fields
    const initials = user.fullName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');

    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    setText('dashAvatar', initials || 'U');
    setText('dashUserName', user.fullName);
    setText('dashBannerName', user.fullName);
    setText('dashUserEmail', user.email);
    setText('dashUserPhone', user.phone);
    setText('dashUserAddress', user.address);
    setText('dashUserRole', user.role.toUpperCase());

    // Wire logout buttons
    document.querySelectorAll('.logout-trigger').forEach((btn) => {
      btn.addEventListener('click', () => logout('login.html'));
    });

    // Mobile drawer controls
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const closeDrawerBtn = document.getElementById('closeDrawerBtn');
    const mobileDrawer = document.getElementById('mobileDrawer');
    const mobileOverlay = document.getElementById('mobileOverlay');

    if (mobileMenuBtn && mobileDrawer && mobileOverlay) {
      mobileMenuBtn.addEventListener('click', () => {
        mobileDrawer.classList.add('open');
        mobileOverlay.classList.add('open');
        document.body.style.overflow = 'hidden';
      });
      const closeDrawer = () => {
        mobileDrawer.classList.remove('open');
        mobileOverlay.classList.remove('open');
        document.body.style.overflow = '';
      };
      if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', closeDrawer);
      mobileOverlay.addEventListener('click', closeDrawer);
    }
  } catch (err) {
    clearSession();
    window.location.href = 'login.html';
  }
});
