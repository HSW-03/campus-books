// 홈: 책 목록 / 검색 / 필터 / 정렬 / 페이지네이션 / 찜하기
const state = { status: '', sort: 'latest', page: 1 };
const FIELDS = ['q', 'course', 'professor', 'condition', 'min_price', 'max_price'];

const form = document.getElementById('searchForm');
const listEl = document.getElementById('list');
const countEl = document.getElementById('count');
const pagerEl = document.getElementById('pager');
let me = null;

function readForm() {
  FIELDS.forEach((k) => { state[k] = String(form.elements[k].value || '').trim(); });
}

function renderPager(page, totalPages) {
  pagerEl.innerHTML = '';
  if (totalPages <= 1) return;
  for (let p = 1; p <= totalPages; p++) {
    const b = document.createElement('button');
    b.textContent = p;
    if (p === page) b.className = 'on';
    b.onclick = () => { state.page = p; load(); window.scrollTo(0, 0); };
    pagerEl.appendChild(b);
  }
}

async function load() {
  const params = new URLSearchParams({ sort: state.sort, page: state.page });
  if (state.status) params.set('status', state.status);
  FIELDS.forEach((k) => { if (state[k]) params.set(k, state[k]); });

  try {
    const data = await api('/api/books?' + params);
    countEl.textContent = `검색 결과 ${data.total}권`;
    listEl.innerHTML = data.books.length
      ? data.books.map((b) => cardHtml(b, { heart: !me || me.id !== b.seller_id })).join('')
      : '<div class="empty">조건에 맞는 책이 없어요.</div>';
    bindHearts(listEl, me);
    renderPager(data.page, data.totalPages);
  } catch (e) {
    listEl.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  readForm();
  state.page = 1;
  load();
});
document.getElementById('sort').onchange = (e) => { state.sort = e.target.value; state.page = 1; load(); };
document.getElementById('resetBtn').onclick = () => {
  form.reset();
  readForm();
  state.page = 1;
  load();
};
document.querySelectorAll('.chip').forEach((chip) => {
  chip.onclick = () => {
    document.querySelectorAll('.chip').forEach((c) => c.classList.remove('on'));
    chip.classList.add('on');
    state.status = chip.dataset.status;
    state.page = 1;
    load();
  };
});

(async function init() {
  me = await loadNav(); // 로그인 여부를 알아야 내 글에서 찜 버튼을 숨길 수 있다
  load();
})();
