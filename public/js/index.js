// 홈: 책 목록 / 검색 / 상태 필터 / 정렬 / 페이지네이션
loadNav();

const state = { q: '', status: '', sort: 'latest', page: 1 };
const listEl = document.getElementById('list');
const countEl = document.getElementById('count');
const pagerEl = document.getElementById('pager');

function cardHtml(b) {
  const off = discount(b.list_price, b.price);
  const cover = b.cover ? `<img src="${esc(b.cover)}" alt="${esc(b.title)} 사진">` : esc(b.title);
  return `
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
    </div>
  </a>`;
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
  if (state.q) params.set('q', state.q);
  if (state.status) params.set('status', state.status);

  try {
    const data = await api('/api/books?' + params);
    countEl.textContent = `검색 결과 ${data.total}권`;
    listEl.innerHTML = data.books.length
      ? data.books.map(cardHtml).join('')
      : '<div class="empty">조건에 맞는 책이 없어요.</div>';
    renderPager(data.page, data.totalPages);
  } catch (e) {
    listEl.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}

document.getElementById('searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  state.q = document.getElementById('q').value.trim();
  state.page = 1;
  load();
});
document.getElementById('sort').onchange = (e) => { state.sort = e.target.value; state.page = 1; load(); };
document.querySelectorAll('.chip').forEach((chip) => {
  chip.onclick = () => {
    document.querySelectorAll('.chip').forEach((c) => c.classList.remove('on'));
    chip.classList.add('on');
    state.status = chip.dataset.status;
    state.page = 1;
    load();
  };
});

load();
