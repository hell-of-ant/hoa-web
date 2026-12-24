// 캘린더 화면(events/app.js) 회귀 확인 — 로그인 알림·끊긴 네트워크. 앱과 웹이 같은 파일을 쓴다. 실행: npm test
// 브라우저 없이 돌리려고 화면 요소는 값만 담는 흉내로 바꾼다(모양은 보지 않는다).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const html = read('../events/index.html'), source = read('../events/app.js')
const wait = (ms = 15) => new Promise((r) => setTimeout(r, ms))

class El {
  constructor(id = '') {
    this.id = id; this.hidden = new RegExp(`id="${id}"[^>]*\\shidden`).test(html)
    this.value = ''; this.innerHTML = ''; this.textContent = ''; this.checked = false; this.disabled = false; this.dataset = {}; this.on = {}; this.style = { setProperty() {} }
    const c = this.classes = new Set(); this.classList = { add: (x) => c.add(x), remove: (x) => c.delete(x), toggle: (x, v) => (v ?? !c.has(x) ? c.add(x) : c.delete(x)), contains: (x) => c.has(x) }
  }
  addEventListener(n, f) { (this.on[n] ??= []).push(f) }
  fire(n, e = {}) { return Promise.all((this.on[n] ?? []).map((f) => f({ target: this, preventDefault() {}, stopPropagation() {}, ...e }))) }
  querySelector() { return new El() }
  querySelectorAll() { return [] }
  closest() { return null }
  setAttribute(k, v) { this[k] = v }
  removeAttribute() {} focus() {} scrollIntoView() {} select() {}
}

const SCRIMS = [...html.matchAll(/class="scrim" id="(\w+)"/g)].map((m) => m[1])
const EVENT = { id: 'e1', status: 'approved', title: '예시 행사', start_date: '2999-01-01', genres: [] }
const member = (nickname) => ({ nickname, status: 'member', genres: [], instagram: null, avatar_url: null })
const user = (id, name = id) => ({ id, app_metadata: { provider: 'kakao' }, user_metadata: { name }, identities: [] })

// answer: { 'GET /me': (누구) => [상태, 본문] 또는 Promise }. 없으면 기본 답
async function open(answer = {}) {
  const els = new Map(), $ = (id) => { if (!els.has(id)) els.set(id, new El(id)); return els.get(id) }
  const doc = new El(), win = new El(), s = { $, calls: [], doc, win, session: null }
  Object.assign(doc, { getElementById: $, createElement: () => new El(), body: new El(), head: new El(), hidden: false,
    querySelector: (q) => (q.startsWith('.scrim:not([hidden])') ? SCRIMS.map($).find((e) => !e.hidden && !q.includes(`:not(#${e.id})`)) ?? null : new El()) })
  const base = { 'GET /events': () => [200, [EVENT]], 'GET /events/counts': () => [200, []], 'GET /attendance': () => [200, []], 'GET /me/edit-requests': () => [200, []], 'GET /me': (id) => [200, { id, is_admin: false, member: member(id), terms_ok: true }] }
  s.answer = { ...base, ...answer }
  const fetch = async (url, o) => {
    const key = `${o.method} ${url.replace('https://api.example', '')}`, id = o.headers.Authorization?.slice(7); s.calls.push({ key, body: o.body && JSON.parse(o.body) })
    const r = await (s.answer[key] ?? (() => [200, {}]))(id); if (!r) throw new Error('network')
    return { ok: r[0] < 300, status: r[0], text: async () => JSON.stringify(r[1]) }
  }
  let notify
  const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) } }
  const auth = { getSession: async () => ({ data: { session: s.session } }), onAuthStateChange: (f) => { notify = f }, signOut: async () => s.login(null) }
  const window = Object.assign(win, { HOA_CONFIG: { apiBase: 'https://api.example', supabaseUrl: 'x', supabaseAnonKey: 'x', termsVersion: 'v' }, supabase: { createClient: () => ({ auth }) } })
  const location = { origin: 'https://site.example', pathname: '/events/', search: '', hash: '', protocol: 'https:', href: 'https://site.example/events/' }
  vm.runInNewContext(source, { window, document: doc, location, history: { replaceState() {} }, navigator: {}, localStorage: store(), sessionStorage: (s.store = store()), fetch, URLSearchParams, URL, HTMLImageElement: class {}, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: (f) => f(), scrollY: 0, innerHeight: 800, matchMedia: () => ({ matches: true }), addEventListener: (n, f) => win.addEventListener(n, f) })
  // 로그인 알림 한 번. 화면으로 돌아올 때도 같은 알림이 온다
  s.login = async (u, ms) => { s.session = u && { user: u, access_token: u.id }; notify('SIGNED_IN', s.session); await wait(ms) }
  s.shown = (id) => !$(id).hidden
  s.detail = (id) => $('detailScrim').fire('click', { target: { closest: (q) => (q === 'button' ? { id, dataset: {} } : null) } })
  s.openEvent = () => doc.fire('click', { target: { id: '', closest: (q) => (q === '[data-open]' ? { dataset: { open: 'e1' } } : null) } })
  await wait()
  return s
}
const newcomer = { 'GET /me': (id) => [200, { id, is_admin: false, member: null, terms_ok: false }] }

test('화면으로 돌아와도 쓰던 가입 창이 비워지지 않는다', async () => {
  const s = await open(newcomer); await s.login(user('a', '손님')); assert.ok(s.shown('joinScrim')); assert.equal(s.$('j-nick').value, '손님')
  s.$('j-nick').value = '쓰던 이름'; s.$('j-age').checked = true; await s.login(user('a', '손님'))
  assert.equal(s.$('j-nick').value, '쓰던 이름'); assert.equal(s.$('j-age').checked, true)
})
test('가입을 미루면 돌아올 때 가입 창이 또 뜨지 않고, 다시 로그인하면 뜬다', async () => {
  const s = await open(newcomer); await s.login(user('a')); s.$('joinLater').onclick(); await s.login(user('a')); assert.ok(!s.shown('joinScrim'))
  s.$('meBtn').onclick(); assert.ok(s.shown('joinScrim'))
  s.$('joinLater').onclick(); await s.login(null); await s.login(user('a')); assert.ok(s.shown('joinScrim'))
})
test('내 정보를 못 받으면 회원에게 가입 창을 띄우지 않는다', async () => {
  const s = await open({ 'GET /me': () => [502, { error: 'upstream' }] }); await s.login(user('a')); assert.ok(!s.shown('joinScrim'))
  await s.$('meBtn').onclick(); await wait(); assert.ok(!s.shown('joinScrim')); assert.match(s.$('toast').textContent, /내 정보를 불러오지 못했/)
  s.answer['GET /me'] = (id) => [200, { id, member: member('개미'), terms_ok: true }]; s.$('meBtn').onclick(); await wait(); assert.ok(s.shown('meScrim')); assert.match(s.$('meBody').innerHTML, /개미/)
  s.answer['GET /me'] = () => [502, {}]; await s.login(user('a')); assert.ok(!s.shown('joinScrim')); assert.ok(s.shown('meScrim'))
})
test('늦게 온 앞 사람 정보가 다음 사람에게 섞이지 않고, 로그아웃하면 지워진다', async () => {
  const s = await open(); await s.login(user('a', '앞사람')); let late; s.answer['GET /me'] = (id) => (id === 'a' ? new Promise((r) => { late = () => r([200, { id, member: member('앞사람') }]) }) : [200, { id, member: member('뒷사람') }])
  await s.login(user('a', '앞사람')); s.$('meBtn').onclick(); assert.match(s.$('meBody').innerHTML, /a/)
  await s.login(null); assert.ok(!s.shown('meScrim')); assert.equal(s.$('meBody').innerHTML, '')
  await s.login(user('b')); late(); await wait(); s.$('meBtn').onclick(); assert.match(s.$('meBody').innerHTML, /뒷사람/); assert.doesNotMatch(s.$('meBody').innerHTML, /앞사람/)
})
test('갈래요 명단을 한 번 못 받아도 내 갈래요가 남는다', async () => {
  const s = await open({ 'GET /events/counts': () => [200, [{ event_id: 'e1', n: 1 }]], 'GET /attendance': (id) => [200, [{ event_id: 'e1', user_id: id, created_at: '', members: member('a') }]] })
  await s.login(user('a')); assert.match(s.$('grid').innerHTML, /나도 가요/); s.answer['GET /attendance'] = () => [502, {}]; await s.login(user('a')); assert.match(s.$('grid').innerHTML, /나도 가요/)
})
test('갈래요가 401 이면 다시 로그인하라고 알리고 되돌린다', async () => {
  const s = await open({ 'PUT /events/e1/attend': () => [401, { error: 'invalid_token' }] }); await s.login(user('a')); await s.openEvent(); await s.detail('attendBtn'); await wait()
  assert.match(s.$('toast').textContent, /다시 로그인/); assert.doesNotMatch(s.$('grid').innerHTML, /나도 가요/)
})
test('https:// 없는 링크는 보내기 전에 알려 준다', async () => {
  const s = await open(); await s.login(user('a')); await s.$('addBtn').onclick(); Object.assign(s.$('f-title'), { value: '제보' }); s.$('f-insta').value = 'me'; s.$('f-url').value = 'www.example.com'
  const sent = () => s.calls.filter((c) => c.key === 'POST /events/submit'); await s.$('form').fire('submit'); assert.equal(sent().length, 0); assert.equal(s.$('f-url-err').hidden, false)
  s.$('f-url').value = 'https://www.example.com'; await s.$('form').fire('submit'); assert.equal(sent()[0].body.url, 'https://www.example.com'); assert.match(html, /id="f-url-err"/)
})
test('긴 카카오 이름을 자를 때 이모지가 깨지지 않는다', async () => {
  const s = await open(newcomer); await s.login(user('a', '가'.repeat(19) + '🐜끝')); assert.equal(s.$('j-nick').value, '가'.repeat(19) + '🐜')
})
test('행사 목록을 못 받았으면 화면으로 돌아올 때 다시 받는다', async () => {
  const s = await open({ 'GET /events': () => null }); assert.equal(s.$('status').hidden, false); s.answer['GET /events'] = () => [200, [EVENT]]
  await s.doc.fire('visibilitychange'); await wait(); assert.match(s.$('grid').innerHTML, /예시 행사/); assert.equal(s.$('status').hidden, true)
  const n = s.calls.length; await s.doc.fire('visibilitychange'); await wait(); assert.equal(s.calls.length, n)
})
test('열린 창이 있으면 가입 창을 띄우지 않고, 다 닫으면 한 번 띄운다', async () => {
  const s = await open({ 'GET /me': () => [502, {}] }), close = () => s.$('detailScrim').fire('click', { target: { closest: (q) => (q === '#closeDetail' ? {} : null) } }); await s.login(user('a')); await s.openEvent(); Object.assign(s.answer, newcomer)
  await s.login(user('a')); assert.ok(!s.shown('joinScrim')); await close(); await wait(); assert.ok(s.shown('joinScrim'))
  s.$('joinLater').onclick(); await s.openEvent(); await close(); await wait(); assert.ok(!s.shown('joinScrim'))
})
test('내 정보를 다시 묻는 사이 로그아웃하면 하던 일을 잇지 않는다', async () => {
  const s = await open({ 'GET /me': () => [502, {}] }); await s.login(user('a')); let late; s.answer['GET /me'] = (id) => [200, { id, member: member('개미'), terms_ok: true }]
  s.answer['GET /attendance'] = () => new Promise((r) => { late = () => r([200, []]) }); await s.openEvent(); await s.detail('attendBtn'); await wait(); await s.login(null); late(); await wait()
  assert.ok(!s.shown('gateScrim')); assert.ok(!s.calls.some((c) => c.key === 'PUT /events/e1/attend'))
})
test('규칙 동의가 401 이면 다시 로그인하라고 알린다', async () => {
  const s = await open({ 'GET /me': (id) => [200, { id, member: member('개미'), terms_ok: false }], 'POST /me/terms': () => [401, { error: 'invalid_token' }] }); await s.login(user('a')); await s.$('addBtn').onclick()
  await s.$('terms-ok').onclick(); assert.match(s.$('terms-msg').textContent, /다시 로그인/)
})
test('늦게 온 차단 목록·운영진 목록이 다음 계정에 남지 않는다', async () => {
  const late = [], slow = (body) => (id) => (id === 'a' ? new Promise((r) => late.push(() => r([200, body]))) : [200, []]), one = { id: 'x', created_at: '2026-01-01T00:00:00Z', nickname: '앞계정것', status: 'member' }
  const s = await open({ 'GET /me': (id) => [200, { id, is_admin: true, member: member(id), terms_ok: true }], 'GET /me/blocks': slow([one]), 'GET /admin/members': slow([{ ...one, user_id: 'x' }]), 'GET /admin/events/pending': slow([{ ...EVENT, id: 'p', title: '앞계정것' }]),
    'GET /admin/edits': slow([{ ...one, nick: '앞계정것', changes: {}, events: EVENT }]), 'GET /admin/reports?state=open': slow([{ ...one, kind: 'member', reason: 'spam', target_name: '앞계정것' }]) })
  const tab = (rtab) => s.$('reviewScrim').fire('click', { target: { closest: (q) => (q === 'button' ? { id: '', dataset: { rtab } } : null) } }), blocks = () => s.$('meBody').fire('click', { target: { id: 'meBlocks', closest: (q) => (q === 'button' ? { id: 'meBlocks', dataset: {} } : null) } })
  await s.login(user('a')); s.$('reviewBtn').onclick(); await tab('members'); s.$('meBtn').onclick(); await blocks(); await wait(); const asked = s.calls.map((c) => c.key)
  for (const k of ['GET /me/blocks', 'GET /admin/members', 'GET /admin/events/pending', 'GET /admin/edits', 'GET /admin/reports?state=open']) assert.ok(asked.includes(k), k)
  await s.login(null); await s.login(user('b')); s.$('reviewBtn').onclick(); s.$('meBtn').onclick(); await wait(); late.forEach((f) => f()); await wait()
  assert.doesNotMatch(s.$('meBody').innerHTML, /앞계정것|차단한 사람 \d/)
  for (const t of ['events', 'edits', 'reports', 'members']) { s.answer['GET /admin/members'] = s.answer['GET /admin/edits'] = s.answer['GET /admin/reports?state=open'] = () => new Promise(() => {}); await tab(t); assert.doesNotMatch(s.$('reviewList').innerHTML, /앞계정것|(제보|수정|신고|멤버) 1/, t) }
})
test('목록을 못 받으면 다시 시도 단추가 나오고, 없는 새로고침을 권하지 않는다', async () => {
  const s = await open({ 'GET /events': () => null }); assert.match(s.$('status').innerHTML, /다시 시도/); assert.doesNotMatch(s.$('status').innerHTML, /새로고침/)
  s.answer['GET /events'] = () => [200, [EVENT]]; await s.$('status').fire('click', { target: { closest: () => ({}) } }); await wait(); assert.match(s.$('grid').innerHTML, /예시 행사/); assert.equal(s.$('status').hidden, true)
})
test('https:// 만 쓴 링크는 보내지 않는다', async () => {
  const s = await open(); await s.login(user('a')); await s.$('addBtn').onclick(); s.$('f-title').value = '제보'; s.$('f-insta').value = 'me'; s.$('f-url').value = 'https://'; await s.$('form').fire('submit')
  assert.ok(!s.calls.some((c) => c.key === 'POST /events/submit')); assert.equal(s.$('f-url-err').hidden, false)
})
test('행사 창에서 갈래요를 누르고 로그인한 새 손님에게는 바로 가입 창이 뜬다', async () => {
  const s = await open(newcomer); await s.openEvent(); await s.login(user('a')); assert.ok(s.shown('detailScrim')); assert.ok(s.shown('joinScrim'))
})
test('로그인 알림이 겹쳐도 행사 창에서 로그인한 새 손님에게 가입 창이 한 번 뜬다', async () => {
  for (const at of [0, 10, 30, 60]) {   // /me 는 40ms 뒤에 온다. 마지막은 그 뒤에 온 복귀 알림
    const s = await open({ 'GET /me': (id) => new Promise((r) => setTimeout(() => r(newcomer['GET /me'](id)), 40)) }); await s.openEvent()
    let opened = 0, hidden = true; Object.defineProperty(s.$('joinScrim'), 'hidden', { get: () => hidden, set: (v) => { if (hidden && !v) opened++; hidden = v } })
    await s.login(user('a'), at); if (at > 40) s.$('j-nick').value = '쓰던 이름'
    await s.login(user('a'), 60); assert.ok(s.shown('joinScrim'), `${at}ms`); if (at > 40) assert.equal(s.$('j-nick').value, '쓰던 이름')
    s.$('joinLater').onclick(); await s.login(user('a'), 60); assert.equal(opened, 1, `${at}ms`)
  }
})
test('로그인할 때 내 정보를 못 받았으면, 나중에 돌아올 때는 행사 창 위에 가입 창을 띄우지 않는다', async () => {
  const s = await open({ 'GET /me': () => [502, {}] }); await s.login(user('a')); await s.openEvent(); Object.assign(s.answer, newcomer); await s.login(user('a')); assert.ok(!s.shown('joinScrim'))
})
test('신고하려던 행사를 못 찾거나 로그아웃하면, 이어 할 신고가 가입 안내를 막지 않는다', async () => {
  const start = async (events) => { const s = await open({ ...newcomer, 'GET /events': events }); s.store.setItem('hoa_after_login', 'report:gone'); await s.login(user('a')); return s }
  const gone = await start(() => [200, [EVENT]]); assert.ok(gone.shown('joinScrim'), '목록에 없는 행사')
  let send; const slow = await start(() => new Promise((r) => { send = () => r([200, [EVENT]]) })); assert.ok(!slow.shown('joinScrim')); send(); await wait(); assert.ok(slow.shown('joinScrim'), '목록이 늦게 옴')
  const s = await start(() => null); await s.login(null); await s.login(user('b')); assert.ok(s.shown('joinScrim'), '다음 계정')
})
