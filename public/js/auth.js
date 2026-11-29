// 로그인 / 회원가입 페이지 공용 스크립트
loadNav();

const form = document.getElementById('authForm');
const errBox = document.getElementById('error');
const isRegister = form.dataset.mode === 'register';

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errBox.textContent = '';
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;

  const body = Object.fromEntries(new FormData(form));
  try {
    await api(isRegister ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body });
    location.href = safeNext();
  } catch (err) {
    errBox.textContent = err.message;
    btn.disabled = false;
  }
});
