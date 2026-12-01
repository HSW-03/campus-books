// 1:1 채팅 API
// 실시간(WebSocket) 대신 브라우저가 3초마다 새 메시지를 요청하는 방식(폴링)으로 만들었다.
// 새 패키지가 필요 없고 구조가 단순하다. 나중에 WebSocket으로 바꿀 수도 있다.
const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();
router.use(requireLogin); // 이 파일의 모든 API는 로그인 필요

const MAX_LEN = 1000;

// 내가 참여한 방만 돌려준다. 남의 방이면 없는 방처럼 처리한다 (존재 여부도 알려주지 않음)
const getMyRoom = (roomId, uid) =>
  db.prepare('SELECT * FROM chat_rooms WHERE id = ? AND (buyer_id = ? OR seller_id = ?)').get(roomId, uid, uid);

// 채팅방 만들기 (이미 있으면 그 방을 돌려준다). 구매자가 책 상세 페이지에서 호출한다.
router.post('/', (req, res) => {
  const uid = req.session.userId;
  const book = db.prepare('SELECT id, seller_id FROM books WHERE id = ?').get(req.body.book_id);
  if (!book) return res.status(404).json({ error: '존재하지 않는 글이에요.' });
  if (book.seller_id === uid) return res.status(400).json({ error: '내가 올린 글에는 채팅을 걸 수 없어요.' });

  db.prepare('INSERT OR IGNORE INTO chat_rooms (book_id, buyer_id, seller_id) VALUES (?, ?, ?)').run(book.id, uid, book.seller_id);
  const room = db.prepare('SELECT id FROM chat_rooms WHERE book_id = ? AND buyer_id = ?').get(book.id, uid);
  res.json({ id: room.id });
});

// 내 채팅방 목록 (최근 대화 순) + 방마다 안 읽은 메시지 수
router.get('/', (req, res) => {
  const uid = req.session.userId;
  const rooms = db
    .prepare(
      `SELECT r.id, r.book_id, b.title, b.price, b.status,
              (SELECT file_path FROM book_images WHERE book_id = b.id ORDER BY sort_order, id LIMIT 1) AS cover,
              CASE WHEN r.buyer_id = ? THEN su.nickname ELSE bu.nickname END AS other_nickname,
              (SELECT content FROM messages WHERE room_id = r.id ORDER BY id DESC LIMIT 1) AS last_message,
              (SELECT created_at FROM messages WHERE room_id = r.id ORDER BY id DESC LIMIT 1) AS last_at,
              (SELECT COUNT(*) FROM messages WHERE room_id = r.id AND sender_id != ? AND read_at IS NULL) AS unread
       FROM chat_rooms r
       JOIN books b ON b.id = r.book_id
       JOIN users bu ON bu.id = r.buyer_id
       JOIN users su ON su.id = r.seller_id
       WHERE r.buyer_id = ? OR r.seller_id = ?
       ORDER BY COALESCE(last_at, r.created_at) DESC, r.id DESC`
    )
    .all(uid, uid, uid, uid);
  res.json({ rooms });
});

// 내가 아직 안 읽은 메시지 총 개수 (상단 메뉴 알림용)
router.get('/unread-count', (req, res) => {
  const uid = req.session.userId;
  const row = db
    .prepare(
      `SELECT COUNT(*) AS c FROM messages m JOIN chat_rooms r ON r.id = m.room_id
       WHERE (r.buyer_id = ? OR r.seller_id = ?) AND m.sender_id != ? AND m.read_at IS NULL`
    )
    .get(uid, uid, uid);
  res.json({ count: row.c });
});

// 한 방의 메시지 목록. 열어 보면 상대가 보낸 메시지는 "읽음" 처리된다.
router.get('/:id/messages', (req, res) => {
  const uid = req.session.userId;
  const room = getMyRoom(req.params.id, uid);
  if (!room) return res.status(404).json({ error: '존재하지 않는 채팅방이에요.' });

  db.prepare(
    `UPDATE messages SET read_at = datetime('now', 'localtime')
     WHERE room_id = ? AND sender_id != ? AND read_at IS NULL`
  ).run(room.id, uid);

  const rows = db
    .prepare('SELECT id, sender_id, content, created_at, read_at FROM messages WHERE room_id = ? ORDER BY id DESC LIMIT 500')
    .all(room.id)
    .reverse();

  const info = db
    .prepare(
      `SELECT b.id AS book_id, b.title, b.price, b.status,
              (SELECT file_path FROM book_images WHERE book_id = b.id ORDER BY sort_order, id LIMIT 1) AS cover,
              CASE WHEN ? = r.buyer_id THEN su.nickname ELSE bu.nickname END AS other_nickname
       FROM chat_rooms r
       JOIN books b ON b.id = r.book_id
       JOIN users bu ON bu.id = r.buyer_id
       JOIN users su ON su.id = r.seller_id
       WHERE r.id = ?`
    )
    .get(uid, room.id);

  res.json({
    room: info,
    messages: rows.map((m) => ({
      id: m.id,
      mine: m.sender_id === uid,
      content: m.content,
      created_at: m.created_at,
      read: !!m.read_at,
    })),
  });
});

// 메시지 보내기
router.post('/:id/messages', (req, res) => {
  const uid = req.session.userId;
  const room = getMyRoom(req.params.id, uid);
  if (!room) return res.status(404).json({ error: '존재하지 않는 채팅방이에요.' });

  const content = String(req.body.content || '').trim();
  if (!content) return res.status(400).json({ error: '메시지를 입력해 주세요.' });
  if (content.length > MAX_LEN) return res.status(400).json({ error: `메시지는 ${MAX_LEN}자 이하로 입력해 주세요.` });

  const info = db.prepare('INSERT INTO messages (room_id, sender_id, content) VALUES (?, ?, ?)').run(room.id, uid, content);
  res.status(201).json({ id: info.lastInsertRowid });
});

module.exports = router;
