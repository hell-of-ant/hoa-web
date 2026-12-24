/* 앱(iOS·안드로이드) 전용 소셜 로그인. copy-web.mjs 가 앱 묶음에만 넣는다 — 웹 사이트에는 없는 파일.
 *
 * 흐름(PKCE)
 *   1. 로그인 주소를 받아 시스템 브라우저(iOS SFSafariViewController · 안드로이드 Custom Tabs)로 연다
 *      — 구글은 앱 웹뷰 안 로그인을 막는다
 *   2. 로그인이 끝나면 REDIRECT 로 앱에 돌아온다(?code=… 또는 ?error=…)
 *   3. 앱에만 저장된 확인값(code verifier)과 code 를 함께 내고 세션을 받는다
 *      — 다른 앱이 돌아오는 주소를 가로채도 확인값이 없어 로그인할 수 없다
 *
 * REDIRECT 를 바꾸면 AndroidManifest.xml·strings.xml·Info.plist 와 Supabase 의 Redirect URLs 도 같이 바꾼다.
 */
(function (w) {
'use strict';
const REDIRECT = 'com.hellofant.app://auth/callback';
const PENDING_KEY = 'hoa_app_login';      // 진행 중인 로그인 — 앱이 꺼졌다 켜져도 남게 localStorage
const SEEN_KEY = 'hoa_app_login_seen';    // 이미 처리한 주소 — getLaunchUrl 은 화면을 새로 열 때마다 같은 주소를 또 준다
const MAX_AGE = 15 * 60 * 1000;
const CANCEL_WAIT = 1500;                 // 브라우저 닫힘 알림이 돌아온 주소보다 먼저 올 수 있어 잠깐 기다린다

const cap = w.Capacitor;
if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
const App = cap.Plugins && cap.Plugins.App, Browser = cap.Plugins && cap.Plugins.Browser;
if (!App || !Browser) return;

const read = (k) => { try { return JSON.parse(w.localStorage.getItem(k)); } catch (_) { return null; } };
const write = (k, v) => { try { v == null ? w.localStorage.removeItem(k) : w.localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

/* 정해진 스킴·경로가 아니면 null. 옛 웹뷰는 커스텀 스킴을 URL() 로 제대로 못 나눠서 문자열로 비교한다 */
function parseReturn(url) {
  if (typeof url !== 'string' || !url.startsWith(REDIRECT)) return null;
  const rest = url.slice(REDIRECT.length);
  if (rest && rest[0] !== '?' && rest[0] !== '#') return null;
  const cut = rest.indexOf('#');
  const q = new URLSearchParams(cut < 0 ? rest : rest.slice(0, cut)), h = new URLSearchParams(cut < 0 ? '' : rest.slice(cut + 1));
  const get = (k) => q.get(k) || h.get(k) || '';
  return { code: q.get('code') || '', error: get('error'), errorCode: get('error_code'), description: get('error_description') };
}

function errorText(r) {
  const s = [r.error, r.errorCode, r.description].join(' ');
  if (/signup|sign up|not allowed/i.test(s)) return '지금은 가입을 받을 수 없어요. 운영진에게 알려 주세요';
  if (/email/i.test(s)) return '로그인 설정(이메일) 문제로 로그인하지 못했어요. 운영진에게 알려 주세요';
  if (/access_denied|cancel/i.test(s)) return '로그인을 취소했어요';
  return '로그인에 실패했어요. 다시 시도해 주세요';
}

/* 앱이 꺼지면 sessionStorage(로그인 뒤 이어 할 일)가 사라져서 같이 적어 두고, 없는 것만 되살린다 */
function takeSession() {
  const o = {};
  try { for (let i = 0; i < w.sessionStorage.length; i++) { const k = w.sessionStorage.key(i); if (k.startsWith('hoa_')) o[k] = w.sessionStorage.getItem(k); } } catch (_) {}
  return o;
}
function putSession(o) {
  try { Object.keys(o || {}).forEach((k) => { if (w.sessionStorage.getItem(k) === null) w.sessionStorage.setItem(k, o[k]); }); } catch (_) {}
}

let sb = null, toast = () => {}, cancelTimer = 0;

/* 안드로이드: 로그인이 끝나지 않은 채 앱으로 돌아왔을 때 다시 할 길을 보여 준다.
 * 로그인 창(Custom Tab)에서 카카오톡으로 넘어가면 흰 화면으로 남거나, 앱 아이콘을 눌러 돌아올 때 창이 사라지는 일이
 * 있다(launchMode singleTask). 원인이 기기·브라우저마다 달라, 로그인 창 대신 인터넷 앱으로 여는 길을 함께 준다. */
const ANDROID = cap.getPlatform() === 'android', SHEET = 'appLoginScrim';
const HELP = {
  kakao: '흰 화면에서 멈췄다면 [인터넷 앱에서 로그인]을 눌러 주세요. 그래도 안 되면 노란 [카카오톡으로 로그인] 단추 대신, 그 아래 칸에 카카오계정과 비밀번호를 넣어 주세요.',
  other: '화면이 멈췄다면 [인터넷 앱에서 로그인]을 눌러 주세요.',
};
const sheet = () => w.document && w.document.getElementById(SHEET);
function hideSheet() { const el = sheet(); if (!el || el.hidden) return false; el.hidden = true; return true; }
function showSheet(provider) {
  let el = sheet();
  if (!el) {
    el = w.document.createElement('div'); el.id = SHEET; el.className = 'scrim';
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-app-login]'); if (!b) return;
      const what = b.dataset.appLogin, p = read(PENDING_KEY) || {};
      hideSheet(); if (what === 'close') return;
      putSession(p.session);
      start(p.provider || 'kakao', what === 'outside').then(({ error }) => { if (error) toast('로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요'); });
    });
    w.document.body.appendChild(el);
  }
  el.innerHTML = `<div class="sheet small done" role="dialog" aria-modal="true" aria-labelledby="appLoginTitle"><h2 id="appLoginTitle">로그인이 끝나지 않았어요</h2><p>${HELP[provider] || HELP.other}</p>
    <button class="pill solid kr" type="button" data-app-login="outside">인터넷 앱에서 로그인</button><button class="pill kr" type="button" data-app-login="again">처음 방법으로 다시 시도</button><button class="pill kr" type="button" data-app-login="close">닫기</button></div>`;
  el.hidden = false; el.querySelector('button').focus();
}
/* 제대로 끝났으면 돌아온 주소가 곧 와서 기록이 지워진다. 잠깐 기다려도 남아 있으면 끝나지 않은 것 */
function checkUnfinished() {
  clearTimeout(cancelTimer);
  cancelTimer = setTimeout(async () => {
    const p = read(PENDING_KEY); if (!p) return;
    if (!ANDROID || !w.document) { toast('로그인을 취소했어요'); return; }
    if (p.asked || !(Date.now() - p.at < MAX_AGE)) return;
    try { if ((await sb.auth.getSession()).data.session) return; } catch (_) {}   // 그 사이 이메일 등으로 로그인함
    const now = read(PENDING_KEY); if (!now || now.at !== p.at) return;
    write(PENDING_KEY, { ...p, asked: true });   // 기록은 남긴다 — 늦게라도 로그인을 마치고 돌아올 수 있다
    showSheet(p.provider);
  }, CANCEL_WAIT);
}

/* outside: 로그인 창 대신 휴대폰의 인터넷 앱(기본 브라우저)으로 연다. 앱 밖 주소라 Capacitor 가 넘겨준다. 돌아오는 길은 같다 */
async function start(provider, outside) {
  try {
    const options = { redirectTo: REDIRECT, skipBrowserRedirect: true };
    // 시스템 브라우저에 구글 로그인이 남아 있어, 로그아웃 뒤에도 다른 계정을 고를 수 있게 한다
    if (provider === 'google') options.queryParams = { prompt: 'select_account' };
    const { data, error } = await sb.auth.signInWithOAuth({ provider, options });
    if (error) return { error };
    clearTimeout(cancelTimer);
    write(PENDING_KEY, { at: Date.now(), provider, session: takeSession() });
    if (outside) w.open(data.url, '_blank'); else await Browser.open({ url: data.url });
    return { error: null };
  } catch (error) { write(PENDING_KEY, null); return { error }; }
}

async function handleReturn(url) {
  const r = parseReturn(url);
  if (!r) return;
  const seen = read(SEEN_KEY) || [], pending = read(PENDING_KEY);
  // 앱에서 시작한 로그인이 없거나 이미 처리한 주소면 무시(남이 만든 링크로 로그인되는 것도 막음)
  if (!pending || seen.includes(url)) return;
  write(PENDING_KEY, null);
  write(SEEN_KEY, [url, ...seen].slice(0, 5));
  clearTimeout(cancelTimer); hideSheet();
  // iOS 는 로그인 창이 저절로 닫히지 않는다. 안드로이드는 앱으로 돌아오며 닫히고, 여기서 또 부르면 빈 창이 남을 수 있다
  if (cap.getPlatform() === 'ios') { try { await Browser.close(); } catch (_) {} }
  if (r.error || r.errorCode || !r.code) { toast(errorText(r)); return; }
  if (!(Date.now() - pending.at < MAX_AGE)) { toast('로그인 시간이 지났어요. 다시 시도해 주세요'); return; }
  putSession(pending.session);
  let error;
  try { ({ error } = await sb.auth.exchangeCodeForSession(r.code)); } catch (e) { error = e; }
  // 성공하면 캘린더가 로그인 상태 변화를 스스로 반영한다
  if (error) toast('로그인에 실패했어요. 다시 시도해 주세요');
}

w.HOA_APP_AUTH = {
  redirect: REDIRECT,
  clientOptions: { auth: { flowType: 'pkce', detectSessionInUrl: false } },

  /* 화면이 열릴 때 한 번. 앱이 떠 있으면 appUrlOpen, 꺼져 있었으면 getLaunchUrl 로 주소가 온다 */
  init(opts) {
    if (!opts.sb) return;
    sb = opts.sb; toast = opts.toast || toast;
    App.addListener('appUrlOpen', (e) => { handleReturn(e && e.url); });
    Browser.addListener('browserFinished', () => {
      // 기록은 지우지 않는다 — 안드로이드는 창을 작게 접어도 이 알림이 와서, 이어서 로그인할 수 있다
      checkUnfinished();
    });
    if (ANDROID && w.document) {
      // 앱 아이콘으로 돌아오면 로그인 창이 닫혔다는 알림이 오지 않는다. 앱이 꺼졌다 켜진 때도 본다
      w.document.addEventListener('visibilitychange', () => { if (w.document.visibilityState === 'visible' && read(PENDING_KEY)) checkUnfinished(); });
      w.document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && hideSheet()) e.stopImmediatePropagation(); }, true);
      if (read(PENDING_KEY)) checkUnfinished();
    }
    Promise.resolve(App.getLaunchUrl()).then((r) => handleReturn(r && r.url)).catch(() => {});
  },

  /* signInWithOAuth 와 같은 모양({error})으로 돌려준다 */
  login: (provider) => start(provider, false),
};
})(window);
