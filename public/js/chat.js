// 채팅 화면: 방 목록 + 대화. 3초마다 새 메시지를 확인한다 (폴링)
const roomsEl = document.getElementById('rooms');
const convEl = document.getElementById('conv');
const POLL_MS = 3000;

let currentRoom = null;
let lastSig = '';

// ---------- 방 목록 ----------
async function loadRooms() {
  try {
    const { rooms } = await api('/api/chats');
    if (!rooms.length) {
      roomsEl.innerHTML = '<div class="empty">아직 채팅이 없어요.<br>책 상세 페이지에서 시작해 보세요.</div>';
      return;
    }
    roomsEl.innerHTML = rooms.map((r) => `
      <button type="button" class="room ${String(r.id) === String(currentRoom) ? 'on' : ''}" data-id="${r.id}">
        <span class="room-cover">${r.cover ? `<img src="${esc(r.cover)}" alt="">` : esc(r.title.slice(0, 1))}</span>
        <span class="room-body">
          <strong>${esc(r.other_nickname)}</strong>
          <span class="room-title">${esc(r.title)}</span>
          <span class="room-last">${esc(r.last_message || '대화를 시작해 보세요')}</span>
        </span>
        ${r.unread > 0 ? `<span class="nav-badge">${r.unread}</span>` : ''}
      </button>`).join('');
    roomsEl.querySelectorAll('.room').forEach((el) => { el.onclick = () => openRoom(el.dataset.id); });
  } catch (e) {
    roomsEl.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}

// ---------- 대화 ----------
function openRoom(id) {
  currentRoom = id;
  lastSig = '';
  history.replaceState(null, '', '/chat.html?room=' + id);
  convEl.innerHTML = `
    <div class="conv-head" id="convHead"></div>
    <div class="msgs" id="msgs" aria-live="polite"></div>
    <form class="msg-form" id="msgForm">
      <input id="msgInput" aria-label="메시지 입력" maxlength="1000" placeholder="메시지를 입력하세요" autocomplete="off">
      <button class="btn primary" type="submit" id="sendBtn">보내기</button>
    </form>
    <div class="error" id="msgError" role="alert"></div>`;

  document.getElementById('msgForm').onsubmit = send;
  loadMessages(true);
  document.getElementById('msgInput').focus();
}

async function loadMessages(forceScroll) {
  const id = currentRoom;
  if (!id) return;
  try {
    const d = await api(`/api/chats/${encodeURIComponent(id)}/messages`);
    if (id !== currentRoom) return; // 그 사이 다른 방으로 바뀌었으면 무시

    const head = document.getElementById('convHead');
    const r = d.room;
    head.innerHTML = `
      <a class="conv-book" href="/book.html?id=${r.book_id}">
        <span class="room-cover">${r.cover ? `<img src="${esc(r.cover)}" alt="">` : esc(r.title.slice(0, 1))}</span>
        <span>
          <strong>${esc(r.other_nickname)}</strong>
          <span class="meta">${esc(r.title)} · ${won(r.price)} · ${esc(STATUSES[r.status])}</span>
        </span>
      </a>`;

    // 바뀐 게 있을 때만 다시 그린다 (입력 중인 글과 스크롤을 건드리지 않기 위해)
    const sig = d.messages.map((m) => m.id + (m.read ? 'r' : '')).join(',');
    if (sig === lastSig && !forceScroll) return;
    lastSig = sig;

    const box = document.getElementById('msgs');
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.innerHTML = d.messages.length
      ? d.messages.map((m) => `
          <div class="msg ${m.mine ? 'mine' : 'theirs'}">
            ${m.mine && m.read ? '<span class="msg-meta">읽음</span>' : ''}
            <span class="msg-meta">${esc(m.created_at.slice(11, 16))}</span>
            <div class="bubble">${esc(m.content)}</div>
          </div>`).join('')
      : '<div class="empty">첫 메시지를 보내 보세요.</div>';
    if (forceScroll || nearBottom) box.scrollTop = box.scrollHeight;

    loadRooms();
    refreshUnread();
  } catch (e) {
    if (id === currentRoom) convEl.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}

async function send(e) {
  e.preventDefault();
  const input = document.getElementById('msgInput');
  const btn = document.getElementById('sendBtn');
  const err = document.getElementById('msgError');
  const text = input.value.trim();
  if (!text) return;

  err.textContent = '';
  btn.disabled = true;
  try {
    await api(`/api/chats/${encodeURIComponent(currentRoom)}/messages`, { method: 'POST', body: { content: text } });
    input.value = '';
    await loadMessages(true);
  } catch (ex) {
    err.textContent = ex.message;
  } finally {
    btn.disabled = false;
    input.focus();
  }
}

(async function init() {
  const me = await loadNav();
  if (!me) return goLogin();

  await loadRooms();
  const first = new URLSearchParams(location.search).get('room');
  if (first) openRoom(first);

  // 3초마다 새 메시지 확인 (탭이 보일 때만)
  setInterval(() => {
    if (document.hidden) return;
    if (currentRoom) loadMessages(false);
    else loadRooms();
  }, POLL_MS);
})();
