/* 안드로이드 앱 전용 뒤로가기. copy-web.mjs 가 앱 묶음에만 넣는다 — 웹 사이트에는 없는 파일.
 *
 * @capacitor/app 은 뒤로가기를 가로채서, 받는 곳이 없고 돌아갈 화면도 없으면 아무 일도 하지 않는다.
 *   - 팝업이 떠 있으면 맨 위 팝업을 닫는다(app.js 의 Esc 처리와 같은 순서)
 *   - 팝업이 없으면(첫 화면) 앱을 끝낸다
 * 규칙·방침 페이지에는 넣지 않는다 — 거기서는 플러그인이 앞 화면으로 돌아간다.
 */
(function (w) {
'use strict';
const cap = w.Capacitor;
if (!cap || !cap.isNativePlatform || !cap.isNativePlatform() || cap.getPlatform() !== 'android') return;
const App = cap.Plugins && cap.Plugins.App;
if (!App) return;

App.addListener('backButton', () => {
  const d = w.document;
  if (!d.querySelector('.scrim:not([hidden])')) { App.exitApp(); return; }
  // 수정 요청 창은 Esc 처리에 없어서 닫기 단추를 누른다. 그 위에 규칙 동의 창이 떠 있으면 동의 창부터(Esc 가 닫는다)
  if (d.querySelector('#editReqScrim:not([hidden])') && !d.querySelector('#termsScrim:not([hidden])')) { d.getElementById('r-cancel').click(); return; }
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }));
});
})(window);
