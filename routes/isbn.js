// ISBN으로 책 정보 조회 (외부 도서 API 연동)
// - KAKAO_REST_API_KEY가 있으면 카카오 책 검색을 먼저 사용 (한국 책, 정가 포함)
// - 없거나 결과가 없으면 Google Books로 시도 (키 불필요, 정가는 없을 수 있음)
// API 키가 브라우저에 노출되지 않도록 반드시 서버에서 호출한다.
const express = require('express');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();
const TIMEOUT_MS = 5000;

function normalizeIsbn(raw) {
  const s = String(raw || '').replace(/[^\dXx]/g, '').toUpperCase();
  return s.length === 10 || s.length === 13 ? s : null;
}

async function fromKakao(isbn, key) {
  const url = 'https://dapi.kakao.com/v3/search/book?target=isbn&query=' + encodeURIComponent(isbn);
  const res = await fetch(url, {
    headers: { Authorization: 'KakaoAK ' + key },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error('카카오 API 응답 오류 ' + res.status);
  const data = await res.json();
  const d = data.documents && data.documents[0];
  if (!d) return null;
  return {
    title: d.title || '',
    author: (d.authors || []).join(', '),
    publisher: d.publisher || '',
    list_price: d.price > 0 ? d.price : 0,
    source: 'kakao',
  };
}

async function fromGoogle(isbn) {
  const url = 'https://www.googleapis.com/books/v1/volumes?maxResults=1&q=isbn:' + encodeURIComponent(isbn);
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error('Google Books 응답 오류 ' + res.status);
  const data = await res.json();
  const item = data.items && data.items[0];
  if (!item) return null;
  const v = item.volumeInfo || {};
  const price = item.saleInfo && item.saleInfo.listPrice;
  return {
    title: [v.title, v.subtitle].filter(Boolean).join(': '),
    author: (v.authors || []).join(', '),
    publisher: v.publisher || '',
    list_price: price && price.currencyCode === 'KRW' ? Math.round(price.amount) : 0,
    source: 'google',
  };
}

router.get('/:isbn', requireLogin, async (req, res) => {
  const isbn = normalizeIsbn(req.params.isbn);
  if (!isbn) return res.status(400).json({ error: 'ISBN은 숫자 10자리 또는 13자리여야 해요.' });

  let result = null;
  let failed = false;

  const key = process.env.KAKAO_REST_API_KEY;
  if (key) {
    try { result = await fromKakao(isbn, key); } catch (e) { failed = true; console.error('[isbn] kakao:', e.message); }
  }
  if (!result) {
    try { result = await fromGoogle(isbn); } catch (e) { failed = true; console.error('[isbn] google:', e.message); }
  }

  if (!result) {
    return failed
      ? res.status(502).json({ error: '도서 정보 서버에 연결하지 못했어요. 잠시 후 다시 시도하거나 직접 입력해 주세요.' })
      : res.status(404).json({ error: '해당 ISBN의 책을 찾지 못했어요. 직접 입력해 주세요.' });
  }
  res.json({ isbn, ...result });
});

module.exports = router;
