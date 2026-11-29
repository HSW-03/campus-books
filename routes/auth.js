// 회원가입 / 로그인 / 로그아웃 / 내 정보
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (u) => ({ id: u.id, email: u.email, nickname: u.nickname });

// 회원가입
router.post('/register', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const nickname = String(req.body.nickname || '').trim();

  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: '이메일 형식이 올바르지 않아요.' });
  if (password.length < 8) return res.status(400).json({ error: '비밀번호는 8자 이상이어야 해요.' });
  if (nickname.length < 2 || nickname.length > 12) {
    return res.status(400).json({ error: '닉네임은 2~12자로 입력해 주세요.' });
  }

  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    return res.status(409).json({ error: '이미 가입된 이메일이에요.' });
  }

  // 비밀번호는 원문이 아니라 해시로 저장한다
  const hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (email, password_hash, nickname) VALUES (?, ?, ?)')
    .run(email, hash, nickname);

  req.session.userId = info.lastInsertRowid;
  res.status(201).json({ user: { id: info.lastInsertRowid, email, nickname } });
});

// 로그인
router.post('/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  // 이메일이 없는지 비밀번호가 틀렸는지 구분해서 알려주지 않는다 (계정 존재 여부 노출 방지)
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않아요.' });
  }

  // 세션 고정 공격 방지: 로그인 시 세션 ID를 새로 발급
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: '로그인 처리 중 오류가 났어요.' });
    req.session.userId = user.id;
    res.json({ user: publicUser(user) });
  });
});

// 로그아웃
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

// 현재 로그인한 사용자 (비로그인이면 user: null)
router.get('/me', (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const user = db.prepare('SELECT id, email, nickname FROM users WHERE id = ?').get(req.session.userId);
  res.json({ user: user || null });
});

module.exports = router;
