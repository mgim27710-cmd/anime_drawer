# 애니 서랍 Android 앱

Kotlin + Jetpack Compose. 외부 라이브러리는 구글 공식(Compose, ViewModel)만 쓰고, 통신·JSON·암호화는 안드로이드 기본 기능을 쓴다.

## 구조

| 경로 | 내용 |
|---|---|
| `domain/` | 카드 모델, 규칙, 저장소·로그인 인터페이스. 화면과 서버를 모른다 |
| `data/` | 구현: 서버 통신, JSON 변환, Keystore 토큰 보관, 테스트용 메모리 저장소 |
| `ui/` | 화면과 ViewModel. `domain/` 의 인터페이스에만 의존한다 |
| `AnimeDrawerApp.kt` | 어떤 구현을 쓸지 고르는 유일한 곳 |

## 폰에서 확인

1. PC에서 서버를 켠다: `server` 폴더에서 `npm install`, `npm run dev`
2. APK를 폰에 설치한다.
3. 폰을 PC와 같은 Wi-Fi에 연결하고, 로그인 화면의 "서버 주소"에 PC 주소를 적는다. 예: `192.168.0.5:3000`
   (PC 주소는 PowerShell에서 `ipconfig` 의 IPv4 주소. Windows 방화벽에서 Node.js를 허용해야 한다.)

무선 디버깅을 쓰면 PC 주소가 필요 없다: `adb reverse tcp:3000 tcp:3000` 을 하고 기본값 `http://localhost:3000` 을 그대로 쓴다.

## 빌드와 테스트

JDK 17 이상과 Android SDK(`ANDROID_HOME`)가 필요하다. Android Studio는 없어도 된다.

```
./gradlew assembleDebug        # app/build/outputs/apk/debug/app-debug.apk
./gradlew testDebugUnitTest    # 계약, 로그인, 화면 흐름 테스트
./gradlew lintDebug
```

서버를 켜고 `ANIME_SERVER_URL=http://localhost:3000` 을 주면 실제 서버에 붙는 테스트도 함께 돈다. 없으면 건너뛴다.
`ANIME_LIVE_SEARCH=1` 까지 주면 서버를 거쳐 진짜 Kitsu 검색도 확인한다.
