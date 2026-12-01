// 책 카드(목록·마이페이지·상세)에 공통으로 필요한 컬럼
// 주의: 이 SELECT를 쓰는 쿼리의 첫 번째 ? 에는 "현재 로그인한 사용자 id"를 넣는다 (비로그인이면 0)
const CARD_COLUMNS = `
  b.*, u.nickname AS seller_nickname,
  (SELECT file_path FROM book_images WHERE book_id = b.id ORDER BY sort_order, id LIMIT 1) AS cover,
  (SELECT COUNT(*) FROM wishlists w WHERE w.book_id = b.id) AS wish_count,
  EXISTS(SELECT 1 FROM wishlists w WHERE w.book_id = b.id AND w.user_id = ?) AS wished`;

// SQLite는 true/false가 없어서 0/1로 나오므로 boolean으로 바꿔 준다
const withWished = (b) => ({ ...b, wished: !!b.wished });

module.exports = { CARD_COLUMNS, withWished };
