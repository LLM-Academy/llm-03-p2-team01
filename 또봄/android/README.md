# 또봄 Android 앱

휴대전화가 센 걸음을 읽고 또봄을 Chrome 화면으로 여는 작은 앱이다. 화면은 모두 `../demo/`의 웹을 그대로 쓴다.

## 움직이는 방식

1. 처음 열면 걸음을 보여 드릴지 여쭙고 ‘신체 활동’ 권한을 받는다. 거절해도 또봄은 열린다.
2. Google Play 서비스의 [Recording API](https://developer.android.com/health-and-fitness/recording-api)로 걸음을 센다. 앱이 꺼져 있어도 세며 Google 계정은 필요 없다. 기록은 휴대전화에 10일까지 남는다.
3. 앱을 열 때 오늘과 어제 걸음을 읽어 `/steps.html#...`로 넘긴다. 내 소식에 가상 걸음 대신 나온다.
4. 내 소식의 `걸음 다시 보기`를 누르면 앱이 걸음을 다시 읽고 내 소식을 연다.

- 걸음은 주소의 `#` 뒤에 붙어 서버로 가지 않는다. 브라우저의 `localStorage`에만 둔다.
- 앱 안 화면(WebView)은 글을 소리로 읽는 기능(`speechSynthesis`)을 지원하지 않아 Chrome으로 연다.

## 빌드

JDK 17, Android SDK(API 36), Gradle 9.6이 필요하다.

- `gradle assembleDebug`: `app/build/outputs/apk/debug/app-debug.apk`가 생긴다.
- 다른 서버로 시험할 때는 `-PttobomUrl=https://주소`를 붙인다.
- 내 컴퓨터의 데모로 시험하려면 `-PttobomUrl=http://localhost:3000`으로 만들고, 휴대전화를 USB로 연결해 `adb reverse tcp:3000 tcp:3000`을 실행한다.

## 아직 안 되는 것

- 앱을 처음 켜기 전의 걸음은 읽을 수 없다. 첫날은 켠 뒤부터 센 걸음만 나온다.
- 자녀 안부 알림은 여전히 가상 걸음을 쓴다. 저녁 8시에 확인하려면 앱을 열지 않아도 걸음을 보내는 기능과 동의가 필요하다.
- 휴대전화를 두고 나가시면 걸음이 기록되지 않는다.
- 화면 위에 Chrome 주소 줄이 보인다. 없애려면 앱 서명 키를 정하고 웹에 `/.well-known/assetlinks.json`을 올려야 한다.
- iPhone 앱은 없다.
