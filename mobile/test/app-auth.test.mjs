// 앱 전용 로그인(web/app-auth.js) 갈래 확인. 실행: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const source = read('web/app-auth.js')
const CB = 'com.hellofant.app://auth/callback'
const flush = () => new Promise((r) => setImmediate(r))

function storage(init = {}) {
  const m = new Map(Object.entries(init))
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i], get length() { return m.size } }
}

// 앱 화면 하나. local 을 넘기면 앱이 꺼졌다 켜진 것처럼 저장값만 이어진다
function open({ platform = 'android', local = storage(), session = storage(), launchUrl, path = '/', exchangeError = null, openFails = false } = {}) {
  const [pathname, q] = path.split('?')
  const s = { local, session, toasts: [], opened: [], closed: 0, exchanged: [], oauth: [], replaced: [], on: {}, timers: new Map() }
  let timerId = 0
  const window = {
    localStorage: local, sessionStorage: session,
    location: { pathname, search: q ? '?' + q : '', replace: (u) => s.replaced.push(u) },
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

test('앱이 꺼졌다 돌아오면 이어 할 일을 되살리고 시작한 화면으로 간다', async () => {
  const a = open({ path: '/events/rp.html?p=1', session: storage({ hoa_rp_after: 'write', other: 'x' }) })
  await a.auth.login('kakao')
  const url = CB + '?code=cold', b = open({ local: a.local, launchUrl: url })
  await flush(); await flush()
  assert.deepEqual(b.exchanged, ['cold'])
  assert.equal(b.session.getItem('hoa_rp_after'), 'write')
  assert.equal(b.session.getItem('other'), null)
  assert.deepEqual(b.replaced, ['/events/rp.html?p=1'])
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
  const old = open({ local: storage({ hoa_app_login: JSON.stringify({ at: Date.now() - 16 * 60e3, from: '/' }) }) })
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
