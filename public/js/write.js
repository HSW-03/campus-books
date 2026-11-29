// 책 등록 / 수정 (?id=가 있으면 수정 모드)
const editId = new URLSearchParams(location.search).get('id');
const MAX_IMAGES = 5;
const MAX_SIZE = 5 * 1024 * 1024;

const form = document.getElementById('bookForm');
const errBox = document.getElementById('error');
const fileInput = document.getElementById('images');
const previews = document.getElementById('previews');
const existingBox = document.getElementById('existing');
const discountEl = document.getElementById('discountText');
let existingCount = 0;

(async function init() {
  const me = await loadNav();
  if (!me) {
    location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search);
    return;
  }
  if (!editId) return;

  document.getElementById('pageTitle').textContent = '글 수정';
  document.getElementById('submitBtn').textContent = '수정하기';
  try {
    const { book } = await api('/api/books/' + encodeURIComponent(editId));
    if (book.seller_id !== me.id) {
      form.innerHTML = '<div class="empty">본인이 올린 글만 수정할 수 있어요.</div>';
      return;
    }
    ['title', 'author', 'publisher', 'isbn', 'list_price', 'price', 'condition', 'course_name', 'professor', 'description']
      .forEach((k) => { form.elements[k].value = book[k] || ''; });
    existingCount = book.images.length;
    existingBox.innerHTML = book.images.map((im) => `
      <label><img src="${esc(im.file_path)}" alt="기존 사진">
        <span><input type="checkbox" name="delete_images" value="${im.id}"> 삭제</span></label>`).join('');
    updateDiscount();
  } catch (e) {
    form.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
})();

// 정가 대비 할인율 미리보기
function updateDiscount() {
  const num = (v) => Number(String(v).replace(/[^\d]/g, '')) || 0;
  const list = num(form.elements.list_price.value), price = num(form.elements.price.value);
  if (list > 0 && price > 0 && price <= list) {
    discountEl.textContent = `정가 대비 ${discount(list, price)}% 할인 (${won(list - price)} 저렴)`;
  } else if (list > 0 && price > list) {
    discountEl.textContent = '판매가가 정가보다 높아요.';
  } else {
    discountEl.textContent = '정가와 판매가를 입력하면 할인율이 계산돼요.';
  }
}
form.elements.list_price.addEventListener('input', updateDiscount);
form.elements.price.addEventListener('input', updateDiscount);

// 선택한 사진 미리보기 + 클라이언트 쪽 1차 검사 (서버도 같은 검사를 다시 한다)
fileInput.addEventListener('change', () => {
  previews.innerHTML = '';
  errBox.textContent = '';
  const files = [...fileInput.files];
  if (files.length + existingCount > MAX_IMAGES) {
    errBox.textContent = `사진은 최대 ${MAX_IMAGES}장까지 올릴 수 있어요.`;
  }
  if (files.some((f) => f.size > MAX_SIZE)) {
    errBox.textContent = '사진은 장당 5MB 이하만 올릴 수 있어요.';
  }
  files.forEach((f) => {
    const img = document.createElement('img');
    img.alt = '선택한 사진 미리보기';
    img.src = URL.createObjectURL(f);
    previews.appendChild(img);
  });
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errBox.textContent = '';
  const btn = document.getElementById('submitBtn');
  btn.disabled = true;
  try {
    const data = await api(editId ? '/api/books/' + encodeURIComponent(editId) : '/api/books', {
      method: editId ? 'PUT' : 'POST',
      body: new FormData(form),
    });
    location.href = '/book.html?id=' + data.id;
  } catch (err) {
    errBox.textContent = err.message;
    btn.disabled = false;
  }
});
