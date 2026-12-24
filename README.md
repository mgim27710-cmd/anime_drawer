# Ani Seorap - 애니 서랍

재밌게 본 애니를 카드로 모아 별점과 한 줄 감상을 남기는 개인용 애니 컬렉션 앱.
로그인 없이 기기 안 JSON 파일에 저장한다(DB 라이브러리 없음, SQLite 사용 안 함). 서버(이메일 로그인 + PostgreSQL)는 `server/`에 있고, 앱 연결은 다음 단계다. 자세한 내용은 `server/README.md`. Android 우선, React Native + Expo SDK 58.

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
npm test           # 단위 테스트 (저장소 계약, 파일 저장, 입력 검증)
npm run typecheck  # 타입 검사
npm run lint
```

## 구조

| 경로 | 내용 |
|---|---|
| `src/app/` | 화면 (Expo Router 파일 기반 라우팅). `_layout.tsx`가 저장소를 열어 주입한다 |
| `src/domain/` | 카드 타입, 정리·검증 규칙, `CardRepository` 인터페이스. 저장 방식을 모른다 |
| `src/repositories/` | 저장소 구현. `JsonCardRepository`(앱), `InMemoryCardRepository`(테스트). 구현 선택은 `open-card-repository.ts` 한 곳 |
| `src/storage/` | 문자열 하나 읽고 쓰기(`TextStore`). 폰은 파일(expo-file-system), 웹은 localStorage |
| `src/providers/` | 화면에 저장소를 넘겨주는 React Context |
| `src/lib/`, `src/components/` | 공용 함수와 화면 부품 |

모든 저장소 구현은 `card-repository.contract.ts`의 같은 테스트를 통과해야 한다. 서버 저장소를 만들 때도 이 테스트를 그대로 쓴다.

## 마일스톤

- [x] M1: 프로젝트, 기기 안 저장(JSON 파일), 직접 입력 카드
- [ ] M2: Kitsu 검색 어댑터 (Jikan 예비), 속도 제한·캐시
- [ ] M3: 컬렉션, 필터, 내 카드 검색
- [ ] M4: 공유 이미지, JSON 백업/복원
- [ ] M5: 다듬기, 출처 표기, Play 출시
- [ ] M6: iOS (후속)
