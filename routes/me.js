// 마이페이지용 API: 내 판매글 / 내가 찜한 책
const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');
const { CARD_COLUMNS, withWished } = require('../lib/cards');

const router = express.Router();
router.use(requireLogin); // 이 파일의 모든 API는 로그인 필요

// 내가 올린 글
router.get('/books', (req, res) => {
  const uid = req.session.userId;
  const rows = db
    .prepare(
      `SELECT ${CARD_COLUMNS}
       FROM books b JOIN users u ON u.id = b.seller_id
       WHERE b.seller_id = ?
       ORDER BY b.id DESC LIMIT 100`
    )
    .all(uid, uid);
  res.json({ books: rows.map(withWished) });
});

// 내가 찜한 책 (최근에 찜한 순)
router.get('/wishes', (req, res) => {
  const uid = req.session.userId;
  const rows = db
    .prepare(
      `SELECT ${CARD_COLUMNS}
       FROM wishlists mine
       JOIN books b ON b.id = mine.book_id
       JOIN users u ON u.id = b.seller_id
       WHERE mine.user_id = ?
       ORDER BY mine.created_at DESC, b.id DESC LIMIT 100`
    )
    .all(uid, uid);
  res.json({ books: rows.map(withWished) });
});

module.exports = router;
