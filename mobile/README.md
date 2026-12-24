# HELL OF ANT 앱 (iOS · 안드로이드)

웹 화면(`../events/`)을 앱 안에 묶어 내는 Capacitor 8 껍데기입니다. 화면 코드는 웹과 같고, 이 폴더에는 앱 설정과 iOS·안드로이드 프로젝트만 있습니다.

- `capacitor.config.json` — 앱 ID·이름·묶을 폴더(`www`)
- `scripts/copy-web.mjs` — `../events` 를 `www/` 로 복사(앱 첫 화면 `www/index.html`, 공유 링크용 `siteOrigin` 추가). 웹 파일은 고치지 않습니다. 크리스마스 롤링페이퍼는 웹에만 있어 앱 묶음에서는 뺍니다(`index.html` 의 `<!--rp:start-->`\~`<!--rp:end-->` 와 `rp.*` 파일)
- `scripts/check-release.mjs` — Apple 로그인을 켰는데 방침에 채우지 않은 노란 칸이 있으면 멈춥니다. 앱은 `copy:web` 이 부르고, 웹은 배포 전에 저장소 맨 위에서 `node mobile/scripts/check-release.mjs` 로 확인합니다
- `web/app-auth.js` — 앱 전용 로그인. `copy:web` 이 앱 묶음에만 넣습니다. 안드로이드에서 로그인이 끝나지 않은 채 앱으로 돌아오면 "인터넷 앱에서 로그인 / 다시 시도" 안내를 띄웁니다
- `ios/` — Xcode 프로젝트(Swift Package Manager, `pod install` 필요 없음)
- `android/` — Gradle 프로젝트
- `www/`·`node_modules/`·`ios/App/App/public`·`android/app/src/main/assets/public` 은 만들어지는 파일이라 저장소에 없습니다

> 화면을 고친 뒤에는 꼭 `npm run sync:ios` / `npm run sync:android` 를 다시 돌리세요. 빼먹으면 옛 화면이 앱에 들어갑니다.

## 맥에서 처음 받아 빌드하기

준비: Node.js 22 이상(Capacitor 8 CLI 요구), git

```sh
git clone https://github.com/hell-of-ant/hoa-web.git
cd hoa-web/mobile
npm ci
```

### iOS

준비: Xcode(App Store 가 요구하는 최신 판)

```sh
npm run sync:ios              # 화면 복사 + npx cap sync ios
open ios/App/App.xcodeproj    # Xcode 로 열기
```

Xcode 에서 App 타깃 → Signing & Capabilities → Team 고르기 → 시뮬레이터 실행. 올릴 때는 Product → Archive → TestFlight.

### 안드로이드

준비: JDK 21, Android SDK(명령줄 도구면 충분 — platform 36, build-tools 36)

```sh
brew install --cask temurin@21 android-commandlinetools android-platform-tools   # 처음 한 번
export ANDROID_HOME="$(brew --prefix)/share/android-commandlinetools"
yes | sdkmanager --sdk_root="$ANDROID_HOME" --licenses
sdkmanager --sdk_root="$ANDROID_HOME" "platform-tools" "platforms;android-36" "build-tools;36.0.0"

npm run sync:android          # 화면 복사 + npx cap sync android
cd android
echo "sdk.dir=$ANDROID_HOME" > local.properties   # 저장소에 넣지 않는 파일
./gradlew assembleDebug       # 결과: app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk   # USB 디버깅 켠 폰에 설치
```

### 안드로이드 릴리스 서명

`android/app/build.gradle` 은 `android/keystore.properties` 가 **있으면** 업로드 키로 서명하고, **없으면** 서명 없는 AAB 를 만듭니다(서명 없는 AAB 는 Play 에 올릴 수 없습니다). 키 파일과 `keystore.properties` 는 저장소 밖·git 밖에 둡니다(`.gitignore` 가 `*.jks`·`*.keystore`·`keystore.properties` 를 막습니다).

```properties
storeFile=
storePassword=
keyAlias=upload
keyPassword=
```

- 값은 따옴표 없이, 영문·숫자·기호(ASCII)만 씁니다. `storeFile` 은 절대경로를 권합니다(상대경로는 `android/` 기준, `~` 는 풀리지 않음)
- 항목이 빠져 있으면 릴리스 서명 단계에서 빠진 이름을 알리고 멈춥니다. 디버그 빌드는 영향이 없습니다

```sh
npm run sync:android
cd android
./gradlew bundleRelease       # 결과: app/build/outputs/bundle/release/app-release.aab
jarsigner -verify app/build/outputs/bundle/release/app-release.aab   # 서명됐으면 jar verified. / 없으면 jar is unsigned.
```

올릴 때마다 `app/build.gradle` 의 `versionCode` 를 1 이상 올립니다.

## 알아 둘 것

- iOS 는 아이폰 전용입니다(`TARGETED_DEVICE_FAMILY = 1`)
- `Info.plist` 의 카메라 문구는 포스터 고르기에서 "사진 찍기"를 누를 때 씁니다. 사진 고르기는 시스템 선택 창이라 사진첩 권한 문구가 필요 없습니다
- `ITSAppUsesNonExemptEncryption` 은 `false` 입니다. 앱은 운영체제의 HTTPS 와 웹뷰에 들어 있는 표준 해시(로그인 확인값)만 씁니다. 다른 암호화를 넣으면 다시 판단하세요
- 안드로이드 권한은 `INTERNET` 하나입니다. 포스터 고르기는 시스템 파일 선택 창을 써서 권한이 필요 없습니다
- [달력에 넣기]는 앱 안의 작은 플러그인 `HoaCalendar`(`HoaCalendarPlugin.java`·`HoaCalendarPlugin.swift`)가 휴대폰 달력의 추가 화면을 채워서 엽니다. 저장은 사용자가 누르므로 달력 접근을 요청하지 않습니다. iOS 16 이하는 접근 허용 없이 이 화면을 쓸 수 없어 `.ics` 파일을 공유 창으로 넘깁니다. 웹은 바로 내려받고, 카카오톡·인스타그램 같은 앱 안 브라우저에서만 공유 창을 먼저 씁니다
- `Info.plist` 의 달력·연락처 문구는 접근을 요청하려고 넣은 것이 아닙니다. iOS 16 이하에서도 도는 앱이 EventKitUI 를 쓰면 애플이 두 문구를 요구합니다([Accessing the event store](https://developer.apple.com/documentation/eventkit/accessing-the-event-store)). iOS 17 이상을 위한 `NSCalendarsWriteOnlyAccess…`·`NSCalendarsFullAccess…` 는 접근을 요청하지 않으므로 넣지 않습니다

### 달력에 넣기를 맥에서 처음 빌드할 때

이 기능의 iOS 코드는 아직 Xcode 로 빌드해 보지 않았습니다. 순서대로 확인해 주세요.

1. `npm ci && npm run sync:ios` 뒤 Xcode 에서 App 을 빌드합니다. `HoaCalendarPlugin.swift` 가 App 대상에 들어 있어야 합니다
2. 앱이 예전처럼 열리고 로그인됩니다(첫 화면이 `HoaViewController` 로 바뀌었습니다)
3. iOS 17 이상: 행사 → [달력에 넣기]. **허용을 묻는 창 없이** 일정 창이 뜨고 제목·장소·시각·설명이 채워져 있습니다
4. [취소]는 아무 안내가 없고, [추가]는 "달력에 넣었어요"가 나오며 달력 앱에 들어 있습니다. 두 번째에도 창이 다시 뜹니다
5. 시작 시각이 없는 행사와 여러 날 행사가 하루 종일로, 끝나는 날까지 들어갑니다
6. iOS 15·16 시뮬레이터: 앱이 꺼지지 않고 공유 창이 뜹니다. **그 공유 창에 달력(캘린더) 항목이 나오는지**, 고르면 일정이 들어가는지 적어 주세요. 안 나오면 이 길은 쓸모가 없으니 다른 방법을 정해야 합니다
- API 는 `../events/config.js` 의 `apiBase`(절대 주소)를 그대로 부릅니다. 백엔드가 앱 출처(`capacitor://localhost`, `https://localhost`)를 허용해야 앱에서 데이터가 보입니다
- 소셜 로그인은 시스템 브라우저로 열고 `com.hellofant.app://auth/callback` 으로 앱에 돌아옵니다(PKCE). 이 주소가 Supabase → Authentication → URL Configuration → Redirect URLs 에 있어야 합니다. 없으면 로그인 뒤 웹 사이트로 갑니다
- 돌아오는 주소는 `web/app-auth.js`, `AndroidManifest.xml`·`strings.xml`, `Info.plist` 에 같은 값으로 들어 있습니다. `npm test` 가 서로 맞는지 봅니다
- 서명 키(.jks·.p8 등)·`local.properties`·`google-services.json` 은 저장소에 넣지 않습니다(공개 저장소)
