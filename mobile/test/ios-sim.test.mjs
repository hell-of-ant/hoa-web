// 아이폰 시뮬레이터에서 찾은 네 가지의 회귀 확인 — 공유·두 번 누르기·창 스크롤·달력의 장르 숫자. 실행: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EVENT, html, open, user, wait } from './calendar-screen.mjs'

const CONFIG = { apiBase: 'https://api.example', supabaseUrl: 'x', supabaseAnonKey: 'x', termsVersion: 'v', kakaoJsKey: 'a'.repeat(32) }
const events = (...list) => ({ 'GET /events': () => [200, list.map((e, i) => ({ ...EVENT, id: 'e' + (i + 1), ...e }))] })
const click = (s, box, sel, dataset) => s.$(box).fire('click', { target: { closest: (q) => (q === sel ? { dataset } : null) } })

// 앱 묶음에는 siteOrigin 이 붙는다(copy-web.mjs). 화면은 뜰 때 설정을 읽으므로 뜨기 전에 넣는다
async function screen({ app = false, share, answer, navigator = {} } = {}) {
  const cap = app ? { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: share ? { Share: { share } } : {} } : undefined
  const config = { ...CONFIG, ...(app ? { siteOrigin: 'https://hell-of-ant.com' } : {}) }
  const window = { addEventListener() {}, HOA_CONFIG: config, Capacitor: cap, supabase: { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange() {} } }) } }
  return open(answer, { window, navigator })
}
const openShare = async (s) => { await s.openEvent(); await s.detail('shareBtn'); assert.ok(s.shown('shareScrim')) }

test('앱에서는 카카오 단추 대신 휴대폰 공유 창으로 넘긴다', async () => {
  const sent = []
  const s = await screen({ app: true, share: async (o) => { sent.push(o); return {} } }); await openShare(s)
  assert.ok(!s.shown('kakaoShareBtn')); assert.ok(s.shown('nativeShareBtn')); assert.ok(s.shown('shareHint'))
  assert.match(s.$('nativeShareBtn').textContent, /카카오톡/)
  await s.$('nativeShareBtn').onclick()
  // 글과 주소를 따로 넘기면 아이폰은 두 덩어리로 넘겨, 하나만 받는 곳(복사 등)에서 주소가 빠진다. 글 끝에 한 번만 붙인다
  assert.equal(sent.length, 1); assert.equal(sent[0].url, undefined); assert.match(sent[0].text, /^예시 행사 · [^\n]+\nhttps:\/\/hell-of-ant\.com\/events\/s\/e1$/)
})
test('공유 창을 닫으면 조용하고, 못 열면 링크 복사를 권한다', async () => {
  for (const [message, want] of [['Share canceled', ''], ['Error sharing item', '링크를 복사']]) {
    const s = await screen({ app: true, share: async () => { throw new Error(message) } }); await openShare(s); await s.$('nativeShareBtn').onclick()
    assert.ok(want ? s.$('toast').textContent.includes(want) : !s.$('toast').textContent, message)
  }
})
test('공유 창이 없는 앱에서는 링크 복사만 남는다', async () => {
  const s = await screen({ app: true }); await openShare(s)
  assert.ok(!s.shown('kakaoShareBtn')); assert.ok(!s.shown('nativeShareBtn')); assert.ok(s.shown('shareHint'))
})
test('웹의 카카오 공유는 그대로다', async () => {
  const s = await screen({ navigator: { share: async () => {} } }); await openShare(s)
  assert.ok(s.shown('kakaoShareBtn')); assert.ok(s.shown('nativeShareBtn')); assert.ok(!s.shown('shareHint'))
  assert.match(html, /id="nativeShareBtn" hidden>다른 앱으로 공유</); assert.equal(s.$('nativeShareBtn').textContent, '')
})

test('단추를 빠르게 두 번 눌러도 확대되지 않고, 손가락 확대는 막지 않는다', () => {
  assert.match(html, /button,a,label,select\{touch-action:manipulation\}/)
  assert.doesNotMatch(html, /user-scalable|maximum-scale|touch-action:none/)
  const config = JSON.parse(readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8'))
  assert.equal(config.ios.zoomEnabled, true)
})

test('창은 열 때마다 맨 위부터 보이고, 다시 그릴 때는 자리를 지킨다', async () => {
  const s = await screen({ answer: events({}, { title: '둘째' }) }), sheet = { scrollTop: 0 }
  const show = (id) => s.doc.fire('click', { target: { id: '', closest: (q) => (q === '[data-open]' ? { dataset: { open: id } } : null) } })
  s.$('detailScrim').querySelector = () => sheet
  await show('e1'); sheet.scrollTop = 300; await s.detail('reportBtn'); assert.equal(sheet.scrollTop, 300)
  await s.detail('closeDetail'); s.$('detailScrim').hidden = true
  await show('e2'); assert.equal(sheet.scrollTop, 0)
  sheet.scrollTop = 200; await show('e2'); assert.equal(sheet.scrollTop, 200)   // 열려 있는 같은 행사
  await show('e1'); assert.equal(sheet.scrollTop, 0)                           // 열린 채 다른 행사로
  const share = { scrollTop: 90 }; s.$('shareScrim').querySelector = () => share
  await s.detail('shareBtn'); assert.equal(share.scrollTop, 0)
})
test('수정 요청 창을 닫고 돌아오면 보던 자리 그대로다', async () => {
  const s = await screen(), sheet = { scrollTop: 0 }; s.$('detailScrim').querySelector = () => sheet
  await s.openEvent(); sheet.scrollTop = 300
  // 수정 요청 단추는 회원에게만 열리므로, 닫기 단추가 부르는 길만 본다
  const js = readFileSync(new URL('../../events/app.js', import.meta.url), 'utf8')
  assert.match(js, /function closeEditReq\(\)\{[^\n]*openDetail\(id,true\)/)
})

test('달력에서는 장르 숫자가 보고 있는 달을 따른다', async () => {
  const s = await screen({ answer: events({ start_date: '2999-01-05', genres: ['TECHNO'] }, { start_date: '2999-01-31', end_date: '2999-02-01', genres: ['TECHNO', 'HOUSE'] }, { start_date: '2999-02-03', genres: ['TECHNO'] }, { start_date: '2999-02-04', genres: ['TECHNO'] }) })
  const n = (g) => s.$('genreTags').innerHTML.match(new RegExp(`data-genre="${g}"[^>]*>${g} <span class="n">(\\d+)`))?.[1]
  assert.equal(n('TECHNO'), '4')
  await s.$('dateTags').fire('change', { target: { id: 'pick', value: '2999-01' } }); assert.equal(n('TECHNO'), '2')
  await click(s, 'viewSeg', '[data-view]', { view: 'cal' }); assert.equal(n('TECHNO'), '2'); assert.equal(n('HOUSE'), '1')
  await click(s, 'calView', '[data-cal]', { cal: 'next' }); assert.equal(n('TECHNO'), '3'); assert.equal(n('HOUSE'), '1')
  await click(s, 'calView', '[data-cal]', { cal: 'next' }); assert.equal(n('TECHNO'), '0')   // 없는 달에도 단추는 남는다(자리가 밀리지 않게)
  await click(s, 'calView', '[data-cal-go]', { calGo: '2999-01' }); assert.equal(n('TECHNO'), '2')
  await click(s, 'viewSeg', '[data-view]', { view: 'list' }); assert.equal(n('TECHNO'), '4')
  await wait()
})

test('일정을 못 불러왔을 때는 일정이 없다고 하지 않는다', async () => {
  const s = await open({ 'GET /events': () => [502, {}] }), next = () => s.$('nextBox').innerHTML, blank = () => s.$('blank').innerHTML
  assert.match(next(), /일정을 불러오지 못했어요/); assert.match(blank(), /불러오지 못했어요/); assert.doesNotMatch(next() + blank(), /예정된 일정이 없|NO EVENTS/)
  assert.equal(s.$('count').textContent, ''); assert.equal(s.$('stAll').textContent, '–')
  await click(s, 'viewSeg', '[data-view]', { view: 'cal' }); assert.match(s.$('dayPanel').innerHTML, /불러오지 못했어요/); assert.doesNotMatch(s.$('dayPanel').innerHTML, /일정이 없어요/); assert.equal(s.$('calCount').innerHTML, '')
  await click(s, 'viewSeg', '[data-view]', { view: 'list' })
  // 다시 불러와 정말 0건이면 예전 문구 그대로
  s.answer['GET /events'] = () => [200, []]; s.$('status').fire('click', { target: { closest: () => true } }); await wait()
  assert.match(next(), /아직 예정된 일정이 없어요/); assert.match(blank(), /NO EVENTS YET/); assert.equal(s.$('stAll').textContent, 0)
})
test('이미 받은 일정이 있으면 다시 받기에 실패해도 그대로 보여 준다', async () => {
  const s = await open(); s.answer['GET /events'] = () => [502, {}]
  await s.doc.fire('visibilitychange'); assert.match(s.$('nextBox').innerHTML, /예시 행사/); assert.equal(s.$('count').textContent, '1개 일정')
})

test('마우스를 올린 색은 마우스가 있는 기기에서만 쓴다', () => {
  // 터치 화면에서는 누른 단추에 hover 가 남는다. hover 를 끄는 규칙(@media 안의 none)만 밖에 있어도 된다
  const loose = []
  for (const [, css] of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    const at = []; let last = 0; const text = css.replace(/\/\*[\s\S]*?\*\//g, '')
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '{') { const sel = text.slice(last, i).trim(); if (sel[0] !== '@' && sel.includes(':hover') && !at.some((a) => a.includes('(hover:hover)')) && !/^[^}]*:none;?\}/.test(text.slice(i + 1, i + 60))) loose.push(sel); at.push(sel) }
      else if (text[i] === '}') at.pop()
      if ('{};'.includes(text[i])) last = i + 1
    }
  }
  assert.deepEqual(loose, [])
  assert.match(html, /@media \(hover:hover\)\{#shopBtn\.fab-shop:hover\{/)
})

test('창을 열자마자 다른 칸을 쓰기 시작하면 커서를 뺏지 않는다', async () => {
  const none = { 'GET /me': (id) => [200, { id, is_admin: false, member: null, terms_ok: false }] }
  for (const [scrim, first, show, answer] of [['formScrim', 'f-title', (s) => s.$('addBtn').onclick()], ['editReqScrim', 'r-title', async (s) => { await s.openEvent(); await s.detail('editReqBtn') }], ['joinScrim', 'j-nick', (s) => { s.$('joinLater').onclick(); s.$('meBtn').onclick() }, none]])
    for (const typing of [false, true]) {
      const s = await open(answer, { matchMedia: () => ({ matches: false }) }); await s.login(user('a'), 50); let moved = 0; s.$(first).focus = () => { moved++ }
      const other = s.$('other'); other.matches = () => true; s.$(scrim).contains = (e) => e === other
      await show(s); assert.ok(s.shown(scrim), scrim); if (typing) s.doc.activeElement = other
      await wait(60); assert.equal(moved, typing ? 0 : 1, `${scrim} ${typing}`)
    }
})
test('일정을 받는 동안에는 건수를 비운다', async () => {
  let send; const s = await open({ 'GET /events': () => new Promise((r) => { send = () => r([200, [EVENT]]) }) }); await click(s, 'viewSeg', '[data-view]', { view: 'cal' }); assert.equal(s.$('calCount').innerHTML, '')
  await click(s, 'viewSeg', '[data-view]', { view: 'list' }); assert.match(s.$('blank').innerHTML, /LOADING/); assert.equal(s.$('count').textContent, '')
  send(); await wait(); assert.equal(s.$('count').textContent, '1개 일정')
})
test('터치 기기의 입력 칸은 모두 16px 이상이다(아이폰이 저절로 확대하지 않게)', () => {
  assert.match(html, /@media \(pointer:coarse\)\{#pick,\.search input,\.field input,\.field textarea,\.copyrow input\{font-size:16px\}\}/)
})

test('터치 기기에서는 창을 열 때 입력 칸을 잡지 않고 창에 초점을 둔다', async () => {
  // 누른 칸보다 자동 초점이 먼저 오면 커서가 첫 칸으로 간다. 앱에서는 키보드도 저절로 올라온다
  const s = await open({}, { matchMedia: (q) => ({ matches: q === '(pointer:coarse)' }) }), sheet = { setAttribute(k, v) { this[k] = v }, focus() { this.on = true } }; await s.login(user('a'), 50)
  let moved = 0; s.$('f-title').focus = () => { moved++ }; s.$('formScrim').querySelector = () => sheet; s.$('formScrim').contains = () => false
  await s.$('addBtn').onclick(); assert.ok(s.shown('formScrim')); assert.ok(sheet.on); assert.equal(sheet.tabindex, '-1'); await wait(60); assert.equal(moved, 0)
})
test('아이폰의 날짜·시간 칸은 기본 모양을 꺼서 창 너비를 넘지 않는다', () => {
  // 기본 모양이 켜져 있으면 iOS 가 box-sizing 과 최소 너비를 덮어쓴다(WebKit adjustInputElementButtonStyle). 다른 기기에는 걸리지 않게 iOS 에만 있는 속성으로 가른다
  assert.match(html, /@supports \(-webkit-touch-callout:none\)\{\.field input:is\(\[type="date"\],\[type="time"\]\)\{-webkit-appearance:none;appearance:none\}/)
  assert.deepEqual([...html.matchAll(/<div class="field"[^>]*><label[^>]*>[^<]*<\/label><input id="([^"]+)" type="(?:date|time)">/g)].map((m) => m[1]), ['f-start', 'f-end', 'f-time', 'r-start', 'r-end', 'r-time'])
  assert.equal(html.match(/type="(date|time|month|week|datetime-local)"/g).length, 6 + 2)
})
