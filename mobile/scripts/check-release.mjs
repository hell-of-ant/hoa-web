// 손님에게 내보내기 전 확인. 앱은 copy-web.mjs 가 부르고, 웹은 배포 전에 직접 돌린다(설치 필요 없음):
//   node mobile/scripts/check-release.mjs
// Apple 로그인을 켰는데 방침·삭제 안내에 채우지 않은 노란 칸(class="todo")이 있으면 멈춘다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export function releaseProblems(events) {
  const read = (f) => readFileSync(join(events, f), 'utf8')
  const providers = read('config.js').match(/^\s*authProviders:\s*\[([^\]]*)\]/m)
  if (!providers) return ['config.js 에서 authProviders 를 찾지 못함']
  if (!/["']apple["']/.test(providers[1])) return []
  return ['privacy.html', 'delete-account.html']
    .filter((f) => /class="[^"]*\btodo\b/.test(read(f).replace(/<!--[\s\S]*?-->/g, '')))
    .map((f) => `${f} 에 채우지 않은 노란 칸(class="todo")이 있음 — Apple 로그인을 켜기 전에 채우세요`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = releaseProblems(fileURLToPath(new URL('../../events', import.meta.url)))
  problems.forEach((p) => console.error(p))
  if (!problems.length) console.log('확인 끝: 내보내도 됩니다')
  process.exit(problems.length ? 1 : 0)
}
