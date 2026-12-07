// HELL OF ANT · 크리스마스 롤링페이퍼 공유 미리보기 (Vercel Function)
// /events/rp/s/<롤링페이퍼ID> 로 들어오면 그 롤링페이퍼 제목을 메타태그(og)에 담아 보여주고,
// 사람은 곧바로 롤링페이퍼 화면(/events/rp.html?p=<ID>)으로 이동해요.
// 링크를 복사해 카톡 등에 붙여 넣었을 때 "누구의 롤링페이퍼인지" 미리보기에 보이게 하려는 것.
// 제목은 개미지옥 백엔드(GET <API_BASE>/rp/papers/<ID>, 로그인 없이 되는 조회)에서 받는다 — DB 는 직접 부르지 않는다
// 환경변수: API_BASE (share.js 와 같음, 기본값 https://api-gw.hell-of-ant.com/api/v1)

const SITE = "HELL OF ANT · 크리스마스 롤링페이퍼";
const DESC = "한마디 남겨 주세요. 쪽지는 12월 25일에 열려요.";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

function page({ title, desc, image, url, target }) {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${esc(image)}">
<meta name="theme-color" content="#0d1028">
<style>body{margin:0;background:#0d1028;color:#fff;font:15px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}a{color:#ffd23f}</style>
</head><body>
<p><a href="${esc(target)}">${esc(title)} 보러 가기 →</a></p>
<script>location.replace(${JSON.stringify(target)});</script>
</body></html>`;
}

module.exports = async function handler(req, res) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const origin = `https://${host}`;
  const id = String((req.query && req.query.id) || "");
  const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const target = valid ? `/events/rp.html?p=${id}` : "/events/rp.html";
  const image = `${origin}/events/rp-og.png`;
  let data = { title: "크리스마스 롤링페이퍼", desc: DESC, image, url: `${origin}/events/rp.html`, target };

  if (valid) {
    const API = (process.env.API_BASE || "https://api-gw.hell-of-ant.com/api/v1").replace(/\/+$/, "");
    try {
      const r = await fetch(`${API}/rp/papers/${id}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(3000) });
      const p = r.ok ? await r.json() : null;
      if (p && p.title) data = { title: `${p.title}에 한마디 남겨 주세요`, desc: `크리스마스 롤링페이퍼 · 쪽지는 12월 25일에 열려요`, image, url: `${origin}/events/rp/s/${id}`, target };
    } catch (_) { /* 실패하면 공통 미리보기 */ }
  }

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  res.status(200).send(page(data));
};
