/* HELL OF ANT 행사 캘린더 · app.js */
(() => {
"use strict";

/* ---------- constants & helpers ---------- */
const GENRES=["MEET UP","TECHNO","HOUSE","TECH HOUSE","TRANCE","HARD DANCE","DNB","DUBSTEP","BASS","EDM","POP","ROCK","LIVE","ETC"];
const WD=["SUN","MON","TUE","WED","THU","FRI","SAT"];
const PAGE=24;
const HL_GENRES=new Set(["MEET UP"]);   // 보라색 테두리로 강조할 장르
const hl=g=>HL_GENRES.has(g)?" hl":"";
const gtags=list=>`<div class="gtags">${list.map(x=>`<span class="${hl(x).trim()}">${esc(x)}</span>`).join("")}</div>`;
const DATE_OPTS=[{id:"upcoming",label:"예정 전체"},{id:"today",label:"오늘"},{id:"week",label:"7일 이내"},{id:"month30",label:"30일 이내"},{id:"past",label:"지난 일정"}];
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return ymd(d)};
const today=()=>ymd(new Date());
const ym=s=>s.slice(0,7);
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const md=s=>{const d=parse(s);return `${pad(d.getMonth()+1)}.${pad(d.getDate())}`};
const wd=s=>WD[parse(s).getDay()];
const endOf=e=>e.end&&e.end>=e.start?e.end:e.start;
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h};
const dday=s=>{const n=Math.round((parse(s)-parse(today()))/864e5);return n<=0?"TODAY":"D-"+n};
const reduced=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---------- state ---------- */
const VIEW_KEY="hoa_view";
const readView=()=>{try{return localStorage.getItem(VIEW_KEY)==="cal"?"cal":"list"}catch(_){return "list"}};
const S={events:new Map(),pending:[],q:"",date:"upcoming",pick:"",genres:new Set(),shown:PAGE,open:null,confirm:false,view:readView(),calMonth:"",sel:"",member:null,isSocial:false,provider:"",counts:new Map(),att:new Map(),myAtt:new Set(),meTab:"up",peopleQ:"",adminMembers:null,memberQ:"",blocking:null,reviewTab:"events",leaving:false,
  editing:null,editingPending:false,edits:[],myEdits:new Set(),resumeEdit:null,reqFor:null,resumeReport:null,rejecting:null,canJoin:false,termsOk:undefined,blocks:null,blocksOpen:false,peopleMenu:null,peopleBlocking:false,reports:null,reportBlocking:null,gateAfter:null,loginAfter:null,justLoggedIn:false,loaded:false,user:null,isAdmin:false,adminName:"",flyer:{path:null,file:null,url:null}};

const CFG=window.HOA_CONFIG||{};
// 로그인(카카오·이메일)만 Supabase Auth 로. 데이터는 모두 백엔드(CFG.apiBase)로 — 화면은 DB 를 직접 부르지 않는다
// 앱(iOS·안드로이드) 묶음에만 있는 로그인 모듈. 웹에서는 null 이라 아래 갈래를 타지 않는다
const APP_AUTH=window.HOA_APP_AUTH||null;
const OAUTH_RETURN=/[#&]access_token=/.test(location.hash); // 로그인 도구가 주소를 지우기 전에 본다
const sb=(CFG.supabaseUrl&&CFG.supabaseAnonKey&&window.supabase)?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,APP_AUTH?.clientOptions):null;
const API=(CFG.apiBase||"").replace(/\/+$/,"");
/* 백엔드 호출. auth=true 면 로그인 토큰을 붙인다(없으면 붙이지 않음). 실패하면 {message:오류 이름, status} 를 던진다 */
async function api(method,path,{body,auth=true,raw,type,onStatus}={}){
  if(!API)throw {message:"no_api",status:0};
  const h={};
  if(auth&&sb){try{const {data}=await sb.auth.getSession();const t=data?.session?.access_token;if(t)h.Authorization="Bearer "+t}catch(_){}}
  let b;
  if(raw!==undefined){b=raw;h["Content-Type"]=type}
  else if(body!==undefined){b=JSON.stringify(body);h["Content-Type"]="application/json"}
  let res;
  try{res=await fetch(API+path,{method,headers:h,body:b})}catch(_){throw {message:"network",status:0}}
  const txt=await res.text();let j=null;try{j=txt?JSON.parse(txt):null}catch(_){}
  if(!res.ok)throw {message:(j&&j.error)||("http_"+res.status),status:res.status};
  if(onStatus)onStatus(res.status);
  return j;
}
/* 이용 규칙 동의가 필요한 글쓰기. 동의 전(terms_ok:false)이거나 서버가 terms_required 를 주면 동의 창을 띄우고, 동의하면 하던 요청을 이어서 보낸다.
   terms_ok 를 모르는(값이 없는) 서버에서는 창을 띄우지 않는다 */
async function writeApi(method,path,opts){
  if(S.termsOk===false&&!(await askTerms()))throw {message:"terms_cancelled",status:0};
  try{return await api(method,path,opts)}
  catch(err){
    if(err.message!=="terms_required")throw err;
    if(!(await askTerms()))throw {message:"terms_cancelled",status:0};
    return api(method,path,opts);
  }
}
/* 여러 글쓰기에 함께 쓰는 안내. 해당 없으면 빈 글자 */
const ruleErr=m=>m==="banned_word"?"쓸 수 없는 표현이 들어 있어요. 다른 말로 바꿔 주세요":m==="terms_cancelled"||m==="terms_required"?"이용 규칙에 동의하면 이어서 할 수 있어요":"";
const fromRow=r=>({id:r.id,status:r.status,title:r.title,start:r.start_date,end:r.end_date||"",time:r.start_time||"",venue:r.venue||"",
  genres:r.genres||[],url:r.url||"",kakao:r.kakao_url||"",memo:r.memo||"",flyerPath:r.flyer_path||"",flyer:r.flyer_url||"",credit:r.credit||"",
  postedBy:r.posted_by_name||"",editedBy:r.edited_by_name||"",contact:(r.event_contacts&&(Array.isArray(r.event_contacts)?r.event_contacts[0]:r.event_contacts))||null});

/* ---------- filtering ---------- */
function monthOptions(){const set=new Set(),d=new Date();d.setDate(1);d.setMonth(d.getMonth()-6);
  for(let i=0;i<19;i++){set.add(ym(ymd(d)));d.setMonth(d.getMonth()+1)}
  for(const [,e] of S.events){set.add(ym(e.start));if(e.end)set.add(ym(e.end))}
  return [...set].sort()}
function inDate(e){
  const s=e.start,end=endOf(e),t=today();
  if(S.pick)return s<=S.pick+"-31"&&end>=S.pick+"-01";
  switch(S.date){
    case "today":return s<=t&&t<=end;
    case "week":return s<=addDays(t,6)&&end>=t;
    case "month30":return s<=addDays(t,29)&&end>=t;
    case "past":return end<t;
    default:return end>=t;
  }
}
const inMonthOf=(e,m)=>e.start<=m+"-31"&&endOf(e)>=m+"-01";
function genreHit(e){return !S.genres.size||(e.genres||[]).some(g=>S.genres.has(g))}
function textHit(e){if(!S.q)return true;const q=S.q.toLowerCase();return [e.title,e.venue,e.memo,e.credit,(e.genres||[]).join(" ")].some(v=>String(v||"").toLowerCase().includes(q))}
function list(ignore){
  const out=[];
  for(const [,e] of S.events){
    if(!inDate(e)||!textHit(e))continue;
    if(ignore!=="genre"&&!genreHit(e))continue;
    out.push(e);
  }
  const past=S.date==="past"&&!S.pick;
  return out.sort((a,b)=>(past?b.start.localeCompare(a.start):a.start.localeCompare(b.start))||(a.time||"99").localeCompare(b.time||"99"));
}

/* ---------- render ---------- */
const GENRE_KEY="hoa_genre_open";
function readGenreOpen(){try{const v=localStorage.getItem(GENRE_KEY);if(v!==null)return v==="1"}catch(_){}return !matchMedia("(max-width:760px)").matches}
S.genreOpen=readGenreOpen();
function renderGenreToggle(){
  const g=$("genreGroup");if(!g)return;
  g.classList.toggle("collapsed",!S.genreOpen);
  $("genreToggle").setAttribute("aria-expanded",String(S.genreOpen));
  $("genreSel").textContent=S.genreOpen?"":(S.genres.size?`· ${[...S.genres][0]}${S.genres.size>1?` 외 ${S.genres.size-1}`:""}`:"· ALL");
  $("genreHint").textContent=S.genreOpen?"접기":"펼치기";
}
function renderFilters(){
  $("dateTags").innerHTML=DATE_OPTS.map(o=>`<button class="tag kr" data-date="${o.id}" aria-pressed="${!S.pick&&S.date===o.id}">${o.label}</button>`).join("")+
    `<label class="tag kr" aria-pressed="${!!S.pick}"><select id="pick" aria-label="연도와 월 선택"><option value="">날짜 선택</option>${monthOptions().map(m=>`<option value="${m}" ${m===S.pick?"selected":""}>${m.replace("-",".")}</option>`).join("")}</select></label>`;
  // 달력은 보고 있는 달을 센다. 그 달에 없는 장르도 0으로 남겨 달을 넘길 때 달력이 위아래로 밀리지 않게 한다
  const gc={},cal=S.view==="cal",m=S.calMonth||ym(today());
  (cal?[...S.events.values()].filter(textHit):list("genre")).forEach(e=>(e.genres||[]).forEach(g=>gc[g]=(gc[g]||0)+(!cal||inMonthOf(e,m)?1:0)));
  $("genreTags").innerHTML=`<button class="tag" data-genre="" aria-pressed="${!S.genres.size}">ALL</button>`+
    GENRES.filter(g=>g in gc||S.genres.has(g)).map(g=>`<button class="tag${hl(g)}" data-genre="${esc(g)}" aria-pressed="${S.genres.has(g)}">${esc(g)} <span class="n">${gc[g]||0}</span></button>`).join("");
  renderGenreToggle();
}
function genInner(e){return `<span>${md(e.start)} ${wd(e.start)}</span><b>${esc(e.title)}</b>`}
/* default poster: config.js 의 defaultPoster 이미지가 있으면 플라이어 없는 일정에 사용 */
const DEFAULT_POSTER=typeof CFG.defaultPoster==="string"&&/^[\w./-]+$/.test(CFG.defaultPoster)?CFG.defaultPoster:"";
const DEFAULT_TEXT=CFG.defaultPosterText!==false;
const KAKAO_RE=/^https:\/\/(open|pf|qr)\.kakao\.com\//i;
function flyerHTML(e){
  if(e.flyer)return `<img src="${esc(e.flyer)}" alt="${esc(e.title)} 플라이어" loading="lazy" data-h="${hue(e.title)}" data-gen="${esc(genInner(e))}">`;
  if(DEFAULT_POSTER)return `<div class="gen custom${DEFAULT_TEXT?"":" bare"}" style="--h:${hue(e.title)};--poster-img:url('${DEFAULT_POSTER}')" role="img" aria-label="${esc(e.title)}">${DEFAULT_TEXT?genInner(e):""}</div>`;
  return `<div class="gen" style="--h:${hue(e.title)}">${genInner(e)}</div>`;
}
document.addEventListener("error",ev=>{const img=ev.target;if(!(img instanceof HTMLImageElement)||!img.dataset.gen)return;
  const d=document.createElement("div");d.className="gen";d.style.setProperty("--h",img.dataset.h||"0");d.innerHTML=img.dataset.gen;img.replaceWith(d)},true);

/* 일정 목록이 지금 어떤 상태인가. failed 는 한 건도 못 받은 채 실패한 때 — "일정이 없다"고 말하면 안 된다 */
const evState=()=>!API||S.events.size||(S.gotEvents&&!S.loadFailed)?"ready":S.loadFailed?"failed":"loading";
const EV_WAIT={failed:"일정을 불러오지 못했어요",loading:"일정을 불러오는 중이에요…"};
/* NEXT UP 배너: 오늘 행사가 여러 개면 자동으로 넘겨 보여줘요 */
const ROTATE_MS=4000;
let nextTimer=null,nextIdx=0,nextKey="",nextPaused=false;
let lastNextId=null;
function nextInner(e,label){
  const anim=lastNextId!==null&&lastNextId!==e.id;lastNextId=e.id;
  return `<div class="dd">${label}</div>
    <div class="rot${anim?" anim":""}" style="min-width:0"><div class="k">${label==="TODAY"?(e.end&&e.end>e.start?`${md(e.start)} – ${md(e.end)}`:`${md(e.start)} ${wd(e.start)}`):`NEXT UP · ${md(e.start)} ${wd(e.start)}`}</div><div class="t">${esc(e.title)}</div>${e.venue?`<div class="m">${esc(e.venue)}</div>`:""}</div>
    <span class="go">자세히 보기 →</span>`;
}
function renderNext(){
  const t=today(),todays=[];let best=null;
  for(const [,e] of S.events){
    if(endOf(e)<t)continue;
    if(e.start<=t)todays.push(e);
    else if(!best||e.start<best.start||(e.start===best.start&&(e.time||"99")<(best.time||"99")))best=e;
  }
  clearInterval(nextTimer);nextTimer=null;
  if(!todays.length&&!best){nextKey="";$("nextBox").innerHTML=`<div class="next empty"><div><div class="k">NEXT UP</div><div class="t">${EV_WAIT[evState()]||"아직 예정된 일정이 없어요"}</div></div></div>`;return}
  if(!todays.length){nextKey="";$("nextBox").innerHTML=`<button class="next" data-open="${esc(best.id)}">${nextInner(best,dday(best.start))}</button>`;return}
  todays.sort((a,b)=>((a.start<t)-(b.start<t))||(a.time||"99").localeCompare(b.time||"99"));
  const key=todays.map(e=>e.id).join(",");if(key!==nextKey){nextKey=key;nextIdx=0}
  nextIdx%=todays.length;
  const n=todays.length,e=todays[nextIdx];
  $("nextBox").innerHTML=`<div class="nextwrap${n>1?" multi":""}"><button class="next" data-open="${esc(e.id)}" aria-label="오늘 일정 ${n}개 중 ${nextIdx+1}번째: ${esc(e.title)}">${nextInner(e,"TODAY")}</button>`+
    (n>1?`<div class="npager" role="group" aria-label="오늘 일정 넘기기"><span class="nnum">${nextIdx+1}/${n}</span>${todays.map((x,i)=>`<button type="button" class="ndot" data-next-i="${i}" aria-label="${i+1}번째 일정 보기" aria-current="${i===nextIdx}"></button>`).join("")}</div>`:"")+`</div>`;
  if(n>1&&!reduced())nextTimer=setInterval(()=>{if(nextPaused||document.hidden)return;showNext(nextIdx+1)},ROTATE_MS);
}
function showNext(i){
  const box=$("nextBox"),btn=box.querySelector(".next");if(!btn)return;
  btn.classList.add("swap");
  setTimeout(()=>{const keep=nextTimer;nextTimer=null;clearInterval(keep);nextIdx=i;renderNext()},reduced()?0:220);
}
$("nextBox").addEventListener("click",e=>{const d=e.target.closest("[data-next-i]");if(d){e.stopPropagation();showNext(Number(d.dataset.nextI))}});
let nHover=false,nFocus=false;const syncPause=()=>{nextPaused=nHover||nFocus};
$("nextBox").addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"){nHover=true;syncPause()}});
$("nextBox").addEventListener("pointerleave",()=>{nHover=false;syncPause()});
$("nextBox").addEventListener("focusin",e=>{nFocus=e.target.matches(":focus-visible");syncPause()});
$("nextBox").addEventListener("focusout",()=>{nFocus=false;syncPause()});
function renderGrid(){
  const items=list(),t=today();
  $("count").textContent=evState()!=="ready"?"":`${items.length}개 일정`;
  $("grid").innerHTML=items.slice(0,S.shown).map(e=>{
    const range=e.end&&e.end>e.start?`<small>– ${md(e.end)} ${wd(e.end)}</small>`:"";
    return `<button class="card${endOf(e)<t?" past":""}" data-open="${esc(e.id)}">
      <div class="flyer">${flyerHTML(e)}</div>
      <div class="cbody">
        <div class="date">${md(e.start)} ${wd(e.start)}${range}</div>
        <div class="ctitle">${esc(e.title)}</div>
        <div class="cmeta">${esc([e.venue,e.time].filter(Boolean).join(" · "))||"&nbsp;"}</div>
        <div class="cfoot">${(e.genres||[]).length?gtags(e.genres):""}${attLine(e)}</div>
      </div></button>`;
  }).join("");
  $("moreBtn").hidden=items.length<=S.shown;
  const blank=$("blank");
  if(items.length){blank.hidden=true;return}
  blank.hidden=false;
  if(evState()==="failed"){blank.innerHTML=`<b>CAN'T LOAD</b>일정을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.`;return}
  if(evState()==="loading"){blank.innerHTML=`<b>LOADING</b>일정을 불러오는 중이에요…`;return}
  const filtered=S.q||S.genres.size||S.pick||S.date!=="upcoming";
  blank.innerHTML=filtered&&S.events.size?`<b>NO EVENTS</b>조건에 맞는 일정이 없어요.<button class="pill kr" id="resetBtn">필터 초기화</button>`
    :`<b>NO EVENTS YET</b>가고 싶은 공연이나 파티를 제보해 주세요. 운영진이 확인한 뒤 게시해요.${sb?`<button class="pill solid" id="emptyAdd">+ ADD EVENT</button>`:""}`;
}
function renderStats(){
  const t=today(),m=t.slice(0,7);let up=0,mo=0,all=0;
  for(const [,e] of S.events){all++;const end=endOf(e);if(end>=t)up++;if(e.start.slice(0,7)<=m&&end.slice(0,7)>=m)mo++}
  const ready=evState()==="ready";
  $("stUp").textContent=ready?up:"–";$("stMonth").textContent=ready?mo:"–";$("stAll").textContent=ready?all:"–";
}
function renderAdmin(){
  $("reviewBtn").hidden=!S.isAdmin;
  const waiting=S.pending.length+S.edits.length+(S.reports||[]).length;$("pendN").textContent=waiting;
  $("reviewBtn").classList.toggle("has",waiting>0);
  $("adminLink").textContent=S.user?(S.isAdmin?`운영진 ${S.adminName} · 로그아웃`:"로그아웃"):"운영진 로그인";
}
function renderView(){
  const cal=S.view==="cal";
  $("listView").hidden=cal;$("calView").hidden=!cal;$("dateGroup").hidden=cal;
  document.querySelectorAll("#viewSeg [data-view]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===S.view)));
}
function render(){renderView();renderAccount();renderCrew();renderFilters();renderNext();if(S.view==="cal")renderCal();else renderGrid();renderStats();renderAdmin();if(S.open)renderDetail();if(!$("meScrim").hidden)renderMe();if(!$("peopleScrim").hidden)renderPeople()}

/* ---------- calendar ---------- */
const KWD=["일","월","화","수","목","금","토"];
const monthAdd=(m,n)=>{const [y,mo]=m.split("-").map(Number);const d=new Date(y,mo-1+n,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`};
function calEvents(){
  const out=[];
  for(const [,e] of S.events){if(!textHit(e))continue;if(!genreHit(e))continue;out.push(e)}
  return out.sort((a,b)=>a.start.localeCompare(b.start)||(a.time||"99").localeCompare(b.time||"99"));
}
function onDay(evs,day){return evs.filter(e=>e.start<=day&&endOf(e)>=day)}
function renderCal(){
  const t=today();if(!S.calMonth)S.calMonth=ym(t);
  const m=S.calMonth,evs=calEvents(),first=parse(m+"-01"),startDow=first.getDay();
  const dim=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  const cells=Math.ceil((startDow+dim)/7)*7;
  const inMonth=evs.filter(e=>inMonthOf(e,m));
  if(!S.sel||ym(S.sel)!==m){const firstEv=inMonth.find(e=>e.start>=m+"-01");S.sel=ym(t)===m?t:(firstEv?firstEv.start:m+"-01")}
  $("calTitle").textContent=m.replace("-",".");
  $("calCount").innerHTML=evState()!=="ready"?"":`이번 달 <b>${inMonth.length}</b>개`;
  $("calDow").innerHTML=WD.map((d,i)=>`<span class="${i===0||i===6?"we":""}" aria-hidden="true">${matchMedia("(max-width:900px)").matches?d[0]:d}</span>`).join("");
  let html="";
  for(let i=0;i<cells;i++){
    const dn=i-startDow+1;
    if(dn<1||dn>dim){const d=new Date(first.getFullYear(),first.getMonth(),dn);html+=`<div class="day out" aria-hidden="true"><div class="n"><i>${d.getDate()}</i></div></div>`;continue}
    const day=`${m}-${pad(dn)}`,list=onDay(evs,day),n=list.length;
    const cls=["day",day<t?"past":"",day===t?"today":"",day===S.sel?"sel":""].filter(Boolean).join(" ");
    const label=`${Number(m.slice(5))}월 ${dn}일 ${KWD[parse(day).getDay()]}요일, 일정 ${n}개`;
    html+=`<button type="button" class="${cls}" data-day="${day}" aria-pressed="${day===S.sel}" aria-label="${label}"><div class="n"><i>${dn}</i>${n>2?`<span class="k">${n}</span>`:""}</div>`+
      list.slice(0,2).map(e=>`<span class="ev${(e.genres||[]).some(g=>HL_GENRES.has(g))?" hl":""}${e.start<day?" cont":""}">${esc(e.title)}</span>`).join("")+
      (n>2?`<span class="evmore">+${n-2}개 더보기</span>`:"")+
      `<span class="dots">${list.slice(0,3).map(()=>"<i></i>").join("")}${n>3?'<i class="p">+</i>':""}</span></button>`;
  }
  $("calDays").innerHTML=html;
  renderDayPanel(evs,inMonth);
}
function renderDayPanel(evs,inMonth){
  const day=S.sel,t=today(),list=onDay(evs,day).sort((a,b)=>((a.start<day)-(b.start<day))||(a.time||"99").localeCompare(b.time||"99"));
  const head=`<div class="dph"><b>${md(day)} ${wd(day)}</b><span>${list.length?list.length+"개 일정":""}</span></div>`;
  if(!list.length){
    let body;
    if(evState()!=="ready")body=EV_WAIT[evState()];
    else if(!inMonth.length){
      const nextEv=evs.find(e=>ym(e.start)>S.calMonth),prevEv=[...evs].reverse().find(e=>ym(endOf(e))<S.calMonth);
      const filtered=S.q||S.genres.size;
      body=`${filtered?"조건에 맞는 일정이 이 달엔 없어요.":"이 달엔 아직 일정이 없어요."}`+
        (nextEv?`<button type="button" class="pill" data-cal-go="${ym(nextEv.start)}">다음 일정 있는 달로 →</button>`:prevEv?`<button type="button" class="pill" data-cal-go="${ym(prevEv.start)}">← 이전 일정 있는 달로</button>`:"")+
        (filtered?`<button type="button" class="pill kr" id="resetBtn">필터 초기화</button>`:"");
    }else body="이 날은 일정이 없어요.";
    $("dayPanel").innerHTML=head+`<div class="dempty">${body}</div>`;return;
  }
  $("dayPanel").innerHTML=head+list.map(e=>{
    const range=e.end&&e.end>e.start?`${md(e.start)}–${md(e.end)}`:"";
    const meta=[range,e.time,e.venue].filter(Boolean).map(esc).join(" · ");
    return `<button type="button" class="dli${endOf(e)<t?" past":""}" data-open="${esc(e.id)}"><div class="th" aria-hidden="true">${flyerHTML(e)}</div><div style="min-width:0"><div class="t">${esc(e.title)}</div>${meta?`<div class="m">${meta}</div>`:""}${(e.genres||[]).length?gtags(e.genres.slice(0,3)):""}${attLine(e)}</div></button>`;
  }).join("");
}
function setView(v){
  if(v===S.view)return;
  if(v==="cal"){S.calMonth=S.pick||ym(today());S.sel=""}
  else{S.date="upcoming";S.pick="";S.shown=PAGE}
  S.view=v;try{localStorage.setItem(VIEW_KEY,v)}catch(_){}
  render();
}
$("viewSeg").addEventListener("click",e=>{const b=e.target.closest("[data-view]");if(b)setView(b.dataset.view)});
$("calView").addEventListener("click",e=>{
  const c=e.target.closest("[data-cal]");
  if(c){const a=c.dataset.cal;if(a==="today"){S.calMonth=ym(today());S.sel=today()}else{S.calMonth=monthAdd(S.calMonth,a==="prev"?-1:1);S.sel=""}renderFilters();renderCal();return}
  const g=e.target.closest("[data-cal-go]");if(g){S.calMonth=g.dataset.calGo;S.sel="";renderFilters();renderCal();return}
  const d=e.target.closest("[data-day]");
  if(d){S.sel=d.dataset.day;renderCal();
    if(matchMedia("(max-width:900px)").matches){const p=$("dayPanel"),r=p.getBoundingClientRect();if(r.top>innerHeight-120)p.scrollIntoView({behavior:reduced()?"auto":"smooth",block:"start"})}}
});
let calMQ=matchMedia("(max-width:900px)");calMQ.addEventListener?.("change",()=>{if(S.view==="cal")renderCal()});

function renderDetail(){
  const e=S.events.get(S.open)||S.pending.find(p=>p.id===S.open);
  if(!e){closeDetail();return}
  const range=e.end&&e.end>e.start?` – ${md(e.end)} ${wd(e.end)}`:"";
  const credit=e.credit?` · 제보 <a href="https://www.instagram.com/${encodeURIComponent(e.credit)}/" target="_blank" rel="noopener">@${esc(e.credit)}</a>`:"";
  $("detail").innerHTML=`<div class="closebar"><button class="close" id="closeDetail" aria-label="닫기"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div>
  <div class="detail"><div class="flyer">${flyerHTML(e)}</div>
  <div class="dinfo">
    <div class="date">${md(e.start)} ${wd(e.start)}${range}</div>
    <h2>${esc(e.title)}</h2>
    ${(e.genres||[]).length?gtags(e.genres):""}
    ${attendHTML(e)}
    <div class="facts">
      <div><b>TIME</b><span>${esc(e.time||"미정")}</span></div>
      <div><b>VENUE</b><span>${esc(e.venue||"미정")}</span></div>
    </div>
    ${e.memo?`<div class="memo">${esc(e.memo)}</div>`:""}
    ${e.url&&/^https?:\/\//i.test(e.url)?`<a class="link" href="${esc(e.url)}" target="_blank" rel="noopener">예매·정보 링크 열기 ↗</a>`:""}
    ${e.kakao&&KAKAO_RE.test(e.kakao)?`<a class="kakao" href="${esc(e.kakao)}" target="_blank" rel="noopener"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.2 5.9L6.5 20l3.6-2.3c.6.1 1.2.1 1.9.1 5 0 9-3.1 9-7s-4-6.8-9-6.8z" fill="currentColor"/></svg><span><b>카카오톡 오픈채팅방</b><small>이 행사 같이 갈 사람 모이는 방</small></span><i aria-hidden="true">↗</i></a>`:""}
    <div class="who reg">등록: ${esc(e.postedBy||"운영진")}${credit}${e.editedBy?` · 정보 수정 도움: ${esc(e.editedBy)}`:""}</div>
    ${S.isAdmin&&S.confirm?`<div class="confirm">“${esc(e.title)}” 일정을 삭제할까요? 되돌릴 수 없어요.<div class="acts"><button class="pill danger kr" id="delYes">삭제</button><button class="pill kr" id="delNo">취소</button></div></div>`:
      `<div class="acts">${e.status!=="pending"?`<button class="pill solid kr share-btn" id="shareBtn"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 10V2M5 5l3-3 3 3M3 8v5a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg> 공유하기</button>`:""}${e.status==="approved"&&endOf(e)>=today()?`<button class="pill kr" id="calBtn">달력에 넣기</button>`:""}${S.isAdmin?`<button class="pill kr" id="editBtn">수정</button><button class="pill kr" id="delBtn">삭제</button>`:e.status==="approved"?`<button class="pill kr" id="editReqBtn">${S.myEdits.has(e.id)?"수정 요청 대기 중":"정보 수정 요청"}</button>`:""}</div>`}
    ${!S.isAdmin&&e.status==="approved"?`<div class="textlinks left"><button type="button" id="reportBtn">이 행사 신고하기</button></div>`:""}
  </div></div>`;
}
/* ---------- deep link & share ---------- */
const eventUrl=id=>`${location.origin}${location.pathname}?e=${encodeURIComponent(id)}`;
// 공유용 주소: /events/s/<ID> 는 서버에서 이벤트 포스터·제목을 미리보기(메타태그)로 붙여줘요. 로컬 파일로 열었을 땐 일반 주소를 써요.
// 앱(Capacitor)은 출처가 capacitor://localhost·https://localhost 라 공유 주소를 웹 사이트 주소로 만든다.
// CFG.siteOrigin 은 앱 묶음의 config.js 에만 붙는다(mobile/scripts/copy-web.mjs). 웹 config.js 에는 없어 예전 그대로.
const SITE=typeof CFG.siteOrigin==="string"&&/^https:\/\/[^/]+$/i.test(CFG.siteOrigin.trim())?CFG.siteOrigin.trim():"";
const shareUrl=id=>SITE?`${SITE}/events/s/${encodeURIComponent(id)}`:location.protocol.startsWith("http")?`${location.origin}/events/s/${encodeURIComponent(id)}`:eventUrl(id);
function setUrl(id){try{history.replaceState(null,"",id?eventUrl(id):location.pathname)}catch(_){}}
// 다른 행사를 열면 맨 위부터. 열려 있는 같은 행사이거나 keep(수정 요청 창에서 돌아옴)이면 보던 자리 그대로
function openDetail(id,keep){const el=$("detailScrim"),same=keep||(!el.hidden&&S.open===id);S.open=id;S.confirm=false;el.hidden=false;renderDetail();if(!same)toTop(el);if(S.events.has(id))setUrl(id)}
function closeDetail(){S.open=null;S.confirm=false;closeSheet("detailScrim");setUrl(null)}
let deepLinked=false;
function openDeepLink(){
  if(deepLinked)return;deepLinked=true;
  const id=new URLSearchParams(location.search).get("e");if(!id)return;
  if(S.events.has(id))openDetail(id);else{toast("찾을 수 없거나 삭제된 일정이에요");setUrl(null)}
}

const KAKAO_KEY=typeof CFG.kakaoJsKey==="string"&&/^[0-9a-f]{20,40}$/i.test(CFG.kakaoJsKey.trim())?CFG.kakaoJsKey.trim():"";
let kakaoReady=null;
function loadKakao(){
  if(!KAKAO_KEY)return Promise.reject(new Error("no_key"));
  if(kakaoReady)return kakaoReady;
  kakaoReady=new Promise((res,rej)=>{
    if(window.Kakao){try{if(!Kakao.isInitialized())Kakao.init(KAKAO_KEY);res(Kakao)}catch(err){rej(err)}return}
    const sc=document.createElement("script");sc.src="https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js";sc.crossOrigin="anonymous";sc.async=true;
    sc.onload=()=>{try{if(!Kakao.isInitialized())Kakao.init(KAKAO_KEY);res(Kakao)}catch(err){rej(err)}};
    sc.onerror=()=>{kakaoReady=null;rej(new Error("sdk_load"))};
    document.head.appendChild(sc);
  });
  return kakaoReady;
}
function absUrl(u){try{return new URL(u,SITE?SITE+"/events/":location.href).href}catch(_){return ""}}
function shareImage(e){return e.flyer?e.flyer:(DEFAULT_POSTER?absUrl(DEFAULT_POSTER):"")}
function shareText(e){return `${md(e.start)} ${wd(e.start)}${e.time?" "+e.time:""}${e.venue?" · "+e.venue:""}`}
let shareEvent=null;
/* 앱에서는 카카오 단추를 쓰지 않는다. 카카오 JavaScript 키는 등록한 웹 주소에서만 되고(아니면 오류 4019),
   iOS 앱의 주소(capacitor://)는 등록할 수 있는 꼴이 아니다. 대신 휴대폰 공유 창으로 넘긴다 — 카카오톡도 거기 나온다.
   안드로이드 웹뷰에는 navigator.share 가 없어 @capacitor/share 를 쓴다 */
const KAKAO_SHARE=!!KAKAO_KEY&&!SITE;
const sharePlugin=()=>SITE?window.Capacitor?.Plugins?.Share:null;
function openShare(e){
  shareEvent=e;
  $("shareTitle").textContent=e.title;$("shareMeta").textContent=shareText(e);
  $("shareUrl").value=shareUrl(e.id);$("copyBtn").textContent="복사";
  $("kakaoShareBtn").hidden=!KAKAO_SHARE;
  $("nativeShareBtn").hidden=!(sharePlugin()||navigator.share);if(SITE)$("nativeShareBtn").textContent="카카오톡·다른 앱으로 공유";
  $("shareHint").hidden=KAKAO_SHARE;
  openSheet("shareScrim");if(KAKAO_SHARE)loadKakao().catch(()=>{});
}
async function copyShareUrl(){
  const v=$("shareUrl").value;
  try{await navigator.clipboard.writeText(v);$("copyBtn").textContent="복사됨 ✓";toast("링크를 복사했어요")}
  catch(_){const i=$("shareUrl");i.focus();i.select();try{document.execCommand("copy");$("copyBtn").textContent="복사됨 ✓";toast("링크를 복사했어요")}catch(__){toast("링크를 길게 눌러 복사해 주세요")}}
}
async function kakaoShare(){
  const e=shareEvent;if(!e)return;
  try{
    const K=await loadKakao();const url=shareUrl(e.id),img=shareImage(e);
    const link={mobileWebUrl:url,webUrl:url};
    if(img)K.Share.sendDefault({objectType:"feed",content:{title:e.title,description:shareText(e),imageUrl:img,link},buttons:[{title:"일정 보기",link}]});
    else K.Share.sendDefault({objectType:"text",text:`${e.title}\n${shareText(e)}`,link,buttonTitle:"일정 보기"});
  }catch(err){toast("카카오톡 공유를 열지 못했어요. 링크를 복사해서 보내주세요")}
}
async function nativeShare(){
  const e=shareEvent,plugin=sharePlugin();if(!e||!(plugin||navigator.share))return;
  const o={title:e.title,text:`${e.title} · ${shareText(e)}`,url:shareUrl(e.id)};
  if(!plugin){try{await navigator.share(o)}catch(_){}return}
  // 앱은 주소를 글 끝에 붙여 하나로 넘긴다. 따로 넘기면 아이폰은 글과 주소를 두 덩어리로 넘겨, 하나만 받는 곳(복사 등)에서 주소가 빠진다.
  // url 까지 함께 넘기면 안드로이드는 글 뒤에 한 번 더 붙인다. 주소로 시작하는 글은 아이폰이 통째로 주소로 볼 수 있어 끝에 둔다
  try{await plugin.share({title:o.title,text:`${o.text}\n${o.url}`,dialogTitle:"공유하기"})}
  catch(err){if(!/cancel|in progress/i.test(err?.message||""))toast("공유 창을 열지 못했어요. 링크를 복사해서 보내주세요")}
}

/* ---------- 휴대폰 달력에 넣기 ----------
   앱: 휴대폰 달력의 추가 화면을 채워서 연다(HoaCalendar — 안드로이드·iOS 껍데기 안의 코드). 저장은 손님이 누르고, 달력 권한은 쓰지 않는다
   웹·iOS 16 이하: .ics 파일을 만들어 넘긴다. 서버를 거치지 않는다
   행사에는 끝나는 시각이 없어 어림으로 넣고 설명에 적는다 */
function calEvent(e){
  const last=endOf(e),t=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(e.time||""),kst=(d,h,m)=>Date.parse(d+"T00:00:00Z")+((h-9)*60+m)*6e4;   // 행사 시각은 늘 한국 시간
  const c={title:e.title,location:e.venue||"",url:shareUrl(e.id),allDay:true,startDate:e.start,lastDate:last,endDate:addDays(last,1),timeZone:"Asia/Seoul"};
  const notes=[];
  if(t&&(last===e.start||(last===addDays(e.start,1)&&+t[1]>=18))){   // 하루 행사, 또는 저녁에 시작해 다음 날 끝나는 행사
    c.allDay=false;c.guess=true;c.start=kst(e.start,+t[1],+t[2]);c.end=last===e.start?c.start+3*36e5:kst(last,6,0);
    notes.push("끝나는 시각은 정해지지 않아 어림으로 넣었어요.");
  }else{
    c.start=Date.parse(e.start+"T00:00:00Z");c.end=Date.parse(c.endDate+"T00:00:00Z");   // 하루 종일은 날짜만 뜻한다(안드로이드 달력 규칙: UTC 자정)
    notes.push(t?`첫날 ${e.time}에 시작해요.`:"시작 시각은 아직 정해지지 않았어요.");
  }
  if(e.memo)notes.push(e.memo);
  if(e.url&&/^https?:\/\//i.test(e.url))notes.push("예매·정보: "+e.url);
  notes.push("행사 보기: "+c.url);c.notes=notes.join("\n\n");
  return c;
}
/* RFC 5545: 특수문자는 \\ 로 막고, 한 줄은 75바이트를 넘지 않게 글자 사이에서 접는다 */
function icsText(e){
  const c=calEvent(e),stamp=ms=>new Date(ms).toISOString().replace(/[-:]|\.\d+/g,""),day=d=>d.replace(/-/g,"");
  const text=s=>String(s).replace(/\r\n?/g,"\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g," ").replace(/[\\;,]/g,"\\$&").replace(/\n/g,"\\n");
  const size=ch=>{const n=ch.codePointAt(0);return n<0x80?1:n<0x800?2:n<0x10000?3:4};
  const fold=line=>{let out="",n=0;for(const ch of line){const b=size(ch);if(n+b>75){out+="\r\n ";n=1}out+=ch;n+=b}return out};
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//HELL OF ANT//Events//KO","CALSCALE:GREGORIAN","METHOD:PUBLISH","BEGIN:VEVENT",`UID:${e.id}@hell-of-ant.com`,`DTSTAMP:${stamp(Date.now())}`,
    ...(c.allDay?[`DTSTART;VALUE=DATE:${day(c.startDate)}`,`DTEND;VALUE=DATE:${day(c.endDate)}`]:[`DTSTART:${stamp(c.start)}`,`DTEND:${stamp(c.end)}`]),
    `SUMMARY:${text(c.title)}`,...(c.location?[`LOCATION:${text(c.location)}`]:[]),`DESCRIPTION:${text(c.notes)}`,`URL:${c.url}`,"END:VEVENT","END:VCALENDAR",""].map(fold).join("\r\n");
}
let calBack="";   // 달력 앱에 다녀온 뒤 보여 줄 안내
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&calBack){toast(calBack,5000);calBack=""}});
async function addToCalendar(e){
  const c=calEvent(e),guess=c.guess?"끝나는 시각은 어림으로 넣었어요":"";
  const cap=window.Capacitor,app=!!cap?.isNativePlatform?.(),native=app&&cap.Plugins?.HoaCalendar;
  if(native){
    try{
      const r=await native.add(c);
      if(r?.saved)toast("달력에 넣었어요"+(guess?". "+guess:""),guess?5000:2800);
      else if(r?.saved===undefined&&guess){toast(guess,5000);calBack=guess}   // 안드로이드는 달력 앱으로 넘어가 가려지므로 돌아왔을 때 한 번 더
      return;
    }
    catch(err){if(err?.code!=="UNAVAILABLE"){toast("달력을 열지 못했어요. 달력 앱이 있는지 확인해 주세요");return}}   // UNAVAILABLE = iOS 16 이하
  }
  const file=new File([icsText(e)],"hell-of-ant.ics",{type:"text/calendar"});
  // 웹은 바로 내려받는다. 카카오톡·인스타그램 같은 앱 안 브라우저만 내려받기가 막히기도 해서 공유 창을 먼저 쓴다(모르는 브라우저는 내려받기)
  const inApp=/KAKAOTALK|Instagram|Barcelona|FBAN|FBAV|\bLine\/|NAVER\(inapp|DaumApps/i.test(navigator.userAgent||"");
  if((app||inApp)&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});if(guess)toast(guess,5000);return}
    catch(err){if(err?.name==="AbortError")return}   // 손님이 닫음. 다른 까닭이면 아래로
  }
  if(app){toast("이 휴대폰에서는 달력에 넣지 못했어요");return}   // 앱 안에서는 내려받기가 안 된다
  const a=document.createElement("a"),href=URL.createObjectURL(file);a.href=href;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),6e4);
  toast((guess?guess+". ":"")+"받은 달력 파일을 열어 주세요. 안 받아졌으면 크롬이나 사파리에서 다시 눌러 주세요",8000);
}

function renderReview(){
  const box=$("reviewList");
  const tabs=`<div class="rtabs" role="group" aria-label="운영"><button type="button" data-rtab="events" aria-pressed="${!["members","edits","reports"].includes(S.reviewTab)}">행사 제보 ${S.pending.length}</button><button type="button" data-rtab="edits" aria-pressed="${S.reviewTab==="edits"}">정보 수정 ${S.edits.length}</button><button type="button" data-rtab="reports" aria-pressed="${S.reviewTab==="reports"}">신고${S.reports?" "+S.reports.length:""}</button><button type="button" data-rtab="members" aria-pressed="${S.reviewTab==="members"}">멤버${S.adminMembers?" "+S.adminMembers.filter(m=>m.status==="member").length:""}</button></div>`;
  if(S.reviewTab==="members"){box.innerHTML=tabs+renderMembersAdmin();return}
  if(S.reviewTab==="reports"){box.innerHTML=tabs+renderReportsAdmin();return}
  if(S.reviewTab==="edits"){box.innerHTML=tabs+renderEditsAdmin();return}
  if(!S.pending.length){box.innerHTML=tabs+`<div class="blank" style="margin:16px 22px 22px"><b>ALL CLEAR</b>승인 대기 중인 제보가 없어요.</div>`;return}
  box.innerHTML=tabs+S.pending.map(e=>{
    const c=e.contact||{};
    const range=e.end&&e.end>e.start?` – ${md(e.end)} ${wd(e.end)}`:"";
    return `<article class="pend">
      <div class="flyer">${flyerHTML(e)}</div>
      <div class="pinfo">
        <div class="date">${md(e.start)} ${wd(e.start)}${range}${e.time?` · ${esc(e.time)}`:""}</div>
        <div class="ctitle">${esc(e.title)}</div>
        ${e.venue?`<div class="venue">${esc(e.venue)}</div>`:""}
        ${(e.genres||[]).length?gtags(e.genres):""}
        ${e.memo?`<div class="memo">${esc(e.memo)}</div>`:""}
        ${e.url&&/^https?:\/\//i.test(e.url)?`<a class="link" href="${esc(e.url)}" target="_blank" rel="noopener">링크 확인 ↗</a>`:""}
        <div class="who">제보자 ${c.instagram?`<a href="https://www.instagram.com/${encodeURIComponent(c.instagram)}/" target="_blank" rel="noopener">@${esc(c.instagram)}</a>`:"알 수 없음"}${e.credit?" · 표시 동의":" · 표시 비동의"}</div>
        ${c.note?`<div class="note">“${esc(c.note)}”</div>`:""}
        ${S.rejecting===e.id?`<div class="confirm">이 제보를 반려하고 삭제할까요? 되돌릴 수 없어요.<div class="acts"><button class="pill danger kr" data-rej-yes="${esc(e.id)}">반려</button><button class="pill kr" data-rej-no="1">취소</button></div></div>`:
        `<div class="acts"><button class="pill solid kr" data-approve="${esc(e.id)}">승인</button><button class="pill kr" data-edit-pending="${esc(e.id)}">수정 후 승인</button><button class="pill kr" data-reject="${esc(e.id)}">반려</button></div>`}
      </div></article>`;
  }).join("");
}

const badUrl=u=>!!u&&!/^https?:\/\/[^\s\/?#]/i.test(u);   // https:// 만 쓴 것도 링크가 아니다
function setStatus(m,retry){const el=$("status");if(m){el.innerHTML=esc(m)+(retry?' <button type="button" class="pill kr" id="retryBtn">다시 시도</button>':"");el.hidden=false}else el.hidden=true}
let tT;function toast(m,ms=2800){const t=$("toast");t.textContent=m;t.hidden=false;clearTimeout(tT);tT=setTimeout(()=>t.hidden=true,ms)}
const toTop=el=>{const s=el.querySelector(".sheet");if(s)s.scrollTop=0};   // 숨긴 창은 지난번에 내린 자리를 기억한다
function openSheet(id){const el=$(id),was=el.hidden;el.hidden=false;if(was)toTop(el)}
/* 창을 열면 초점을 창 안으로 옮긴다(키보드·화면 읽기 도구가 창에서 시작하게).
   마우스를 쓰는 기기는 잠시 뒤 첫 칸에 커서를 둔다. 그 사이 손님이 다른 칸을 쓰기 시작했으면 뺏지 않는다.
   터치 기기는 첫 칸을 잡지 않고 창 자체에 바로 초점을 둔다. 첫 칸을 잡으면 앱에서 키보드가 저절로 올라오고, 막 누른 칸 대신 첫 칸에 커서가 간다 */
function focusFirst(scrim,find){
  const busy=()=>{const a=document.activeElement;return a&&a.matches("input,textarea,select")&&$(scrim).contains(a)};
  if(!matchMedia("(pointer:coarse)").matches){setTimeout(()=>{if(!busy())find().focus()},30);return}
  const s=$(scrim).querySelector(".sheet");if(s&&!busy()){s.setAttribute("tabindex","-1");s.focus({preventScroll:true})}
}
function closeSheet(id){$(id).hidden=true;setTimeout(()=>askJoin(),0)}   // 미뤄 둔 가입 안내가 있으면 창이 다 닫힌 뒤에

/* ---------- data ---------- */
async function loadEvents(){
  if(!API)return;
  let data;
  try{data=await api("GET","/events",{auth:false})}
  catch(_){S.loadFailed=true;setStatus("일정을 불러오지 못했어요.",true);S.loaded=true;render();return}
  S.loadFailed=false;S.gotEvents=true;S.events=new Map(data.map(r=>[r.id,fromRow(r)]));S.loaded=true;setStatus("");render();openDeepLink();
  if(S.resumeEdit&&S.events.has(S.resumeEdit)){const id=S.resumeEdit;S.resumeEdit=null;openEditReq(id)}
  if(S.resumeReport){const id=S.resumeReport;S.resumeReport=null;if(S.events.has(id))openReport("event",id);else askJoin()}   // 없는 행사면 잊는다. 남겨 두면 가입 안내가 막힌다
}
/* 앱에는 새로고침이 없다. 목록을 못 받았으면 다시 시도 단추를 누르거나, 인터넷이 다시 되거나, 화면으로 돌아올 때 다시 받는다 */
function retryEvents(){if(S.loadFailed&&!document.hidden){S.loadFailed=false;setStatus("일정을 다시 불러오는 중이에요…");loadEvents();loadCounts()}}
$("status").addEventListener("click",e=>{if(e.target.closest("#retryBtn"))retryEvents()});
addEventListener("online",retryEvents);document.addEventListener("visibilitychange",retryEvents);
async function loadPending(){
  if(!API||!S.isAdmin){S.pending=[];S.edits=[];S.reports=null;renderAdmin();return}
  loadEdits();loadReports();
  const uid=S.user?.id;let data;
  try{data=await api("GET","/admin/events/pending")}catch(_){if(S.user?.id===uid)toast("승인 대기 목록을 불러오지 못했어요");return}
  if(S.user?.id!==uid)return;   // 늦게 온 답은 요청한 사람이 그대로일 때만 쓴다(아래 목록들도 같다)
  S.pending=data.map(fromRow);renderAdmin();if(!$("reviewScrim").hidden)renderReview();
}
/* 로그인 알림은 로그인할 때뿐 아니라 화면으로 돌아올 때마다 온다. 같은 사람이면 가진 정보를 그대로 두고 새로 받은 것만 바꾼다 */
async function refreshAuth(session){
  const user=session?.user||null;
  if(user?.id!==S.user?.id){forgetAccount();S.fresh=!!user}
  S.user=user;
  await loadMe();
  if(S.user!==user)return;   // 기다리는 사이 로그아웃했거나 더 새로운 알림이 왔다
  if(S.justLoggedIn&&S.user){S.justLoggedIn=false;toast(!S.meOk?"로그인했지만 내 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요":S.isAdmin?"운영진으로 로그인했어요":"로그인했어요")}
  runAfterLogin();askJoin();S.fresh=false;
  render();await Promise.all([loadPending(),loadAttendance(),loadMyEdits()]);
}

/* 가입 창은 로그인하고 한 번만 저절로 띄운다(또 띄우면 쓰던 내용이 지워진다). 다른 창이 열려 있으면 다 닫힌 뒤로 미룬다.
   방금 로그인했을 때(S.fresh)만 행사 창 위에 띄운다 — 행사 창에서 갈래요를 누르고 로그인한 손님이 바로 가입하게.
   알림이 겹치면 앞 알림은 중간에 그만두므로, 알림마다 따지지 않고 계정이 바뀔 때 켜서 끝까지 간 알림이 끈다 */
function askJoin(){
  if(!S.user||!S.meOk||!S.canJoin||S.member||S.joinAsked||S.resumeReport||document.querySelector(".scrim:not([hidden])"+(S.fresh?":not(#detailScrim)":"")))return;
  openJoin();
}

/* 사람이 바뀌면(로그아웃·다른 계정) 앞 사람 정보를 모두 지운다 */
function forgetAccount(){
  if(S.user)["meScrim","peopleScrim","joinScrim","reviewScrim"].forEach(closeSheet);
  $("meBody").innerHTML=$("peopleBody").innerHTML="";
  Object.assign(S,{member:null,isSocial:false,canJoin:false,provider:"",termsOk:undefined,meOk:false,joinAsked:false,fresh:false,resumeEdit:null,resumeReport:null,isAdmin:false,adminName:"",blocks:null,adminMembers:null,
    pending:[],edits:[],reports:null,att:new Map(),myAtt:new Set(),myEdits:new Set()});
}

/* image: shrink large photos before upload */
async function prepareImage(file){
  if(file.type==="image/gif"||file.size<700*1024)return {blob:file,ext:(file.type.split("/")[1]||"jpg").replace("jpeg","jpg"),type:file.type};
  try{
    const bmp=await createImageBitmap(file);const max=1600,k=Math.min(1,max/Math.max(bmp.width,bmp.height));
    const c=document.createElement("canvas");c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);
    c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);
    const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",.86));
    return blob?{blob,ext:"jpg",type:"image/jpeg"}:{blob:file,ext:"jpg",type:file.type};
  }catch(_){return {blob:file,ext:(file.type.split("/")[1]||"jpg").replace("jpeg","jpg"),type:file.type}}
}
/* 올릴 폴더(제보 submissions/ · 운영진 events/)와 파일 이름은 백엔드가 정한다 */
async function uploadFlyer(file){
  const img=await prepareImage(file);
  if(img.blob.size>5*1024*1024)throw {code:"too_large"};
  try{const r=await api("POST","/flyers",{raw:img.blob,type:img.type});return r.path}
  catch(err){if(err.message==="too_large")throw {code:"too_large"};throw err}
}

/* ---------- interactions ---------- */
document.addEventListener("click",ev=>{
  const o=ev.target.closest("[data-open]");if(o){openDetail(o.dataset.open);return}
  if(ev.target.id==="resetBtn"){S.q="";$("q").value="";S.genres.clear();S.pick="";S.date="upcoming";S.shown=PAGE;render()}
  if(ev.target.closest("#emptyAdd"))requestAdd();
});
$("dateTags").addEventListener("click",e=>{const b=e.target.closest("[data-date]");if(!b)return;S.date=b.dataset.date;S.pick="";S.shown=PAGE;render()});
$("dateTags").addEventListener("change",e=>{if(e.target.id==="pick"){S.pick=e.target.value;S.shown=PAGE;render()}});
$("genreToggle").addEventListener("click",()=>{S.genreOpen=!S.genreOpen;try{localStorage.setItem(GENRE_KEY,S.genreOpen?"1":"0")}catch(_){}renderGenreToggle()});
$("genreTags").addEventListener("click",e=>{const b=e.target.closest("[data-genre]");if(!b)return;const g=b.dataset.genre;if(!g)S.genres.clear();else S.genres.has(g)?S.genres.delete(g):S.genres.add(g);S.shown=PAGE;render()});
let qT;$("q").addEventListener("input",e=>{clearTimeout(qT);qT=setTimeout(()=>{S.q=e.target.value.trim();S.shown=PAGE;render()},120)});
$("moreBtn").onclick=()=>{S.shown+=PAGE;renderGrid()};
$("addBtn").onclick=()=>requestAdd();
(function fab(){
  const b=$("addBtn");let ticking=false;
  const upd=()=>{ticking=false;b.classList.toggle("mini",scrollY>120)};
  addEventListener("scroll",()=>{if(!ticking){ticking=true;requestAnimationFrame(upd)}},{passive:true});upd();
})();
$("copyBtn").onclick=copyShareUrl;
$("shareUrl").addEventListener("focus",e=>e.target.select());
$("kakaoShareBtn").onclick=kakaoShare;
$("nativeShareBtn").onclick=nativeShare;
$("toTop").onclick=()=>window.scrollTo({top:0,behavior:reduced()?"auto":"smooth"});
$("reviewBtn").onclick=()=>{S.rejecting=null;S.blocking=null;S.reportBlocking=null;if(S.reviewTab==="members")loadMembersAdmin();renderReview();openSheet("reviewScrim");loadPending()};
$("adminLink").onclick=async()=>{
  if(!sb){toast("아직 서비스 설정이 끝나지 않았어요");return}
  if(S.user){await sb.auth.signOut();toast("로그아웃했어요");return}
  openEmailLogin(true);
};
/* 이메일 로그인 창 하나를 회원과 운영진이 같이 쓴다. 다른 것은 안내 글뿐이고, 운영진인지는 로그인 뒤 서버(/me)가 정한다. 새 이메일 가입은 받지 않는다 */
function openEmailLogin(admin,after){
  S.loginAdmin=!!admin;S.loginAfter=after||null;
  $("loginTitle").textContent=admin?"ADMIN LOGIN":"EMAIL LOGIN";
  $("l-msg").textContent=admin?"운영진 계정의 이메일과 비밀번호를 입력해 주세요.":`이메일 계정을 받은 분만 쓸 수 있어요. 처음이라면 ${LOGIN_WITH} 시작해 주세요.`;
  $("l-msg").classList.remove("bad");$("l-email").value="";$("l-pw").value="";
  closeSheet("gateScrim");openSheet("loginScrim");focusFirst("loginScrim",()=>$("l-email"));
}

$("detailScrim").addEventListener("click",async e=>{
  if(e.target===$("detailScrim")||e.target.closest("#closeDetail")){closeDetail();return}
  const t=e.target.closest("button");if(!t)return;
  if(t.id==="attendBtn"){toggleAttend(S.open);return}
  if(t.id==="peopleBtn"){openPeople(S.open);return}
  if(t.id==="delBtn"){S.confirm=true;renderDetail()}
  else if(t.id==="delNo"){S.confirm=false;renderDetail()}
  else if(t.id==="delYes"){await removeEvent(S.open)}
  else if(t.id==="editBtn"){const id=S.open;closeDetail();openForm(id)}
  else if(t.id==="editReqBtn"){openEditReq(S.open)}
  else if(t.id==="reportBtn"){openReport("event",S.open)}
  else if(t.id==="shareBtn"){const ev=S.events.get(S.open);if(ev)openShare(ev)}
  else if(t.id==="calBtn"){const ev=S.events.get(S.open);if(ev){t.disabled=true;try{await addToCalendar(ev)}finally{t.disabled=false}}}
});
$("reviewScrim").addEventListener("click",async e=>{
  if(e.target===$("reviewScrim")||e.target.closest("#closeReview")){closeSheet("reviewScrim");return}
  const t=e.target.closest("button");if(!t)return;const d=t.dataset;
  if(d.rtab){S.reviewTab=d.rtab;S.blocking=null;if(d.rtab==="members")loadMembersAdmin();if(d.rtab==="edits")loadEdits();if(d.rtab==="reports")loadReports();S.reportBlocking=null;renderReview();return}
  if(d.repOpen){if(S.events.has(d.repOpen)){closeSheet("reviewScrim");openDetail(d.repOpen)}else toast("이미 지워졌거나 게시되지 않은 행사예요");return}
  if(d.repAsk){S.reportBlocking=d.repAsk;renderReview();return}
  if(d.repNo){S.reportBlocking=null;renderReview();return}
  if(d.repNone||d.repBlock){t.disabled=true;await resolveReport(d.repNone||d.repBlock,d.repBlock?"block":"none");return}
  if(d.editOk||d.editNo){t.disabled=true;await reviewEdit(d.editOk||d.editNo,!!d.editOk);return}
  if(d.block){S.blocking=d.block;renderReview();return}
  if(d.blockNo){S.blocking=null;renderReview();return}
  if(d.blockYes){t.disabled=true;await setBlocked(d.blockYes,true);return}
  if(d.unblock){t.disabled=true;await setBlocked(d.unblock,false);return}
  if(d.approve){t.disabled=true;await approve(d.approve,null)}
  else if(d.editPending){closeSheet("reviewScrim");openForm(d.editPending,true)}
  else if(d.reject){S.rejecting=d.reject;renderReview()}
  else if(d.rejNo){S.rejecting=null;renderReview()}
  else if(d.rejYes){t.disabled=true;await removeEvent(d.rejYes,true)}
});
["loginScrim","doneScrim","shareScrim"].forEach(id=>$(id).addEventListener("click",e=>{if(e.target===$(id)||e.target.closest("[data-close]"))closeSheet(id)}));
$("reviewList").addEventListener("input",e=>{if(e.target.id==="memberQ"){S.memberQ=e.target.value;const pos=e.target.selectionStart;renderReview();const i=$("memberQ");if(i){i.focus();i.setSelectionRange(pos,pos)}}});
document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;
  if(!$("termsScrim").hidden){closeTerms(false);return}
  for(const id of ["reportScrim","gateScrim","peopleScrim","joinScrim","meScrim","shareScrim","formScrim","loginScrim","doneScrim","reviewScrim"])if(!$(id).hidden){id==="formScrim"?closeForm():closeSheet(id);return}
  if(!$("detailScrim").hidden)closeDetail()});

$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const email=$("l-email").value.trim(),password=$("l-pw").value;
  const msg=t=>{$("l-msg").textContent=t;$("l-msg").classList.add("bad")};
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){msg("이메일 주소를 확인해 주세요.");$("l-email").focus();return}
  if(!password){msg("비밀번호를 입력해 주세요.");$("l-pw").focus();return}
  const b=$("l-send");b.disabled=true;b.textContent="로그인 중…";
  try{S.loginAfter?sessionStorage.setItem(AFTER_KEY,S.loginAfter):sessionStorage.removeItem(AFTER_KEY)}catch(_){}
  S.justLoggedIn=true;
  const {error}=await sb.auth.signInWithPassword({email,password});
  b.disabled=false;b.textContent="로그인";
  if(error){
    S.justLoggedIn=false;
    msg(/invalid login credentials/i.test(error.message)?"이메일 또는 비밀번호가 맞지 않아요."
      :/email not confirmed/i.test(error.message)?(S.loginAdmin?"아직 확인되지 않은 계정이에요. 대표 운영진에게 계정 확인을 요청해 주세요.":"아직 확인되지 않은 계정이에요. 운영진에게 문의해 주세요.")
      :/rate|too many/i.test(error.message)?"로그인 시도가 많아요. 잠시 후 다시 시도해 주세요."
      :"로그인하지 못했어요. 잠시 후 다시 시도해 주세요.");
    $("l-pw").value="";$("l-pw").focus();return;
  }
  $("l-pw").value="";closeSheet("loginScrim");
});

/* ---------- form ---------- */
let fGenres=new Set();
function renderFormGenres(){$("f-genres").innerHTML=GENRES.map(g=>`<button type="button" class="tag${hl(g)}" data-fg="${esc(g)}" aria-pressed="${fGenres.has(g)}">${esc(g)}</button>`).join("")}
$("f-genres").addEventListener("click",e=>{const b=e.target.closest("[data-fg]");if(!b)return;const g=b.dataset.fg;fGenres.has(g)?fGenres.delete(g):fGenres.add(g);b.setAttribute("aria-pressed",fGenres.has(g))});
function setFlyerPreview(url){const img=$("f-flyer-img");if(url){img.src=url;img.hidden=false;$("f-flyer-ph").hidden=true;$("f-flyer-clear").hidden=false}else{img.removeAttribute("src");img.hidden=true;$("f-flyer-ph").hidden=false;$("f-flyer-clear").hidden=true}}
$("f-flyer").addEventListener("change",e=>{
  const f=e.target.files&&e.target.files[0];if(!f)return;
  if(!/^image\/(png|jpeg|webp|gif)$/.test(f.type)){toast("PNG, JPG, WEBP, GIF 이미지만 올릴 수 있어요");e.target.value="";return}
  if(f.size>20*1024*1024){toast("20MB 이하 이미지만 올릴 수 있어요");e.target.value="";return}
  if(S.flyer.url&&S.flyer.url.startsWith("blob:"))URL.revokeObjectURL(S.flyer.url);
  S.flyer={path:null,file:f,url:URL.createObjectURL(f)};setFlyerPreview(S.flyer.url);$("f-flyer-msg").textContent=f.name;
});
$("f-flyer-clear").onclick=()=>{S.flyer={path:null,file:null,url:null};$("f-flyer").value="";setFlyerPreview(null);$("f-flyer-msg").textContent="플라이어 없이 저장하면 제목으로 포스터를 만들어 보여줘요."};

function openForm(id,fromPending){
  if(!sb){toast("아직 서비스 설정이 끝나지 않았어요");return}
  const e=id?(S.events.get(id)||S.pending.find(p=>p.id===id)):null;
  S.editing=id||null;S.editingPending=!!fromPending;
  const admin=S.isAdmin;
  $("formTitle").textContent=!admin?"SUBMIT EVENT":fromPending?"REVIEW EVENT":id?"EDIT EVENT":"ADD EVENT";
  $("formLead").textContent=admin?(fromPending?"내용을 다듬은 뒤 승인하면 바로 게시돼요.":"운영진이 등록한 일정은 바로 게시돼요."):"제보한 일정은 운영진이 확인한 뒤 게시돼요.";
  $("f-title").value=e?.title||"";$("f-start").value=e?.start||(S.pick&&S.pick!==ym(today())?S.pick+"-01":today());$("f-end").value=e?.end||"";$("f-time").value=e?.time||"";
  $("f-venue").value=e?.venue||"";$("f-url").value=e?.url||"";$("f-kakao").value=e?.kakao||"";$("f-memo").value=e?.memo||"";
  $("f-insta").value=S.member?.instagram?"@"+S.member.instagram:"";$("f-note").value="";$("f-credit").checked=true;$("f-hp").value="";
  $("submitter").hidden=admin;
  fGenres=new Set(e?.genres||[]);renderFormGenres();
  $("f-flyer").value="";S.flyer={path:e?.flyerPath||null,file:null,url:e?.flyer||null};setFlyerPreview(S.flyer.url);
  $("f-flyer-msg").textContent="세로형 포스터(A4 비율) 이미지를 추천해요. 없으면 제목으로 포스터를 만들어 보여줘요.";
  ["title","start","end","insta","url","kakao"].forEach(k=>{$(`f-${k}-err`).hidden=true;$(`f-${k}-wrap`).classList.remove("bad")});
  $("saveBtn").textContent=!admin?"제보하기":fromPending?"승인하고 게시":"저장";
  openSheet("formScrim");focusFirst("formScrim",()=>$("f-title"));
}
function closeForm(){closeSheet("formScrim");S.editing=null;S.editingPending=false;if(S.flyer.url&&S.flyer.url.startsWith("blob:"))URL.revokeObjectURL(S.flyer.url)}
$("cancelBtn").onclick=closeForm;
$("formScrim").addEventListener("click",e=>{if(e.target===$("formScrim"))closeForm()});
$("f-title").addEventListener("blur",()=>{const bad=!$("f-title").value.trim();$("f-title-err").hidden=!bad;$("f-title-wrap").classList.toggle("bad",bad)});

$("form").addEventListener("submit",async ev=>{
  ev.preventDefault();
  const admin=S.isAdmin;
  const title=$("f-title").value.trim(),start=$("f-start").value,end=$("f-end").value;
  const insta=$("f-insta").value.trim().replace(/^@+/,"").toLowerCase();
  const kakao=$("f-kakao").value.trim(),url=$("f-url").value.trim();
  const errs={title:!title,start:!start||(!admin&&start<addDays(today(),-1)),end:!!(end&&start&&end<start),url:badUrl(url),kakao:!!kakao&&!KAKAO_RE.test(kakao),insta:!admin&&!/^[a-z0-9._]{1,30}$/.test(insta)};
  for(const k in errs){$(`f-${k}-err`).hidden=!errs[k];$(`f-${k}-wrap`).classList.toggle("bad",errs[k])}
  if(Object.values(errs).some(Boolean)){const first=Object.keys(errs).find(k=>errs[k]);$(`f-${first}`)?.focus();return}
  if($("f-hp").value){closeForm();openSheet("doneScrim");return}  // bot trap
  const btn=$("saveBtn"),label=btn.textContent;btn.disabled=true;btn.textContent="보내는 중…";
  try{
    let flyerPath=S.flyer.path||null;
    if(S.flyer.file){
      try{flyerPath=await uploadFlyer(S.flyer.file)}
      catch(err){toast(err&&err.code==="too_large"?"이미지가 너무 커요. 5MB 이하로 줄여 주세요":"플라이어를 올리지 못했어요. 이미지 없이 진행할게요");flyerPath=S.flyer.path||null}
    }
    const genres=GENRES.filter(g=>fGenres.has(g));
    if(!admin){
      await api("POST","/events/submit",{auth:false,body:{title,start_date:start,end_date:end&&end>start?end:null,start_time:$("f-time").value||"",
        venue:$("f-venue").value.trim(),genres,url:url||null,memo:$("f-memo").value.trim(),
        flyer_path:flyerPath,instagram:insta,note:$("f-note").value.trim(),credit:$("f-credit").checked,kakao_url:kakao||null}});
      closeForm();openSheet("doneScrim");return;
    }
    const row={title,start_date:start,end_date:end&&end>start?end:null,start_time:$("f-time").value||null,venue:$("f-venue").value.trim()||null,
      genres,url:url||null,kakao_url:kakao||null,memo:$("f-memo").value.trim()||null,flyer_path:flyerPath};
    let id=S.editing;
    if(id){
      // 승인 대기 제보를 고쳐 게시하면 approve:true — 게시자·승인 시각은 백엔드가 적는다
      await api("PUT","/admin/events/"+encodeURIComponent(id),{body:{...row,approve:!!S.editingPending}});
    }else{
      const r=await api("POST","/admin/events",{body:row});id=r.id;
    }
    const wasPending=S.editingPending,wasEdit=!!S.editing;closeForm();
    toast(wasPending?"승인해서 게시했어요":wasEdit?"일정을 저장했어요":"일정을 게시했어요");
    await Promise.all([loadEvents(),loadPending()]);if(S.events.has(id))openDetail(id);
  }catch(err){
    const m=String(err&&err.message||"");
    toast(ruleErr(m)||(/too_many_submissions/.test(m)?"제보가 많아요. 1시간 뒤에 다시 제보해 주세요"
      :/queue_full/.test(m)?"지금은 제보가 밀려 있어요. 잠시 후 다시 시도해 주세요"
      :/invalid_instagram/.test(m)?"인스타그램 아이디를 확인해 주세요"
      :/invalid_kakao/.test(m)?"카카오톡 오픈채팅 링크를 확인해 주세요"
      :/past_date/.test(m)?"이미 지난 날짜는 제보할 수 없어요"
      :/admin_only|forbidden/.test(m)?"운영진만 할 수 있는 작업이에요"
      :"보내지 못했어요. 잠시 후 다시 시도해 주세요"));
  }finally{btn.disabled=false;btn.textContent=label}
});

/* ---------- 정보 수정 요청 (크루원 → 운영진 승인) ---------- */
const EDIT_FIELDS=[["title","행사 이름"],["start_date","날짜"],["end_date","종료일"],["start_time","시작 시간"],["venue","장소"],["genres","장르"],["url","예매·정보 링크"],["kakao_url","오픈채팅방"],["memo","소개"]];
const evVal=(e,k)=>({title:e.title,start_date:e.start,end_date:e.end||"",start_time:e.time||"",venue:e.venue||"",genres:e.genres||[],url:e.url||"",kakao_url:e.kakao||"",memo:e.memo||""})[k];
const showVal=(k,v)=>k==="genres"?((v||[]).join(", ")||"없음"):(v==null||v===""?"없음":String(v));
let rGenres=new Set();
function renderReqGenres(){$("r-genres").innerHTML=GENRES.map(g=>`<button type="button" class="tag${hl(g)}" data-rg="${esc(g)}" aria-pressed="${rGenres.has(g)}">${esc(g)}</button>`).join("")}
function openEditReq(id){
  const e=S.events.get(id);if(!e||!API)return;
  if(!S.user){openGate(id,"edit","edit:"+id);return}
  if(S.isAdmin){closeDetail();openForm(id);return}
  if(!S.meOk){knowMe(()=>openEditReq(id));return}
  if(!isMember()){toast(S.member?.status==="blocked"?"이용이 제한된 계정이에요":"크루원 가입 후 요청할 수 있어요");if(S.canJoin&&!S.member)openJoin();return}
  if(S.termsOk===false){askTerms().then(ok=>{if(ok)openEditReq(id)});return}
  S.reqFor=id;
  $("r-event").textContent=`${md(e.start)} ${wd(e.start)} · ${e.title}`;
  $("r-title").value=e.title;$("r-start").value=e.start;$("r-end").value=e.end||"";$("r-time").value=e.time||"";$("r-venue").value=e.venue||"";
  $("r-url").value=e.url||"";$("r-kakao").value=e.kakao||"";$("r-memo").value=e.memo||"";$("r-reason").value="";
  rGenres=new Set(e.genres||[]);renderReqGenres();$("r-msg").hidden=true;
  $("r-pending").hidden=!S.myEdits.has(id);
  closeDetail();openSheet("editReqScrim");focusFirst("editReqScrim",()=>$("r-title"));
}
function closeEditReq(){closeSheet("editReqScrim");const id=S.reqFor;S.reqFor=null;if(id&&S.events.has(id))openDetail(id,true)}
async function loadMyEdits(){
  const uid=S.user?.id;if(!API||!uid||S.isAdmin){S.myEdits=new Set();return}
  let data;try{data=await api("GET","/me/edit-requests")}catch(_){return}
  if(S.user?.id!==uid)return;
  S.myEdits=new Set(data||[]);if(S.open)renderDetail();
}
async function loadEdits(){
  if(!API||!S.isAdmin){S.edits=[];return}
  const uid=S.user?.id;let data;try{data=await api("GET","/admin/edits")}catch(_){if(S.user?.id===uid)S.edits=[];return}
  if(S.user?.id!==uid)return;
  S.edits=data.filter(r=>r.events);renderAdmin();if(!$("reviewScrim").hidden&&S.reviewTab==="edits")renderReview();
}
function renderEditsAdmin(){
  if(!S.edits.length)return `<div class="blank" style="margin:16px 22px 22px"><b>ALL CLEAR</b>대기 중인 정보 수정 요청이 없어요.</div>`;
  return S.edits.map(r=>{
    const e=fromRow(r.events),c=r.changes||{};
    const rows=EDIT_FIELDS.filter(([k])=>k in c).map(([k,label])=>`<li><b>${label}</b><span class="was">${esc(showVal(k,evVal(e,k)))}</span><i aria-hidden="true">→</i><span class="now">${esc(showVal(k,c[k]))}</span></li>`).join("");
    return `<article class="pend editreq"><div class="pinfo">
      <div class="date">${md(e.start)} ${wd(e.start)}</div><div class="ctitle">${esc(e.title)}</div>
      <ul class="diff">${rows}</ul>
      ${r.reason?`<div class="note">“${esc(r.reason)}”</div>`:""}
      <div class="who">요청: ${esc(r.nick)} · ${esc(String(r.created_at).slice(5,16).replace("T"," "))}</div>
      <div class="acts"><button class="pill solid kr" data-edit-ok="${esc(r.id)}">승인하고 반영</button><button class="pill kr" data-edit-no="${esc(r.id)}">반려</button></div>
    </div></article>`;
  }).join("");
}
async function reviewEdit(id,ok){
  let err=null;try{await api("POST","/admin/edits/"+encodeURIComponent(id)+(ok?"/approve":"/reject"))}catch(e){err=e}
  if(err){const m=String(err.message||"");toast(m==="rejected"?"날짜가 맞지 않아 반영하지 못했어요. 반려 후 다시 요청받아 주세요":m==="event_gone"?"이미 지워졌거나 게시되지 않은 행사예요. 반려해 주세요":m==="not_found"?"이미 처리된 요청이에요":"처리하지 못했어요. 잠시 후 다시 시도해 주세요")}
  else toast(ok?"수정 내용을 반영했어요":"요청을 반려했어요");
  await Promise.all([loadEdits(),ok?loadEvents():null]);renderReview();
}
$("editReqForm").addEventListener("submit",async ev=>{
  ev.preventDefault();
  const id=S.reqFor,e=S.events.get(id);if(!e)return;
  const start=$("r-start").value,end=$("r-end").value,kakao=$("r-kakao").value.trim(),url=$("r-url").value.trim();
  const bad=!$("r-title").value.trim()?"행사 이름을 입력해 주세요":!start?"날짜를 골라 주세요":end&&end<start?"종료일은 시작일 이후로 골라 주세요"
    :badUrl(url)?"링크는 https:// 로 시작하는 전체 주소로 넣어 주세요":kakao&&!KAKAO_RE.test(kakao)?"카카오톡 오픈채팅 링크를 확인해 주세요":"";
  const msg=$("r-msg");if(bad){msg.textContent=bad;msg.hidden=false;return}
  const now={title:$("r-title").value.trim(),start_date:start,end_date:end&&end>start?end:"",start_time:$("r-time").value||"",venue:$("r-venue").value.trim(),
    genres:GENRES.filter(g=>rGenres.has(g)),url,kakao_url:kakao,memo:$("r-memo").value.trim()};
  const changes={};
  for(const [k] of EDIT_FIELDS){const a=evVal(e,k),b=now[k];if(k==="genres"?a.join("|")!==b.join("|"):String(a)!==String(b))changes[k]=b}
  if(!Object.keys(changes).length){msg.textContent="바뀐 내용이 없어요. 고칠 칸을 수정해 주세요";msg.hidden=false;return}
  const btn=$("r-send");btn.disabled=true;
  try{
    await writeApi("POST","/events/"+encodeURIComponent(id)+"/edit-request",{body:{changes,reason:$("r-reason").value.trim()||null}});
    S.myEdits.add(id);closeEditReq();toast("수정 요청을 보냈어요. 운영진이 확인하면 반영돼요");
  }catch(err){
    const m=String(err&&err.message||"");
    msg.textContent=ruleErr(m)?ruleErr(m):/no_changes/.test(m)?"바뀐 내용이 없어요":/member_only/.test(m)?"크루원만 요청할 수 있어요. 이용이 제한됐다면 운영진에게 문의해 주세요":/login_required/.test(m)||err?.status===401?"로그인 후 다시 시도해 주세요"
      :/too_many/.test(m)?"대기 중인 요청이 많아요. 운영진 확인 후 다시 보내 주세요":/not_found/.test(m)?"게시된 행사만 수정 요청할 수 있어요":/invalid_/.test(m)?"입력한 내용을 다시 확인해 주세요":"보내지 못했어요. 잠시 후 다시 시도해 주세요";
    msg.hidden=false;
  }finally{btn.disabled=false}
});
$("r-genres").addEventListener("click",e=>{const b=e.target.closest("[data-rg]");if(!b)return;const g=b.dataset.rg;rGenres.has(g)?rGenres.delete(g):rGenres.add(g);renderReqGenres()});
$("r-cancel").onclick=closeEditReq;
$("editReqScrim").addEventListener("click",e=>{if(e.target===$("editReqScrim"))closeEditReq()});

async function approve(id){
  try{await api("POST","/admin/events/"+encodeURIComponent(id)+"/approve")}
  catch(_){toast("승인하지 못했어요. 다시 시도해 주세요");renderReview();return}
  toast("승인해서 게시했어요");await Promise.all([loadEvents(),loadPending()]);loadCounts();renderReview();
}
async function removeEvent(id,isReject){
  // 포스터 그림도 백엔드가 같이 지운다
  try{await api("DELETE","/admin/events/"+encodeURIComponent(id))}
  catch(_){toast("삭제하지 못했어요. 다시 시도해 주세요");return}
  S.rejecting=null;if(!isReject)closeDetail();
  toast(isReject?"제보를 반려했어요":"일정을 삭제했어요");
  await Promise.all([loadEvents(),loadPending()]);if(isReject)renderReview();
}

/* ---------- members · 갈래요 ---------- */
const AVC=["#b9a8ff","#fda4af","#86efac","#fcd34d","#93c5fd","#f0abfc","#fdba74","#a5f3fc"];
function avatar(m,cls=""){
  const name=m?.nickname||"?";
  if(m?.avatar_url&&/^https:\/\//i.test(m.avatar_url))return `<img class="av ${cls}" src="${esc(m.avatar_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
  return `<span class="av ${cls}" style="background:${AVC[hue(name)%AVC.length]}" aria-hidden="true">${esc([...name][0]||"?")}</span>`;
}
function avStack(list,max=3,total){
  const n=total??list.length,shown=list.slice(0,max);
  return `<span class="avs">${shown.map(a=>avatar(a.m)).join("")}${n>shown.length?`<span class="av more">+${n-shown.length}</span>`:""}</span>`;
}
const ghosts=n=>`<span class="ghosts">${Array.from({length:Math.min(n,4)},(_,i)=>`<span class="ghost" style="background:${AVC[(i*3+1)%AVC.length]}"></span>`).join("")}</span>`;
const isMember=()=>S.member?.status==="member";
const canSeeCrew=()=>isMember()||S.isAdmin;
const countOf=id=>S.counts.get(id)||0;
const mine=id=>S.myAtt.has(id);
function attendeesOf(id){
  const list=(S.att.get(id)||[]).filter(a=>a.m);
  return list.sort((a,b)=>(b.user_id===S.user?.id)-(a.user_id===S.user?.id)||a.created_at.localeCompare(b.created_at));
}
function attLine(e){
  const n=countOf(e.id);if(!n)return "";
  const past=endOf(e)<today();
  return `<div class="attline${mine(e.id)?" mine":""}">♥ ${mine(e.id)?(n>1?`나 포함 ${n}명`:"나도 가요"):`${n}명이 ${past?"갔어요":"가요"}`}</div>`;
}
async function loadCounts(){
  if(!API)return;
  let data;
  try{data=await api("GET","/events/counts",{auth:false})}catch(_){return}
  S.counts=new Map(data.map(r=>[r.event_id,r.n]));render();
}
let attSeq=0;   // 로그인 알림이 겹쳐 여러 번 불려도 마지막 응답만 쓴다(같은 사람이 겹쳐 보이거나 방금 차단한 사람이 되살아나지 않게)
async function loadAttendance(){
  const seq=++attSeq;
  if(!API||!canSeeCrew()){S.att=new Map();S.myAtt=new Set();render();return}
  let data;
  try{data=await api("GET","/attendance")}catch(_){if(seq===attSeq)render();return}   // 못 받으면 가진 명단을 그대로 둔다
  if(seq!==attSeq)return;
  S.att=new Map();S.myAtt=new Set();
  for(const r of data){
    if(!r.members)continue;
    const a={user_id:r.user_id,created_at:r.created_at,m:r.members};
    if(!S.att.has(r.event_id))S.att.set(r.event_id,[]);
    S.att.get(r.event_id).push(a);
    if(r.user_id===S.user?.id)S.myAtt.add(r.event_id);
  }
  render();
}
/* 내 정보 — 운영진인지·운영진 이름·회원 정보를 백엔드 /me 한 번으로. 새로 받았으면 true.
   S.meOk = 지금 로그인한 사람의 정보를 한 번이라도 받았는지. 못 받으면 가진 정보를 그대로 둔다("회원 아님"과 "모름"은 다르다) */
let meSeq=0,meDone=0;
async function loadMe(){
  const user=S.user,seq=++meSeq;
  if(!user)return false;
  const ids=[S.user.app_metadata?.provider,...(S.user.identities||[]).map(i=>i.provider)];
  S.provider=ids.find(p=>PROVIDERS[p])||"";S.isSocial=!!S.provider;if(!S.meOk)S.canJoin=S.isSocial;
  // 이메일 계정은 운영진인지 회원인지 /me 로만 알 수 있어, 한 번 실패하면 다시 묻는다
  let me;try{me=await api("GET","/me").catch(()=>api("GET","/me"))}catch(_){return false}
  if(S.user?.id!==user.id||seq<meDone)return false;   // 기다리는 사이 사람이 바뀌었거나 더 늦게 보낸 요청이 먼저 왔다
  meDone=seq;S.meOk=true;S.isAdmin=!!me.is_admin;S.adminName=S.isAdmin?(me.admin_name||"운영진"):"";S.member=me.member||null;S.termsOk=me.terms_ok;
  // 이메일 회원도 가입·이용한다. 운영진 전용 이메일 계정은 예전처럼 가입 창을 띄우지 않는다(/me 를 받은 뒤에만 정함)
  S.canJoin=S.isSocial||!S.isAdmin;
  return true;
}
/* 회원인지 아직 모르면(S.meOk 아님) 다시 물어보고, 알게 되면 하던 일(then)을 잇는다 */
async function knowMe(then){
  const user=S.user;
  if(!S.meOk){
    await loadMe();
    if(S.user?.id!==user?.id)return;
    if(!S.meOk){toast("내 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요");return}
    render();loadPending();loadMyEdits();await loadAttendance();
    if(S.user?.id!==user?.id)return;   // 명단을 기다리는 사이에도 로그아웃할 수 있다
  }
  then();
}

/* account chrome */
function renderAccount(){
  const kb=$("kakaoBtn"),mb=$("meBtn");
  kb.hidden=true;
  const guest=!!sb&&!S.user;
  mb.hidden=!(S.canJoin||guest);
  mb.classList.toggle("guest",guest);
  mb.setAttribute("aria-label",guest?"로그인":"내 정보");
  if(guest)mb.innerHTML='<svg width="17" height="17" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5.4" r="2.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2.8 14c.6-2.8 2.8-4.3 5.2-4.3s4.6 1.5 5.2 4.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  else if(S.canJoin)mb.innerHTML=avatar(S.member||{nickname:kakaoName()});
}
const kakaoName=()=>S.user?.user_metadata?.name||S.user?.user_metadata?.full_name||S.user?.user_metadata?.nickname||"";
const kakaoAvatar=()=>{const u=S.user?.user_metadata?.avatar_url||S.user?.user_metadata?.picture||"";return u.replace(/^http:\/\//i,"https://")};
const AFTER_KEY="hoa_after_login";
/* Apple 로그인 확인값 {id,token} — 탈퇴할 때 서버가 Apple 연결을 끊는 데 한 번 쓴다. 로그인 직후에만 오므로 이 기기에만 두고, 로그아웃하면 지운다 */
const VIA_KEY="hoa_login_via",APPLE_KEY="hoa_apple_token";
const loginVia=()=>{try{return sessionStorage.getItem(VIA_KEY)||""}catch(_){return ""}};
const clearVia=()=>{try{sessionStorage.removeItem(VIA_KEY)}catch(_){}};
const hasApple=u=>[u?.app_metadata?.provider,...(u?.app_metadata?.providers||[]),...(u?.identities||[]).map(i=>i.provider)].includes("apple");
const readApple=()=>{try{return JSON.parse(localStorage.getItem(APPLE_KEY))}catch(_){return null}};
function keepAppleToken(evt,session){
  try{
    if(evt==="SIGNED_OUT"){localStorage.removeItem(APPLE_KEY);return}
    if(!session)return; // 인터넷이 끊긴 채 열면 잠시 비어 올 수 있어 지우지 않는다
    // 다른 로그인의 확인값도 같은 이름으로 오므로, Apple 로 시작해 돌아온 첫 로그인일 때만 둔다
    const via=loginVia();clearVia();
    if(session.provider_refresh_token&&via==="apple"&&hasApple(session.user))localStorage.setItem(APPLE_KEY,JSON.stringify({id:session.user.id,token:session.provider_refresh_token}));
    else if(readApple()?.id!==session.user.id)localStorage.removeItem(APPLE_KEY); // 다른 탭에서 계정이 바뀜
  }catch(_){}
}
/* 탈퇴 요청이 실제로 쓰는 로그인과 같은 사람의 확인값만 */
async function appleTokenForLeave(){
  try{const a=readApple(),{data}=await sb.auth.getSession();return a?.token&&a.id===data?.session?.user?.id?a.token:""}catch(_){return ""}
}
/* 소셜 로그인 종류 — config.js 의 authProviders 순서대로 버튼이 생김(기본 카카오만) */
const PROVIDERS={kakao:{label:"카카오",cls:"kakao-login",cta:"카카오로 3초 만에 시작"},google:{label:"구글",cls:"google-login",cta:"구글로 계속하기"},apple:{label:"Apple",cls:"apple-login",cta:"Apple로 계속하기"}};
const AUTH=(Array.isArray(CFG.authProviders)&&CFG.authProviders.length?CFG.authProviders:["kakao"]).filter(p=>PROVIDERS[p]);
// 로그인 종류가 둘 이상이면 카카오만 가리키는 말을 쓰지 않는다
const MULTI=AUTH.length>1,NAME_LABEL=MULTI?"로그인 이름":"카카오";
const LOGIN_WITH=AUTH.length===1?`${PROVIDERS[AUTH[0]].label}로`:"소셜 계정으로";
// Apple 버튼은 Apple 이 만들어 주는 그림(로고·글꼴·비율이 정해져 있음)을 그대로 쓴다. 어두운 바탕이라 흰색, 높이는 버튼(46px)과 같게
const APPLE_FACE='<img src="apple-button.png" width="240" height="46" alt="Apple로 계속하기">';
const KAKAO_ICON='<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.2 5.9L6.5 20l3.6-2.3c.6.1 1.2.1 1.9.1 5 0 9-3.1 9-7s-4-6.8-9-6.8z" fill="currentColor"/></svg>';
function renderGateLogins(){
  const box=$("gateLogins");if(!box)return;
  if(S.user){box.innerHTML=`<button class="pill solid kr lg" type="button" data-provider="${AUTH[0]}">멤버로 시작하기</button>`;return}
  box.innerHTML=AUTH.map(p=>`<button class="pill ${PROVIDERS[p].cls} lg" type="button" data-provider="${p}">${p==="apple"?APPLE_FACE:(p==="kakao"?KAKAO_ICON:"")+esc(PROVIDERS[p].cta)}</button>`).join("")+`<div class="textlinks"><button type="button" data-email-login="1">이메일로 로그인</button></div>`;
}
function requestAdd(){
  if(!sb){toast("아직 서비스 설정이 끝나지 않았어요");return}
  if(S.isAdmin){openForm(null);return}
  if(!S.user){openGate(null,"add");return}
  if(!S.meOk){knowMe(requestAdd);return}
  if(S.member?.status==="blocked"){toast("이용이 제한된 계정이에요");return}
  if(!S.member){try{sessionStorage.setItem(AFTER_KEY,"add")}catch(_){}openJoin();return}
  if(S.termsOk===false){askTerms().then(ok=>{if(ok)openForm(null)});return}
  openForm(null);
}
function runAfterLogin(){
  let a=null;try{a=sessionStorage.getItem(AFTER_KEY)}catch(_){}
  if(a&&a.startsWith("report:")&&S.user){try{sessionStorage.removeItem(AFTER_KEY)}catch(_){}const id=a.slice(7);if(S.events.has(id))openReport("event",id);else if(!S.gotEvents)S.resumeReport=id;return}
  if(a&&a.startsWith("edit:")&&isMember()){try{sessionStorage.removeItem(AFTER_KEY)}catch(_){}const id=a.slice(5);if(S.events.has(id))openEditReq(id);else S.resumeEdit=id;return}
  if(a!=="add"||!S.member||S.member.status!=="member")return;
  try{sessionStorage.removeItem(AFTER_KEY)}catch(_){}
  requestAdd();
}
async function socialLogin(provider,after){
  if(!sb){toast("아직 서비스 설정이 끝나지 않았어요");return}
  if(!PROVIDERS[provider])provider=AUTH[0];
  try{after?sessionStorage.setItem(AFTER_KEY,after):sessionStorage.removeItem(AFTER_KEY);provider==="apple"?sessionStorage.setItem(VIA_KEY,provider):sessionStorage.removeItem(VIA_KEY)}catch(_){}
  const {error}=APP_AUTH?await APP_AUTH.login(provider):await sb.auth.signInWithOAuth({provider,options:{redirectTo:location.origin+location.pathname+location.search}});
  if(error)toast(`${PROVIDERS[provider].label} 로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요`);
}
/* 로그인 시작: 소셜 로그인과 이메일 중에 고르는 창 */
function startLogin(){openGate(null,"login")}

/* crew week */
function weekRange(){
  const d=parse(today()),dow=(d.getDay()+6)%7;d.setDate(d.getDate()-dow);
  const start=ymd(d);return [start,addDays(start,6)];
}
const SHOW_CREW=false; // 초반 참여 인원이 적어서 잠시 숨김. true 로 바꾸면 다시 보여요
function renderCrew(){
  const box=$("crewBox");if(!box)return;
  if(!SHOW_CREW){box.innerHTML="";return}
  if(S.member?.status==="blocked"){box.innerHTML=`<div class="notice">이용이 제한된 계정이에요. 운영진에게 인스타그램 DM으로 문의해 주세요.</div>`;return}
  const [ws,we]=weekRange(),t=today();
  const list=[...S.events.values()].filter(e=>e.start<=we&&endOf(e)>=ws&&endOf(e)>=t&&countOf(e.id)>0)
    .sort((a,b)=>a.start.localeCompare(b.start)||(a.time||"99").localeCompare(b.time||"99"));
  const head=`<div class="crew-h"><b>이번 주 개미지옥 동선</b><span>${md(ws)} – ${md(we)}</span></div>`;
  if(canSeeCrew()){
    if(evState()!=="ready"){box.innerHTML="";return}
    if(!list.length){box.innerHTML=`<section class="crew" aria-label="이번 주 개미지옥 동선">${head}<div class="crew-empty">이번 주는 아직 조용해요. 가고 싶은 행사에 갈래요를 눌러 보세요.</div></section>`;return}
    box.innerHTML=`<section class="crew" aria-label="이번 주 개미지옥 동선">${head}${list.map(e=>{
      const d=e.start<ws?ws:e.start,n=countOf(e.id);
      return `<button class="crow" data-open="${esc(e.id)}"><span class="cd">${wd(d)}<b>${parse(d).getDate()}</b></span>
        <span style="min-width:0"><span class="ct" style="display:block">${esc(e.title)}</span><span class="cm" style="display:block">${esc([e.venue,e.time].filter(Boolean).join(" · "))}</span></span>
        <span class="cr">${mine(e.id)?'<span class="badge-me">나도</span>':""}${avStack(attendeesOf(e.id),3,n)}</span></button>`;}).join("")}</section>`;
    return;
  }
  if(!list.length||!sb){box.innerHTML="";return}
  const total=list.reduce((s,e)=>s+countOf(e.id),0);
  box.innerHTML=`<section class="crew" aria-label="이번 주 개미지옥 동선">${head}${list.slice(0,3).map(e=>{const d=e.start<ws?ws:e.start;
    return `<button class="crow" data-open="${esc(e.id)}"><span class="cd">${wd(d)}<b>${parse(d).getDate()}</b></span><span style="min-width:0"><span class="ct" style="display:block">${esc(e.title)}</span><span class="cm" style="display:block">${esc(e.venue||"")}</span></span><span class="cn">${countOf(e.id)}명</span></button>`}).join("")}
    <div class="crew-cta"><p>${ghosts(total)}<span>이번 주 개미지옥 ${total}명이 움직여요. 누가 가는지는 멤버만 볼 수 있어요.</span></p>
    <button class="pill ${MULTI?"solid kr":"kakao-login"} lg" type="button" data-kakao="1">${MULTI?"":KAKAO_ICON}${S.user?"멤버 가입하고 같이 가는 사람 보기":MULTI?"로그인하고 누가 가는지 보기":"카카오로 시작하고 누가 가는지 보기"}</button></div></section>`;
}

/* detail block */
function attendHTML(e){
  if(e.status==="pending")return "";
  const n=countOf(e.id),on=mine(e.id),past=endOf(e)<t0();
  const verb=past?"갔어요":"가요";
  const people=canSeeCrew()&&n?`${avStack(attendeesOf(e.id),4,n)}<span class="t"><b>${n}명</b>이 ${verb}</span><i>보기 ›</i>`
    :n?`${ghosts(n)}<span class="t"><b>${n}명</b>이 ${verb}</span><i>›</i>`:`<span class="t" style="color:var(--muted)">아직 아무도 없어요. 첫 번째로 눌러 보세요</span>`;
  return `<div class="attend"><button class="pill attend-btn${on?" on":""}" id="attendBtn" type="button" aria-pressed="${on}">${on?"♥":"♡"} ${past?"갔어요":"갈래요"}</button>
    <button class="people" id="peopleBtn" type="button"${n?"":" disabled"}>${people}</button></div>`;
}
const t0=()=>today();
let attBusy=false;
async function toggleAttend(id){
  if(!S.user){openGate(id,"guest");return}
  if(!S.meOk){knowMe(()=>{if(!mine(id))toggleAttend(id)});return}
  if(S.isAdmin&&!S.isSocial){toast(`운영진 계정으로는 갈래요를 누를 수 없어요. ${LOGIN_WITH} 로그인해 주세요`);return}
  if(!S.member){openJoin();return}
  if(S.member.status!=="member"){toast("이용이 제한된 계정이에요");return}
  if(attBusy)return;attBusy=true;
  const on=!mine(id),me={user_id:S.user.id,created_at:new Date().toISOString(),m:{nickname:S.member.nickname,avatar_url:S.member.avatar_url,instagram:S.member.instagram,genres:S.member.genres}};
  const apply=v=>{
    if(v){S.myAtt.add(id);if(!S.att.has(id))S.att.set(id,[]);S.att.get(id).push(me);S.counts.set(id,countOf(id)+1)}
    else{S.myAtt.delete(id);S.att.set(id,(S.att.get(id)||[]).filter(a=>a.user_id!==S.user.id));S.counts.set(id,Math.max(0,countOf(id)-1))}
    render();
  };
  apply(on);
  let failed=null;
  try{await api(on?"PUT":"DELETE","/events/"+encodeURIComponent(id)+"/attend")}catch(err){failed=err}
  attBusy=false;
  if(S.user?.id!==me.user_id)return;   // 기다리는 사이 로그아웃했다
  if(failed){apply(!on);toast(failed.status===401?"로그인이 풀렸어요. 다시 로그인해 주세요":"저장하지 못했어요. 다시 눌러 주세요");return}
  if(on){const e=S.events.get(id);toast(e&&endOf(e)<today()?"다녀온 행사로 기록했어요":"갈래요! 내 일정에 추가했어요")}
}

/* gate (E01) */
function openGate(id,mode,after){
  const n=id?countOf(id):0;
  S.gateAfter=after||(mode==="add"?"add":null);
  if(mode==="login"){
    $("gateTitle").textContent="개미지옥 크루로 시작해요";
    $("gateText").textContent=`${LOGIN_WITH} 시작하면 가고 싶은 행사에 갈래요를 누르고, 같이 가는 크루를 볼 수 있어요.`;
    $("gateGhosts").innerHTML="";
  }else if(mode==="report"){
    $("gateTitle").textContent="로그인하고 신고해 주세요";
    $("gateText").textContent="로그인하면 바로 신고를 이어서 보낼 수 있어요. 누가 신고했는지는 운영진만 봐요.";
    $("gateGhosts").innerHTML="";
  }else if(mode==="edit"){
    $("gateTitle").textContent="로그인하고 수정을 요청해 주세요";
    $("gateText").textContent=`${LOGIN_WITH} 로그인하면 행사 정보를 고쳐 달라고 요청할 수 있어요. 운영진이 확인한 뒤 반영돼요.`;
    $("gateGhosts").innerHTML="";
  }else if(mode==="add"){
    $("gateTitle").textContent="로그인하고 행사를 제보해 주세요";
    $("gateText").textContent=`${LOGIN_WITH} 로그인하면 가고 싶은 행사를 제보할 수 있어요. 운영진이 확인한 뒤 캘린더에 올라가요.`;
    $("gateGhosts").innerHTML="";
  }else{
    $("gateTitle").textContent="크루 멤버만 갈래요를 누를 수 있어요";
    $("gateText").textContent=n?`${LOGIN_WITH} 시작하면 이 행사에 같이 가는 멤버 ${n}명을 볼 수 있어요.`:`${LOGIN_WITH} 시작하면 가고 싶은 행사를 표시하고, 같이 가는 크루를 볼 수 있어요.`;
    $("gateGhosts").innerHTML=n?ghosts(n):"";
  }
  renderGateLogins();
  openSheet("gateScrim");
}

/* people (S08) */
let peopleFor=null;
function openPeople(id){
  if(S.user&&!S.meOk){knowMe(()=>openPeople(id));return}
  if(!canSeeCrew()){openGate(id,"guest");return}
  peopleFor=id;S.peopleQ="";S.peopleMenu=null;S.peopleBlocking=false;renderPeople();openSheet("peopleScrim");
}
function renderPeople(){
  const e=S.events.get(peopleFor);if(!e){closeSheet("peopleScrim");return}
  const all=attendeesOf(peopleFor),q=(S.peopleQ||"").toLowerCase();
  const list=q?all.filter(a=>(a.m.nickname+" "+(a.m.instagram||"")).toLowerCase().includes(q)):all;
  // 서로 차단했거나 차단된 사람은 줄이 빠지지만 인원 수에는 들어 있다. 제목은 행사 화면과 같은 인원 수로 맞추고, 누가 왜 빠졌는지는 밝히지 않는다
  const total=Math.max(countOf(peopleFor),all.length);
  $("peopleTitle").textContent=`${endOf(e)<today()?"같이 간":"같이 가는"} 멤버 ${total}`;
  $("peopleBody").innerHTML=`<div class="plist">
    <div class="sub" style="color:var(--muted);font-size:13px">${esc(e.title)} · ${md(e.start)} ${wd(e.start)}</div>
    ${all.length>12?`<label class="search"><input id="peopleQ" type="search" placeholder="닉네임 검색" value="${esc(S.peopleQ||"")}" aria-label="닉네임 검색"></label>`:""}
    ${list.map(personHTML).join("")||`<div style="color:var(--muted)">${q?"검색 결과가 없어요.":"지금 보여 드릴 멤버가 없어요."}</div>`}
    ${!q&&all.length&&total>all.length?`<div class="sub" style="color:var(--muted);font-size:12.5px">목록에 보이지 않는 멤버가 있을 수 있어요.</div>`:""}
  </div>`;
}

function personHTML(a){
  const me=a.user_id===S.user?.id,uid=esc(a.user_id),open=!me&&S.peopleMenu===a.user_id,name=esc(a.m.nickname);
  return `<div class="pitem"><div class="prow">${avatar(a.m)}<span class="pn"><b>${name}${me?'<span class="badge-me">나</span>':""}</b><small>${esc((a.m.genres||[]).join(" · ")||" ")}</small></span>${a.m.instagram?`<a href="https://www.instagram.com/${encodeURIComponent(a.m.instagram)}/" target="_blank" rel="noopener">@${esc(a.m.instagram)} ↗</a>`:""}${me?"":`<button type="button" class="pmore" data-pmenu="${uid}" aria-expanded="${open}" aria-label="${name}님 신고·차단" title="신고·차단"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><circle cx="3" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="13" cy="8" r="1.4"/></svg></button>`}</div>
    ${!open?"":S.peopleBlocking?`<div class="confirm">${name}님을 차단할까요? 멤버 목록에서 서로 보이지 않게 돼요. 내 정보에서 다시 풀 수 있어요.<div class="acts"><button type="button" class="pill danger kr" data-pblock-yes="${uid}">차단하기</button><button type="button" class="pill kr" data-pblock-no="1">취소</button></div></div>`
      :`<div class="acts pacts"><button type="button" class="pill kr" data-preport="${uid}">신고하기</button><button type="button" class="pill kr" data-pblock="${uid}">차단하기</button></div>`}</div>`;
}

/* ---------- 이용자 차단 (나에게만 적용) ---------- */
async function blockUser(uid){
  try{await api("PUT","/me/blocks/"+encodeURIComponent(uid))}
  catch(err){toast(err.status===401?"로그인이 풀렸어요. 다시 로그인해 주세요":err.message==="self"?"나를 차단할 수는 없어요":err.message==="not_found"?"이미 탈퇴한 회원이에요":"차단하지 못했어요. 잠시 후 다시 시도해 주세요");S.peopleBlocking=false;renderPeople();if(err.message==="not_found")loadAttendance();return}
  // 다시 불러오기 전에도 바로 사라지게 가진 목록에서 먼저 뺀다
  for(const [id,list] of S.att)S.att.set(id,list.filter(a=>a.user_id!==uid));
  S.peopleMenu=null;S.peopleBlocking=false;S.blocks=null;render();
  toast("차단했어요. 내 정보에서 풀 수 있어요");
  loadAttendance();
}
async function loadBlocks(){
  const uid=S.user?.id;let data;try{data=await api("GET","/me/blocks")}catch(_){data=false}
  if(S.user?.id!==uid)return;
  S.blocks=Array.isArray(data)?data:false;if(!$("meScrim").hidden)renderMe();
}
async function unblockUser(uid){
  try{await api("DELETE","/me/blocks/"+encodeURIComponent(uid))}
  catch(_){toast("차단을 풀지 못했어요. 잠시 후 다시 시도해 주세요");renderMe();return}
  if(S.blocks)S.blocks=S.blocks.filter(b=>b.user_id!==uid);
  renderMe();toast("차단을 풀었어요");loadAttendance();
}
function blocksHTML(){
  if(!S.blocksOpen)return "";
  const b=S.blocks;
  return `<div class="blocks">${b===null?`<p>불러오는 중이에요…</p>`:b===false?`<p>차단 목록을 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>`:b.length?b.map(m=>`<div class="prow">${avatar(m)}<span class="pn"><b>${esc(m.nickname||"알 수 없음")}</b></span><button type="button" class="pill kr" data-unblock-user="${esc(m.user_id)}" aria-label="${esc(m.nickname||"알 수 없음")}님 차단 풀기">풀기</button></div>`).join(""):`<p>차단한 사람이 없어요.</p>`}</div>`;
}

/* ---------- 신고 ---------- */
const REASONS=[["abuse","욕설·괴롭힘"],["sexual","성적인 내용"],["hate","혐오·차별"],["spam","광고·도배"],["impersonation","사칭·거짓 정보"],["other","그 밖의 이유"]];
const reasonLabel=k=>(REASONS.find(r=>r[0]===k)||[,k])[1];
const CONTACT="admin.fairytooth@gmail.com";
let reportFor=null;
function openReport(kind,id,name){
  if(!S.user){openGate(id,"report","report:"+id);return}
  if(kind==="event"){const e=S.events.get(id);if(!e)return;name=e.title}
  reportFor={kind,id};
  $("rep-target").textContent=kind==="event"?`행사 · ${name}`:`멤버 · ${name}`;
  $("rep-reasons").innerHTML=REASONS.map(([k,l])=>`<label class="chk"><input type="radio" name="rep-reason" value="${k}"><span>${l}</span></label>`).join("");
  $("rep-note").value="";$("rep-msg").hidden=true;$("reportForm").hidden=false;$("reportDone").hidden=true;
  openSheet("reportScrim");focusFirst("reportScrim",()=>$("rep-reasons").querySelector("input"));
}
$("rep-reasons").addEventListener("change",()=>{$("rep-msg").hidden=true});
$("reportForm").addEventListener("submit",async ev=>{
  ev.preventDefault();
  const f=reportFor;if(!f)return;
  const msg=$("rep-msg"),say=t=>{msg.textContent=t;msg.hidden=false};
  const reason=$("rep-reasons").querySelector("input:checked")?.value;if(!reason){say("신고하는 이유를 골라 주세요");return}
  const note=$("rep-note").value.trim(),body={kind:f.kind,target_id:f.id,reason};if(note)body.note=note;
  const b=$("rep-send");b.disabled=true;msg.hidden=true;
  let status=0;
  try{await api("POST","/reports",{body,onStatus:s=>{status=s}})}
  catch(err){
    const m=err.message;
    say(m==="self"?"나를 신고할 수는 없어요":m==="blocked"?"이용이 제한된 계정이라 신고를 보낼 수 없어요. "+CONTACT+" 로 알려 주세요":m==="bad_note"?"내용은 300자까지 쓸 수 있어요":m==="too_many"?"오늘은 신고를 더 보낼 수 없어요. 급하면 "+CONTACT+" 로 알려 주세요":m==="not_found"?"이미 탈퇴했거나 지워진 대상이에요"
      :err.status===401?"로그인이 풀렸어요. 다시 로그인해 주세요":"신고를 보내지 못했어요. 잠시 후 다시 시도하거나 "+CONTACT+" 로 알려 주세요");
    return;
  }finally{b.disabled=false}
  if(reportFor!==f||$("reportScrim").hidden){toast("신고를 보냈어요");return}
  $("rep-done-msg").textContent=status===200?"이미 보내신 신고를 운영진이 확인하고 있어요. 더 알릴 내용이 있으면 "+CONTACT+" 로 보내 주세요.":"운영진이 확인하고 규칙에 따라 처리할게요. 누가 신고했는지는 상대에게 알리지 않아요.";
  $("rep-block").hidden=f.kind!=="member"||$("peopleScrim").hidden;
  $("reportForm").hidden=true;$("reportDone").hidden=false;$("rep-close").focus();
});
$("rep-block").onclick=()=>{closeSheet("reportScrim");S.peopleMenu=reportFor.id;S.peopleBlocking=true;renderPeople();$("peopleBody").querySelector(".confirm")?.scrollIntoView({block:"nearest"})};

/* ---------- 이용 규칙 동의 ---------- */
let termsWait=null;
function askTerms(){
  if(termsWait)return termsWait.promise;
  const w={};w.promise=new Promise(r=>{w.done=r});termsWait=w;
  $("terms-msg").hidden=true;openSheet("termsScrim");setTimeout(()=>$("terms-ok").focus(),30);
  return w.promise;
}
function closeTerms(ok){closeSheet("termsScrim");const w=termsWait;termsWait=null;if(w)w.done(ok)}
async function agreeTerms(){await api("POST","/me/terms",{body:{version:CFG.termsVersion}});S.termsOk=true}
const termsErr=err=>err.message==="bad_version"?"이용 규칙이 새로 바뀌었어요. "+(APP_AUTH?"앱을 업데이트해 주세요":"페이지를 새로고침해 주세요"):err.status===401?"로그인이 풀렸어요. 다시 로그인해 주세요":"동의를 저장하지 못했어요. 잠시 후 다시 시도해 주세요";
$("terms-ok").onclick=async()=>{
  const b=$("terms-ok");b.disabled=true;
  try{await agreeTerms()}catch(err){$("terms-msg").textContent=termsErr(err);$("terms-msg").hidden=false;return}finally{b.disabled=false}
  closeTerms(true);
};
$("termsScrim").addEventListener("click",e=>{if(e.target===$("termsScrim")||e.target.closest("[data-close]"))closeTerms(false)});

/* ---------- 운영진: 신고 처리 ---------- */
async function loadReports(){
  if(!API||!S.isAdmin){S.reports=null;return}
  const uid=S.user?.id;let d;try{d=await api("GET","/admin/reports?state=open")}catch(_){d=false}
  if(S.user?.id!==uid)return;
  S.reports=Array.isArray(d)?d:false;
  renderAdmin();if(!$("reviewScrim").hidden)renderReview();
}
function renderReportsAdmin(){
  const box=(b,t)=>`<div class="blank" style="margin:16px 22px 22px"><b>${b}</b>${t}</div>`;
  if(S.reports===null)return box("LOADING","신고 목록을 불러오는 중이에요…");
  if(!S.reports)return box("ERROR","신고 목록을 불러오지 못했어요. 잠시 후 다시 열어 주세요.");
  if(!S.reports.length)return box("ALL CLEAR","확인할 신고가 없어요.");
  return S.reports.map(r=>{
    const ev=r.kind==="event",id=esc(r.id);
    // 이름이 null 이면 이미 탈퇴·삭제됨. 차단·행사 보기는 대상이 남아 있을 때만
    const gone=r.target_name==null,target=gone?(ev?"지워진 행사":"탈퇴한 회원"):r.target_name,who=r.reporter_name||(r.reporter_id?"가입하지 않은 계정":"탈퇴한 회원");
    const main=gone?"":ev?`<button class="pill solid kr" data-rep-open="${esc(r.target_id)}">행사 보기</button>`:r.target_status==="blocked"?"":`<button class="pill solid kr" data-rep-ask="${id}">회원 차단</button>`;
    return `<article class="pend editreq"><div class="pinfo">
      <div class="date">${ev?"행사":"멤버"} 신고 · ${esc(reasonLabel(r.reason))}</div><div class="ctitle">${esc(target)}${!ev&&r.target_status==="blocked"?' <span class="badge-me" style="background:var(--danger)">이미 차단됨</span>':""}</div>
      ${r.note?`<div class="note">“${esc(r.note)}”</div>`:""}
      <div class="who">신고: ${esc(who)} · ${esc(kstTime(r.created_at))}</div>
      ${S.reportBlocking===String(r.id)?`<div class="confirm">${esc(target)}님을 개미지옥에서 차단할까요? 이용이 제한되고 갈래요 목록에서도 빠져요.<div class="acts"><button class="pill danger kr" data-rep-block="${id}">회원 차단</button><button class="pill kr" data-rep-no="1">취소</button></div></div>`
        :`<div class="acts">${main}<button class="pill kr" data-rep-none="${id}">처리 안 함</button></div>`}
    </div></article>`;
  }).join("");
}
const kstTime=t=>{const d=new Date(t);return isNaN(d)?"":new Date(d.getTime()+9*3600e3).toISOString().slice(5,16).replace("T"," ")};
async function resolveReport(id,action){
  let err=null;try{await api("POST","/admin/reports/"+encodeURIComponent(id)+"/resolve",{body:{action}})}catch(e){err=e}
  S.reportBlocking=null;
  toast(!err?(action==="block"?"회원을 차단하고 신고를 닫았어요":"조치 없이 신고를 닫았어요"):err.message==="already_resolved"?"이미 처리된 신고예요":err.message==="not_found"?(action==="block"?"이미 탈퇴한 회원이에요. 처리 안 함으로 닫아 주세요":"이미 없는 신고예요"):"처리하지 못했어요. 잠시 후 다시 시도해 주세요");
  await loadReports();
  if(!err&&action==="block"){loadMembersAdmin();loadCounts();loadAttendance()}
}

/* join (S03) */
let jGenres=new Set(),joinEdit=false;
function openJoin(edit){
  if(!S.user)return;
  if(!S.meOk){knowMe(()=>{if(!S.member)openJoin()});return}
  if(!edit&&!joinEdit&&!$("joinScrim").hidden)return;   // 이미 쓰고 있는 가입 창은 비우지 않는다
  if(edit&&S.termsOk===false){askTerms().then(ok=>{if(ok)openJoin(true)});return}
  joinEdit=!!edit;const m=S.member;if(!edit)S.joinAsked=true;
  $("joinTitle").textContent=edit?"EDIT PROFILE":"JOIN";
  $("joinLead").textContent=edit?"닉네임과 인스타그램, 좋아하는 장르를 고칠 수 있어요.":"개미지옥 멤버가 되면 같이 가는 크루를 볼 수 있어요. 가입하면 바로 멤버가 돼요.";
  $("joinProfile").innerHTML=`${avatar({nickname:m?.nickname||kakaoName()||"?",avatar_url:m?.avatar_url||kakaoAvatar()})}<span><b>${esc(kakaoName()||m?.kakao_name||S.user.email||"내 계정")}</b><small>${esc(PROVIDERS[S.provider]?.label||"이메일")} 계정으로 로그인했어요</small></span>`;
  // Apple 은 별명이 아니라 실명을 준다. 멤버 목록에 보이는 칸이라 비워 두고 직접 정하게 한다
  $("j-nick").value=m?.nickname||(hasApple(S.user)?"":[...kakaoName()].slice(0,20).join(""));
  $("j-insta").value=m?.instagram?"@"+m.instagram:"";
  jGenres=new Set(m?.genres||[]);renderJGenres();
  $("j-consent").hidden=!!edit;$("j-age").checked=false;$("j-rule").checked=false;
  ["j-nick-err","j-insta-err","j-consent-err"].forEach(i=>$(i).hidden=true);
  $("j-nick-wrap").classList.remove("bad");$("j-insta-wrap").classList.remove("bad");
  $("joinLater").textContent=edit?"취소":"나중에 할게요";
  $("joinSend").textContent=edit?"저장":"멤버로 시작하기";
  S.leaving=false;renderJoinAccount();
  closeSheet("meScrim");closeSheet("gateScrim");openSheet("joinScrim");
  focusFirst("joinScrim",()=>$("j-nick"));
}
/* 가입하지 않은 로그인 계정도 여기서 로그아웃·삭제할 수 있게(내 정보 창은 멤버만 열린다) */
function renderJoinAccount(){
  const el=$("joinAccount");el.hidden=joinEdit;if(joinEdit)return;
  el.innerHTML=S.leaving?`<div class="confirm">${LEAVE_TEXT}<div class="acts"><button type="button" class="pill danger kr" data-leave="yes">계정 삭제하기</button><button type="button" class="pill kr" data-leave="no">취소</button></div></div>`
    :`<div class="textlinks"><button type="button" data-leave="logout">로그아웃</button><button type="button" data-leave="ask">계정 삭제하기</button></div>`;
}
const LEAVE_TEXT="로그인 계정과 프로필, 갈래요, 수정 요청, 내가 만든 롤링페이퍼(받은 쪽지 포함)와 남긴 쪽지가 바로 지워지고 되돌릴 수 없어요.";
async function leaveAccount(btn,scrim){
  btn.disabled=true;
  const apple=hasApple(S.user),token=await appleTokenForLeave();let r;
  try{r=await api("DELETE","/me",token?{body:{apple_refresh_token:token}}:undefined)}catch(_){btn.disabled=false;toast("탈퇴하지 못했어요. 운영진에게 문의해 주세요");return}
  await sb.auth.signOut();closeSheet(scrim);
  // 서버가 Apple 연결을 끊지 못했으면(확인값이 없거나 Apple 이 답하지 않음) 직접 끊는 길을 알린다
  if(apple&&!r?.apple_revoked)toast("탈퇴했어요. Apple 연결은 아이폰 설정 → 내 이름 → Apple로 로그인에서 끊어 주세요",9000);
  else toast("탈퇴했어요. 그동안 고마웠어요");
}
function renderJGenres(){$("j-genres").innerHTML=GENRES.filter(g=>g!=="ETC").map(g=>`<button type="button" class="tag${hl(g)}" data-jg="${esc(g)}" aria-pressed="${jGenres.has(g)}">${esc(g)}</button>`).join("")}
function joinErr(id,wrap,msg){const el=$(id);el.textContent=msg;el.hidden=!msg;if(wrap)$(wrap).classList.toggle("bad",!!msg)}
async function submitJoin(ev){
  ev.preventDefault();
  const nick=$("j-nick").value.trim(),insta=$("j-insta").value.trim().replace(/^@+/,"").toLowerCase();
  let bad=false;
  joinErr("j-nick-err","j-nick-wrap",!nick?"닉네임을 입력해 주세요.":[...nick].length>20?"20자 이내로 입력해 주세요.":"");if(!nick||[...nick].length>20)bad=true;
  const ib=insta&&!/^[a-z0-9._]{1,30}$/.test(insta);joinErr("j-insta-err","j-insta-wrap",ib?"영문 소문자, 숫자, 마침표, 밑줄만 쓸 수 있어요.":"");if(ib)bad=true;
  if(!joinEdit){const ok=$("j-age").checked&&$("j-rule").checked;$("j-consent-err").hidden=ok;if(!ok)bad=true}
  if(bad){const f=$("joinForm").querySelector(".bad input,.consent .err:not([hidden])");f?.scrollIntoView({block:"center",behavior:reduced()?"auto":"smooth"});return}
  const b=$("joinSend");b.disabled=true;const label=b.textContent;b.textContent="저장 중…";
  let error=null;
  // 가입 창의 규칙 확인 칸이 곧 동의다 — 동의를 먼저 저장하고 가입한다
  if(!joinEdit&&S.termsOk===false){try{await agreeTerms()}catch(err){b.disabled=false;b.textContent=label;toast(termsErr(err));return}}
  try{await writeApi("POST","/members/join",{body:{nickname:nick,instagram:insta||null,genres:[...jGenres]}})}catch(err){error=err}
  b.disabled=false;b.textContent=label;
  if(error){
    const m=error.message||"";
    if(m==="banned_word")joinErr("j-nick-err","j-nick-wrap","쓸 수 없는 표현이 들어 있어요. 다른 닉네임으로 바꿔 주세요.");
    toast(ruleErr(m)?ruleErr(m):error.status===401?"로그인이 풀렸어요. 다시 로그인해 주세요":/blocked/.test(m)?"이용이 제한된 계정이에요. 운영진에게 문의해 주세요":/invalid_instagram/.test(m)?"인스타그램 아이디를 확인해 주세요":/invalid_nickname/.test(m)?"닉네임을 확인해 주세요":"저장하지 못했어요. 다시 눌러 주세요");
    return;
  }
  const first=!S.member;
  if(!await loadMe()&&first)S.meOk=false;   // 가입은 됐는데 새 정보를 못 받았다 → 다음에 누를 때 다시 묻는다
  closeSheet("joinScrim");renderAccount();
  toast(first?"개미지옥 멤버가 됐어요! 가고 싶은 행사에 갈래요를 눌러 보세요":"프로필을 저장했어요");
  await loadAttendance();
  runAfterLogin();
}

/* me (S09) */
function openMe(){
  if(!S.meOk){knowMe(openMe);return}
  if(!S.member){openJoin();return}
  S.meTab=S.meTab||"up";S.leaving=false;S.blocksOpen=false;renderMe();openSheet("meScrim");
}
function renderMe(){
  const m=S.member;if(!m){closeSheet("meScrim");return}
  const t=today(),evs=[...S.myAtt].map(id=>S.events.get(id)).filter(Boolean);
  const up=evs.filter(e=>endOf(e)>=t).sort((a,b)=>a.start.localeCompare(b.start));
  const past=evs.filter(e=>endOf(e)<t).sort((a,b)=>b.start.localeCompare(a.start));
  const list=S.meTab==="past"?past:up;
  $("meBody").innerHTML=`<div class="mebody">
    <div class="mehead">${avatar(m)}<span style="min-width:0;flex:1"><b>${esc(m.nickname)}</b> <span class="badge-me">멤버</span><small>${[m.instagram?"@"+esc(m.instagram):"",esc((m.genres||[]).join(", "))].filter(Boolean).join(" · ")||"프로필을 채워 보세요"}</small></span></div>
    <div class="segtabs" role="group" aria-label="내 일정"><button type="button" data-metab="up" aria-pressed="${S.meTab!=="past"}">다가오는 ${up.length}</button><button type="button" data-metab="past" aria-pressed="${S.meTab==="past"}">다녀온 ${past.length}</button></div>
    <div class="mylist">${list.length?list.map(e=>{const n=countOf(e.id)-1;return `<button type="button" class="dli" data-open="${esc(e.id)}"><div class="th" aria-hidden="true">${flyerHTML(e)}</div><div style="min-width:0"><div class="t">${esc(e.title)}</div><div class="m">${md(e.start)} ${wd(e.start)}${e.venue?" · "+esc(e.venue):""}</div><div class="attline">${n>0?`나 외 ${n}명`:"아직 나 혼자"}</div></div></button>`}).join("")
      :`<div class="crew-empty" style="border:0">${S.meTab==="past"?"다녀온 행사가 아직 없어요.":"아직 갈래요한 행사가 없어요. 이번 주 개미지옥 동선에서 골라 보세요."}</div>`}</div>
    <div class="melinks"><button type="button" class="pill kr" id="meEdit">프로필 수정</button><button type="button" class="pill kr" id="meLogout">로그아웃</button></div>
    <button type="button" class="pill kr" id="meBlocks" aria-expanded="${S.blocksOpen}">차단한 사람${S.blocks?" "+S.blocks.length:""} ${S.blocksOpen?"접기":"보기"}</button>${blocksHTML()}
    ${S.leaving?`<div class="confirm">${LEAVE_TEXT}<div class="acts"><button type="button" class="pill danger kr" id="leaveYes">탈퇴하기</button><button type="button" class="pill kr" id="leaveNo">취소</button></div></div>`
      :`<div class="textlinks"><button type="button" id="meLeave">탈퇴하기</button></div>`}
  </div>`;
}

/* admin: members tab */
async function loadMembersAdmin(){
  if(!S.isAdmin)return;
  const uid=S.user?.id;let data;
  try{data=await api("GET","/admin/members")}catch(_){if(S.user?.id===uid)toast("멤버 목록을 불러오지 못했어요");return}
  if(S.user?.id!==uid)return;
  S.adminMembers=data;if(!$("reviewScrim").hidden)renderReview();
}
function renderMembersAdmin(){
  const all=S.adminMembers;
  if(!all)return `<div class="mlist"><div class="blank"><b>LOADING</b>멤버 목록을 불러오는 중이에요…</div></div>`;
  const q=(S.memberQ||"").toLowerCase();
  const list=q?all.filter(m=>[m.nickname,m.kakao_name,m.instagram].join(" ").toLowerCase().includes(q)):all;
  const n=all.filter(m=>m.status==="member").length;
  return `<div class="mlist"><div class="who" style="padding-top:12px">멤버 ${n}명${all.length>n?` · 차단 ${all.length-n}명`:""} · 가입하면 바로 멤버가 돼요</div>
    <label class="search"><input id="memberQ" type="search" placeholder="닉네임, ${MULTI?NAME_LABEL:"카카오 이름"}, 인스타 검색" value="${esc(S.memberQ||"")}" aria-label="멤버 검색"></label>
    ${list.map(m=>`<div class="mrow${m.status==="blocked"?" blocked":""}"><div class="prow">${avatar(m)}<span class="pn"><b>${esc(m.nickname)}${m.status==="blocked"?' <span class="badge-me" style="background:var(--danger)">차단</span>':""}</b><small>${NAME_LABEL}: ${esc(m.kakao_name||"-")}${m.instagram?` · @${esc(m.instagram)}`:""} · ${m.created_at.slice(5,10).replace("-",".")} 가입</small></span></div>
      ${S.blocking===m.user_id?`<span class="acts"><button class="pill danger kr" data-block-yes="${esc(m.user_id)}">차단</button><button class="pill kr" data-block-no="1">취소</button></span>`
        :m.status==="blocked"?`<button class="pill kr" data-unblock="${esc(m.user_id)}">해제</button>`:`<button class="pill kr" data-block="${esc(m.user_id)}">차단</button>`}</div>`).join("")||`<div class="who" style="padding:16px 0">${q?"검색 결과가 없어요.":"아직 가입한 멤버가 없어요."}</div>`}
  </div>`;
}
async function setBlocked(uid,blocked){
  let failed=false;
  try{await api("POST","/admin/members/"+encodeURIComponent(uid)+(blocked?"/block":"/unblock"))}catch(_){failed=true}
  S.blocking=null;
  if(failed){toast("처리하지 못했어요. 다시 시도해 주세요");renderReview();return}
  toast(blocked?"차단했어요. 갈래요 목록에서도 빠져요":"차단을 해제했어요");
  await loadMembersAdmin();loadCounts();loadAttendance();
}

/* member events */
$("kakaoBtn").onclick=()=>startLogin();
$("gateLogins").addEventListener("click",e=>{
  if(e.target.closest("[data-email-login]")){openEmailLogin(false,S.gateAfter);return}
  const b=e.target.closest("[data-provider]");if(!b)return;closeSheet("gateScrim");const after=S.gateAfter;
  if(S.user){if(after){try{sessionStorage.setItem(AFTER_KEY,after)}catch(_){}}openJoin()}else socialLogin(b.dataset.provider,after);
});
$("meBtn").onclick=()=>{if(!S.user){openGate(null,"login");return}openMe()};
$("joinForm").addEventListener("submit",submitJoin);
$("joinLater").onclick=()=>closeSheet("joinScrim");
$("joinAccount").addEventListener("click",async e=>{
  const b=e.target.closest("[data-leave]");if(!b)return;const a=b.dataset.leave;
  if(a==="logout"){await sb.auth.signOut();closeSheet("joinScrim");toast("로그아웃했어요")}
  else if(a==="yes")leaveAccount(b,"joinScrim");
  else{S.leaving=a==="ask";renderJoinAccount()}
});
$("j-genres").addEventListener("click",e=>{const b=e.target.closest("[data-jg]");if(!b)return;const g=b.dataset.jg;jGenres.has(g)?jGenres.delete(g):jGenres.add(g);renderJGenres()});
$("j-nick").addEventListener("input",()=>{if(!$("j-nick-err").hidden&&$("j-nick").value.trim())joinErr("j-nick-err","j-nick-wrap","")});
$("j-insta").addEventListener("input",()=>{if(!$("j-insta-err").hidden)joinErr("j-insta-err","j-insta-wrap","")});
["j-age","j-rule"].forEach(id=>$(id).addEventListener("change",()=>{if($("j-age").checked&&$("j-rule").checked)$("j-consent-err").hidden=true}));
$("crewBox").addEventListener("click",e=>{if(e.target.closest("[data-kakao]")){S.user?openJoin():startLogin()}});
$("peopleBody").addEventListener("input",e=>{if(e.target.id==="peopleQ"){S.peopleQ=e.target.value;const pos=e.target.selectionStart;renderPeople();const i=$("peopleQ");if(i){i.focus();i.setSelectionRange(pos,pos)}}});
$("meBody").addEventListener("click",async e=>{
  const t=e.target.closest("button");if(!t)return;
  if(t.dataset.metab){S.meTab=t.dataset.metab;renderMe()}
  else if(t.dataset.open){closeSheet("meScrim")}
  else if(t.id==="meBlocks"){S.blocksOpen=!S.blocksOpen;if(S.blocksOpen)S.blocks=null;renderMe();if(S.blocksOpen)loadBlocks()}
  else if(t.dataset.unblockUser){t.disabled=true;unblockUser(t.dataset.unblockUser)}
  else if(t.id==="meEdit")openJoin(true);
  else if(t.id==="meLogout"){await sb.auth.signOut();closeSheet("meScrim");toast("로그아웃했어요")}
  else if(t.id==="meLeave"){S.leaving=true;renderMe()}
  else if(t.id==="leaveNo"){S.leaving=false;renderMe()}
  else if(t.id==="leaveYes")leaveAccount(t,"meScrim");
});
["joinScrim","meScrim","peopleScrim","gateScrim","reportScrim"].forEach(id=>$(id).addEventListener("click",e=>{if(e.target===$(id)||e.target.closest("[data-close]"))closeSheet(id)}));
$("peopleBody").addEventListener("click",e=>{
  if(e.target.closest("[data-open]")){closeSheet("peopleScrim");return}
  const t=e.target.closest("button");if(!t)return;const d=t.dataset;
  if(d.pmenu){S.peopleMenu=S.peopleMenu===d.pmenu?null:d.pmenu;S.peopleBlocking=false;renderPeople()}
  else if(d.pblock){S.peopleBlocking=true;renderPeople()}
  else if(d.pblockNo){S.peopleBlocking=false;renderPeople()}
  else if(d.pblockYes){t.disabled=true;blockUser(d.pblockYes)}
  else if(d.preport){const a=attendeesOf(peopleFor).find(a=>a.user_id===d.preport);if(a)openReport("member",a.user_id,a.m.nickname)}
});

/* OAuth 에러로 돌아온 경우 */
(function oauthError(){
  const label=loginVia()==="apple"?"Apple":"카카오";
  // 웹: 로그인을 마치고 돌아온 화면이 아니면(취소·뒤로가기) 시작 표시를 지운다 — 다른 탭의 카카오 로그인을 Apple 로 잘못 알지 않게
  if(!APP_AUTH){if(!OAUTH_RETURN)clearVia();addEventListener("pageshow",e=>{if(e.persisted)clearVia()})}
  const h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search);
  const msg=h.get("error_description")||q.get("error_description");
  if(!msg)return;
  try{["error","error_code","error_description"].forEach(k=>q.delete(k));history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:""))}catch(_){}
  setTimeout(()=>toast(/email/i.test(msg)?label+" 로그인 설정(이메일) 문제로 로그인하지 못했어요. 운영진에게 알려 주세요":/signup|sign up|not allowed/i.test(msg)?"지금은 가입을 받을 수 없어요. 운영진에게 알려 주세요":label+" 로그인에 실패했어요. 다시 시도해 주세요"),400);
})();

/* ---------- boot ---------- */
render();
if(!API){
  S.loaded=true;
  setStatus("config.js 에 백엔드 주소(apiBase)를 넣으면 서비스가 시작돼요.");
  render();
}else{
  const timer=setTimeout(()=>{if(!S.loaded)setStatus("일정을 불러오는 데 시간이 걸리고 있어요…")},8000);
  loadEvents().finally(()=>clearTimeout(timer));
  loadCounts();
  // 로그인은 Supabase Auth. 못 불러와도 일정 보기는 된다
  // supabase-js: don't await other calls inside this callback; defer instead
  if(sb)sb.auth.onAuthStateChange((evt,session)=>{setTimeout(()=>{keepAppleToken(evt,session);refreshAuth(session)},0)});
  if(sb&&APP_AUTH)APP_AUTH.init({sb,toast});
}
})();
