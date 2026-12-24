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

let sb = null, toast = () => {}, cancelTimer = 0, busy = 0, queue = Promise.resolve();
const ANDROID = cap.getPlatform() === 'android';

/* 여러 번 시도했을 때(안드로이드) — 멈춘 줄 알았던 앞 시도가 뒤늦게 먼저 돌아올 수 있다.
 * 확인값은 supabase-js 가 시도(flowId)마다 따로 두므로, 여기에는 시도 번호만 적어 두고 돌아온 코드에 맞는 것을 찾아 쓴다.
 * 기록 = 마지막 시도 { at, provider, flowId, session, asked } + 앞 시도 older[] + 실패로 돌아온 수 failed
 * iOS 는 로그인 창을 닫으면 그 시도가 끝나므로 마지막 하나만 둔다 */
const MAX_TRIES = ANDROID ? 3 : 1, VIA_KEY = 'hoa_login_via';
const fresh = (t) => Date.now() - t.at < MAX_AGE;
const tries = (p) => (p ? [p, ...(p.older || [])].filter(fresh) : []);
/* supabase-js 는 교환이 실패해도 그 확인값을 지운다. 이름이 모두 이렇게 끝난다 */
const VERIFIER = /-code-verifier$/;
function verifiers() {
  const o = {};
  try { for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); if (VERIFIER.test(k)) o[k] = w.localStorage.getItem(k); } } catch (_) {}
  return o;
}
function dropVerifiers(match) { try { Object.keys(verifiers()).filter(match).forEach((k) => w.localStorage.removeItem(k)); } catch (_) {} }
function restoreVerifiers(o) { try { Object.keys(o).forEach((k) => { if (w.localStorage.getItem(k) === null) w.localStorage.setItem(k, o[k]); }); } catch (_) {} }
function forget() { clearTimeout(cancelTimer); write(PENDING_KEY, null); dropVerifiers(() => true); }
/* 새 시도를 맨 앞에 적고, 오래됐거나 넘치는 시도는 확인값까지 지운다 */
function remember(t) {
  const p = read(PENDING_KEY), before = tries(p), older = before.slice(0, MAX_TRIES - 1);
  const keep = [t, ...older].map((x) => x.flowId).filter(Boolean);
  dropVerifiers((k) => { const m = /-flow-(.+)-code-verifier$/.exec(k); return !!m && !keep.includes(m[1]); });
  write(PENDING_KEY, { ...t, older: older.map(({ at, provider, flowId }) => ({ at, provider, flowId })), failed: Math.max(0, ((p && p.failed) || 0) - (before.length - older.length)) });
}
/* 브라우저를 열지 못한 시도만 뺀다. 앞 시도는 아직 돌아올 수 있다 */
function unremember(before) { if (tries(before).length) write(PENDING_KEY, before); else write(PENDING_KEY, null); }

/* 안드로이드: 로그인이 끝나지 않은 채 앱으로 돌아왔을 때 다시 할 길을 보여 준다.
 * 로그인 창(Custom Tab)에서 카카오톡으로 넘어가면 흰 화면으로 남거나, 앱 아이콘을 눌러 돌아올 때 창이 사라지는 일이
 * 있다(launchMode singleTask). 원인이 기기·브라우저마다 달라, 로그인 창 대신 인터넷 앱으로 여는 길을 함께 준다. */
const SHEET = 'appLoginScrim';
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
    const p = read(PENDING_KEY); if (!p || busy) return;   // 확인값을 맞춰 보는 중이면 끝난 뒤에 정한다
    if (!ANDROID || !w.document) { toast('로그인을 취소했어요'); return; }
    if (p.asked || !fresh(p)) return;
    try { if ((await sb.auth.getSession()).data.session) return; } catch (_) {}   // 그 사이 이메일 등으로 로그인함
    const now = read(PENDING_KEY); if (!now || now.at !== p.at || busy) return;
    write(PENDING_KEY, { ...now, asked: true });   // 기록은 남긴다 — 늦게라도 로그인을 마치고 돌아올 수 있다
    showSheet(p.provider);
  }, CANCEL_WAIT);
}

/* outside: 로그인 창 대신 휴대폰의 인터넷 앱(기본 브라우저)으로 연다. 앱 밖 주소라 Capacitor 가 넘겨준다. 돌아오는 길은 같다 */
async function start(provider, outside) {
  let before;
  try {
    const options = { redirectTo: REDIRECT, skipBrowserRedirect: true };
    // 시스템 브라우저에 구글 로그인이 남아 있어, 로그아웃 뒤에도 다른 계정을 고를 수 있게 한다
    if (provider === 'google') options.queryParams = { prompt: 'select_account' };
    const { data, error } = await sb.auth.signInWithOAuth({ provider, options });
    if (error) return { error };
    clearTimeout(cancelTimer);
    before = read(PENDING_KEY);
    remember({ at: Date.now(), provider, flowId: data.flowId, session: takeSession() });
    if (outside) w.open(data.url, '_blank'); else await Browser.open({ url: data.url });
    return { error: null };
  } catch (error) { if (before !== undefined) unremember(before); return { error }; }
}

/* 돌아온 주소는 하나씩 차례로 다룬다. 먼저 온 것으로 로그인되면 나머지는 기록이 없어 무시된다 */
function handleReturn(url) {
  const r = parseReturn(url);
  if (!r) return queue;
  busy++;
  queue = queue.then(() => finish(url, r)).catch(() => {}).then(() => { busy--; });
  return queue;
}

async function finish(url, r) {
  const seen = read(SEEN_KEY) || [], pending = read(PENDING_KEY);
  // 앱에서 시작한 로그인이 없거나 이미 처리한 주소면 무시(남이 만든 링크로 로그인되는 것도 막음)
  if (!pending || seen.includes(url)) return;
  write(SEEN_KEY, [url, ...seen].slice(0, 5));
  clearTimeout(cancelTimer); hideSheet();
  // iOS 는 로그인 창이 저절로 닫히지 않는다. 안드로이드는 앱으로 돌아오며 닫히고, 여기서 또 부르면 빈 창이 남을 수 있다
  if (cap.getPlatform() === 'ios') { try { await Browser.close(); } catch (_) {} }
  // 그 사이 다른 방법으로 로그인했으면 계정을 바꾸지 않는다
  try { if ((await sb.auth.getSession()).data.session) { forget(); return; } } catch (_) {}
  let why = '로그인에 실패했어요. 다시 시도해 주세요';
  if (r.error || r.errorCode || !r.code) why = errorText(r);
  else if (!tries(pending).length) why = '로그인 시간이 지났어요. 다시 시도해 주세요';
  else if (await exchange(r.code, pending)) { forget(); return; }   // 캘린더가 로그인 상태 변화를 스스로 반영한다
  // 어느 시도가 실패했는지는 알 수 없어 수만 센다. 아직 돌아올 시도가 있으면 조용히 기다리고, 소식이 없으면 다시 할 길을 보여 준다
  const p = read(PENDING_KEY); if (!p) return;
  const failed = (p.failed || 0) + 1;
  if (failed >= tries(p).length) { forget(); toast(why); return; }
  write(PENDING_KEY, { ...p, failed, asked: false });
  checkUnfinished();
}

/* 돌아온 코드가 어느 시도의 것인지는 주소에 없다. 최근 것부터 확인값을 맞춰 본다 — 서버는 확인값이 틀리면(400) 코드를 남겨 둔다 */
async function exchange(code, pending) {
  const saved = verifiers();
  putSession(pending.session);
  for (const t of tries(pending)) {
    setVia(t.provider);
    let error;
    try { ({ error } = await sb.auth.exchangeCodeForSession(code, t.flowId ? { flowId: t.flowId } : undefined)); } catch (e) { error = e; }
    if (!error) return true;
    if (error.status !== 400) break;   // 끊김·죽은 코드 — 다른 확인값으로 해도 같다
  }
  if (read(PENDING_KEY)) restoreVerifiers(saved);   // 그 사이 로그인·로그아웃했으면 되살리지 않는다
  setVia(pending.provider);
  return false;
}
/* 캘린더는 Apple 로 시작한 로그인인지를 이 값으로 안다. 앞 시도로 로그인될 때도 맞게 둔다 */
function setVia(provider) {
  if (!provider) return;
  try { provider === 'apple' ? w.sessionStorage.setItem(VIA_KEY, provider) : w.sessionStorage.removeItem(VIA_KEY); } catch (_) {}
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
    // 로그인하거나 로그아웃·탈퇴하면 남은 시도는 모두 버린다
    sb.auth.onAuthStateChange((evt, session) => { if (evt === 'SIGNED_OUT' || session) { forget(); hideSheet(); } });
    Promise.resolve(App.getLaunchUrl()).then((r) => handleReturn(r && r.url)).catch(() => {})
      .then(() => { const p = read(PENDING_KEY); if (p && !tries(p).length) forget(); });   // 15분 지난 기록 정리
  },

  /* signInWithOAuth 와 같은 모양({error})으로 돌려준다 */
  login: (provider) => start(provider, false),
};
})(window);
