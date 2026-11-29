// 모든 페이지에서 공통으로 쓰는 함수들
const CONDITIONS = { none: '필기 없음', light: '필기 약간', heavy: '필기 많음', worn: '훼손 있음' };
const STATUSES = { selling: '판매중', reserved: '예약중', sold: '판매완료' };

// HTML 이스케이프: 사용자가 입력한 글을 innerHTML에 넣을 때 반드시 거친다 (XSS 방지)
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const won = (n) => Number(n).toLocaleString('ko-KR') + '원';
const discount = (list, price) => (list > 0 && price <= list ? Math.round((1 - price / list) * 100) : 0);

// fetch 래퍼: JSON 객체는 JSON으로, FormData는 그대로 보내고, 실패하면 Error를 던진다
async function api(url, { method = 'GET', body } = {}) {
  const opts = { method, credentials: 'same-origin', headers: {} };
  if (body instanceof FormData) {
    opts.body = body;
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '요청에 실패했어요.');
  return data;
}

// 상단 메뉴를 그리고 현재 로그인한 사용자를 돌려준다 (비로그인이면 null)
async function loadNav() {
  let user = null;
  try {
    user = (await api('/api/auth/me')).user;
  } catch (e) {}

  const nav = document.getElementById('nav');
  if (user) {
    nav.innerHTML =
      '<a class="primary" href="/write.html">책 팔기</a>' +
      `<span class="who">${esc(user.nickname)}님</span>` +
      '<button type="button" id="logoutBtn">로그아웃</button>';
    document.getElementById('logoutBtn').onclick = async () => {
      await api('/api/auth/logout', { method: 'POST' });
      location.href = '/';
    };
  } else {
    nav.innerHTML = '<a href="/login.html">로그인</a><a class="primary" href="/register.html">회원가입</a>';
  }
  return user;
}

// 로그인 후 돌아갈 주소: 같은 사이트 안의 경로만 허용 (오픈 리다이렉트 방지)
function safeNext() {
  const n = new URLSearchParams(location.search).get('next') || '/';
  return n.startsWith('/') && !n.startsWith('//') ? n : '/';
}
