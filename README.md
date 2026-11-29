# 캠퍼스 중고 교재 거래 플랫폼 (1주차)

Node.js + Express + SQLite + 순수 HTML/CSS/JS

## 실행 방법

Node.js 18 이상이 필요해요. (`node -v`로 확인)

```bash
npm install
npm start
```

브라우저에서 http://localhost:3000 을 열어요. 첫 실행 때 `campus-books.db` 파일과 테이블이 자동으로 만들어져요.

> `npm install` 중 `better-sqlite3` 오류가 나면 Node 버전이 너무 최신이거나 오래된 경우예요. LTS 버전(20 또는 22)으로 맞춰 보세요.

## 1주차 기능

- 회원가입 / 로그인 / 로그아웃 (bcrypt 해시 + 세션)
- 책 등록 / 목록 / 상세 / 수정 / 삭제 (본인 글만 수정·삭제)
- 이미지 업로드 (최대 5장, 장당 5MB, jpg/png/webp)
- 검색(제목·저자·과목·교수·ISBN), 상태 필터, 정렬, 페이지네이션
- 거래 상태 변경 (판매중 / 예약중 / 판매완료)
- 정가 대비 할인율 표시

## 폴더 구조

```
server.js            서버 시작, 미들웨어, 에러 처리
db.js                SQLite 연결, 테이블 생성
middleware/auth.js   로그인 확인 미들웨어
routes/auth.js       회원 API
routes/books.js      책 API + 이미지 업로드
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
| GET | /api/books | 목록 (`q`, `status`, `sort`, `page`) | |
| GET | /api/books/:id | 상세 | |
| POST | /api/books | 등록 (multipart, `images`) | 필요 |
| PUT | /api/books/:id | 수정 | 필요, 본인 글만 |
| PATCH | /api/books/:id/status | 거래 상태 변경 | 필요, 본인 글만 |
| DELETE | /api/books/:id | 삭제 | 필요, 본인 글만 |

## 직접 테스트해 볼 것

1. 회원가입 후 로그인, 새로고침해도 로그인이 유지되는지
2. 책 등록 (사진 2~3장) → 상세 페이지에서 사진 전환
3. 다른 계정으로 로그인해서 남의 글에 수정/삭제 버튼이 안 보이는지
4. 개발자 도구에서 남의 글 `DELETE /api/books/번호`를 직접 호출하면 403이 오는지
5. 6장 이상, 5MB 초과, pdf 파일을 올리면 오류 메시지가 뜨는지
6. 글을 삭제하면 `uploads/` 폴더의 사진 파일도 같이 지워지는지

## Git

```bash
git init
git add .
git commit -m "1주차: 회원, 책 CRUD, 이미지 업로드"
```

`.gitignore`에 `node_modules/`, `*.db`, `uploads/`가 이미 들어 있어요.

## 배포할 때 바꿀 것

- 환경변수 `SESSION_SECRET`을 길고 랜덤한 값으로 설정
- 세션 저장소가 메모리라서 서버를 재시작하면 로그인이 풀려요 (개발용으로는 충분)
