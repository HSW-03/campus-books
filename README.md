# 캠퍼스 중고 교재 거래 플랫폼

Node.js + Express + SQLite + 순수 HTML/CSS/JS

## 실행 방법

Node.js 20.12 이상이 필요해요. (`node -v`로 확인)

```bash
npm install
npm start
```

브라우저에서 http://localhost:3000 을 열어요. 첫 실행 때 DB 파일과 테이블이 자동으로 만들어져요.

## 환경설정 (선택)

`.env.example`을 복사해서 `.env`라는 이름으로 만들고 값을 채우면 돼요. (`.env`는 git에 올라가지 않아요)

| 변수 | 설명 |
|---|---|
| `SESSION_SECRET` | 세션 암호화용 문자열. 배포할 때는 꼭 바꿀 것 |
| `KAKAO_REST_API_KEY` | ISBN 자동 입력용. 없어도 동작하지만 정가가 안 채워질 수 있어요 |

카카오 키 발급: developers.kakao.com → 내 애플리케이션 → 앱 만들기 → 앱 키 → REST API 키

`.env`를 만들거나 고친 뒤에는 서버를 껐다(`Ctrl + C`) 다시 켜야 해요.

## 기능

**1주차**
- 회원가입 / 로그인 / 로그아웃 (bcrypt 해시 + 세션)
- 책 등록 / 목록 / 상세 / 수정 / 삭제 (본인 글만)
- 이미지 업로드 (최대 5장, 장당 5MB, jpg/png/webp)
- 거래 상태 변경, 정가 대비 할인율 표시

**2주차**
- ISBN으로 책 정보 자동 채우기 (외부 도서 API 연동)
- 찜하기 / 찜 취소 (내 글은 찜 불가)
- 마이페이지: 내 판매글, 찜한 책
- 검색 필터: 과목명, 교수명, 책 상태, 가격 범위
- 정렬: 최신순, 낮은 가격순, 높은 가격순, 할인율 높은 순

**3주차**
- 1:1 채팅: 책 상세 페이지에서 판매자와 대화 시작, 채팅방 목록, 읽음 표시
- 안 읽은 메시지 수를 상단 메뉴의 "채팅" 옆에 표시
- 새 메시지는 3초마다 확인하는 방식(폴링)으로 가져옴 (WebSocket 대신, 새 패키지 불필요)

## 폴더 구조

```
server.js            서버 시작, 미들웨어, 에러 처리
db.js                SQLite 연결, 테이블 생성
lib/cards.js         책 카드 조회용 공통 SQL
middleware/auth.js   로그인 확인 미들웨어
routes/auth.js       회원 API
routes/books.js      책 API, 이미지 업로드, 찜하기
routes/me.js         마이페이지 API
routes/isbn.js       ISBN 조회 API (외부 API 호출)
routes/chat.js       1:1 채팅 API
public/              프론트엔드 (HTML, CSS, JS)
uploads/             업로드된 이미지 (git에 올라가지 않음)
```

## API

| 메서드 | 주소 | 설명 | 로그인 |
|---|---|---|---|
| POST | /api/auth/register | 회원가입 | |
| POST | /api/auth/login | 로그인 | |
| POST | /api/auth/logout | 로그아웃 | |
| GET | /api/auth/me | 내 정보 | |
| GET | /api/books | 목록 (`q`, `status`, `course`, `professor`, `condition`, `min_price`, `max_price`, `sort`, `page`) | |
| GET | /api/books/:id | 상세 | |
| POST | /api/books | 등록 (multipart, `images`) | 필요 |
| PUT | /api/books/:id | 수정 | 필요, 본인 글만 |
| PATCH | /api/books/:id/status | 거래 상태 변경 | 필요, 본인 글만 |
| DELETE | /api/books/:id | 삭제 | 필요, 본인 글만 |
| POST | /api/books/:id/wish | 찜하기 | 필요, 남의 글만 |
| DELETE | /api/books/:id/wish | 찜 취소 | 필요 |
| GET | /api/me/books | 내 판매글 | 필요 |
| GET | /api/me/wishes | 내가 찜한 책 | 필요 |
| GET | /api/isbn/:isbn | ISBN으로 책 정보 조회 | 필요 |
| POST | /api/chats | 채팅방 만들기 (`book_id`, 이미 있으면 기존 방) | 필요, 남의 글만 |
| GET | /api/chats | 내 채팅방 목록 (안 읽은 수 포함) | 필요 |
| GET | /api/chats/unread-count | 안 읽은 메시지 총 개수 | 필요 |
| GET | /api/chats/:id/messages | 메시지 목록 (열면 읽음 처리) | 필요, 방 참여자만 |
| POST | /api/chats/:id/messages | 메시지 보내기 | 필요, 방 참여자만 |

## DB 테이블

```
users (id, email, password_hash, nickname, created_at)
books (id, seller_id → users, title, author, publisher, isbn, list_price, price,
       condition, course_name, professor, description, status, created_at)
book_images (id, book_id → books, file_path, sort_order)
wishlists (user_id → users, book_id → books, created_at)   -- PK(user_id, book_id), N:M 연결 테이블
chat_rooms (id, book_id → books, buyer_id → users, seller_id → users)   -- UNIQUE(book_id, buyer_id)
messages (id, room_id → chat_rooms, sender_id → users, content, created_at, read_at)
```

책이 삭제되면 찜, 채팅방, 메시지, 이미지가 외래키 `ON DELETE CASCADE`로 같이 삭제돼요.

## 2주차 테스트 체크리스트

1. 책 등록 화면에서 가지고 있는 책 뒤표지의 ISBN을 넣고 "책 정보 불러오기"를 눌러 제목·저자·출판사가 채워지는지
2. 잘못된 ISBN(예: 1234)과 없는 ISBN을 넣으면 안내 메시지가 나오는지
3. 다른 계정으로 로그인해서 하트를 누르면 찜이 되고, 새로고침해도 유지되는지
4. 상세 페이지의 "찜하기" 버튼과 카드의 하트가 같은 상태로 보이는지
5. 마이페이지 "찜한 책" 탭에서 하트를 눌러 취소하면 목록에서 사라지는지
6. 내 글에는 하트가 없고, 마이페이지 "내 판매글"에서 찜 개수가 보이는지
7. 과목명, 교수명, 가격 범위, 책 상태 필터가 동작하는지, "필터 초기화"가 되는지
8. "할인율 높은 순" 정렬이 되는지
9. 로그인 안 한 상태에서 하트를 누르면 로그인 화면으로 가는지

## 3주차 테스트 체크리스트 (채팅, 계정 2개 필요)

1. 구매자(B)로 남의 책 상세 페이지에서 "판매자와 채팅하기"를 누르면 채팅 화면으로 이동하는지
2. 메시지를 보내면 바로 내 화면에 나타나는지
3. 판매자(A)의 상단 메뉴 "채팅" 옆에 빨간 숫자가 뜨는지 (새로고침이 필요할 수 있어요)
4. A가 채팅방을 열면 숫자가 사라지고, B 화면의 내 메시지 옆에 "읽음"이 뜨는지 (최대 3초)
5. A가 답장하면 B가 새로고침 없이 3초 안에 받는지
6. 내 글에는 "판매자와 채팅하기" 버튼이 없는지
7. 같은 책에서 채팅하기를 다시 눌러도 방이 새로 생기지 않고 기존 방으로 가는지
8. 제3의 계정(C)이 `/chat.html?room=방번호`로 들어가면 "존재하지 않는 채팅방이에요"가 나오는지

## 나중에 할 것 (TODO)

- [ ] 이메일 인증: 가입할 때 인증 메일을 보내고 확인해야 로그인 (지금은 형식만 검사해서 없는 이메일로도 가입돼요)
- [ ] 학교 이메일(`@학교도메인.ac.kr`)만 가입 허용
- [ ] 학과 필드와 학과별 필터
- [ ] 채팅을 WebSocket(실시간 통신)으로 업그레이드 (지금은 3초마다 확인하는 폴링 방식)
- [ ] 배포할 때: `SESSION_SECRET` 설정, 세션 저장소를 메모리 대신 파일/DB로 변경

## Git

```bash
git add .
git commit -m "무엇을 했는지 한 줄로"
git push
```
