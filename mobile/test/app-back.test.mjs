// 안드로이드 뒤로가기(web/app-back.js) 갈래 확인. 실행: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const source = read('web/app-back.js')

function open({ platform = 'android', scrims = [] } = {}) {
  const s = { on: {}, exits: 0, keys: [], clicks: [] }
  const document = {
    querySelector: (q) => (q[0] === '#' ? scrims.includes(q.match(/\w+/)[0]) : scrims.length > 0) || null,
    getElementById: (id) => ({ click: () => s.clicks.push(id) }),
    dispatchEvent: (e) => s.keys.push(e.key),
  }
  const window = {
    document, KeyboardEvent: class { constructor(type, o) { this.type = type; this.key = o.key } },
    Capacitor: { isNativePlatform: () => platform !== 'web', getPlatform: () => platform,
      Plugins: { App: { addListener: (n, f) => { s.on[n] = f }, exitApp: () => { s.exits++ } } } },
  }
  vm.runInNewContext(source, { window })
  return s
}

test('첫 화면에서 뒤로가기면 앱을 끝낸다', () => {
  const s = open(); s.on.backButton({ canGoBack: true })
  assert.equal(s.exits, 1); assert.deepEqual(s.keys, [])
})
test('팝업이 떠 있으면 앱을 끝내지 않고 닫는다', () => {
  const s = open({ scrims: ['detailScrim'] }); s.on.backButton({})
  assert.equal(s.exits, 0); assert.deepEqual(s.keys, ['Escape'])
})
test('수정 요청 창은 취소 단추로 닫는다', () => {
  const s = open({ scrims: ['editReqScrim'] }); s.on.backButton({})
  assert.equal(s.exits, 0); assert.deepEqual(s.clicks, ['r-cancel'])
})
test('수정 요청 위에 규칙 동의 창이 떠 있으면 동의 창부터 닫는다', () => {
  const s = open({ scrims: ['editReqScrim', 'termsScrim'] }); s.on.backButton({})
  assert.deepEqual(s.clicks, []); assert.deepEqual(s.keys, ['Escape'])
})
test('웹과 아이폰에서는 아무것도 하지 않는다', () => {
  for (const platform of ['web', 'ios']) assert.deepEqual(open({ platform }).on, {})
})
test('화면의 팝업은 모두 뒤로가기로 닫을 길이 있다', () => {
  const ids = [...read('../events/index.html').matchAll(/class="scrim" id="(\w+)"/g)].map((m) => m[1])
  const js = read('../events/app.js'), esc = js.slice(js.indexOf('e.key!=="Escape"')).slice(0, 700)
  assert.ok(ids.length > 5)
  assert.deepEqual(ids.filter((id) => !esc.includes(`"${id}"`)), ['editReqScrim'])
  assert.match(js, /\$\("r-cancel"\)\.onclick=closeEditReq/)
})
