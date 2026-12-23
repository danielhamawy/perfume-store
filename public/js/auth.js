(function () {
  const tabLoginBtn = document.getElementById('tab-login-btn');
  const tabRegisterBtn = document.getElementById('tab-register-btn');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const errorBox = document.getElementById('auth-error');

  const params = new URLSearchParams(window.location.search);
  const redirectTarget = params.get('redirect');

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.style.display = 'block';
  }

  function clearError() {
    errorBox.style.display = 'none';
  }

  function switchTab(mode) {
    clearError();
    const isLogin = mode === 'login';
    loginForm.style.display = isLogin ? 'block' : 'none';
    registerForm.style.display = isLogin ? 'none' : 'block';
    tabLoginBtn.className = isLogin ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm';
    tabRegisterBtn.className = isLogin ? 'btn btn-outline btn-sm' : 'btn btn-primary btn-sm';
  }

  tabLoginBtn.addEventListener('click', () => switchTab('login'));
  tabRegisterBtn.addEventListener('click', () => switchTab('register'));

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: {
          email: document.getElementById('login-email').value,
          password: document.getElementById('login-password').value,
          guestCart: getGuestCart()
        }
      });
      if (res.user && res.user.role === 'CUSTOMER') {
        clearGuestCart();
      }
      const nextUrl =
        res.user && res.user.role === 'ADMIN'
          ? '/admin'
          : redirectTarget && redirectTarget.startsWith('/')
          ? redirectTarget
          : res.redirect || '/';
      window.location.href = nextUrl;
    } catch (err) {
      showError(err.message);
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();
    const password = document.getElementById('reg-password').value;
    if (password.length < 8) {
      showError('Password must be at least 8 characters long.');
      return;
    }
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: {
          full_name: document.getElementById('reg-name').value,
          email: document.getElementById('reg-email').value,
          password,
          address: document.getElementById('reg-address').value,
          guestCart: getGuestCart()
        }
      });
      clearGuestCart();
      const nextUrl =
        redirectTarget && redirectTarget.startsWith('/') ? redirectTarget : res.redirect || '/';
      window.location.href = nextUrl;
    } catch (err) {
      showError(err.message);
    }
  });

  initLayout('login').then((auth) => {
    if (auth.user) {
      window.location.href = auth.user.role === 'ADMIN' ? '/admin' : '/';
    }
    if (params.get('mode') === 'register') {
      switchTab('register');
    }
  });
})();
