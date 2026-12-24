// 앱 묶음과 앱 설정 확인. 실행: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { releaseProblems } from '../scripts/check-release.mjs'

// 시행일을 아직 채우지 않은 때에도 나머지 시험은 돌게 한다. 노란 칸 검사는 아래에서 따로 본다
process.env.HOA_ALLOW_TODO = '1'

const at = (p) => new URL('../' + p, import.meta.url)
const read = (p) => readFileSync(at(p), 'utf8')

test('앱 묶음에는 롤링페이퍼로 가는 길이 없고 규칙 페이지가 있다', () => {
  execFileSync(process.execPath, [fileURLToPath(at('scripts/copy-web.mjs'))])
  assert.deepEqual(readdirSync(at('www/events')).filter((f) => /^rp|pixel/.test(f)), [])
  for (const f of ['www/index.html', 'www/events/index.html', 'www/events/app.js', 'www/events/app-auth.js']) assert.doesNotMatch(read(f), /rp\.html|rpPop|rpFab|\/rp\//, f)
  assert.ok(existsSync(at('www/events/terms.html')))
  assert.match(read('www/index.html'), /app-auth\.js[\s\S]*app-back\.js[\s\S]*app\.js/)
  // 웹에는 그대로 있다
  assert.match(read('../events/index.html'), /id="rpPop"[\s\S]*id="rpFab"/)
})

test('앱 첫 화면은 바깥 서버를 기다리지 않는다', () => {
  execFileSync(process.execPath, [fileURLToPath(at('scripts/copy-web.mjs'))])
  assert.ok(existsSync(at('www/events/supabase.js')))
  for (const f of ['www/index.html', ...readdirSync(at('www/events')).filter((f) => f.endsWith('.html')).map((f) => `www/events/${f}`)]) {
    const html = read(f)
    assert.doesNotMatch(html, /<script[^>]+src="https?:/, f)
    for (const l of html.match(/<link rel="stylesheet" href="https?:[^>]+>/g) ?? []) assert.match(l, /media="print" onload=/, f)
  }
  // 웹은 그대로다
  assert.match(read('../events/index.html'), /cdn\.jsdelivr\.net\/npm\/@supabase/)
})

test('앱에서만 화면 전체에 두 번 눌러 확대를 끈다(두 손가락 확대와 스크롤은 그대로)', () => {
  execFileSync(process.execPath, [fileURLToPath(at('scripts/copy-web.mjs'))])
  for (const f of ['index.html', 'events/index.html', 'events/terms.html', 'events/privacy.html', 'events/delete-account.html', 'events/support.html']) assert.equal(read('www/' + f).split('<style>html{touch-action:manipulation}</style>').length, 2, f)
  assert.doesNotMatch(read('../events/index.html'), /html\{touch-action/)
})

test('규칙 판 이름이 규칙 페이지와 설정에서 같다', () => {
  const v = read('../events/config.js').match(/termsVersion: "([^"]+)"/)[1]
  assert.ok(read('../events/terms.html').includes(`판 ${v}<`))
})

test('아이폰 전용이고 필요한 문구·권한만 있다', () => {
  assert.deepEqual([...new Set(read('ios/App/App.xcodeproj/project.pbxproj').match(/TARGETED_DEVICE_FAMILY = [^;]+/g))], ['TARGETED_DEVICE_FAMILY = 1'])
  const plist = read('ios/App/App/Info.plist')
  assert.deepEqual(plist.match(/NS\w+UsageDescription/g), ['NSCalendarsUsageDescription', 'NSCameraUsageDescription', 'NSContactsUsageDescription'])
  assert.match(plist, /ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/)
  assert.deepEqual(read('android/app/src/main/AndroidManifest.xml').match(/uses-permission android:name="[^"]+"/g), ['uses-permission android:name="android.permission.INTERNET"'])
})

test('작은 창은 아래 안전 영역만큼 띄운다', () => {
  const rule = read('../events/index.html').match(/@media \(max-width:480px\)\{([^{}]+)\{padding-bottom:calc\(22px \+ env\(safe-area-inset-bottom,0px\)\)\}\}/)
  assert.ok(rule); for (const c of ['gate', 'login', 'share', 'done']) assert.ok(rule[1].includes('.sheet.' + c), c)
})

test('Apple 로그인을 켜면 방침·삭제 안내에도 Apple 이 있고, 버튼 그림이 묶음에 든다', () => {
  const on = /authProviders: \[[^\]]*"apple"/.test(read('../events/config.js'))
  for (const f of ['privacy.html', 'delete-account.html']) assert.equal(/Apple로 로그인/.test(read(`../events/${f}`)), on, f)
  execFileSync(process.execPath, [fileURLToPath(at('scripts/copy-web.mjs'))])
  assert.ok(existsSync(at('www/events/apple-button.png')))
})

test('Apple 을 켰는데 방침에 노란 칸이 남으면 내보내기가 멈춘다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hoa-release-'))
  const check = (providers, privacy) => {
    writeFileSync(join(dir, 'config.js'), `  // 예: ["kakao","apple"]\n  authProviders: [${providers}],\n`)
    writeFileSync(join(dir, 'privacy.html'), privacy)
    writeFileSync(join(dir, 'delete-account.html'), '<!-- class="todo" -->')
    return releaseProblems(dir).length
  }
  try {
    const todo = '<span class="todo">날짜</span>'
    assert.equal(check('"kakao","apple"', todo), 1)
    assert.equal(check('"kakao"', todo), 0)
    assert.equal(check('"kakao","apple"', '<!-- 노란 칸(class="todo") --><p>2027년</p>'), 0)
  } finally { rmSync(dir, { recursive: true, force: true }) }
  // 앱 묶음 만들기도 같은 답을 낸다
  const run = () => execFileSync(process.execPath, [fileURLToPath(at('scripts/copy-web.mjs'))], { env: { ...process.env, HOA_ALLOW_TODO: '' }, stdio: 'pipe' })
  if (releaseProblems(fileURLToPath(at('../events'))).length) assert.throws(run, /노란 칸/)
  else run()
})
