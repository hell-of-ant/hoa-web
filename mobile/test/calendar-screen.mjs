// 캘린더 화면(events/app.js)을 브라우저 없이 돌리는 흉내. calendar.test.mjs·add-to-calendar.test.mjs 가 같이 쓴다
// 화면 요소는 값만 담는다(모양은 보지 않는다).
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
export const html = read('../events/index.html'), source = read('../events/app.js')
export const wait = (ms = 15) => new Promise((r) => setTimeout(r, ms))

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
export const EVENT = { id: 'e1', status: 'approved', title: '예시 행사', start_date: '2999-01-01', genres: [] }
export const member = (nickname) => ({ nickname, status: 'member', genres: [], instagram: null, avatar_url: null })
export const user = (id, name = id) => ({ id, app_metadata: { provider: 'kakao' }, user_metadata: { name }, identities: [] })

// answer: { 'GET /me': (누구) => [상태, 본문] 또는 Promise }. 없으면 기본 답
export async function open(answer = {}, { cap, ...globals } = {}) {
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
  const window = Object.assign(win, { HOA_CONFIG: { apiBase: 'https://api.example', supabaseUrl: 'x', supabaseAnonKey: 'x', termsVersion: 'v' }, supabase: { createClient: () => ({ auth }) }, Capacitor: cap })
  const location = { origin: 'https://site.example', pathname: '/events/', search: '', hash: '', protocol: 'https:', href: 'https://site.example/events/' }
  vm.runInNewContext(source, { window, document: doc, location, history: { replaceState() {} }, navigator: {}, File, URL, localStorage: store(), sessionStorage: (s.store = store()), fetch, URLSearchParams, HTMLImageElement: class {}, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: (f) => f(), scrollY: 0, innerHeight: 800, matchMedia: () => ({ matches: true }), addEventListener: (n, f) => win.addEventListener(n, f), ...globals })
  // 로그인 알림 한 번. 화면으로 돌아올 때도 같은 알림이 온다
  s.login = async (u, ms) => { s.session = u && { user: u, access_token: u.id }; notify('SIGNED_IN', s.session); await wait(ms) }
  s.shown = (id) => !$(id).hidden
  s.detail = (id) => $('detailScrim').fire('click', { target: { closest: (q) => (q === 'button' ? { id, dataset: {} } : null) } })
  s.openEvent = () => doc.fire('click', { target: { id: '', closest: (q) => (q === '[data-open]' ? { dataset: { open: 'e1' } } : null) } })
  await wait()
  return s
}
