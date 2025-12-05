function setupPasswordToggles() {
  document.querySelectorAll('[data-password-toggle]').forEach((btn) => {
    const targetId = btn.getAttribute('data-password-toggle');
    const input = document.getElementById(targetId);
    if (!input) return;

    btn.addEventListener('click', () => {
      if (input.type === 'password') {
        input.type = 'text';
        btn.textContent = 'Hide';
      } else {
        input.type = 'password';
        btn.textContent = 'Show';
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', setupPasswordToggles);


const registerForm = document.getElementById('register-form');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = registerForm.name.value.trim();
    const username = registerForm.username.value.trim();
    const email = registerForm.email.value.trim();
    const password = registerForm.password.value.trim();
    const passwordConfirm = registerForm.passwordConfirm.value.trim();
    const errorEl = document.getElementById('register-error');

    errorEl.textContent = '';

    if (password !== passwordConfirm) {
      errorEl.textContent = 'Passwords do not match.';
      return;
    }

    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, username, email, password })
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        errorEl.textContent = data.error || 'Could not create account.';
        return;
      }

      window.location.href = '/app';
    } catch (err) {
      console.error(err);
      errorEl.textContent = 'Network error. Please try again.';
    }
  });
}


const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = loginForm.username.value.trim();
    const password = loginForm.password.value.trim();
    const errorEl = document.getElementById('login-error');

    errorEl.textContent = '';

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        errorEl.textContent = data.error || 'Login failed.';
        return;
      }

      window.location.href = '/app';
    } catch (err) {
      console.error(err);
      errorEl.textContent = 'Network error. Please try again.';
    }
  });
}
