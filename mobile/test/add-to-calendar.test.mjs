// 달력에 넣기 확인 — 앱에 넘기는 값과 .ics 파일 내용. 실행: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from './calendar-screen.mjs'

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const app = (add) => ({ isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { HoaCalendar: { add } } })
const row = (o) => ({ id: 'e1', status: 'approved', title: '예시 행사', start_date: '2099-12-31', start_time: '22:00', venue: '예시홀', genres: [], ...o })
const kst = (s) => Date.parse(s + ':00+09:00')

async function press(event, opt) { const s = await open({ 'GET /events': () => [200, [event]] }, opt); await s.openEvent(); await s.detail('calBtn'); return s }
async function native(event) { let got; await press(event, { cap: app(async (c) => { got = c; return { saved: true } }) }); return got }
// 앱 안 공유 길로 .ics 를 받는다(웹과 같은 파일)
async function ics(event) {
  let file; const s = await press(event, { cap: app(async () => { throw Object.assign(new Error('x'), { code: 'UNAVAILABLE' }) }), navigator: { canShare: () => true, share: async (d) => { file = d.files[0] } } })
  assert.equal(file.type, 'text/calendar'); const raw = await file.text()
  const props = Object.fromEntries(raw.replace(/\r\n /g, '').trim().split('\r\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1)]))
  return { raw, props, text: (k) => props[k].replace(/\\([\\;,nN])/g, (_, c) => (/n/i.test(c) ? '\n' : c)), s }
}

test('자정을 넘기는 행사: 한국 시간 그대로, 휴대폰 시간대와 상관없이', async () => {
  const before = process.env.TZ
  try {
    for (const tz of ['Asia/Seoul', 'America/New_York', 'Pacific/Kiritimati']) {
      process.env.TZ = tz
      const c = await native(row()); assert.equal(c.allDay, false, tz); assert.equal(c.start, kst('2099-12-31T22:00'), tz); assert.equal(c.end, kst('2100-01-01T01:00'), tz); assert.equal(c.timeZone, 'Asia/Seoul')
      const f = await ics(row()); assert.equal(f.props.DTSTART, '20991231T130000Z', tz); assert.equal(f.props.DTEND, '20991231T160000Z', tz)
      const early = await ics(row({ start_time: '00:30' })); assert.equal(early.props.DTSTART, '20991230T153000Z', tz)
      const day = await ics(row({ start_time: null })); assert.equal(day.props['DTSTART;VALUE=DATE'], '20991231', tz)
    }
  } finally { if (before === undefined) delete process.env.TZ; else process.env.TZ = before }
})
test('저녁에 시작해 다음 날 끝나는 행사는 다음 날 아침까지', async () => {
  const c = await native(row({ end_date: '2100-01-01' })); assert.equal(c.allDay, false); assert.equal(c.start, kst('2099-12-31T22:00')); assert.equal(c.end, kst('2100-01-01T06:00')); assert.match(c.notes, /어림/)
})
test('시작 시각이 없으면 하루 종일로 넣고 그렇게 적는다', async () => {
  const c = await native(row({ start_time: null })); assert.equal(c.allDay, true); assert.deepEqual([c.startDate, c.lastDate, c.endDate], ['2099-12-31', '2099-12-31', '2100-01-01'])
  assert.equal(c.start, Date.UTC(2099, 11, 31)); assert.equal(c.end, Date.UTC(2100, 0, 1)); assert.match(c.notes, /시작 시각은 아직/)
  const f = await ics(row({ start_time: null })); assert.equal(f.props['DTEND;VALUE=DATE'], '21000101'); assert.equal(f.props.DTSTART, undefined)
})
test('여러 날 행사는 끝나는 날까지 하루 종일로 넣고 첫날 시각을 적는다', async () => {
  const c = await native(row({ start_date: '2099-02-27', end_date: '2099-03-01', start_time: '14:00' })); assert.equal(c.allDay, true); assert.deepEqual([c.lastDate, c.endDate], ['2099-03-01', '2099-03-02']); assert.match(c.notes, /첫날 14:00/)
  const day = await native(row({ end_date: '2100-01-01', start_time: '13:00' })); assert.equal(day.allDay, true)   // 낮에 시작하는 이틀 행사
})
test('특수문자와 긴 글이 .ics 에서 깨지지 않는다', async () => {
  const title = '쉼표, 세미;콜론 \\역슬래시 "따옴표" 🐜' + '가'.repeat(60), memo = '첫 줄\r\n둘째 줄\nEND:VEVENT\n' + '긴 소개 🎧 '.repeat(60) + '\u0007끝'
  const f = await ics(row({ title, memo, venue: 'A홀; 지하, 1층', url: 'https://example.com/a?b=1,2;3' }))
  assert.equal(f.text('SUMMARY'), title); assert.equal(f.text('LOCATION'), 'A홀; 지하, 1층'); assert.ok(f.text('DESCRIPTION').includes('첫 줄\n둘째 줄\nEND:VEVENT\n')); assert.match(f.text('DESCRIPTION'), /https:\/\/example\.com\/a\?b=1,2;3/)
  for (const line of f.raw.split('\r\n')) { assert.ok(Buffer.byteLength(line) <= 75, line); assert.doesNotMatch(line, /[\u0000-\u001f\ufffd]/) }
  assert.equal(f.raw.match(/^END:VEVENT\r$/gm).length, 1); assert.equal(f.props.UID, 'e1@hell-of-ant.com')
})
test('취소는 조용히, 저장·실패는 알려 준다', async () => {
  const say = async (add) => (await press(row(), { cap: app(add) })).$('toast').textContent
  assert.match(await say(async () => ({ saved: true })), /달력에 넣었어요.*어림/); assert.equal(await say(async () => ({ saved: false })), ''); assert.match(await say(async () => undefined), /어림/)
  assert.match(await say(async () => { throw Object.assign(new Error('x'), { code: 'NO_CALENDAR' }) }), /열지 못했어요/)
})
test('틀린 시각은 시각 없음으로 다룬다', async () => {
  for (const t of ['25:00', '24:00', '29:59']) { const c = await native(row({ start_time: t })); assert.equal(c.allDay, true, t); assert.match(c.notes, /시작 시각은 아직/) }
  assert.equal((await native(row({ start_time: '23:59' }))).allDay, false)
})
test('끝 시각을 어림했을 때만 화면에도 알린다', async () => {
  const say = async (o, add) => (await press(row(o), { cap: app(add) })).$('toast').textContent, saved = async () => ({ saved: true })
  assert.match(await say({}, saved), /어림/); assert.doesNotMatch(await say({ start_time: null }, saved), /어림/); assert.equal(await say({ start_time: null }, async () => undefined), '')
  const s = await press(row(), { cap: app(async () => undefined) }); s.$('toast').textContent = ''; await s.doc.fire('visibilitychange'); assert.match(s.$('toast').textContent, /어림/, '달력 앱에서 돌아온 뒤')
  s.$('toast').textContent = ''; await s.doc.fire('visibilitychange'); assert.equal(s.$('toast').textContent, '')
})
test('지난 행사에는 단추가 없다', async () => {
  for (const [o, on] of [[{}, true], [{ start_date: '2020-01-01' }, false], [{ start_date: '2020-01-01', end_date: '2999-01-01' }, true]]) { const s = await open({ 'GET /events': () => [200, [row(o)]] }); await s.openEvent(); assert.equal(/id="calBtn"/.test(s.$('detail').innerHTML), on) }
})
test('앱 껍데기에 달력 코드가 이어져 있고 달력 권한은 없다', () => {
  assert.match(read('android/app/src/main/java/com/hellofant/app/MainActivity.java'), /registerPlugin\(HoaCalendarPlugin\.class\);\s+super\.onCreate/)
  assert.doesNotMatch(read('android/app/src/main/AndroidManifest.xml'), /_CALENDAR/);
  // iOS 16 이하에서도 도는 앱이 EventKitUI 를 쓰면 이 두 문구가 있어야 한다. 접근을 요청하지 않으므로 iOS 17 용 키는 두지 않는다
  const plist = read('ios/App/App/Info.plist'); for (const k of ['NSCalendarsUsageDescription', 'NSContactsUsageDescription']) assert.match(plist, new RegExp(`<key>${k}</key>\\s*<string>[^<]*[가-힣][^<]*</string>`)); assert.doesNotMatch(plist, /NSCalendars(Full|WriteOnly)Access/)
  assert.match(read('ios/App/App/SceneDelegate.swift'), /rootViewController = HoaViewController\(\)/); assert.equal(read('ios/App/App.xcodeproj/project.pbxproj').match(/HoaCalendarPlugin\.swift in Sources \*\/,/g).length, 1)
  for (const f of ['android/app/src/main/java/com/hellofant/app/HoaCalendarPlugin.java', 'ios/App/App/HoaCalendarPlugin.swift']) assert.match(read(f), /"HoaCalendar"/)
})
