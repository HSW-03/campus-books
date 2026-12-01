// 책 상세: 정보 표시 + 찜하기 + 판매자 본인에게만 수정/삭제/상태 변경 버튼 노출
const id = new URLSearchParams(location.search).get('id');
const box = document.getElementById('detail');

(async function init() {
  const me = await loadNav();
  try {
    const { book } = await api('/api/books/' + encodeURIComponent(id));
    render(book, me);
  } catch (e) {
    box.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
})();

function render(b, me) {
  const isOwner = !!me && me.id === b.seller_id; // 화면 표시용. 실제 권한 검사는 서버가 한다.
  const off = discount(b.list_price, b.price);
  const imgs = b.images;

  box.innerHTML = `
  <div class="detail">
    <div>
      <div class="main-img" id="mainImg">${imgs.length ? `<img src="${esc(imgs[0].file_path)}" alt="${esc(b.title)} 사진">` : esc(b.title)}</div>
      ${imgs.length > 1 ? `<div class="thumbs">${imgs.map((im, i) =>
        `<button type="button" class="${i === 0 ? 'on' : ''}" data-i="${i}" aria-label="사진 ${i + 1}"><img src="${esc(im.file_path)}" alt=""></button>`).join('')}</div>` : ''}
    </div>
    <div>
      <span class="badge ${esc(b.status)}" id="statusBadge">${esc(STATUSES[b.status])}</span>
      <h1 style="margin-top:8px">${esc(b.title)}</h1>
      <div class="meta">${esc([b.author, b.publisher, b.isbn && 'ISBN ' + b.isbn].filter(Boolean).join(' · '))}</div>

      <div class="panel" style="margin-top:16px">
        <span class="price" style="font-size:32px">${won(b.price)}</span>
        ${off > 0 ? `<span class="off" style="font-size:20px">${off}% 할인</span>` : ''}
        ${b.list_price > 0 ? `<div class="meta">정가 <span style="text-decoration:line-through">${won(b.list_price)}</span> · ${won(b.list_price - b.price)} 절약</div>` : ''}
      </div>

      ${!isOwner ? `<button type="button" class="btn primary full" id="chatBtn" style="margin-bottom:8px">판매자와 채팅하기</button>` : ''}
      ${!isOwner ? `<button type="button" class="btn wish-btn full" id="wishBtn" aria-pressed="${b.wished}">♥ 찜하기 · <span id="wishCount">${b.wish_count}</span></button>` : ''}

      <dl class="info">
        <dt>책 상태</dt><dd>${esc(CONDITIONS[b.condition])}</dd>
        <dt>수업</dt><dd>${esc([b.course_name, b.professor].filter(Boolean).join(' · ') || '-')}</dd>
        <dt>판매자</dt><dd>${esc(b.seller_nickname)}</dd>
        <dt>등록일</dt><dd>${esc(b.created_at.slice(0, 10))}</dd>
        ${isOwner ? `<dt>찜</dt><dd>${b.wish_count}명</dd>` : ''}
      </dl>
      <p style="white-space:pre-wrap">${esc(b.description)}</p>

      ${isOwner ? `
      <div class="owner">
        <div class="hint">내가 올린 글이에요</div>
        <div class="btns" id="statusBtns">
          ${Object.entries(STATUSES).map(([k, v]) => `<button type="button" class="chip ${k === b.status ? 'on' : ''}" data-s="${k}">${v}</button>`).join('')}
        </div>
        <div class="btns">
          <a class="btn" href="/write.html?id=${b.id}">수정</a>
          <button type="button" class="btn danger" id="delBtn">삭제</button>
        </div>
      </div>` : ''}
    </div>
  </div>`;

  // 썸네일 클릭 → 큰 사진 교체
  box.querySelectorAll('.thumbs button').forEach((btn) => {
    btn.onclick = () => {
      box.querySelectorAll('.thumbs button').forEach((x) => x.classList.remove('on'));
      btn.classList.add('on');
      document.querySelector('#mainImg img').src = imgs[btn.dataset.i].file_path;
    };
  });

  // 채팅하기: 방을 만들고(이미 있으면 기존 방) 채팅 화면으로 이동
  const chatBtn = document.getElementById('chatBtn');
  if (chatBtn) {
    chatBtn.onclick = async () => {
      if (!me) return goLogin();
      try {
        const { id: roomId } = await api('/api/chats', { method: 'POST', body: { book_id: b.id } });
        location.href = '/chat.html?room=' + roomId;
      } catch (e) { alert(e.message); }
    };
  }

  // 찜하기 / 찜 취소
  const wishBtn = document.getElementById('wishBtn');
  if (wishBtn) {
    wishBtn.onclick = async () => {
      if (!me) return goLogin();
      const on = wishBtn.getAttribute('aria-pressed') === 'true';
      try {
        const r = await api(`/api/books/${b.id}/wish`, { method: on ? 'DELETE' : 'POST' });
        wishBtn.setAttribute('aria-pressed', String(r.wished));
        document.getElementById('wishCount').textContent = r.count;
      } catch (e) { alert(e.message); }
    };
  }

  if (!isOwner) return;

  box.querySelectorAll('#statusBtns .chip').forEach((btn) => {
    btn.onclick = async () => {
      try {
        await api(`/api/books/${b.id}/status`, { method: 'PATCH', body: { status: btn.dataset.s } });
        location.reload();
      } catch (e) { alert(e.message); }
    };
  });

  document.getElementById('delBtn').onclick = async () => {
    if (!confirm('정말 삭제할까요? 되돌릴 수 없어요.')) return;
    try {
      await api('/api/books/' + b.id, { method: 'DELETE' });
      location.href = '/';
    } catch (e) { alert(e.message); }
  };
}
