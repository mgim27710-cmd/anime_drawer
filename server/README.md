# 애니 서랍 서버

이메일 로그인과 카드 저장을 맡는 API 서버. Node 기본 `http` 모듈 + PostgreSQL(`pg` 드라이버, 직접 쓴 SQL).
프레임워크와 ORM 없이, 운영 의존 패키지는 `pg` 하나다.

## 실행

```
cd server
npm install
npm run build
DATABASE_URL=postgres://user:pass@localhost:5432/anime_dev npm run migrate
DATABASE_URL=postgres://user:pass@localhost:5432/anime_dev PORT=3000 npm start
```

## PostgreSQL 없이 확인

```
npm run dev
```
메모리에만 저장합니다. 서버를 끄면 데이터가 사라집니다.

## 테스트

서버 테스트는 진짜 PostgreSQL 에 붙는다. 루트에서:

```
TEST_DATABASE_URL=postgres://user:pass@localhost:5432/anime_test npx jest
```

`TEST_DATABASE_URL` 이 없으면 서버 테스트는 건너뛴다(skipped 로 표시). PostgreSQL 없는 PC에서도 앱 테스트는 돈다.

## API

| 요청 | 본문 | 응답 |
|---|---|---|
| `POST /auth/signup` | `{email, password}` (8자 이상) | 201 `{token, expiresAt}` |
| `POST /auth/login` | `{email, password}` | 200 `{token, expiresAt}` |
| `POST /auth/logout` | | 204 |
| `GET /cards` | | 200 `{cards}` (최근 것 먼저) |
| `POST /cards` | 카드 입력 | 201 `{card}` |
| `GET /cards/:id` | | 200 `{card}` |
| `PATCH /cards/:id` | 바꿀 칸만 | 200 `{card}` |
| `DELETE /cards/:id` | | 204 |
| `GET /collections` | | 200 `{collections}` (담긴 카드는 `cardIds` 순서대로) |
| `POST /collections` | `{name}` | 201 `{collection}` |
| `PATCH /collections/:id` | `{name}` | 200 `{collection}` |
| `DELETE /collections/:id` | | 204 (카드는 남음) |
| `PUT /collections/:id/cards` | `{cardIds}` 전체 목록과 순서 | 200 `{collection}` |
| `GET /anime?q=검색어` | | 200 `{anime}` (최대 20건) |

카드, 컬렉션, 작품 검색 API 는 `Authorization: Bearer <token>` 필요. 에러는 `{error, message}`:
400 `validation`, 401 `unauthorized`·`invalid_credentials`, 404 `card_not_found`·`collection_not_found`, 503 `search_unavailable`(외부 검색 장애), 409 `duplicate`(+`existingId`)·`email_taken`.

## 구조

| 경로 | 내용 |
|---|---|
| `src/main.ts` | 조립(어떤 구현을 쓸지 정하는 유일한 곳) |
| `src/http/api.ts` | HTTP 와 무관한 요청 처리기. Lambda 로 옮길 때 어댑터만 추가 |
| `src/http/node-server.ts` | Node `http` 어댑터 |
| `src/auth/` | 가입·로그인(`AuthService`), scrypt 비밀번호 해시, 세션 토큰 |
| `src/collections/` | 컬렉션 규칙, 저장소 계약과 구현(메모리, PostgreSQL) |
| `src/anime/` | 작품 검색. `AnimeProvider` 계약, `KitsuProvider`, 24시간 캐시, 429 재시도 |
| `src/cards/` | `PgCardRepository`(앱과 같은 `CardRepository` 계약), 입력 자료형 확인 |
| `migrations/` | SQL 마이그레이션. 이름 순서대로 한 번씩 적용 |

카드 규칙(별점 0.5 단위, 날짜 형식 등)은 앱의 `src/domain/` 을 그대로 가져다 쓴다.

## 보안 메모

- 비밀번호: Node 내장 scrypt(N=2^15, r=8, p=1), 사용자마다 다른 salt.
- 세션 토큰: 무작위 32바이트. DB 에는 SHA-256 값만 저장, 90일 만료, 로그아웃 시 삭제.
- 로그인 실패는 "이메일 없음"과 "비밀번호 틀림"을 구분하지 않는다(가입 여부 노출 방지).
- 아직 없음: 로그인 시도 횟수 제한, 비밀번호 찾기(메일 발송), HTTPS(배포 단계에서 앞단에 붙임).
