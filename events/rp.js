/* 크리스마스 롤링페이퍼 — rp.html 전용 */
(function () {
'use strict';
const P = window.PX;
const CFG = window.HOA_CONFIG || {};
// 앱(iOS·안드로이드) 묶음에만 있는 로그인 모듈. 웹에서는 null
const APP_AUTH = window.HOA_APP_AUTH || null;
const sb = (CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase) ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, APP_AUTH ? APP_AUTH.clientOptions : undefined) : null;
const OPEN_AT = Date.parse('2026-12-25T00:00:00+09:00');
const CLOSE_AT = Date.parse('2027-01-01T00:00:00+09:00');
const END_AT = Date.parse('2027-01-07T00:00:00+09:00'); // 이 시각부터 롤링페이퍼가 완전히 닫힘 (서버도 막음, 운영과 같음)
const NOTE_LIMIT = 5; // 한 롤링페이퍼에 작성자당 쪽지 수 (운영과 같음)
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isOpen = () => Date.now() >= OPEN_AT;
const isClosed = () => Date.now() >= CLOSE_AT;
const isEnded = () => Date.now() >= END_AT;
const dday = () => Math.max(0, Math.ceil((OPEN_AT - Date.now()) / 864e5));

/* ── 배경 (화면설계서 R6와 같은 그림) ── */
const im = (n, v, x, y, w, extra, over) => `<img alt="" src="${P.img(n, v, over)}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;${extra || ''}">`;
const flakes = (pts) => pts.map(([x, y]) => im('flake', null, x, y, 9)).join('');
const S=[
 {id:'tree',name:'크리스마스 트리',total:18,bg:'linear-gradient(#0d1028 0 30%,#141a40 30% 60%,#1d2558 60%)',
  art:flakes([[14,30],[60,120],[320,24],[330,140],[24,220],[336,260],[110,14],[260,70],[18,330],[330,360]])+'<div style="position:absolute;left:0;right:0;bottom:0;height:70px;background:#fff;box-shadow:0 -8px 0 #cfd9e8"></div>'+im('tree',null,0,22,360),
  slots:[[180,95],[135,165],[225,165],[100,235],[180,235],[260,235],[66,305],[142,305],[218,305],[294,305]]},
 {id:'snow',name:'눈 오는 밤',total:12,bg:'linear-gradient(#141f4d 0 40%,#1b2a5a 40% 70%,#24376e 70%)',
  art:im('moon',null,24,24,56)+flakes([[120,30],[300,40],[200,120],[40,160],[330,200],[150,210],[90,90],[260,150],[320,300],[20,300]])+'<div style="position:absolute;left:0;right:0;bottom:0;height:80px;background:#fff;box-shadow:0 -8px 0 #cfd9e8"></div>'+im('house',null,48,300,264),
  slots:[[150,28],[240,28],[322,28],[50,112],[140,112],[230,112],[320,112],[90,200],[180,200],[270,200]]},
 {id:'party',name:'크리스마스 케이크',total:14,bg:'radial-gradient(rgba(255,210,63,.10) 2px,transparent 2.5px) 0 0/28px 28px,#2b1b2e',
  art:im('garland',null,0,20,360,'opacity:.6')+'<div style="position:absolute;left:0px;top:410px;width:360px;height:90px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.18) 0 20px,transparent 20px 40px),repeating-linear-gradient(0deg,#b8333a 0 20px,#9e2a31 20px 40px);box-shadow:0 -6px 0 #7a1f26"></div><div style="position:absolute;left:14px;top:436px;width:332px;height:12px;background:#e9eef6;box-shadow:0 6px 0 #b9c3d4,0 0 0 4px #5a2a1e"></div><div style="position:absolute;left:30px;top:300px;width:300px;height:136px;background:#f6e7cf;box-shadow:inset -10px 0 0 #e6d0ae,0 0 0 5px #5a2a1e"></div><div style="position:absolute;left:30px;top:410px;width:300px;height:12px;background:#d9343c;box-shadow:inset 0 -3px 0 #a3222a"></div><div style="position:absolute;left:30px;top:300px;width:300px;height:16px;background:#fffdf8;"></div><div style="position:absolute;left:36px;top:316px;width:10px;height:24px;background:#fffdf8;"></div><div style="position:absolute;left:58px;top:316px;width:10px;height:24px;background:#fffdf8;"></div><div style="position:absolute;left:76px;top:316px;width:10px;height:24px;background:#fffdf8;"></div><div style="position:absolute;left:102px;top:316px;width:10px;height:14px;background:#fffdf8;"></div><div style="position:absolute;left:124px;top:316px;width:10px;height:8px;background:#fffdf8;"></div><div style="position:absolute;left:146px;top:316px;width:10px;height:10px;background:#fffdf8;"></div><div style="position:absolute;left:172px;top:316px;width:10px;height:14px;background:#fffdf8;"></div><div style="position:absolute;left:190px;top:316px;width:10px;height:10px;background:#fffdf8;"></div><div style="position:absolute;left:208px;top:316px;width:10px;height:24px;background:#fffdf8;"></div><div style="position:absolute;left:226px;top:316px;width:10px;height:8px;background:#fffdf8;"></div><div style="position:absolute;left:244px;top:316px;width:10px;height:14px;background:#fffdf8;"></div><div style="position:absolute;left:270px;top:316px;width:10px;height:24px;background:#fffdf8;"></div><div style="position:absolute;left:292px;top:316px;width:10px;height:20px;background:#fffdf8;"></div><div style="position:absolute;left:70px;top:196px;width:220px;height:104px;background:#f6e7cf;box-shadow:inset -10px 0 0 #e6d0ae,0 0 0 5px #5a2a1e"></div><div style="position:absolute;left:70px;top:274px;width:220px;height:12px;background:#d9343c;box-shadow:inset 0 -3px 0 #a3222a"></div><div style="position:absolute;left:70px;top:196px;width:220px;height:16px;background:#fffdf8;"></div><div style="position:absolute;left:76px;top:212px;width:10px;height:8px;background:#fffdf8;"></div><div style="position:absolute;left:98px;top:212px;width:10px;height:10px;background:#fffdf8;"></div><div style="position:absolute;left:120px;top:212px;width:10px;height:14px;background:#fffdf8;"></div><div style="position:absolute;left:142px;top:212px;width:10px;height:8px;background:#fffdf8;"></div><div style="position:absolute;left:160px;top:212px;width:10px;height:24px;background:#fffdf8;"></div><div style="position:absolute;left:178px;top:212px;width:10px;height:10px;background:#fffdf8;"></div><div style="position:absolute;left:200px;top:212px;width:10px;height:14px;background:#fffdf8;"></div><div style="position:absolute;left:222px;top:212px;width:10px;height:8px;background:#fffdf8;"></div><div style="position:absolute;left:248px;top:212px;width:10px;height:20px;background:#fffdf8;"></div><div style="position:absolute;left:270px;top:212px;width:10px;height:10px;background:#fffdf8;"></div><div style="position:absolute;left:112px;top:108px;width:136px;height:88px;background:#f6e7cf;box-shadow:inset -10px 0 0 #e6d0ae,0 0 0 5px #5a2a1e"></div><div style="position:absolute;left:112px;top:170px;width:136px;height:12px;background:#d9343c;box-shadow:inset 0 -3px 0 #a3222a"></div><div style="position:absolute;left:112px;top:108px;width:136px;height:16px;background:#fffdf8;"></div><div style="position:absolute;left:118px;top:124px;width:10px;height:10px;background:#fffdf8;"></div><div style="position:absolute;left:144px;top:124px;width:10px;height:24px;background:#fffdf8;"></div><div style="position:absolute;left:170px;top:124px;width:10px;height:20px;background:#fffdf8;"></div><div style="position:absolute;left:196px;top:124px;width:10px;height:10px;background:#fffdf8;"></div><div style="position:absolute;left:218px;top:124px;width:10px;height:14px;background:#fffdf8;"></div><div style="position:absolute;left:132px;top:76px;width:10px;height:32px;background:repeating-linear-gradient(0deg,#d9343c 0 6px,#fff 6px 12px);box-shadow:0 0 0 3px #5a2a1e"></div><div style="position:absolute;left:133px;top:60px;width:8px;height:12px;background:#ffd23f;box-shadow:0 -4px 0 #ffb020"></div><div style="position:absolute;left:220px;top:76px;width:10px;height:32px;background:repeating-linear-gradient(0deg,#d9343c 0 6px,#fff 6px 12px);box-shadow:0 0 0 3px #5a2a1e"></div><div style="position:absolute;left:221px;top:60px;width:8px;height:12px;background:#ffd23f;box-shadow:0 -4px 0 #ffb020"></div><div style="position:absolute;left:36px;top:292px;width:18px;height:8px;background:#2b7a44;"></div><div style="position:absolute;left:42px;top:288px;width:6px;height:6px;background:#d9343c;"></div><div style="position:absolute;left:306px;top:292px;width:18px;height:8px;background:#2b7a44;"></div><div style="position:absolute;left:312px;top:288px;width:6px;height:6px;background:#d9343c;"></div><div style="position:absolute;left:76px;top:188px;width:18px;height:8px;background:#2b7a44;"></div><div style="position:absolute;left:82px;top:184px;width:6px;height:6px;background:#d9343c;"></div><div style="position:absolute;left:266px;top:188px;width:18px;height:8px;background:#2b7a44;"></div><div style="position:absolute;left:272px;top:184px;width:6px;height:6px;background:#d9343c;"></div>',
  slots:[[180,116],[105,214],[180,214],[255,214],[80,306],[180,306],[280,306],[80,370],[180,370],[280,370]]},
 {id:'sock',name:'크리스마스 양말',total:11,bg:'radial-gradient(#2f5a3c 2px,transparent 2.5px) 0 0/24px 24px,#244a31',
  art:'<div style="position:absolute;left:0;right:0;top:0;height:14px;background:#1d3d28"></div><div style="position:absolute;left:44px;top:24px;width:8px;height:8px;background:#c9a640"></div>'+im('bigsock','red',0,30,360,'',{K:'#6e1a22',G:'#2b7a44'})+'<div style="position:absolute;left:0;right:0;bottom:0;height:70px;background:repeating-linear-gradient(90deg,#4e2f1c 0 40px,#452a19 40px 80px)"></div>'+'<div style="position:absolute;inset:0;background:rgba(13,16,40,.22)"></div>',
  slots:[[110,80],[195,80],[280,80],[140,158],[240,158],[140,225],[240,225],[120,292],[195,292],[270,292]]},
 {id:'wreath',name:'리스',total:10,bg:'repeating-linear-gradient(0deg,#5a2228 0 16px,#521e24 16px 32px)',
  art:im('garland',null,0,20,360,'opacity:.6')+'<div style="position:absolute;left:14px;top:66px;width:332px;height:434px;background:repeating-linear-gradient(90deg,#4a2e1c 0 54px,#40281a 54px 56px);box-shadow:inset 0 0 0 6px #2e1c12"></div><div style="position:absolute;left:316px;top:300px;width:12px;height:12px;background:#c9a640"></div>'+im('wreath',null,15,82,330,'opacity:.9')+'<div style="position:absolute;inset:0;background:rgba(13,16,40,.15)"></div>',
  slots:[[180,90],[262,117],[313,187],[313,273],[262,343],[180,370],[98,343],[47,273],[47,187],[98,117]]},
 {id:'snowman',name:'눈사람',total:13,bg:'linear-gradient(#1a1d4a 0 35%,#252a63 35% 60%,#323a7a 60%)',
  art:flakes([[20,30],[330,40],[300,200],[30,230],[180,20],[100,120],[250,90],[340,300],[10,330],[140,60]])+'<div style="position:absolute;left:-60px;width:300px;top:330px;height:220px;border-radius:50%;background:#e6eef8"></div><div style="position:absolute;right:-80px;width:320px;top:350px;height:220px;border-radius:50%;background:#dbe5f3"></div><div style="position:absolute;left:0;right:0;bottom:0;height:70px;background:#fff;box-shadow:0 -6px 0 #cfd9e8"></div>'+im('pine',null,-6,300,48,'opacity:.7')+im('pine',null,322,312,42,'opacity:.7')+im('bigsnowman','red',15,40,330,'',{K:'#8a97b8',T:'#2e3360',w:'#c9d4e8',B:'#5a3a2a',A:'#b8333a',a:'#d65a60'}),
  slots:[[180,44],[40,245],[130,255],[230,255],[320,245],[80,318],[180,318],[280,318],[130,385],[230,385]]}
];const BG = {}; S.forEach((s) => { BG[s.id] = s; });
const DECOS = P.list, COLORS = P.colors;
const PAPERS = [{ id: 'cream', name: '크림 노트' }, { id: 'check', name: '체크' }, { id: 'snow', name: '눈꽃' }, { id: 'letter', name: '편지지' }];
const LIST_PAGE = 30;
const TABS = [{ id: 'orn', name: '오너먼트' }, { id: 'food', name: '간식' }, { id: 'item', name: '소품' }];

/* ── 데이터 (서버 호출은 여기에만) ──
 * 화면은 DB 를 직접 부르지 않는다. 데이터는 모두 개미지옥 백엔드(CFG.apiBase)로, 로그인 토큰을 Bearer 로 붙여서.
 * Supabase 는 로그인(세션)에만 쓴다. 아래 메서드 이름·돌려주는 모양은 베타와 같아서 나머지 코드는 그대로다. */
const API = (CFG.apiBase || '').replace(/\/+$/, '');
let myId = null; // 로그인한 사람 id(세션에서). 서버가 주는 mine(내 것인지)을 화면이 쓰는 owner_id 비교 모양으로 바꿀 때 씀
async function call(method, path, body) {
  if (!API) throw { message: 'no_api', status: 0 };
  const h = {};
  try { const { data } = await sb.auth.getSession(); const t = data && data.session && data.session.access_token; if (t) h.Authorization = 'Bearer ' + t; } catch (_) {}
  let b;
  if (body !== undefined) { b = JSON.stringify(body); h['Content-Type'] = 'application/json'; }
  let res;
  try { res = await fetch(API + path, { method, headers: h, body: b }); } catch (_) { throw { message: 'network', status: 0 }; }
  const txt = await res.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (_) {}
  // 401(토큰 없음·만료)은 화면 안내가 같도록 login_required 로 묶는다
  if (!res.ok) throw { message: res.status === 401 ? 'login_required' : ((j && j.error) || ('http_' + res.status)), status: res.status };
  return j;
}
const enc = encodeURIComponent;
/* 이용 규칙 동의: 동의 전(terms_ok:false)이거나 서버가 terms_required 를 주면 창을 띄우고, 동의하면 하던 요청을 이어서 보낸다.
   terms_ok 를 모르는(값이 없는) 서버에서는 띄우지 않는다 */
let termsOk, termsDone = null;
function askTerms() {
  const m = $('modal');
  m.innerHTML = `<div class="note p-cream" role="document" style="padding-top:20px"><p><b>이용 규칙에 동의해 주세요</b></p>
    <p style="margin-top:8px">욕설·괴롭힘, 혐오·차별, 성적인 글, 사칭과 광고는 쓸 수 없어요. 어기면 글이 지워지거나 이용이 제한될 수 있어요.</p>
    <p style="margin-top:8px"><a href="/events/terms.html" target="_blank" rel="noopener" style="color:inherit">이용 규칙 전체 보기</a></p>
    <div class="stack" style="margin-top:14px"><button type="button" class="btn" data-act="terms-ok">동의하고 계속하기</button><button type="button" class="btn ghost" data-act="close">나중에 할게요</button></div></div>`;
  m.hidden = false; m.querySelector('[data-act=terms-ok]').focus();
  return new Promise((r) => { termsDone = r; });
}
function closeModal(ok) { $('modal').hidden = true; const r = termsDone; termsDone = null; if (r) r(ok === true); }
async function write(method, path, body) {
  if (termsOk === false && !(await askTerms())) throw { message: 'terms_cancelled' };
  try { return await call(method, path, body); } catch (e) {
    if (e.message !== 'terms_required') throw e;
    if (!(await askTerms())) throw { message: 'terms_cancelled' };
    return call(method, path, body);
  }
}
// 서버는 주인 id 를 주지 않고 mine 만 준다 → 내 것이면 owner_id 에 내 id 를 넣어 베타와 같은 모양으로
const asPaper = (d) => (d ? { id: d.id, title: d.title, bg: d.bg, owner_id: d.mine ? myId : null, owner_nick: d.owner_nick || '' } : null);
const api = {
  async session() { const { data } = await sb.auth.getSession(); const u = data.session ? data.session.user : null; myId = u ? u.id : null; return u; },
  async member() { const me = await call('GET', '/me'); termsOk = me ? me.terms_ok : undefined; return me && me.member ? { nickname: me.member.nickname } : null; },
  async myPaper() { const r = await call('GET', '/rp/mine'); return asPaper(r && r.paper); },
  async paper(id) {
    try { return asPaper(await call('GET', '/rp/papers/' + enc(id))); }
    catch (e) { if (e && (e.status === 404 || e.status === 400)) return null; throw e; } // 없는·잘못된 링크 → '찾을 수 없어요'
  },
  async create(uid, title, bg) { const r = await write('POST', '/rp/papers', { title, bg }); return r.id; }, // 운영은 만든 사람 닉네임을 회원 닉네임에서 붙임(따로 저장 안 함)
  async setOwnerNick() {}, // 위와 같은 이유로 할 일 없음
  async list(offset) { return (await call('GET', '/rp/list?offset=' + (offset || 0))) || []; },
  async random(exclude) { const r = await call('GET', '/rp/random' + (exclude ? '?exclude=' + enc(exclude) : '')); return (r && r.id) || null; },
  async setBg(id, bg) { await write('PUT', '/rp/papers/' + enc(id) + '/bg', { bg }); },
  async board(id) { return (await call('GET', '/rp/papers/' + enc(id) + '/board')) || []; },
  async open(id) { return (await call('GET', '/rp/papers/' + enc(id) + '/open')) || []; },
  async add(n) { return write('POST', '/rp/papers/' + enc(n.paper) + '/notes', { nick: n.nick, deco: n.deco, color: n.color, style: n.style, body: n.body, page: n.page, slot: n.slot }); },
  async hide(noteId) { await call('POST', '/rp/notes/' + enc(noteId) + '/hide'); },
  async login() { const { error } = APP_AUTH ? await APP_AUTH.login('kakao') : await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: location.origin + location.pathname + location.search } }); if (error) throw error; }
};

/* ── 상태 ── */
const st = { user: null, nick: '', paper: null, notes: [], opened: null, page: 0, view: 'loading',
  draft: { tab: 'orn', deco: 'heart', color: 'red', style: 'cream', body: '', nick: '', page: null, slot: null }, bgPick: 'tree', title: '', list: [], listMore: false, mine: null, wstep: 1 };
const DRAFT_KEY = 'hoa_rp_draft', AFTER_KEY = 'hoa_rp_after';
const ss = { get(k) { try { return sessionStorage.getItem(k); } catch (_) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (_) {} }, del(k) { try { sessionStorage.removeItem(k); } catch (_) {} } };

function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2600); }
function errMsg(e) {
  const m = String((e && (e.message || e.details)) || e);
  if (m === 'banned_word') return '쓸 수 없는 표현이 들어 있어요. 다른 말로 바꿔 주세요';
  if (m === 'terms_cancelled' || m === 'terms_required') return '이용 규칙에 동의하면 이어서 할 수 있어요';
  if (m === 'bad_version') return '이용 규칙이 새로 바뀌었어요. 화면을 새로고침해 주세요';
  if (m === 'blocked') return '이용이 제한된 계정이에요. 운영진에게 문의해 주세요';
  if (/limit_\d/.test(m)) return '한 롤링페이퍼에는 쪽지를 ' + NOTE_LIMIT + '개까지 남길 수 있어요';
  if (/ended/.test(m)) return '크리스마스 롤링페이퍼가 끝났어요';
  if (/own_paper/.test(m)) return '내 롤링페이퍼에는 쪽지를 남길 수 없어요';
  if (/closed/.test(m)) return '12월 31일로 마감됐어요';
  if (/login_required|JWT/.test(m)) return '로그인 후 다시 시도해 주세요';
  if (/duplicate|unique/.test(m)) return '이미 롤링페이퍼를 만들었어요';
  return '잠시 후 다시 시도해 주세요';
}
// 앱(Capacitor)은 출처가 capacitor://localhost·https://localhost 라 공유 주소를 웹 사이트 주소로 만든다.
// CFG.siteOrigin 은 앱 묶음의 config.js 에만 붙는다(mobile/scripts/copy-web.mjs). 웹 config.js 에는 없어 예전 그대로.
const SITE = typeof CFG.siteOrigin === 'string' && /^https:\/\/[^/]+$/i.test(CFG.siteOrigin.trim()) ? CFG.siteOrigin.trim() : '';
const paperUrl = (id) => (SITE ? SITE + '/events/rp.html' : location.origin + location.pathname) + '?p=' + encodeURIComponent(id);
// 링크 복사·다른 앱 공유용: 붙여 넣으면 미리보기에 롤링페이퍼 제목이 나오는 공유 주소(열면 곧바로 위 주소로 이동)
const shareUrl = (id) => (SITE || location.origin) + '/events/rp/s/' + encodeURIComponent(id);

/* ── 장면 그리기 ── */
function sceneHTML(bgId, items) {
  const s = BG[bgId] || BG.tree;
  return `<div class="scene" style="background:${s.bg}">${s.art}${items || ''}</div>`;
}
function fitStages() {
  document.querySelectorAll('.stage').forEach((st2) => {
    const box = st2.classList.contains('fit') ? st2.parentElement : null;
    let k;
    if (box) {
      st2.style.width = '0px'; st2.style.height = '0px';
      k = Math.min((box.clientWidth - 8) / 360, (box.clientHeight - 8) / 500);
      k = Math.max(0.3, k);
      st2.style.width = Math.round(360 * k + 8) + 'px';
    } else k = st2.clientWidth / 360;
    st2.style.height = Math.round(500 * k + (box ? 8 : 0)) + 'px';
    const sc = st2.querySelector('.scene'); if (sc) sc.style.transform = `scale(${k})`;
  });
}
window.addEventListener('resize', fitStages);
function ornHTML(n, s, tap) {
  const sl = s.slots[n.slot]; if (!sl) return '';
  const [cx, y] = sl;
  return `<button type="button" class="orn${n.mine ? ' mine' : ''}${tap ? ' tap' : ''}" ${tap ? `data-note="${esc(n.id)}"` : 'tabindex="-1" aria-disabled="true"'} style="left:${cx - 38}px;top:${y}px" aria-label="${esc(n.nick)}님의 장식">
    <img alt="" src="${P.img(n.deco, n.color)}"><b>${esc(n.nick)}</b></button>`;
}
function pageCount(s) { const max = st.notes.reduce((m, n) => Math.max(m, n.page), 0); return Math.max(1, max + 1); }
function pagerHTML(total) {
  if (total <= 1) return '';
  return `<div class="pager"><button type="button" data-pg="-1" aria-label="이전 페이지" ${st.page <= 0 ? 'disabled' : ''}>&lt;</button>
    <span>${st.page + 1} / ${total}</span><span class="dots">${Array.from({ length: total }, (_, i) => `<i class="${i === st.page ? 'on' : ''}"></i>`).join('')}</span>
    <button type="button" data-pg="1" aria-label="다음 페이지" ${st.page >= total - 1 ? 'disabled' : ''}>&gt;</button></div>`;
}

/* ── 화면: 만들기 ── */
function viewCreate() {
  if (isClosed()) {
    return `<div class="screen"><div class="top"><a href="/events/" aria-label="캘린더로">&lt;</a><span class="chip" style="color:var(--muted)">마감</span></div>
      <div class="stagebox"><div class="stage fit">${sceneHTML('tree', '')}</div></div>
      <header class="bhead" style="margin-top:14px"><h1 class="h1">크리스마스 롤링페이퍼가 마감됐어요</h1><p class="sub">만들어진 롤링페이퍼는 1월 6일까지 구경할 수 있어요. 내년에 또 만나요!</p></header>
      <div class="dock"><a class="btn ghost" href="${location.pathname}?view=list">모든 롤링페이퍼 보기</a></div></div>`;
  }
  if (!st.user) {
    return `<div class="screen"><div class="top"><a href="/events/" aria-label="캘린더로">&lt;</a><span class="chip" style="color:var(--gold)">~ 12.31</span></div>
      <div class="stagebox"><div class="stage fit">${sceneHTML('tree', '')}</div></div>
      <header class="bhead" style="margin-top:14px"><h1 class="h1">크리스마스 롤링페이퍼</h1>
      <p class="sub">내 롤링페이퍼를 만들고 링크를 보내면 친구들이 장식을 골라 쪽지를 달아 줘요. 쪽지는 12월 25일에 열려요.</p></header>
      <div class="dock"><button type="button" class="btn kakao" data-act="login-create">카카오로 시작하기</button><div class="links"><button type="button" data-act="random">랜덤으로 놀러가기</button><a href="${location.pathname}?view=list">모든 롤링페이퍼 보기</a></div></div></div>`;
  }
  return `<div class="top"><a href="/events/" aria-label="캘린더로">&lt;</a><span style="font-size:15px;font-weight:700">롤링페이퍼 만들기</span><span style="width:40px"></span></div>
    <div class="sec"><label class="lab" for="rp-title">제목</label>
      <input id="rp-title" class="field" maxlength="20" value="${esc(st.title)}"><div class="hint">20자까지 · 나중에 바꿀 수 없어요</div></div>
    <div class="sec"><div class="lab">배경 고르기 <span>${esc(BG[st.bgPick].name)}</span></div>
      <div class="grid3" role="radiogroup" aria-label="배경">${S.map((s) => `<button type="button" class="pick" role="radio" aria-checked="${s.id === st.bgPick}" data-bg="${s.id}"><div class="bgthumb">${sceneHTML(s.id, '')}</div><span class="bgname">${esc(s.name)}</span></button>`).join('')}</div>
      <div class="hint">배경은 만든 뒤에도 바꿀 수 있어요</div></div>
    <p class="hint" style="text-align:center">개봉 전엔 장식과 닉네임만 보여요 · 12/25 0시 개봉 · 12/31 마감 · 1/6까지 열람</p>
    <div class="sec stack"><button type="button" class="btn" data-act="create">만들고 링크 받기</button><div class="links"><button type="button" data-act="random">랜덤으로 놀러가기</button><a href="${location.pathname}?view=list">모든 롤링페이퍼 보기</a></div></div>`;
}

/* ── 화면: 보드 (한 화면: 상단 · 장면 · 하단 고정 버튼) ── */
function mineLink() {
  if (st.mine) return `<div class="links"><a href="${location.pathname}?p=${encodeURIComponent(st.mine.id)}">내 롤링페이퍼 보기</a></div>`;
  return isClosed() ? '' : `<div class="links"><a href="${location.pathname}">나도 롤링페이퍼 만들기</a></div>`;
}
function viewBoard() {
  const p = st.paper, s = BG[p.bg] || BG.tree, owner = st.user && st.user.id === p.owner_id;
  const total = pageCount(s), cnt = st.notes.length;
  const canRead = owner && isOpen() && st.opened;
  const items = st.notes.filter((n) => n.page === st.page).map((n) => ornHTML(n, s, !!canRead)).join('');
  let head;
  if (owner && isOpen()) head = `<h1 class="h1">메리 크리스마스! <em>${cnt}개</em>의 쪽지가 열렸어요</h1><p class="sub">장식을 누르면 쪽지를 읽을 수 있어요 · <span style="color:var(--gold)">1월 6일까지</span> 볼 수 있어요</p>`;
  else if (owner) head = `<h1 class="h1">${esc(st.nick || '나')} 님에게 쪽지 <em>${cnt}개</em>가 도착했어요!</h1><p class="sub">${cnt === 0 ? '아직 쪽지가 없어요. 링크를 보내 첫 쪽지를 받아 보세요!' : '받은 쪽지는 <span style="color:var(--gold)">12월 25일</span>부터 1월 6일까지 볼 수 있어요'}</p>`;
  else head = `<h1 class="h1">${esc(p.title)}</h1><p class="sub">쪽지 ${cnt}개 · ${isOpen() ? '주인에게 열렸어요' : '12월 25일에 열려요'}</p>`;
  const chip = isClosed() ? '<span class="chip" style="color:var(--muted)">마감</span>' : isOpen() ? '<span class="chip" style="color:#7bd389">OPEN</span>' : `<span class="chip" style="color:var(--gold)">D-${dday()}</span>`;
  let dock;
  if (owner) {
    dock = `${canRead ? `<button type="button" class="btn green" data-act="save-all" ${st.opened.length ? '' : 'disabled'}>받은 쪽지 이미지로 저장 · 1월 6일까지</button>` : ''}${isClosed() ? '' : '<button type="button" class="btn kakao" data-act="share-open" aria-haspopup="dialog">링크 공유하기</button>'}
      <div class="tools two"><button type="button" class="tool" data-act="random">랜덤으로 놀러가기</button><a class="tool" href="${location.pathname}?view=list">모든 롤링페이퍼 보기</a></div>
      ${isClosed() ? '' : `<button type="button" class="editbtn" data-act="edit"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" shape-rendering="crispEdges"><path fill="currentColor" d="M9 1h2v1h1v1h1v2h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v1H2v-4h1V8h1V7h1V6h1V5h1V4h1V3h1V1zM3 9v2h2v-1H4V9H3z"/></svg>배경 바꾸기</button>`}`;
  } else if (isClosed()) {
    dock = `<div class="banner">12월 31일로 마감됐어요. 내년에 또 만나요!</div>
      <div class="tools two"><button type="button" class="tool" data-act="random">랜덤으로 놀러가기</button><a class="tool" href="${location.pathname}?view=list">모든 롤링페이퍼 보기</a></div>${mineLink()}`;
  } else {
    dock = `<button type="button" class="btn" data-act="write">장식 달고 쪽지 남기기</button>
      <div class="tools two"><button type="button" class="tool" data-act="random">랜덤으로 놀러가기</button><a class="tool" href="${location.pathname}?view=list">모든 롤링페이퍼 보기</a></div>${mineLink()}`;
  }
  return `<div class="screen"><div class="top"><a href="/events/" aria-label="캘린더로">&lt;</a>${chip}</div>
    <header class="bhead">${head}</header>
    <div class="stagebox"><div class="stage fit">${sceneHTML(p.bg, items)}</div></div>${pagerHTML(total)}
    <div class="dock">${dock}</div></div>`;
}

/* ── 화면: 배경 바꾸기 ── */
function viewEdit() {
  return `<div class="top"><button type="button" class="back" data-act="back" aria-label="뒤로">&lt;</button><span style="font-size:15px;font-weight:700">배경 바꾸기</span><span style="width:40px"></span></div>
    <div class="lab">배경 <span>${esc(BG[st.bgPick].name)}</span></div>
    <div class="grid3" role="radiogroup" aria-label="배경">${S.map((s) => `<button type="button" class="pick" role="radio" aria-checked="${s.id === st.bgPick}" data-bg="${s.id}"><div class="bgthumb">${sceneHTML(s.id, '')}</div><span class="bgname">${esc(s.name)}</span></button>`).join('')}</div>
    <p class="hint">쪽지 장식은 같은 번호 자리로 옮겨져요.</p>
    <div class="sec"><button type="button" class="btn" data-act="save-edit">이 배경으로 바꾸기</button></div>`;
}

/* ── 화면: 쪽지 쓰기 ── */
function viewWrite() {
  const d = st.draft, deco = DECOS.find((x) => x.id === d.deco), col = COLORS.find((c) => c.id === d.color);
  const title = `<span style="font-size:14px;font-weight:700;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(st.paper.title)}</span>`;
  if (st.wstep === 2) {
    const s = BG[st.paper.bg] || BG.tree, total = pageCount(s) + (st.notes.length && st.notes.filter((n) => n.page === pageCount(s) - 1).length >= s.slots.length ? 1 : 0);
    const taken = new Set(st.notes.filter((n) => n.page === st.page).map((n) => n.slot));
    const items = st.notes.filter((n) => n.page === st.page).map((n) => ornHTML(n, s, false)).join('') +
      s.slots.map(([cx, y], i) => taken.has(i) ? '' : `<button type="button" class="slot${d.page === st.page && d.slot === i ? ' on' : ''}" data-slot="${i}" style="left:${cx - 22}px;top:${y - 2}px" aria-label="${d.page === st.page && d.slot === i ? '고른 자리, 다시 누르면 취소' : '여기에 달기'}" aria-pressed="${d.page === st.page && d.slot === i}">${d.page === st.page && d.slot === i ? `<img alt="" src="${P.img(d.deco, d.color)}"><b>${esc(d.nick || st.nick || '익명')}</b>` : '<i aria-hidden="true"></i>'}</button>`).join('');
    return `<div class="screen"><div class="top"><button type="button" class="back" data-act="wback" aria-label="쪽지 꾸미기로 돌아가기">&lt;</button>${title}<span class="chip" style="color:var(--gold)">2/2</span></div>
      <header class="bhead"><h1 class="h1">어디에 달까요?</h1><p class="sub">${d.slot == null ? '+ 를 눌러 자리를 고르세요. 그냥 두면 빈자리에 달려요' : '여기에 달게요 ✓' + (total > 1 ? ' · ' + (d.page + 1) + '페이지' : '')}</p></header>
      <div class="stagebox"><div class="stage fit">${sceneHTML(st.paper.bg, items)}</div></div>${pagerHTML(Math.max(total, 1))}
      <div class="dock"><button type="button" class="btn" data-act="send">${st.user ? '장식 달고 쪽지 남기기' : '카카오 로그인하고 남기기'}</button>
        <p class="hint" style="text-align:center;margin:0">한 롤링페이퍼에 ${NOTE_LIMIT}개까지 남길 수 있어요</p></div></div>`;
  }
  return `<div class="top"><button type="button" class="back" data-act="back" aria-label="뒤로">&lt;</button>${title}<span class="chip" style="color:var(--gold)">1/2</span></div>
    <div class="sec" style="margin-top:6px"><label class="lab" for="rp-nick">보이는 이름</label>
      <input id="rp-nick" class="field" maxlength="12" value="${esc(d.nick)}" placeholder="${esc(st.nick || '닉네임')}">
      <div class="hint">카카오 닉네임이 기본으로 들어가요. 바꿔도 되고 그대로 둬도 돼요. 개봉 전에는 장식과 이 이름만 보여요.</div></div>
    <div class="sec"><div class="lab">쪽지 쓰기</div>
      <div class="note p-${d.style}"><img alt="${esc(col.name + ' ' + deco.name)} 장식" src="${P.img(d.deco, d.color)}">
        <label for="rp-body" style="position:absolute;width:1px;height:1px;overflow:hidden">쪽지 내용</label>
        <textarea id="rp-body" maxlength="200" placeholder="한마디 남겨 주세요">${esc(d.body)}</textarea>
        <div class="meta"><span style="opacity:.6" id="rp-cnt">${d.body.length} / 200</span><b>From. ${esc(d.nick || st.nick || '익명')}</b></div></div></div>
    <div class="sec"><div class="lab">장식 <span>${esc(deco.name)}</span></div>
      <div class="tabs" role="tablist" aria-label="장식 종류">${TABS.map((t) => `<button type="button" role="tab" aria-selected="${t.id === d.tab}" data-tab="${t.id}">${t.name}</button>`).join('')}</div>
      <div class="grid4" role="radiogroup" aria-label="장식">${DECOS.filter((x) => x.cat === d.tab).map((x) => `<button type="button" class="pick deco" role="radio" aria-checked="${x.id === d.deco}" data-deco="${x.id}"><img alt="" src="${P.img(x.id, d.color)}"><span>${esc(x.name)}</span></button>`).join('')}</div></div>
    <div class="sec"><div class="lab">장식 색 <span>${esc(col.name)}</span></div>
      <div class="grid6" role="radiogroup" aria-label="장식 색">${COLORS.map((c) => `<button type="button" class="pick sw" role="radio" aria-checked="${c.id === d.color}" aria-label="${esc(c.name)}" data-color="${c.id}"><i style="background:${c.hex}"></i></button>`).join('')}</div></div>
    <div class="sec"><div class="lab">쪽지지 <span>${esc(PAPERS.find((x) => x.id === d.style).name)}</span></div>
      <div class="grid4" role="radiogroup" aria-label="쪽지지">${PAPERS.map((x) => `<button type="button" class="pick paperbtn" role="radio" aria-checked="${x.id === d.style}" data-style="${x.id}"><i class="p-${x.id}"></i><span>${x.name}</span></button>`).join('')}</div></div>
    <div class="sec wnext"><button type="button" class="btn" data-act="wnext">다음 · 달 자리 고르기</button></div>`;
}

function viewDone() {
  const p = st.paper, who = p.owner_nick ? esc(p.owner_nick) + '님' : '친구';
  const mine = st.mine ? `<a class="tool" href="${location.pathname}?p=${encodeURIComponent(st.mine.id)}">내 롤링페이퍼 보기</a>` : `<a class="tool mk" href="${location.pathname}">나도 롤링페이퍼 만들기</a>`;
  return `<div class="screen"><div class="top"><a href="/events/" aria-label="캘린더로">&lt;</a><span></span></div>
    <div class="stagebox"><div class="stage fit">${sceneHTML(p.bg, st.notes.filter((n) => n.page === st.page).map((n) => ornHTML(n, BG[p.bg], false)).join(''))}</div></div>
    <header class="bhead" style="margin-top:14px"><h1 class="h1">쪽지를 달았어요!</h1><p class="sub">12월 25일에 ${who}에게 열려요</p></header>
    <div class="dock">${isClosed() ? '' : '<button type="button" class="btn" data-act="random">다른 롤링페이퍼에도 남기기</button>'}
      <button type="button" class="tool" data-act="back">${who === '친구' ? '롤링페이퍼로 돌아가기' : who + ' 롤링페이퍼로 돌아가기'}</button>${mine}</div></div>`;
}

/* ── 화면: 모든 롤링페이퍼 ── */
function listItemHTML(r) {
  const done = r.my_count >= NOTE_LIMIT;
  const badge = done ? `<span class="badge done">다 남겼어요 ${NOTE_LIMIT}/${NOTE_LIMIT}</span>` : r.my_count > 0 ? `<span class="badge">내 쪽지 ${r.my_count}/${NOTE_LIMIT}</span>` : (r.note_count === 0 && !isClosed() ? '<span class="badge new">첫 쪽지를 남겨 주세요</span>' : '');
  return `<li><a class="litem" href="${location.pathname}?p=${encodeURIComponent(r.id)}">
    <span class="lthumb" aria-hidden="true">${sceneHTML(r.bg, '')}</span>
    <span class="linfo"><b>${esc(r.title)}</b><small>${r.owner_nick ? 'by ' + esc(r.owner_nick) + ' · ' : ''}${esc((BG[r.bg] || BG.tree).name)}</small>
      <span class="lmeta"><span>쪽지 ${r.note_count}개</span>${badge}</span></span>
    <span class="larrow" aria-hidden="true">&gt;</span></a></li>`;
}
function viewList() {
  const back = st.paper ? `<button type="button" class="back" data-act="back" aria-label="뒤로">&lt;</button>` : `<a href="${location.pathname}" aria-label="내 롤링페이퍼로">&lt;</a>`;
  const body = st.list.length
    ? `<ul class="llist">${st.list.map(listItemHTML).join('')}</ul>${st.listMore ? '<div class="sec"><button type="button" class="btn ghost" data-act="more">더 보기</button></div>' : ''}`
    : `<div class="empty">아직 공개된 롤링페이퍼가 없어요.<br>먼저 만들고 링크를 보내 보세요!</div>`;
  return `<div class="top">${back}<span style="font-size:15px;font-weight:700">모든 롤링페이퍼</span><span style="width:40px"></span></div>
    <p class="sub" style="margin-top:0">${isClosed() ? '12월 31일로 마감됐어요. 1월 6일까지 구경할 수 있어요.' : '쪽지가 적은 롤링페이퍼부터 보여요. 한마디씩 남겨 주세요!'}</p>
    <div class="sec">${isClosed() ? '' : '<button type="button" class="btn" data-act="random">랜덤으로 놀러가기</button>'}</div>
    ${body}`;
}
async function loadList(more) {
  const rows = await api.list(more ? st.list.length : 0);
  st.list = more ? st.list.concat(rows) : rows;
  st.listMore = rows.length === LIST_PAGE;
}
async function goRandom(btn) {
  if (btn) btn.disabled = true;
  const id = await api.random(st.paper && st.paper.id);
  if (!id) { if (btn) btn.disabled = false; toast('지금은 놀러갈 롤링페이퍼가 없어요'); return; }
  history.pushState(null, '', '?p=' + encodeURIComponent(id));
  st.page = 0; st.opened = null; st.draft = { tab: 'orn', deco: 'heart', color: 'red', style: 'cream', body: '', nick: '', page: null, slot: null };
  await loadPaper(id); st.view = st.view === 'missing' ? 'missing' : 'board'; render(); window.scrollTo(0, 0);
}

/* ── 화면: 끝 (1/7 0시부터) ── */
function viewEnded() {
  return `<div class="screen"><div class="top"><a href="/events/" aria-label="캘린더로">&lt;</a><span class="chip" style="color:var(--muted)">END</span></div>
    <div class="stagebox"><div class="stage fit">${sceneHTML('tree', '')}</div></div>
    <header class="bhead" style="margin-top:14px"><h1 class="h1">크리스마스 롤링페이퍼가 끝났어요</h1><p class="sub">함께해 줘서 고마워요. 내년 크리스마스에 또 만나요!</p></header>
    <div class="dock"><a class="btn ghost" href="/events/">캘린더로 돌아가기</a></div></div>`;
}

/* ── 그리기 ── */
function render() {
  const app = $('app');
  if (!sb) { app.innerHTML = '<div class="empty">아직 서비스 설정이 끝나지 않았어요</div>'; return; }
  const v = st.view;
  app.innerHTML = v === 'create' ? viewCreate() : v === 'board' ? viewBoard() : v === 'edit' ? viewEdit() : v === 'write' ? viewWrite() : v === 'done' ? viewDone() : v === 'list' ? viewList() : v === 'ended' ? viewEnded()
    : v === 'missing' ? `<div class="top"><a href="/events/" aria-label="캘린더로">&lt;</a><span></span></div><div class="empty">롤링페이퍼를 찾을 수 없어요.<br>링크가 바뀌었거나 지워졌을 수 있어요.</div><div class="stack"><a class="btn ghost" href="${location.pathname}?view=list">모든 롤링페이퍼 보기</a>${isClosed() ? '' : `<a class="btn" href="${location.pathname}">내 롤링페이퍼로 가기</a>`}</div>` : '<div class="empty">불러오는 중이에요…</div>';
  app.classList.toggle('is-screen', !!app.querySelector('.screen'));
  fitStages();
}

function openNote(id) {
  const n = (st.opened || []).find((x) => x.id === id); if (!n) return;
  const m = $('modal');
  m.innerHTML = `<div class="note p-${esc(n.paper_style)}"><img alt="" src="${P.img(n.deco, n.color)}">
    <button type="button" class="x" data-act="close" aria-label="닫기">X</button>
    <p>${esc(n.body)}</p><div class="from">From. ${esc(n.nick)}</div>
    <div class="meta" style="margin-top:12px;padding-top:10px;border-top:2px dashed rgba(0,0,0,.2)"><button type="button" data-act="hide" data-id="${esc(n.id)}" style="border:0;background:none;cursor:pointer;opacity:.7">숨기기</button><span style="opacity:.6">${st.opened.indexOf(n) + 1} / ${st.opened.length}</span><button type="button" data-act="save-one" data-id="${esc(n.id)}" style="border:0;background:none;cursor:pointer;font-weight:700;text-decoration:underline">이 쪽지 저장</button></div></div>`;
  m.hidden = false; m.querySelector('[data-act=close]').focus();
}

/* ── 동작 ── */
async function loadPaper(id) {
  st.paper = await api.paper(id);
  if (!st.paper) { st.view = 'missing'; return; }
  st.bgPick = st.paper.bg;
  st.notes = await api.board(id);
  if (st.user && st.user.id === st.paper.owner_id && !st.paper.owner_nick && st.nick && !isClosed()) {
    api.setOwnerNick(id, st.nick.slice(0, 12)).then(() => { st.paper.owner_nick = st.nick.slice(0, 12); }).catch(() => {});
  }
  if (st.user && st.user.id === st.paper.owner_id && isOpen()) {
    try { st.opened = await api.open(id); } catch (_) { st.opened = null; }
  }
}
async function loadMine() {
  const mine = st.mine || await api.myPaper(st.user.id);
  if (mine) { history.replaceState(null, '', '?p=' + encodeURIComponent(mine.id)); await loadPaper(mine.id); st.view = 'board'; }
  else st.view = 'create';
}

async function onClick(e) {
  const t = e.target.closest('button,[data-act]'); if (!t) return;
  const d = st.draft, act = t.dataset.act;
  if (t.dataset.bg) { st.bgPick = t.dataset.bg; render(); return; }
  if (t.dataset.tab) { d.tab = t.dataset.tab; render(); return; }
  if (t.dataset.deco) { d.deco = t.dataset.deco; render(); return; }
  if (t.dataset.color) { d.color = t.dataset.color; render(); return; }
  if (t.dataset.style) { d.style = t.dataset.style; render(); return; }
  if (t.dataset.slot) { const i = +t.dataset.slot; if (d.slot === i && d.page === st.page) { d.slot = null; d.page = null; } else { d.slot = i; d.page = st.page; } render(); return; }
  if (t.dataset.pg) { st.page = Math.max(0, st.page + +t.dataset.pg); render(); return; }
  if (t.dataset.note) { openNote(t.dataset.note); return; }
  try {
    if (act === 'login-create') { ss.set(AFTER_KEY, 'create'); await api.login(); }
    else if (act === 'create') {
      const title = ($('rp-title').value || '').trim();
      if (!title) { toast('제목을 적어 주세요'); return; }
      t.disabled = true;
      const id = await api.create(st.user.id, title, st.bgPick, (st.nick || '').slice(0, 12)); st.mine = { id };
      history.replaceState(null, '', '?p=' + encodeURIComponent(id)); await loadPaper(id); st.view = 'board'; render(); toast('롤링페이퍼를 만들었어요! 링크를 보내 보세요');
    } else if (act === 'share-open') openSheet(t);
    else if (act === 'sheet-close') closeSheet();
    else if (act === 'share') { closeSheet(); await share(); }
    else if (act === 'native') { closeSheet(); await nativeShare(); }
    else if (act === 'copy') { closeSheet(); await copyLink(); }
    else if (act === 'edit') { st.bgPick = st.paper.bg; st.view = 'edit'; render(); window.scrollTo(0, 0); }
    else if (act === 'save-edit') {
      if (st.bgPick === st.paper.bg) { st.view = 'board'; render(); return; }
      t.disabled = true; await api.setBg(st.paper.id, st.bgPick); st.paper.bg = st.bgPick; st.page = 0;
      st.view = 'board'; render(); toast('배경을 바꿨어요');
    }
    else if (act === 'write') { if (!d.nick) d.nick = st.nick; st.page = Math.max(0, pageCount() - 1); st.wstep = 1; st.view = 'write'; render(); window.scrollTo(0, 0); }
    else if (act === 'back') { if (st.view === 'list' && st.paper) history.pushState(null, '', '?p=' + encodeURIComponent(st.paper.id)); st.view = 'board'; st.page = 0; render(); }
    else if (act === 'send') await send(t);
    else if (act === 'wnext') {
      const body = d.body.trim(), nick = (d.nick || st.nick || '').trim();
      if (!body) { toast('쪽지 내용을 적어 주세요'); $('rp-body').focus(); return; }
      if (!nick) { toast('보이는 이름을 적어 주세요'); $('rp-nick').focus(); return; }
      $('toast').hidden = true; st.wstep = 2; st.page = d.page != null ? d.page : Math.max(0, pageCount() - 1); render(); window.scrollTo(0, 0);
    }
    else if (act === 'wback') { st.wstep = 1; render(); window.scrollTo(0, 0); }
    else if (act === 'save-all') { t.disabled = true; try { await saveImages(st.opened); } finally { t.disabled = false; } }
    else if (act === 'save-one') { const n = (st.opened || []).find((x) => x.id === t.dataset.id); if (n) await saveImages([n]); }
    else if (act === 'random') await goRandom(t);
    else if (act === 'more') { t.disabled = true; await loadList(true); render(); }
    else if (act === 'terms-ok') { t.disabled = true; await call('POST', '/me/terms', { version: CFG.termsVersion }); termsOk = true; closeModal(true); }
    else if (act === 'close') closeModal();
    else if (act === 'hide') { await api.hide(t.dataset.id); $('modal').hidden = true; st.notes = st.notes.filter((n) => n.id !== t.dataset.id); st.opened = (st.opened || []).filter((n) => n.id !== t.dataset.id); render(); toast('쪽지를 숨겼어요'); }
  } catch (err) { t.disabled = false; toast(errMsg(err)); }
}
function onInput(e) {
  const d = st.draft;
  if (e.target.id === 'rp-body') { d.body = e.target.value; const c = $('rp-cnt'); if (c) c.textContent = d.body.length + ' / 200'; }
  if (e.target.id === 'rp-nick') { d.nick = e.target.value; const b = document.querySelector('.note .meta b'); if (b) b.textContent = 'From. ' + (d.nick.trim() || st.nick || '익명'); }
  if (e.target.id === 'rp-title') st.title = e.target.value;
}
async function send(btn) {
  const d = st.draft, body = d.body.trim(), nick = (d.nick || st.nick || '').trim();
  if (!body) { toast('쪽지 내용을 적어 주세요'); $('rp-body').focus(); return; }
  if (!nick) { toast('보이는 이름을 적어 주세요'); $('rp-nick').focus(); return; }
  if (!st.user) { ss.set(DRAFT_KEY, JSON.stringify(d)); ss.set(AFTER_KEY, 'write'); await api.login(); return; }
  btn.disabled = true;
  const r = await api.add({ paper: st.paper.id, nick, deco: d.deco, color: d.color, style: d.style, body, page: d.page, slot: d.slot });
  st.notes = await api.board(st.paper.id); st.page = r ? r.page : 0;
  st.draft = { tab: 'orn', deco: 'heart', color: 'red', style: 'cream', body: '', nick: '', page: null, slot: null };
  ss.del(DRAFT_KEY); st.view = 'done'; render(); window.scrollTo(0, 0);
}
let kakaoReady = null;
function loadKakao() {
  const key = typeof CFG.kakaoJsKey === 'string' ? CFG.kakaoJsKey.trim() : '';
  if (!/^[0-9a-f]{20,40}$/i.test(key)) return Promise.reject(new Error('no_key'));
  if (kakaoReady) return kakaoReady;
  kakaoReady = new Promise((res, rej) => {
    const init = () => { try { if (!Kakao.isInitialized()) Kakao.init(key); res(Kakao); } catch (err) { rej(err); } };
    if (window.Kakao) { init(); return; }
    const sc = document.createElement('script'); sc.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js'; sc.crossOrigin = 'anonymous'; sc.async = true;
    sc.onload = init; sc.onerror = () => { kakaoReady = null; rej(new Error('sdk_load')); }; document.head.appendChild(sc);
  });
  return kakaoReady;
}
/* ── 이미지로 저장 ── */
const PAPER_LOOK = {
  cream: { fill: '#fff8e7', line: '#ead7b5', ink: '#2a1d12', in: '#ffffff', out: '#d9343c' },
  check: { fill: '#ffffff', chk: '#ffe0e0', ink: '#5a1218', in: '#d9343c', out: '#ffffff' },
  snow: { fill: '#dbe9ff', dot: '#ffffff', ink: '#16244d', in: '#ffffff', out: '#3b7be0' },
  letter: { fill: '#f6edd6', ink: '#2a1d12', stripe: ['#d9343c', '#ffffff', '#3b7be0', '#ffffff'] }
};
const IMG_W = 1080, PAD = 60, CARD_W = IMG_W - PAD * 2, MAX_H = 12000;
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
function wrapLines(ctx, text, maxW) {
  const out = [];
  String(text).split('\n').forEach((para) => {
    let line = '';
    for (const ch of Array.from(para)) {
      const next = line + ch;
      if (ctx.measureText(next).width > maxW && line) {
        const sp = line.lastIndexOf(' ');
        if (ch !== ' ' && sp > 0 && sp > line.length - 8) { out.push(line.slice(0, sp)); line = line.slice(sp + 1) + ch; }
        else { out.push(line); line = ch === ' ' ? '' : ch; }
      } else line = next;
    }
    out.push(line);
  });
  return out;
}
function cardHeight(ctx, n) {
  ctx.font = '400 34px Galmuri, monospace';
  return 96 + wrapLines(ctx, n.body, CARD_W - 96).length * 56 + 90;
}
function drawCard(ctx, n, y, h, sprite) {
  const L = PAPER_LOOK[n.paper_style] || PAPER_LOOK.cream, x = PAD;
  if (L.stripe) {
    for (let i = 0, k = 0; i < CARD_W + h; i += 12, k++) { ctx.fillStyle = L.stripe[k % 4]; ctx.save(); ctx.beginPath(); ctx.rect(x, y, CARD_W, h); ctx.clip(); ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + 12, y); ctx.lineTo(x + i + 12 - h, y + h); ctx.lineTo(x + i - h, y + h); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = L.fill; ctx.fillRect(x + 12, y + 12, CARD_W - 24, h - 24);
  } else {
    ctx.fillStyle = L.out; ctx.fillRect(x - 6, y - 6, CARD_W + 12, h + 12);
    ctx.fillStyle = L.in; ctx.fillRect(x, y, CARD_W, h);
    ctx.fillStyle = L.fill; ctx.fillRect(x + 8, y + 8, CARD_W - 16, h - 16);
    ctx.save(); ctx.beginPath(); ctx.rect(x + 8, y + 8, CARD_W - 16, h - 16); ctx.clip();
    if (L.line) { ctx.fillStyle = L.line; for (let ly = y + 8 + 55; ly < y + h - 8; ly += 56) ctx.fillRect(x + 8, ly, CARD_W - 16, 2); }
    if (L.chk) { ctx.fillStyle = L.chk; for (let cy = y + 8, r = 0; cy < y + h; cy += 32, r++) for (let cx = x + 8 + (r % 2) * 32; cx < x + CARD_W; cx += 64) ctx.fillRect(cx, cy, 32, 32); }
    if (L.dot) { ctx.fillStyle = L.dot; for (let cy = y + 22; cy < y + h; cy += 28) for (let cx = x + 22; cx < x + CARD_W; cx += 28) ctx.fillRect(cx - 3, cy - 3, 6, 6); }
    ctx.restore();
  }
  if (sprite) ctx.drawImage(sprite, x + CARD_W - 150, y - 46, 112, 112 * (sprite.naturalHeight / sprite.naturalWidth || 1));
  ctx.fillStyle = L.ink; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.font = '400 34px Galmuri, monospace';
  wrapLines(ctx, n.body, CARD_W - 96).forEach((ln, i) => ctx.fillText(ln, x + 48, y + 112 + i * 56));
  ctx.font = '700 32px Galmuri, monospace'; ctx.textAlign = 'right';
  ctx.fillText('From. ' + n.nick, x + CARD_W - 48, y + h - 40);
  ctx.textAlign = 'left';
}
async function buildImages(notes) {
  await Promise.all([document.fonts.load('400 34px Galmuri'), document.fonts.load('700 52px Galmuri')]).catch(() => {});
  const sprites = await Promise.all(notes.map((n) => loadImg(P.img(n.deco, n.color)).catch(() => null)));
  const probe = document.createElement('canvas').getContext('2d');
  const hs = notes.map((n) => cardHeight(probe, n));
  const HEAD = 250, FOOT = 110, GAP = 80;
  const pages = []; let cur = [], h = HEAD + FOOT;
  notes.forEach((n, i) => { const add = hs[i] + GAP; if (cur.length && h + add > MAX_H) { pages.push(cur); cur = []; h = HEAD + FOOT; } cur.push(i); h += add; });
  if (cur.length) pages.push(cur);
  return pages.map((idx, pi) => {
    const H = HEAD + FOOT + idx.reduce((a, i) => a + hs[i] + GAP, 0);
    const c = document.createElement('canvas'); c.width = IMG_W; c.height = H;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0d1028'; ctx.fillRect(0, 0, IMG_W, H);
    ctx.fillStyle = '#ffffff'; for (let k = 0; k < 40; k++) { const fx = (k * 263) % IMG_W, fy = (k * 157) % H; ctx.fillRect(fx, fy, 6, 6); }
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.font = '400 28px Galmuri, monospace'; ctx.fillText('★ MERRY CHRISTMAS ★', IMG_W / 2, 90);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 52px Galmuri, monospace'; ctx.fillText(st.paper ? st.paper.title : '크리스마스 롤링페이퍼', IMG_W / 2, 160);
    ctx.fillStyle = '#cfd9e8'; ctx.font = '400 26px Galmuri, monospace';
    ctx.fillText('받은 쪽지 ' + notes.length + '개' + (pages.length > 1 ? ' · ' + (pi + 1) + '/' + pages.length : ''), IMG_W / 2, 206);
    let y = HEAD; idx.forEach((i) => { drawCard(ctx, notes[i], y + 20, hs[i], sprites[i]); y += hs[i] + GAP; });
    ctx.textAlign = 'center'; ctx.fillStyle = '#a9b4c8'; ctx.font = '400 24px Galmuri, monospace'; ctx.fillText('HELL OF ANT · 2026 크리스마스 롤링페이퍼', IMG_W / 2, H - 48);
    return c.toDataURL('image/png');
  });
}
async function saveImages(notes) {
  if (!notes || !notes.length) return;
  toast('이미지를 만들고 있어요…');
  let urls; try { urls = await buildImages(notes); } catch (_) { toast('이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요'); return; }
  const m = $('modal'), base = (st.paper ? st.paper.title : 'rolling-paper').replace(/[\\/:*?"<>|\s]+/g, '_');
  m.innerHTML = `<div class="saver"><button type="button" class="x" data-act="close" aria-label="닫기">X</button>
    <div class="lab" style="justify-content:center">이미지로 저장</div>
    <p class="hint" style="margin:0 0 12px;text-align:center">버튼이 안 되면 이미지를 길게 눌러 저장해 주세요</p>
    ${urls.map((u, i) => `<img src="${u}" alt="받은 쪽지 이미지 ${i + 1}"><a class="btn green" download="${esc(base)}${urls.length > 1 ? '_' + (i + 1) : ''}.png" href="${u}">${urls.length > 1 ? (i + 1) + '번 이미지 ' : ''}저장하기</a>`).join('')}</div>`;
  m.hidden = false; m.querySelector('[data-act=close]').focus();
}

let sheetFrom = null;
function openSheet(trigger) {
  const sh = $('sheet'); sheetFrom = trigger || null;
  const native = !!navigator.share;
  sh.innerHTML = `<div class="panel"><div class="sh-head"><b id="sh-title">링크 공유하기</b><button type="button" class="x" data-act="sheet-close" aria-label="닫기">X</button></div>
    <p class="sh-sub">친구가 링크를 열면 장식을 골라 쪽지를 달 수 있어요</p>
    <div class="stack"><button type="button" class="btn kakao" data-act="share">카카오톡으로 보내기</button>
      <button type="button" class="btn ghost" data-act="copy">링크 복사</button>
      ${native ? '<button type="button" class="btn ghost" data-act="native">다른 앱으로 공유</button>' : ''}</div></div>`;
  sh.hidden = false; sh.querySelector('[data-act=share]').focus();
}
function closeSheet() { const sh = $('sheet'); if (sh.hidden) return; sh.hidden = true; if (sheetFrom && document.contains(sheetFrom)) sheetFrom.focus(); sheetFrom = null; }
async function nativeShare() {
  const url = shareUrl(st.paper.id);
  try { await navigator.share({ title: st.paper.title, text: st.paper.title + '에 한마디 남겨 주세요 · 크리스마스 롤링페이퍼', url }); }
  catch (err) { if (err && err.name === 'AbortError') return; await copyLink(); }
}
async function share() {
  const url = paperUrl(st.paper.id);
  try {
    const K = await loadKakao(); const link = { mobileWebUrl: url, webUrl: url };
    K.Share.sendDefault({ objectType: 'feed', content: { title: st.paper.title + '에 한마디 남겨 주세요', description: '크리스마스 롤링페이퍼 · 12월 25일에 열려요', imageUrl: 'https://hell-of-ant.com/events/rp-og.png', imageWidth: 1200, imageHeight: 630, link }, buttons: [{ title: '쪽지 남기러 가기', link }] });
  } catch (_) { await copyLink(); }
}
async function copyLink() {
  const url = shareUrl(st.paper.id);
  try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요'); }
  catch (_) { window.prompt && toast('링크: ' + url); }
}

async function boot() {
  if (!sb) { render(); return; }
  if (APP_AUTH) APP_AUTH.init({ sb, toast });
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  window.addEventListener('popstate', () => location.reload());
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!$('sheet').hidden) closeSheet(); else if (!$('modal').hidden) closeModal(); });
  $('sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });
  $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
  if (isEnded()) { st.view = 'ended'; render(); return; }
  try {
    st.user = await api.session();
    if (st.user) {
      const m = await api.member(st.user.id).catch(() => null);
      const md = st.user.user_metadata || {};
      st.nick = ((m && m.nickname) || md.name || md.full_name || md.nickname || '').slice(0, 12);
      st.title = (st.nick ? st.nick + '님의 롤링페이퍼' : '나의 롤링페이퍼').slice(0, 20);
      st.mine = await api.myPaper(st.user.id).catch(() => null);
    }
    const q = new URLSearchParams(location.search), id = q.get('p');
    if (!id && q.get('view') === 'list') { await loadList(false); st.view = 'list'; render(); return; }
    if (!id && q.get('go') === 'random') { st.view = 'loading'; await goRandom(null); if (st.view === 'loading') { await loadList(false); st.view = 'list'; render(); } return; }
    const after = ss.get(AFTER_KEY); ss.del(AFTER_KEY);
    if (id) {
      await loadPaper(id);
      if (st.view !== 'missing') {
        st.view = 'board';
        const saved = ss.get(DRAFT_KEY);
        if (after === 'write' && saved && st.user) { try { Object.assign(st.draft, JSON.parse(saved)); } catch (_) {} st.view = 'write'; st.wstep = 2; if (st.draft.page != null) st.page = st.draft.page; }
      }
    } else if (st.user) await loadMine();
    else st.view = 'create';
  } catch (err) { st.view = 'missing'; toast(errMsg(err)); }
  render();
}
boot();
})();
