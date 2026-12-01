const express = require('express');
const session = require('express-session');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

// .env 파일이 있으면 환경변수로 읽는다 (Node 20.12+ / 21.7+). 없으면 그냥 넘어간다.
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch (e) {}

require('./db'); // 시작할 때 테이블 생성

const app = express();
const PORT = process.env.PORT || 3000;

fs.mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });

app.use(express.json());
app.use(
  session({
    // 실제 배포할 때는 환경변수 SESSION_SECRET을 꼭 설정할 것
    secret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 7 }, // 7일
  })
);

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/books', require('./routes/books'));
app.use('/api/me', require('./routes/me'));
app.use('/api/chats', require('./routes/chat'));
app.use('/api/isbn', require('./routes/isbn'));
app.use('/api', (req, res) => res.status(404).json({ error: '존재하지 않는 API예요.' }));

// 공통 에러 처리 (업로드 오류 포함)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const msg = {
      LIMIT_FILE_SIZE: '사진은 장당 5MB 이하만 올릴 수 있어요.',
      LIMIT_FILE_COUNT: '사진은 최대 5장까지 올릴 수 있어요.',
      LIMIT_UNEXPECTED_FILE: '사진은 최대 5장까지 올릴 수 있어요.',
    }[err.code];
    return res.status(400).json({ error: msg || '업로드 중 오류가 났어요.' });
  }
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: '서버 오류가 났어요. 잠시 후 다시 시도해 주세요.' });
});

app.listen(PORT, () => console.log(`서버 실행 중: http://localhost:${PORT}`));
