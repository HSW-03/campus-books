// 마이페이지: 내 판매글 / 찜한 책
const listEl = document.getElementById('list');
const tabBooks = document.getElementById('tabBooks');
const tabWishes = document.getElementById('tabWishes');
let me = null;
let tab = 'books';

function selectTab(next) {
  tab = next;
  [[tabBooks, 'books'], [tabWishes, 'wishes']].forEach(([el, name]) => {
    el.classList.toggle('on', tab === name);
    el.setAttribute('aria-selected', String(tab === name));
  });
  load();
}
tabBooks.onclick = () => selectTab('books');
tabWishes.onclick = () => selectTab('wishes');

async function load() {
  try {
    // 두 목록을 한꺼번에 받아서 탭 제목에 개수를 보여 준다
    const [mine, wished] = await Promise.all([api('/api/me/books'), api('/api/me/wishes')]);
    tabBooks.textContent = `내 판매글 (${mine.books.length})`;
    tabWishes.textContent = `찜한 책 (${wished.books.length})`;

    const books = tab === 'books' ? mine.books : wished.books;
    if (!books.length) {
      listEl.innerHTML = tab === 'books'
        ? '<div class="empty">아직 올린 책이 없어요. <a href="/write.html">첫 책을 팔아 보세요</a></div>'
        : '<div class="empty">찜한 책이 없어요. <a href="/">책을 둘러보세요</a></div>';
      return;
    }
    // 내 판매글에는 찜 버튼이 필요 없고, 찜 목록에서는 하트를 눌러 취소할 수 있다
    listEl.innerHTML = books.map((b) => cardHtml(b, { heart: tab === 'wishes' })).join('');
    bindHearts(listEl, me, () => load()); // 찜을 취소하면 목록을 다시 불러온다
  } catch (e) {
    listEl.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}

(async function init() {
  me = await loadNav();
  if (!me) return (location.href = '/login.html?next=/mypage.html');
  document.getElementById('who').textContent = `${me.nickname}님, 안녕하세요.`;
  load();
})();
