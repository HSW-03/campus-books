// SQLite 연결 + 테이블 생성
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'campus-books.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON'); // 외래키 제약 켜기 (글이 지워지면 이미지 행도 같이 삭제)

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nickname      TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS books (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  author       TEXT NOT NULL DEFAULT '',
  publisher    TEXT NOT NULL DEFAULT '',
  isbn         TEXT NOT NULL DEFAULT '',
  list_price   INTEGER NOT NULL DEFAULT 0,       -- 정가
  price        INTEGER NOT NULL,                 -- 판매가
  condition    TEXT NOT NULL DEFAULT 'none',     -- none | light | heavy | worn
  course_name  TEXT NOT NULL DEFAULT '',
  professor    TEXT NOT NULL DEFAULT '',
  description  TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'selling',  -- selling | reserved | sold
  created_at   TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS book_images (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  file_path   TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0
);

-- 찜하기: 사용자와 책의 N:M 관계를 연결 테이블로 표현 (같은 책을 두 번 찜할 수 없도록 복합 PK)
CREATE TABLE IF NOT EXISTS wishlists (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  PRIMARY KEY (user_id, book_id)
);

-- 채팅: 책 한 권당 구매자 한 명이 방 하나를 가진다 (UNIQUE로 중복 방지)
CREATE TABLE IF NOT EXISTS chat_rooms (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  buyer_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE (book_id, buyer_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id     INTEGER NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  sender_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content     TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  read_at     TEXT                                  -- NULL이면 아직 안 읽음
);

CREATE INDEX IF NOT EXISTS idx_messages_room ON messages(room_id, id);
CREATE INDEX IF NOT EXISTS idx_wishlists_book ON wishlists(book_id);
CREATE INDEX IF NOT EXISTS idx_books_seller ON books(seller_id);
CREATE INDEX IF NOT EXISTS idx_images_book  ON book_images(book_id);
`);

module.exports = db;
