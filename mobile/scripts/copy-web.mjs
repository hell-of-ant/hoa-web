// 웹 화면(../events)을 앱 묶음 폴더(www)로 복사한다. `npm run sync:ios`·`sync:android` 가 먼저 부른다.
//
// 앱 안 구조
//   www/events/*      웹 events/ 에서 롤링페이퍼를 뺀 것(+ config.js 끝에 siteOrigin 한 줄, 화면에 app-auth.js 한 줄)
//   www/events/app-auth.js   앱 전용 로그인(mobile/web/app-auth.js) — 웹 사이트에는 없다
//   www/events/app-back.js   안드로이드 뒤로가기(mobile/web/app-back.js) — 웹 사이트에는 없다
//   www/index.html    events/index.html 에 <base href="/events/"> 를 넣은 사본 — 앱 첫 화면
//
// 왜 이렇게 하나
//   - Capacitor 는 확장자 없는 주소(/, /events/ 등)를 모두 webDir 맨 위 index.html 로 연다.
//     규칙·방침 페이지에 "/events/" 로 돌아가는 링크가 있어, 그 주소에서도 config.js·app.js 같은
//     상대 주소가 /events/ 아래로 풀려야 한다 → 맨 위 index.html 에 <base href="/events/">.
//   - 앱 출처는 capacitor://localhost(iOS)·https://localhost(안드로이드)라 공유 링크를 location.origin
//     으로 만들면 깨진다 → config.js 에 siteOrigin(웹 사이트 주소)을 붙인다. 웹 config.js 는 그대로다.
//   - 크리스마스 롤링페이퍼는 웹에만 있다. 앱 묶음에서는 화면 파일과 index.html 의 rp:start~rp:end 를 뺀다.
//   - 바깥 서버가 느리면 첫 화면이 검게 멈춘다 → 로그인 도구는 묶음에 넣고 구글 글꼴은 기다리지 않는다.
//   - API 주소(config.js apiBase)는 이미 절대 주소라 앱에서도 그대로 쓴다.
import { cpSync, readdirSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { releaseProblems } from './check-release.mjs'

// 공유 링크·기본 포스터가 가리킬 웹 사이트 주소(끝 / 없이)
const SITE_ORIGIN = 'https://hell-of-ant.com'

const here = dirname(fileURLToPath(import.meta.url))
const src = join(here, '..', '..', 'events')
const out = join(here, '..', 'www')

if (!existsSync(join(src, 'index.html'))) {
  console.error(`웹 화면을 찾지 못함: ${src}/index.html`)
  process.exit(1)
}

// 덜 채운 방침이 앱에 들어가지 않게 묶기 전에 멈춘다. 시험(npm test)만 HOA_ALLOW_TODO=1 로 지나간다
if (process.env.HOA_ALLOW_TODO !== '1') {
  const problems = releaseProblems(src)
  if (problems.length) {
    problems.forEach((p) => console.error(p))
    process.exit(1)
  }
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
cpSync(src, join(out, 'events'), { recursive: true })

// 롤링페이퍼 빼기: 화면·그림·전용 글꼴 파일과 캘린더의 팝업·버튼·안내 문장
for (const f of ['rp.html', 'rp.js', 'rp-og.png', 'pixel.js', 'Galmuri11.woff2', 'Galmuri11-Bold.woff2', 'OFL.txt']) rmSync(join(out, 'events', f))
{
  const file = join(out, 'events', 'index.html')
  const html = readFileSync(file, 'utf8').replace(/<!--rp:start-->[\s\S]*?<!--rp:end-->/g, '')
  writeFileSync(file, html)
  // 표시가 지워지거나 새 길이 생기면 여기서 멈춘다
  const left = readdirSync(join(out, 'events')).filter((f) => /\.(html|js|css)$/.test(f))
    .filter((f) => /rp\.(html|js)|rp\/s\/|rpPop|rpFab|pixel\.js|rp:(start|end)-->/.test(readFileSync(join(out, 'events', f), 'utf8')))
  if (left.length) {
    console.error(`앱 묶음에 롤링페이퍼로 가는 길이 남아 있음: ${left.join(', ')}`)
    process.exit(1)
  }
}

appendFileSync(
  join(out, 'events', 'config.js'),
  `\n/* 앱 묶음 전용(mobile/scripts/copy-web.mjs 가 붙임) — 공유 링크를 웹 주소로 */\nwindow.HOA_CONFIG.siteOrigin = ${JSON.stringify(SITE_ORIGIN)};\n`,
)

// 앱 전용 모듈(로그인·뒤로가기)을 화면 스크립트(app.js) 바로 앞에 넣는다
for (const f of ['app-auth.js', 'app-back.js']) cpSync(join(here, '..', 'web', f), join(out, 'events', f))
for (const [page, script] of [['index.html', 'app.js']]) {
  const file = join(out, 'events', page)
  const before = readFileSync(file, 'utf8')
  const tag = `<script src="${script}`
  if (before.split(tag).length !== 2) {
    console.error(`events/${page} 에서 ${tag} 자리를 찾지 못해 app-auth.js 를 넣지 못함`)
    process.exit(1)
  }
  writeFileSync(file, before.replace(tag, `<script src="app-auth.js"></script>\n<script src="app-back.js"></script>\n${tag}`))
}

// 첫 화면이 바깥 서버를 기다리지 않게 한다(웹은 그대로)
//   - 로그인 도구(supabase-js)는 앱 묶음에 넣은 파일로 — 판은 웹이 부르는 것과 같아야 한다
//   - 구글 글꼴은 기다리지 않고, 받아지면 그때 바꾼다
{
  const lib = join(here, '..', 'node_modules', '@supabase', 'supabase-js')
  const version = JSON.parse(readFileSync(join(lib, 'package.json'), 'utf8')).version
  const cdn = `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@${version}/dist/umd/supabase.js"></script>`
  const index = join(out, 'events', 'index.html')
  const before = readFileSync(index, 'utf8')
  if (before.split(cdn).length !== 2) {
    console.error(`events/index.html 의 supabase-js 판이 mobile/package.json(${version})과 다름`)
    process.exit(1)
  }
  cpSync(join(lib, 'dist', 'umd', 'supabase.js'), join(out, 'events', 'supabase.js'))
  writeFileSync(index, before.replace(cdn, '<script src="supabase.js"></script>'))
  for (const f of readdirSync(join(out, 'events')).filter((f) => f.endsWith('.html'))) {
    const file = join(out, 'events', f)
    writeFileSync(file, readFileSync(file, 'utf8').replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/[^"]+"/g, `$& media="print" onload="this.media='all'"`))
  }
}

// 앱에서는 글이나 사진을 빠르게 두 번 눌러도 확대되지 않게 한다. 두 손가락 확대와 스크롤은 그대로다(manipulation). 웹은 건드리지 않는다
for (const f of readdirSync(join(out, 'events')).filter((f) => f.endsWith('.html'))) {
  const file = join(out, 'events', f)
  writeFileSync(file, readFileSync(file, 'utf8').replace(/<head>/i, '<head>\n<style>html{touch-action:manipulation}</style>'))
}

const html = readFileSync(join(out, 'events', 'index.html'), 'utf8')
if (!/<head>/i.test(html)) {
  console.error('events/index.html 에 <head> 가 없어 <base> 를 넣지 못함')
  process.exit(1)
}
writeFileSync(join(out, 'index.html'), html.replace(/<head>/i, '<head>\n<base href="/events/">'))

console.log(`copied ${src} -> ${out} (siteOrigin=${SITE_ORIGIN})`)
