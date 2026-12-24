// 앱 전용 로그인(web/app-auth.js) 갈래 확인. 실행: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import vm from 'node:vm'
import { createClient } from '@supabase/supabase-js'

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const source = read('web/app-auth.js')
const CB = 'com.hellofant.app://auth/callback'
const flush = () => new Promise((r) => setImmediate(r))

function storage(init = {}) {
  const m = new Map(Object.entries(init))
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i], get length() { return m.size } }
}

// 앱 화면 하나. local 을 넘기면 앱이 꺼졌다 켜진 것처럼 저장값만 이어진다
function open({ platform = 'android', local = storage(), session = storage(), launchUrl, exchangeError = null, openFails = false, document, signedIn = false } = {}) {
  const s = { local, session, toasts: [], opened: [], outside: [], closed: 0, exchanged: [], oauth: [], on: {}, timers: new Map() }
  let timerId = 0
  const window = {
    localStorage: local, sessionStorage: session, document, open: (u) => { s.outside.push(u) },
    Capacitor: {
      isNativePlatform: () => platform !== 'web', getPlatform: () => platform,
      Plugins: {
        App: { addListener: (n, f) => { s.on[n] = f }, getLaunchUrl: async () => (launchUrl ? { url: launchUrl } : undefined) },
        Browser: { addListener: (n, f) => { s.on[n] = f }, open: async (o) => { if (openFails) throw new Error('no browser'); s.opened.push(o.url) }, close: async () => { s.closed++ } },
      },
    },
  }
  vm.runInNewContext(source, { window, URLSearchParams, Date, setTimeout: (f) => { s.timers.set(++timerId, f); return timerId }, clearTimeout: (id) => s.timers.delete(id) })
  s.runTimers = () => { const fs = [...s.timers.values()]; s.timers.clear(); fs.forEach((f) => f()) }
  s.auth = window.HOA_APP_AUTH
  const sb = { auth: {
    onAuthStateChange: () => {},
    getSession: async () => ({ data: { session: signedIn ? {} : null } }),
    signInWithOAuth: async (o) => { s.oauth.push(o); return { data: { url: 'https://auth.example/authorize' }, error: null } },
    exchangeCodeForSession: async (c) => { s.exchanged.push(c); return { error: exchangeError } },
  } }
  if (s.auth) s.auth.init({ sb, toast: (m) => s.toasts.push(m) })
  return s
}

test('웹에서는 아무것도 만들지 않는다', () => assert.equal(open({ platform: 'web' }).auth, undefined))

test('로그인 → 앱으로 돌아옴(앱이 떠 있음)', async () => {
  const s = open()
  assert.equal((await s.auth.login('google')).error, null)
  assert.equal(s.oauth[0].options.redirectTo, CB)
  assert.equal(s.oauth[0].options.skipBrowserRedirect, true)
  assert.deepEqual(s.opened, ['https://auth.example/authorize'])
  s.on.browserFinished()                       // 안드로이드: 닫힘 알림이 먼저 올 수 있다
  s.on.appUrlOpen({ url: CB + '?code=abc' }); await flush()
  s.runTimers()
  assert.deepEqual(s.exchanged, ['abc'])
  assert.deepEqual(s.toasts, [])
  assert.equal(s.closed, 0)
})

test('iOS 는 로그인 창을 닫고, 같은 주소가 두 번 와도 한 번만 처리한다', async () => {
  const url = CB + '?code=abc', s = open({ platform: 'ios' })
  await s.auth.login('apple')
  s.on.appUrlOpen({ url }); s.on.appUrlOpen({ url }); await flush()
  assert.equal(s.closed, 1)
  assert.deepEqual(s.exchanged, ['abc'])
})

test('앱이 꺼졌다 돌아오면 이어 할 일을 되살린다', async () => {
  const a = open({ session: storage({ hoa_after_login: 'report:1', other: 'x' }) })
  await a.auth.login('kakao')
  const url = CB + '?code=cold', b = open({ local: a.local, launchUrl: url })
  await flush(); await flush()
  assert.deepEqual(b.exchanged, ['cold'])
  assert.equal(b.session.getItem('hoa_after_login'), 'report:1')
  assert.equal(b.session.getItem('other'), null)
  // 화면을 새로 열면 같은 시작 주소가 또 온다. 새 로그인이 진행 중이어도 옛 주소는 무시
  await b.auth.login('kakao')
  const c = open({ local: a.local, launchUrl: url }); await flush(); await flush()
  assert.deepEqual(c.exchanged, []); assert.deepEqual(c.toasts, [])
})

test('사용자가 창을 닫으면 취소로 알린다', async () => {
  const s = open(); await s.auth.login('kakao')
  s.on.browserFinished(); s.runTimers()
  assert.deepEqual(s.toasts, ['로그인을 취소했어요'])
})

test('오류로 돌아온 경우', async () => {
  for (const [q, want] of [
    ['?error=access_denied&error_description=user+denied', /취소/],
    ['?error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed', /가입을 받을 수 없/],
    ['#error=server_error&error_description=Error+getting+user+email', /이메일/],
    ['?error=server_error', /실패/], ['', /실패/],
  ]) {
    const s = open(); await s.auth.login('kakao')
    s.on.appUrlOpen({ url: CB + q }); await flush()
    assert.equal(s.toasts.length, 1, q); assert.match(s.toasts[0], want)
    assert.deepEqual(s.exchanged, [])
  }
})

test('코드 교환 실패·오래된 로그인·브라우저 열기 실패', async () => {
  const s = open({ exchangeError: new Error('x') }); await s.auth.login('kakao')
  s.on.appUrlOpen({ url: CB + '?code=a' }); await flush()
  assert.match(s.toasts[0], /실패/)
  const old = open({ local: storage({ hoa_app_login: JSON.stringify({ at: Date.now() - 16 * 60e3 }) }) })
  old.on.appUrlOpen({ url: CB + '?code=a' }); await flush()
  assert.deepEqual(old.exchanged, []); assert.match(old.toasts[0], /시간이 지났/)
  const f = open({ openFails: true })
  assert.ok((await f.auth.login('kakao')).error)
  assert.equal(f.local.getItem('hoa_app_login'), null)
})

test('다른 스킴·경로, 시작하지 않은 로그인은 무시', async () => {
  const s = open()
  s.on.appUrlOpen({ url: CB + '?code=evil' }); await flush()
  await s.auth.login('kakao')
  for (const url of ['https://hell-of-ant.com/?code=a', 'com.hellofant.app://auth/callback2?code=a', 'com.hellofant.app://auth/callback/x?code=a', 'com.hellofant.app://other?code=a', 'com.hellofant.app.evil://auth/callback?code=a', undefined]) s.on.appUrlOpen({ url })
  await flush()
  assert.deepEqual(s.exchanged, []); assert.deepEqual(s.toasts, [])
})

test('돌아오는 주소가 안드로이드·iOS 설정과 같다', () => {
  const [, scheme, host, path] = open().auth.redirect.match(/^([^:]+):\/\/([^/]+)(\/.*)$/)
  const manifest = read('android/app/src/main/AndroidManifest.xml')
  assert.ok(read('android/app/src/main/res/values/strings.xml').includes(`name="custom_url_scheme">${scheme}<`))
  assert.ok(manifest.includes(`android:host="${host}"`) && manifest.includes(`android:path="${path}"`))
  assert.match(read('ios/App/App/Info.plist'), new RegExp(`CFBundleURLSchemes</key>\\s*<array>\\s*<string>${scheme.replaceAll('.', '\\.')}</string>`))
})

/* ---------- 안드로이드: 로그인이 끝나지 않은 채 돌아왔을 때 ---------- */
// 창 하나만 흉내 낸 화면. press 는 창 안의 단추, key 는 Esc(뒤로가기도 app-back.js 가 Esc 로 바꿔 보낸다)
function page() {
  const d = { on: {}, sheet: null, visibilityState: 'visible', getElementById: (id) => (d.sheet?.id === id ? d.sheet : null),
    addEventListener: (n, f) => { d.on[n] = f }, body: { appendChild: (e) => { d.sheet = e } },
    createElement: () => ({ hidden: false, on: {}, setAttribute() {}, addEventListener(n, f) { this.on[n] = f }, querySelector: () => ({ focus() {} }) }) }
  d.press = (what) => d.sheet.on.click({ target: { closest: () => ({ dataset: { appLogin: what } }) } })
  d.key = () => { let stopped = false; d.on.keydown({ key: 'Escape', stopImmediatePropagation: () => { stopped = true } }); return stopped }
  d.shown = () => !!d.sheet && !d.sheet.hidden
  return d
}
const tick = async (s) => { s.runTimers(); await flush(); await flush() }

test('안드로이드: 창을 닫거나 앱 아이콘으로 돌아와 끝나지 않았으면 다시 할 길을 보여 준다', async () => {
  for (const back of [(s) => s.on.browserFinished(), (s, d) => d.on.visibilitychange()]) {
    const d = page(), s = open({ document: d }); await s.auth.login('kakao'); back(s, d); await tick(s)
    assert.ok(d.shown()); assert.deepEqual(s.toasts, []); assert.match(d.sheet.innerHTML, /카카오계정과 비밀번호/)
    assert.ok(d.key()); assert.ok(!d.shown()); assert.ok(!d.key())   // 창이 없으면 Esc 를 가로채지 않는다
    d.on.visibilitychange(); await tick(s); assert.ok(!d.shown())     // 한 번 시작한 로그인에 한 번만
  }
})
test('안드로이드: 인터넷 앱으로 다시 열어 로그인을 마친다', async () => {
  const d = page(), s = open({ document: d, session: storage({ hoa_after_login: 'edit:1' }) }); await s.auth.login('kakao')
  s.on.browserFinished(); await tick(s); d.press('outside'); await flush(); await flush()
  assert.ok(!d.shown()); assert.deepEqual(s.outside, ['https://auth.example/authorize']); assert.equal(s.opened.length, 1); assert.equal(s.oauth[1].provider, 'kakao')
  d.on.visibilitychange(); await tick(s); assert.ok(d.shown())        // 이번에도 못 마치고 돌아옴
  s.on.appUrlOpen({ url: CB + '?code=ok' }); await flush()           // 늦게 끝나면 안내를 거둔다
  assert.ok(!d.shown()); assert.deepEqual(s.exchanged, ['ok']); assert.deepEqual(s.toasts, [])
})
test('안드로이드: 다시 시도는 처음 방법으로, 앱이 꺼졌다 켜져도 이어 할 일을 잃지 않는다', async () => {
  const a = open({ document: page(), session: storage({ hoa_after_login: 'edit:1' }) }); await a.auth.login('kakao')
  const d = page(), b = open({ document: d, local: a.local }); await tick(b); assert.ok(d.shown())
  d.press('again'); await flush(); await flush(); assert.equal(b.opened.length, 1); assert.deepEqual(b.outside, [])
  assert.equal(b.session.getItem('hoa_after_login'), 'edit:1')
})
test('안드로이드: 제대로 돌아왔거나, 이미 로그인했거나, 오래된 일이면 안내하지 않는다', async () => {
  let d = page(), s = open({ document: d }); await s.auth.login('kakao')
  s.on.browserFinished(); d.on.visibilitychange(); s.on.appUrlOpen({ url: CB + '?code=a' }); await tick(s); assert.ok(!d.shown())
  d = page(); s = open({ document: d, signedIn: true }); await s.auth.login('kakao'); s.on.browserFinished(); await tick(s); assert.ok(!d.shown())
  d = page(); s = open({ document: d, local: storage({ hoa_app_login: JSON.stringify({ at: Date.now() - 16 * 60e3 }) }) }); await tick(s); assert.ok(!d.shown())
  d = page(); s = open({ document: d }); await tick(s); assert.ok(!d.shown())
})
test('iOS 는 예전 그대로 취소를 알리기만 한다', async () => {
  const d = page(), s = open({ platform: 'ios', document: d }); await s.auth.login('kakao'); s.on.browserFinished(); await tick(s)
  assert.deepEqual(s.toasts, ['로그인을 취소했어요']); assert.equal(d.sheet, null); assert.deepEqual(d.on, {})
})

/* ---------- 여러 번 시도했을 때 ---------- */
// 앱과 같은 판의 supabase-js 를 그대로 쓰고, 가짜 서버가 진짜처럼 확인값(verifier)을 대조한다.
// 서버는 확인값이 틀리면 코드를 남겨 두고(bad_code_verifier), 맞으면 한 번만 쓰게 한다
const REF = 'https://demo.supabase.co', VERIFIER = /-code-verifier$/
const keys = (st) => Array.from({ length: st.length }, (_, i) => st.key(i))
function real({ platform = 'android', local = storage(), session = storage(), launchUrl, codes = {} } = {}) {
  const d = page(), s = { d, local, session, codes, toasts: [], urls: [], on: {}, timers: new Map(), tokenCalls: 0, events: [] }
  let id = 0
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'x-supabase-api-version': '2024-01-01' } })
  const fetch = async (input, init) => {
    const u = new URL(typeof input === 'string' ? input : input.url)
    if (u.pathname.endsWith('/logout')) return new Response(null, { status: 204 })
    s.tokenCalls++; if (s.hold) await s.hold
    const b = JSON.parse(init.body), c = codes[b.auth_code]
    if (s.offline) throw new TypeError('fetch failed')
    if (!c) return json(404, { code: 'flow_state_not_found', message: 'x' })
    if (createHash('sha256').update(b.code_verifier).digest('base64url') !== c.challenge) return json(400, { code: 'bad_code_verifier', message: 'x' })
    delete codes[b.auth_code]
    return json(200, { access_token: 'h.' + Buffer.from(JSON.stringify({ sub: c.user, exp: 9e9 })).toString('base64url') + '.s', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user: { id: c.user, aud: 'authenticated' } })
  }
  s.sb = createClient(REF, 'anon', { global: { fetch }, auth: { flowType: 'pkce', detectSessionInUrl: false, autoRefreshToken: false, storage: local, storageKey: 'sb-demo-auth-token' } })
  const window = { localStorage: local, sessionStorage: session, document: d, open: (u) => { s.urls.push(u) }, Capacitor: { isNativePlatform: () => true, getPlatform: () => platform, Plugins: {
    App: { addListener: (n, f) => { s.on[n] = f }, getLaunchUrl: async () => (launchUrl ? { url: launchUrl } : undefined) },
    Browser: { addListener: (n, f) => { s.on[n] = f }, open: async (o) => { s.urls.push(o.url) }, close: async () => {} } } } }
  vm.runInNewContext(source, { window, URLSearchParams, Date, setTimeout: (f) => { s.timers.set(++id, f); return id }, clearTimeout: (x) => s.timers.delete(x) })
  s.sb.auth.onAuthStateChange((e, x) => { if (e === 'SIGNED_IN') s.events.push([x.user.id, session.getItem('hoa_login_via')]) })
  window.HOA_APP_AUTH.init({ sb: s.sb, toast: (m) => s.toasts.push(m) })
  // 로그인을 시작하고, 그 시도로 카카오가 돌려줄 주소를 만든다
  s.try = async (code, provider = 'kakao') => {
    provider === 'apple' ? session.setItem('hoa_login_via', 'apple') : session.removeItem('hoa_login_via')
    assert.equal((await window.HOA_APP_AUTH.login(provider)).error, null); const u = new URL(s.urls.at(-1))
    assert.equal(u.searchParams.get('redirect_to'), CB)              // 돌아오는 주소에 아무것도 덧붙이지 않는다
    codes[code] = { challenge: u.searchParams.get('code_challenge'), user: code }; return `${CB}?code=${code}`
  }
  s.settle = async () => { for (let i = 0; i < 20; i++) await flush() }
  s.back = async (url) => { s.on.appUrlOpen({ url }); await s.settle() }
  s.wait = async () => { const f = [...s.timers.values()]; s.timers.clear(); f.forEach((x) => x()); await s.settle() }
  s.who = async () => (await s.sb.auth.getSession()).data.session?.user.id
  s.left = () => keys(local).filter((k) => VERIFIER.test(k) || k === 'hoa_app_login')
  return s
}

test('여러 번 시도: 어느 것이 먼저 돌아와도 로그인된다', async () => {
  for (const first of [0, 1, 2]) {
    const s = real(), urls = [await s.try('a'), await s.try('b'), await s.try('c')]
    await s.back(urls[first]); assert.equal(await s.who(), 'abc'[first]); assert.deepEqual(s.toasts, []); assert.deepEqual(s.left(), [])
    for (const u of urls) await s.back(u)                             // 늦게 온 나머지는 계정을 바꾸지도, 알리지도 않는다
    await s.wait(); assert.equal(await s.who(), 'abc'[first]); assert.equal(s.events.length, 1); assert.deepEqual(s.toasts, []); assert.ok(!s.d.shown())
  }
})
test('여러 번 시도: 앞 시도가 실패해도 뒤 시도는 살아 있고, 그동안 조용하다', async () => {
  for (const [name, prep] of [['취소', (s) => CB + '?error=access_denied'], ['죽은 코드', (s, u) => { delete s.codes.a; return u }], ['모르는 코드', () => CB + '?code=zzz'], ['끊김', (s, u) => { s.offline = true; return u }]]) {
    const s = real(), a = await s.try('a'), b = await s.try('b')
    await s.back(prep(s, a)); s.offline = false; assert.deepEqual(s.toasts, [], name); assert.equal(await s.who(), undefined)
    await s.back(b); assert.equal(await s.who(), 'b', name); await s.wait(); assert.deepEqual(s.toasts, []); assert.ok(!s.d.shown()); assert.deepEqual(s.left(), [])
  }
})
test('여러 번 시도: 앞 시도가 실패한 뒤 소식이 없으면 다시 할 길을, 모두 실패하면 실패를 알린다', async () => {
  const s = real(); await s.try('a'); await s.try('b')
  await s.back(CB + '?error=server_error&n=1'); assert.ok(!s.d.shown()); await s.wait(); assert.ok(s.d.shown()); assert.deepEqual(s.toasts, [])
  await s.back(CB + '?error=server_error&n=2'); assert.equal(s.toasts.length, 1); assert.match(s.toasts[0], /실패/); assert.ok(!s.d.shown()); assert.deepEqual(s.left(), [])
})
test('여러 번 시도: 두 주소가 거의 함께 오거나 교환이 느려도 한 번만 로그인하고 안내가 끼어들지 않는다', async () => {
  const s = real(), a = await s.try('a'), b = await s.try('b'); let go; s.hold = new Promise((r) => { go = r })
  s.on.appUrlOpen({ url: a }); s.on.appUrlOpen({ url: b }); await s.settle(); s.on.browserFinished(); s.d.on.visibilitychange(); await s.wait(); assert.ok(!s.d.shown())
  go(); await s.settle(); assert.equal(await s.who(), 'a'); assert.equal(s.events.length, 1); await s.wait(); assert.ok(!s.d.shown()); assert.deepEqual(s.toasts, [])
})
test('여러 번 시도: 앱이 꺼졌다 켜져도 앞 시도로 로그인된다', async () => {
  const a = real(), url = await a.try('a'); await a.try('b')
  const b = real({ local: a.local, codes: a.codes, launchUrl: url }); await b.settle(); assert.equal(await b.who(), 'a'); assert.deepEqual(b.toasts, [])
})
test('여러 번 시도: 돌아온 시도가 Apple 일 때만 Apple 로 시작했다고 적는다', async () => {
  for (const [first, second, ret, via] of [['apple', 'kakao', 0, 'apple'], ['kakao', 'apple', 0, null], ['apple', 'kakao', 1, null]]) {
    const s = real(), u = [await s.try('a', first), await s.try('b', second)]; await s.back(u[ret]); assert.deepEqual(s.events, [['ab'[ret], via]])
  }
})
test('시도 기록은 최근 3개·15분까지만, 확인값은 기록에 적지 않는다', async () => {
  const s = real(), u = []; for (const c of 'abcd') u.push(await s.try(c))
  assert.equal(s.left().filter((k) => /-flow-/.test(k)).length, 3)
  const rec = s.local.getItem('hoa_app_login'); for (const k of s.left().filter((x) => /-flow-|token-code/.test(x))) assert.ok(!rec.includes(JSON.parse(s.local.getItem(k))))
  await s.back(u[0]); assert.equal(await s.who(), undefined); await s.back(u[3]); assert.equal(await s.who(), 'd')
  const o = real(), old = await o.try('a'), p = JSON.parse(o.local.getItem('hoa_app_login')); o.local.setItem('hoa_app_login', JSON.stringify({ ...p, at: Date.now() - 16 * 60e3 }))
  const n = real({ local: o.local, codes: o.codes }); await n.settle(); assert.deepEqual(n.left(), []); await n.back(old); assert.equal(n.tokenCalls, 0); assert.equal(await n.who(), undefined)
})
test('이메일로 로그인하거나 로그아웃하면 남은 시도를 모두 지운다', async () => {
  const s = real(), a = await s.try('a'); await s.try('b'); s.codes.mail = s.codes.b
  await s.sb.auth.exchangeCodeForSession('mail'); await s.settle(); assert.equal(await s.who(), 'b'); assert.deepEqual(s.left(), []); await s.back(a); assert.equal(await s.who(), 'b')
  await s.try('c'); await s.sb.auth.signOut(); await s.settle(); assert.deepEqual(s.left(), []); await s.back(a); assert.equal(await s.who(), undefined); assert.deepEqual(s.toasts, [])
})
test('iOS 는 마지막 시도 하나만 기억하고, 취소를 예전처럼 알린다', async () => {
  const s = real({ platform: 'ios' }); await s.try('a'); await s.try('b')
  await s.back(CB + '?error=access_denied'); assert.deepEqual(s.toasts, ['로그인을 취소했어요']); assert.deepEqual(s.left(), [])
})
