# Ani Seorap - 애니 서랍

재밌게 본 애니를 카드로 모아 별점과 한 줄 감상을 남기는 개인용 애니 컬렉션 앱.
로그인 없이 기기 안(SQLite)에만 저장한다. Android 우선, React Native + Expo SDK 58.

## 실행 (폰에서 보기)

1. 폰에 Play 스토어에서 **Expo Go** 설치
2. PC와 폰을 같은 Wi-Fi에 연결
3. PC에서:
   ```
   npm install
   npx expo start
   ```
4. 터미널에 뜬 QR 코드를 Expo Go로 찍는다.

## 확인

```
npm test           # 단위 테스트 (DB 저장소, 입력 검증)
npm run typecheck  # 타입 검사
npm run lint
```

## 구조

| 경로 | 내용 |
|---|---|
| `src/app/` | 화면 (Expo Router 파일 기반 라우팅) |
| `src/db/` | Drizzle 스키마, DB 연결 |
| `drizzle/` | 마이그레이션 (`npm run db:generate`로 생성, 손으로 고치지 않기) |
| `src/repositories/` | 카드 읽기·쓰기. 화면은 DB를 직접 만지지 않는다 |
| `src/lib/`, `src/components/` | 공용 함수와 화면 부품 |

테스트는 폰용 expo-sqlite 대신 PC용 better-sqlite3에 **같은 마이그레이션**을 적용해 돌린다.

## 마일스톤

- [x] M1: 프로젝트, 로컬 DB, 직접 입력 카드
- [ ] M2: Kitsu 검색 어댑터 (Jikan 예비), 속도 제한·캐시
- [ ] M3: 컬렉션, 필터, 내 카드 검색
- [ ] M4: 공유 이미지, JSON 백업/복원
- [ ] M5: 다듬기, 출처 표기, Play 출시
- [ ] M6: iOS (후속)
