# Ani Seorap - 애니 서랍

재밌게 본 애니를 카드로 모아 별점과 한 줄 감상을 남기는 개인용 애니 컬렉션 앱.
이메일로 로그인하고, 카드는 서버(`server/`, PostgreSQL)에 저장한다. SQLite는 쓰지 않는다. 자세한 내용은 `server/README.md`. Android 우선, React Native + Expo SDK 58.

> **앱은 Kotlin(Android 전용)으로 확정했다. 새 앱은 [`app-android/`](app-android/README.md)에서 개발한다.**
> 아래의 Expo 앱(`src/`)은 이전 버전이다. 단, `src/domain/` 과 `src/repositories/in-memory-card-repository.ts` 는 서버가 함께 쓰고 있어서 지우면 안 된다.

## 실행 (PC에서)

터미널을 두 개 씁니다. 둘 다 프로젝트 폴더에서 시작합니다.

**1. 서버** (PostgreSQL 없이 확인하는 메모리 모드. 끄면 계정과 카드가 사라짐)
```
cd server
npm install
npm run dev
```

**2. 앱**
```
npm install
npx expo start
```
- PC 브라우저: 터미널에서 `w`
- 폰: Expo Go로 QR 코드를 찍기. PC와 같은 Wi-Fi여야 하고, Windows 방화벽에서 Node.js를 허용해야 합니다.

앱은 Expo 개발 서버와 같은 주소의 3000번 포트에 접속합니다. 다른 서버를 쓰려면 `EXPO_PUBLIC_API_URL`을 설정합니다.

### PostgreSQL로 실행 (데이터가 남음)
PostgreSQL에 DB를 만든 뒤, PowerShell에서:
```
cd server
$env:DATABASE_URL="postgres://사용자:비밀번호@localhost:5432/anime_dev"
npm run build
npm start
```

## 확인

```
npm test           # 단위 테스트 (저장소 계약, 파일 저장, 입력 검증)
npm run typecheck  # 타입 검사
npm run lint
```

## 구조

| 경로 | 내용 |
|---|---|
| `src/app/` | 화면 (Expo Router 파일 기반 라우팅). `_layout.tsx`가 구현을 골라 주입한다 |
| `src/domain/` | 카드 타입, 정리·검증 규칙, `CardRepository` 인터페이스. 저장 방식을 모른다 |
| `src/repositories/` | 저장소 구현. `HttpCardRepository`(앱), `InMemoryCardRepository`(테스트·개발 서버), `JsonCardRepository`(오프라인 보관용, 아직 미사용) |
| `src/api/` | 서버 통신, 로그인 클라이언트, 서버 주소 |
| `src/storage/` | 문자열 하나 읽고 쓰기(`TextStore`). 폰은 파일(expo-file-system), 웹은 localStorage |
| `src/providers/` | 화면에 저장소를 넘겨주는 React Context |
| `src/lib/`, `src/components/` | 공용 함수와 화면 부품 |

모든 저장소 구현은 `card-repository.contract.ts`의 같은 테스트를 통과해야 한다. 서버 저장소를 만들 때도 이 테스트를 그대로 쓴다.

## 마일스톤

- [x] M1: 프로젝트, 기기 안 저장(JSON 파일), 직접 입력 카드
- [x] M2: Kotlin 앱, 서버의 Kitsu 검색 어댑터, 429 재시도·캐시, 포스터 (Jikan 예비는 안정화 단계에서)
- [x] M3: 컬렉션, 필터·정렬, 내 카드 검색
- [ ] M4: 공유 이미지, JSON 백업/복원
- [ ] M5: 다듬기, 출처 표기, Play 출시
- [ ] M6: iOS (후속)
