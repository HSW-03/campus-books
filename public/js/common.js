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
      '<a href="/chat.html">채팅<span class="nav-badge" id="navUnread" hidden></span></a>' +
      '<a href="/mypage.html">마이페이지</a>' +
      `<span class="who">${esc(user.nickname)}님</span>` +
      '<button type="button" id="logoutBtn">로그아웃</button>';
    document.getElementById('logoutBtn').onclick = async () => {
      await api('/api/auth/logout', { method: 'POST' });
      location.href = '/';
    };
    refreshUnread();
  } else {
    nav.innerHTML = '<a href="/login.html">로그인</a><a class="primary" href="/register.html">회원가입</a>';
  }
  return user;
}

// 상단 메뉴의 "채팅" 옆에 안 읽은 메시지 수를 표시한다
async function refreshUnread() {
  const badge = document.getElementById('navUnread');
  if (!badge) return;
  try {
    const { count } = await api('/api/chats/unread-count');
    badge.textContent = count > 99 ? '99+' : count;
    badge.hidden = count === 0;
  } catch (e) {}
}

// 로그인 후 돌아갈 주소: 같은 사이트 안의 경로만 허용 (오픈 리다이렉트 방지)
function safeNext() {
  const n = new URLSearchParams(location.search).get('next') || '/';
  return n.startsWith('/') && !n.startsWith('//') ? n : '/';
}

const goLogin = () => { location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search); };

// ---------- 책 카드 (홈, 마이페이지 공용) ----------
const HEART_SVG =
  '<svg width="22" height="22" viewBox="0 0 24 24" stroke-width="2" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M12 21s-7-4.6-9.3-9.2C1.2 8.6 3 5 6.4 5c2 0 3.6 1.1 5.6 3.2C14 6.1 15.6 5 17.6 5 21 5 22.8 8.6 21.3 11.8 19 16.4 12 21 12 21z"></path></svg>';

// heart: 찜 버튼을 보여줄지 (내 글에는 숨긴다)
function cardHtml(b, { heart = true } = {}) {
  const off = discount(b.list_price, b.price);
  const cover = b.cover ? `<img src="${esc(b.cover)}" alt="${esc(b.title)} 사진">` : esc(b.title);
  return `
  <div class="card-wrap">
    <a class="card" href="/book.html?id=${b.id}" style="${b.status === 'sold' ? 'opacity:.6' : ''}">
      <div class="cover">${cover}</div>
      <div class="card-body">
        <div><span class="badge ${esc(b.status)}">${esc(STATUSES[b.status])}</span> <span class="meta">${esc(CONDITIONS[b.condition])}</span></div>
        <div><strong>${esc(b.title)}</strong></div>
        <div class="meta">${esc([b.course_name, b.professor].filter(Boolean).join(' · ') || '수업 정보 없음')}</div>
        <div>
          <span class="price">${won(b.price)}</span>
          ${b.list_price > 0 ? `<span class="old">${won(b.list_price)}</span>` : ''}
          ${off > 0 ? `<span class="off">${off}%</span>` : ''}
        </div>
        <div class="meta">찜 <span class="wish-count">${b.wish_count}</span></div>
      </div>
    </a>
    ${heart ? `<button type="button" class="heart" data-id="${b.id}" aria-pressed="${b.wished}" aria-label="찜하기">${HEART_SVG}</button>` : ''}
  </div>`;
}

// 카드 안의 하트 버튼에 클릭 동작을 연결한다
// onUnwished: 찜을 취소했을 때 호출할 함수 (마이페이지 찜 목록에서 카드를 지울 때 사용)
function bindHearts(root, me, onUnwished) {
  root.querySelectorAll('.heart').forEach((btn) => {
    btn.onclick = async () => {
      if (!me) return goLogin();
      const on = btn.getAttribute('aria-pressed') === 'true';
      try {
        const r = await api(`/api/books/${btn.dataset.id}/wish`, { method: on ? 'DELETE' : 'POST' });
        btn.setAttribute('aria-pressed', String(r.wished));
        btn.closest('.card-wrap').querySelector('.wish-count').textContent = r.count;
        if (!r.wished && onUnwished) onUnwished(btn.dataset.id);
      } catch (e) {
        alert(e.message);
      }
    };
  });
}
