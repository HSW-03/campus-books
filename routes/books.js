// 책 CRUD + 이미지 업로드
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');
const { CARD_COLUMNS, withWished } = require('../lib/cards');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const MAX_IMAGES = 5;
const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const CONDITIONS = ['none', 'light', 'heavy', 'worn'];
const STATUSES = ['selling', 'reserved', 'sold'];
const PAGE_SIZE = 12;

// ---------- 이미지 업로드 설정 (multer) ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    // 원본 파일명은 쓰지 않고 랜덤 이름으로 저장 (경로 조작·이름 충돌 방지)
    filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + EXT[file.mimetype]),
  }),
  limits: { fileSize: MAX_SIZE, files: MAX_IMAGES },
  fileFilter: (req, file, cb) => {
    if (EXT[file.mimetype]) return cb(null, true);
    const err = new Error('jpg, png, webp 이미지만 올릴 수 있어요.');
    err.status = 400;
    cb(err);
  },
});

const removeFiles = (files = []) => files.forEach((f) => fs.unlink(f.path, () => {}));
const removeByPath = (filePath) => fs.unlink(path.join(__dirname, '..', filePath), () => {});

// ---------- 입력 검사 ----------
function parseBook(body) {
  const toInt = (v) => {
    const n = parseInt(String(v ?? '').replace(/[^\d]/g, ''), 10);
    return Number.isNaN(n) ? 0 : n;
  };
  const book = {
    title: String(body.title || '').trim(),
    author: String(body.author || '').trim(),
    publisher: String(body.publisher || '').trim(),
    isbn: String(body.isbn || '').replace(/[^\dXx]/g, ''),
    list_price: toInt(body.list_price),
    price: toInt(body.price),
    condition: String(body.condition || 'none'),
    course_name: String(body.course_name || '').trim(),
    professor: String(body.professor || '').trim(),
    description: String(body.description || '').trim(),
  };

  let error = null;
  if (!book.title) error = '제목을 입력해 주세요.';
  else if (book.title.length > 100) error = '제목은 100자 이하로 입력해 주세요.';
  else if (!String(body.price ?? '').trim()) error = '판매가를 입력해 주세요.';
  else if (book.list_price > 0 && book.price > book.list_price) error = '판매가가 정가보다 높아요.';
  else if (!CONDITIONS.includes(book.condition)) error = '책 상태 값이 올바르지 않아요.';
  else if (book.description.length > 2000) error = '설명은 2000자 이하로 입력해 주세요.';

  return { book, error };
}

// 책 한 권에 이미지 목록 붙이기
const attachImages = (book) => {
  book.images = db
    .prepare('SELECT id, file_path FROM book_images WHERE book_id = ? ORDER BY sort_order, id')
    .all(book.id);
  return book;
};

// ---------- 목록 (검색 / 상태 필터 / 정렬 / 페이지) ----------
router.get('/', (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const where = [];
  const params = [];

  const q = String(req.query.q || '').trim();
  if (q) {
    where.push('(b.title LIKE ? OR b.author LIKE ? OR b.course_name LIKE ? OR b.professor LIKE ? OR b.isbn LIKE ?)');
    params.push(...Array(5).fill(`%${q}%`));
  }
  if (STATUSES.includes(req.query.status)) {
    where.push('b.status = ?');
    params.push(req.query.status);
  }
  if (CONDITIONS.includes(req.query.condition)) {
    where.push('b.condition = ?');
    params.push(req.query.condition);
  }
  const course = String(req.query.course || '').trim();
  if (course) {
    where.push('b.course_name LIKE ?');
    params.push(`%${course}%`);
  }
  const professor = String(req.query.professor || '').trim();
  if (professor) {
    where.push('b.professor LIKE ?');
    params.push(`%${professor}%`);
  }
  const minPrice = parseInt(req.query.min_price, 10);
  if (Number.isInteger(minPrice) && minPrice >= 0) {
    where.push('b.price >= ?');
    params.push(minPrice);
  }
  const maxPrice = parseInt(req.query.max_price, 10);
  if (Number.isInteger(maxPrice) && maxPrice >= 0) {
    where.push('b.price <= ?');
    params.push(maxPrice);
  }

  // 정렬 기준은 허용 목록에서만 고른다 (SQL 인젝션 방지)
  const ORDER = {
    latest: 'b.id DESC',
    price_asc: 'b.price ASC, b.id DESC',
    price_desc: 'b.price DESC, b.id DESC',
    // 정가 대비 할인율이 높은 순 (정가가 없는 책은 맨 뒤)
    discount_desc: 'CASE WHEN b.list_price > 0 THEN 1.0 * (b.list_price - b.price) / b.list_price ELSE -1 END DESC, b.id DESC',
  };
  const order = ORDER[req.query.sort] || ORDER.latest;
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';

  const total = db.prepare(`SELECT COUNT(*) AS c FROM books b ${whereSql}`).get(...params).c;
  const uid = req.session.userId || 0; // 비로그인이면 0 (찜한 책이 없는 것으로 처리)
  const books = db
    .prepare(
      `SELECT ${CARD_COLUMNS}
       FROM books b JOIN users u ON u.id = b.seller_id
       ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`
    )
    .all(uid, ...params, PAGE_SIZE, (page - 1) * PAGE_SIZE);

  res.json({ books: books.map(withWished), total, page, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) });
});

// ---------- 상세 ----------
router.get('/:id', (req, res) => {
  const book = db
    .prepare(`SELECT ${CARD_COLUMNS} FROM books b JOIN users u ON u.id = b.seller_id WHERE b.id = ?`)
    .get(req.session.userId || 0, req.params.id);
  if (!book) return res.status(404).json({ error: '존재하지 않는 글이에요.' });
  res.json({ book: attachImages(withWished(book)) });
});

// ---------- 등록 ----------
router.post('/', requireLogin, upload.array('images', MAX_IMAGES), (req, res) => {
  const { book, error } = parseBook(req.body);
  if (error) {
    removeFiles(req.files);
    return res.status(400).json({ error });
  }

  const insertBook = db.prepare(
    `INSERT INTO books (seller_id, title, author, publisher, isbn, list_price, price, condition, course_name, professor, description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertImage = db.prepare('INSERT INTO book_images (book_id, file_path, sort_order) VALUES (?, ?, ?)');

  // 책 + 이미지를 한 트랜잭션으로 저장 (중간에 실패하면 전부 취소)
  const create = db.transaction(() => {
    const info = insertBook.run(
      req.session.userId, book.title, book.author, book.publisher, book.isbn,
      book.list_price, book.price, book.condition, book.course_name, book.professor, book.description
    );
    (req.files || []).forEach((f, i) => insertImage.run(info.lastInsertRowid, '/uploads/' + f.filename, i));
    return info.lastInsertRowid;
  });

  try {
    res.status(201).json({ id: create() });
  } catch (e) {
    removeFiles(req.files);
    throw e;
  }
});

// ---------- 수정 (본인 글만) ----------
router.put('/:id', requireLogin, upload.array('images', MAX_IMAGES), (req, res) => {
  const existing = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
  if (!existing) {
    removeFiles(req.files);
    return res.status(404).json({ error: '존재하지 않는 글이에요.' });
  }
  if (existing.seller_id !== req.session.userId) {
    removeFiles(req.files);
    return res.status(403).json({ error: '본인이 올린 글만 수정할 수 있어요.' });
  }

  const { book, error } = parseBook(req.body);
  if (error) {
    removeFiles(req.files);
    return res.status(400).json({ error });
  }

  // 삭제할 이미지 (이 글에 속한 것만 인정)
  const images = db.prepare('SELECT id, file_path FROM book_images WHERE book_id = ?').all(existing.id);
  const wantDelete = [].concat(req.body.delete_images || []).map(Number);
  const toDelete = images.filter((img) => wantDelete.includes(img.id));
  const newFiles = req.files || [];

  if (images.length - toDelete.length + newFiles.length > MAX_IMAGES) {
    removeFiles(newFiles);
    return res.status(400).json({ error: `사진은 최대 ${MAX_IMAGES}장까지 올릴 수 있어요.` });
  }

  const update = db.transaction(() => {
    db.prepare(
      `UPDATE books SET title=?, author=?, publisher=?, isbn=?, list_price=?, price=?, condition=?,
                        course_name=?, professor=?, description=? WHERE id=?`
    ).run(
      book.title, book.author, book.publisher, book.isbn, book.list_price, book.price,
      book.condition, book.course_name, book.professor, book.description, existing.id
    );
    toDelete.forEach((img) => db.prepare('DELETE FROM book_images WHERE id = ?').run(img.id));
    const next = db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM book_images WHERE book_id = ?').get(existing.id).n;
    newFiles.forEach((f, i) =>
      db.prepare('INSERT INTO book_images (book_id, file_path, sort_order) VALUES (?, ?, ?)').run(existing.id, '/uploads/' + f.filename, next + i)
    );
  });

  try {
    update();
  } catch (e) {
    removeFiles(newFiles);
    throw e;
  }
  toDelete.forEach((img) => removeByPath(img.file_path)); // DB 반영이 끝난 뒤 파일 삭제
  res.json({ id: existing.id });
});

// ---------- 거래 상태 변경 (본인 글만) ----------
router.patch('/:id/status', requireLogin, (req, res) => {
  const book = db.prepare('SELECT seller_id FROM books WHERE id = ?').get(req.params.id);
  if (!book) return res.status(404).json({ error: '존재하지 않는 글이에요.' });
  if (book.seller_id !== req.session.userId) return res.status(403).json({ error: '본인이 올린 글만 변경할 수 있어요.' });
  if (!STATUSES.includes(req.body.status)) return res.status(400).json({ error: '상태 값이 올바르지 않아요.' });

  db.prepare('UPDATE books SET status = ? WHERE id = ?').run(req.body.status, req.params.id);
  res.json({ status: req.body.status });
});

// ---------- 찜하기 / 찜 취소 ----------
const countWishes = (bookId) => db.prepare('SELECT COUNT(*) AS c FROM wishlists WHERE book_id = ?').get(bookId).c;

router.post('/:id/wish', requireLogin, (req, res) => {
  const book = db.prepare('SELECT seller_id FROM books WHERE id = ?').get(req.params.id);
  if (!book) return res.status(404).json({ error: '존재하지 않는 글이에요.' });
  if (book.seller_id === req.session.userId) {
    return res.status(400).json({ error: '내가 올린 글은 찜할 수 없어요.' });
  }
  // 이미 찜했으면 무시 (PK 중복이라 INSERT OR IGNORE)
  db.prepare('INSERT OR IGNORE INTO wishlists (user_id, book_id) VALUES (?, ?)').run(req.session.userId, req.params.id);
  res.json({ wished: true, count: countWishes(req.params.id) });
});

router.delete('/:id/wish', requireLogin, (req, res) => {
  db.prepare('DELETE FROM wishlists WHERE user_id = ? AND book_id = ?').run(req.session.userId, req.params.id);
  res.json({ wished: false, count: countWishes(req.params.id) });
});

// ---------- 삭제 (본인 글만) ----------
router.delete('/:id', requireLogin, (req, res) => {
  const book = db.prepare('SELECT seller_id FROM books WHERE id = ?').get(req.params.id);
  if (!book) return res.status(404).json({ error: '존재하지 않는 글이에요.' });
  if (book.seller_id !== req.session.userId) return res.status(403).json({ error: '본인이 올린 글만 삭제할 수 있어요.' });

  const images = db.prepare('SELECT file_path FROM book_images WHERE book_id = ?').all(req.params.id);
  db.prepare('DELETE FROM books WHERE id = ?').run(req.params.id); // book_images는 CASCADE로 같이 삭제
  images.forEach((img) => removeByPath(img.file_path));
  res.json({ ok: true });
});

module.exports = router;
