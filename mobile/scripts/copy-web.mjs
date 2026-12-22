// 웹 화면(../events)을 앱 묶음 폴더(www)로 복사한다. `npm run sync:ios`·`sync:android` 가 먼저 부른다.
//
// 앱 안 구조
//   www/events/*      웹 events/ 그대로(+ config.js 끝에 siteOrigin 한 줄, 화면에 app-auth.js 한 줄)
//   www/events/app-auth.js   앱 전용 로그인(mobile/web/app-auth.js) — 웹 사이트에는 없다
//   www/index.html    events/index.html 에 <base href="/events/"> 를 넣은 사본 — 앱 첫 화면
//
// 왜 이렇게 하나
//   - Capacitor 는 확장자 없는 주소(/, /events/ 등)를 모두 webDir 맨 위 index.html 로 연다.
//     화면 코드가 "/events/" 로 돌아가는 링크(rp.js)가 있어, 그 주소에서도 config.js·app.js 같은
//     상대 주소가 /events/ 아래로 풀려야 한다 → 맨 위 index.html 에 <base href="/events/">.
//   - 앱 출처는 capacitor://localhost(iOS)·https://localhost(안드로이드)라 공유 링크를 location.origin
//     으로 만들면 깨진다 → config.js 에 siteOrigin(웹 사이트 주소)을 붙인다. 웹 config.js 는 그대로다.
//   - API 주소(config.js apiBase)는 이미 절대 주소라 앱에서도 그대로 쓴다.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// 공유 링크·기본 포스터가 가리킬 웹 사이트 주소(끝 / 없이)
const SITE_ORIGIN = 'https://hell-of-ant.com'

const here = dirname(fileURLToPath(import.meta.url))
const src = join(here, '..', '..', 'events')
const out = join(here, '..', 'www')

if (!existsSync(join(src, 'index.html'))) {
  console.error(`웹 화면을 찾지 못함: ${src}/index.html`)
  process.exit(1)
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
cpSync(src, join(out, 'events'), { recursive: true })

appendFileSync(
  join(out, 'events', 'config.js'),
  `\n/* 앱 묶음 전용(mobile/scripts/copy-web.mjs 가 붙임) — 공유 링크를 웹 주소로 */\nwindow.HOA_CONFIG.siteOrigin = ${JSON.stringify(SITE_ORIGIN)};\n`,
)

// 앱 전용 로그인 모듈을 화면 스크립트(app.js·rp.js) 바로 앞에 넣는다
cpSync(join(here, '..', 'web', 'app-auth.js'), join(out, 'events', 'app-auth.js'))
for (const [page, script] of [['index.html', 'app.js'], ['rp.html', 'rp.js']]) {
  const file = join(out, 'events', page)
  const before = readFileSync(file, 'utf8')
  const tag = `<script src="${script}`
  if (before.split(tag).length !== 2) {
    console.error(`events/${page} 에서 ${tag} 자리를 찾지 못해 app-auth.js 를 넣지 못함`)
    process.exit(1)
  }
  writeFileSync(file, before.replace(tag, `<script src="app-auth.js"></script>\n${tag}`))
}

const html = readFileSync(join(out, 'events', 'index.html'), 'utf8')
if (!/<head>/i.test(html)) {
  console.error('events/index.html 에 <head> 가 없어 <base> 를 넣지 못함')
  process.exit(1)
}
writeFileSync(join(out, 'index.html'), html.replace(/<head>/i, '<head>\n<base href="/events/">'))

console.log(`copied ${src} -> ${out} (siteOrigin=${SITE_ORIGIN})`)
