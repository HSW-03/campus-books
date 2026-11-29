// 로그인한 사용자만 통과시키는 미들웨어
function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: '로그인이 필요해요.' });
  }
  next();
}

module.exports = { requireLogin };
