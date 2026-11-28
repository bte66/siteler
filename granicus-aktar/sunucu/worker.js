const c=new TextEncoder,R=12,O=8,g=a=>btoa(String.fromCharCode(...new Uint8Array(a))),w=a=>g(a).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""),y=a=>Uint8Array.from(atob(a.replace(/-/g,"+").replace(/_/g,"/")),n=>n.charCodeAt(0)),m=()=>new Date().toISOString().slice(0,10),u=()=>new Date().toISOString();function p(a,n=200){return new Response(JSON.stringify(a),{status:n,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}})}const s=(a,n=400)=>p({error:a},n);function b(a,n){const e=c.encode(String(a)),t=c.encode(String(n));let i=e.length^t.length;for(let r=0;r<Math.max(e.length,t.length);r++)i|=(e[r]||0)^(t[r]||0);return i===0}async function E(a,n=1e5,e=crypto.getRandomValues(new Uint8Array(16))){const t=await crypto.subtle.importKey("raw",c.encode(a),"PBKDF2",!1,["deriveBits"]),i=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:e,iterations:n},t,256);return`pbkdf2$${n}$${g(e)}$${g(i)}`}async function A(a,n){const[e,t,i,r]=String(n).split("$");if(e!=="pbkdf2")return!1;const o=await E(a,Number(t),y(i));return b(o.split("$")[3],r)}async function x(a,n){const e=await crypto.subtle.importKey("raw",c.encode(a),{name:"HMAC",hash:"SHA-256"},!1,["sign"]);return w(await crypto.subtle.sign("HMAC",e,c.encode(n)))}async function v(a,n){const e=w(c.encode(JSON.stringify({s:n.id,m:n.machine,e:Date.now()+R*36e5})));return e+"."+await x(a.TOKEN_SECRET,e)}async function L(a,n){const[e,t]=String(n||"").split(".");if(!e||!t||!b(t,await x(a.TOKEN_SECRET,e)))return null;const i=JSON.parse(new TextDecoder().decode(y(e)));return i.e>Date.now()?i:null}function S(a){return Math.round((Date.parse(a+"T00:00:00Z")-Date.parse(m()+"T00:00:00Z"))/864e5)+1}function N(a){const n=S(a.until);return a.active?n<=0?{ok:!1,error:"Aboneliğin süresi doldu. Granicus ile görüşün."}:{ok:!0,shop:a.shop_name,until:a.until,daysLeft:n}:{ok:!1,error:"Bu dükkânın hesabı kapatılmış. Granicus ile görüşün."}}async function h(a,n,e,t,i){await a.DB.prepare("INSERT INTO events (shop_id, at, kind, summary, detail) VALUES (?,?,?,?,?)").bind(n,u(),e,String(t||"").slice(0,500),i?String(i).slice(0,2e4):null).run()}async function k(a){try{return await a.json()}catch{return{}}}async function C(a,n){const e=await k(n),t=String(e.username||"").trim(),i=String(e.machine||"").trim();if(!t||!e.password||i.length<16)return s("Kullanıcı adı ve şifre gerekli");const r=await a.DB.prepare("SELECT * FROM shops WHERE username = ?").bind(t).first();if(!r)return s("Kullanıcı adı veya şifre hatalı",401);const o=new Date(Date.now()-15*6e4).toISOString(),d=await a.DB.prepare("SELECT count(*) AS n FROM events WHERE shop_id = ? AND kind = 'hatali-giris' AND at > ?").bind(r.id,o).first();if(d&&d.n>=O)return s("Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.",429);if(!await A(e.password,r.pass_hash))return await h(a,r.id,"hatali-giris","Hatalı şifre"),s("Kullanıcı adı veya şifre hatalı",401);const l=N(r);return l.ok?r.machine&&r.machine!==i?(await h(a,r.id,"baska-bilgisayar","Başka bilgisayardan giriş denendi",String(e.machineName||"")),s("Bu hesap başka bir bilgisayara bağlı. Bilgisayar değiştiyse Granicus’tan hesabı serbest bırakmasını isteyin.",403)):(r.machine||(await a.DB.prepare("UPDATE shops SET machine = ?, machine_name = ? WHERE id = ?").bind(i,String(e.machineName||"").slice(0,100),r.id).run(),r.machine=i),await a.DB.prepare("UPDATE shops SET last_seen = ? WHERE id = ?").bind(u(),r.id).run(),await h(a,r.id,"giris","Giriş · sürüm "+String(e.version||"?")),p({...l,token:await v(a,r)})):s(l.error,403)}async function D(a,n){const e=await k(n),t=await L(a,e.token);if(!t)return{err:s("Oturum süresi doldu, tekrar giriş yapın",401)};const i=await a.DB.prepare("SELECT * FROM shops WHERE id = ?").bind(t.s).first();if(!i||i.machine!==t.m)return{err:s("Oturum geçersiz, tekrar giriş yapın",401)};const r=N(i);return r.ok?{q:e,shop:i,st:r}:{err:s(r.error,403)}}async function _(a,n){const e=await D(a,n);return e.err?e.err:(await a.DB.prepare("UPDATE shops SET last_seen = ? WHERE id = ?").bind(u(),e.shop.id).run(),p({...e.st,token:await v(a,e.shop)}))}async function I(a,n){const e=await D(a,n);if(e.err)return e.err;const t=["aktarim","hata"].includes(e.q.kind)?e.q.kind:"hata";return await h(a,e.shop.id,t,e.q.summary,e.q.detail),p({ok:!0})}function B(a,n){return a.ADMIN_PASSWORD&&a.ADMIN_PASSWORD.length>=10&&b(n.headers.get("X-Admin")||"",a.ADMIN_PASSWORD)}function $(a,n){const e=new Date(a+"T00:00:00Z"),t=e.getUTCDate();return e.setUTCMonth(e.getUTCMonth()+n),e.getUTCDate()<t&&e.setUTCDate(0),e.setUTCDate(e.getUTCDate()-1),e.toISOString().slice(0,10)}async function U(a,n,e){if(!B(a,n))return s("Yönetim şifresi hatalı",401);const t=n.method==="POST"?await k(n):{};if(e==="list"){const r=m().slice(0,7),{results:o}=await a.DB.prepare(`SELECT s.id, s.username, s.shop_name, s.phone, s.until, s.active, s.machine_name,
      (s.machine IS NOT NULL) AS bound, s.last_seen, s.created, s.note,
      (SELECT count(*) FROM events e WHERE e.shop_id = s.id AND e.kind = 'aktarim' AND substr(e.at,1,7) = ?) AS transfers,
      (SELECT count(*) FROM events e WHERE e.shop_id = s.id AND e.kind = 'hata' AND substr(e.at,1,7) = ?) AS errors
      FROM shops s ORDER BY s.until`).bind(r,r).all();return p({shops:o})}if(e==="create"){const r=String(t.username||"").trim();if(!/^[a-zA-Z0-9._-]{3,32}$/.test(r))return s("Kullanıcı adı 3–32 karakter; harf, rakam, nokta, tire");if(String(t.password||"").length<6)return s("Şifre en az 6 karakter olmalı");if(!String(t.shopName||"").trim())return s("Dükkân adı gerekli");const o=Math.max(1,Math.min(24,Number(t.months)||1)),d=$(m(),o);try{const T=(await a.DB.prepare("INSERT INTO shops (username, pass_hash, shop_name, phone, until, created, note) VALUES (?,?,?,?,?,?,?)").bind(r,await E(String(t.password)),String(t.shopName).trim(),String(t.phone||""),d,u(),String(t.note||"")).run()).meta.last_row_id;return await a.DB.prepare("INSERT INTO payments (shop_id, at, amount, months, until) VALUES (?,?,?,?,?)").bind(T,u(),String(t.amount||""),o,d).run(),p({ok:!0,id:T,until:d})}catch(l){if(String(l).includes("UNIQUE"))return s("Bu kullanıcı adı zaten var");throw l}}const i=t.id?await a.DB.prepare("SELECT * FROM shops WHERE id = ?").bind(Number(t.id)).first():null;if(!i&&e!=="events")return s("Dükkân bulunamadı",404);if(e==="extend"){const r=Math.max(1,Math.min(24,Number(t.months)||1));let o=m();if(S(i.until)>0){const l=new Date(i.until+"T00:00:00Z");l.setUTCDate(l.getUTCDate()+1),o=l.toISOString().slice(0,10)}const d=$(o,r);return await a.DB.prepare("UPDATE shops SET until = ? WHERE id = ?").bind(d,i.id).run(),await a.DB.prepare("INSERT INTO payments (shop_id, at, amount, months, until) VALUES (?,?,?,?,?)").bind(i.id,u(),String(t.amount||""),r,d).run(),p({ok:!0,until:d})}if(e==="update"){if(t.password!==void 0&&t.password!==""){if(String(t.password).length<6)return s("Şifre en az 6 karakter olmalı");await a.DB.prepare("UPDATE shops SET pass_hash = ? WHERE id = ?").bind(await E(String(t.password)),i.id).run()}return t.active!==void 0&&await a.DB.prepare("UPDATE shops SET active = ? WHERE id = ?").bind(t.active?1:0,i.id).run(),t.releaseMachine&&await a.DB.prepare("UPDATE shops SET machine = NULL, machine_name = NULL WHERE id = ?").bind(i.id).run(),t.shopName&&await a.DB.prepare("UPDATE shops SET shop_name = ? WHERE id = ?").bind(String(t.shopName).trim(),i.id).run(),t.phone!==void 0&&await a.DB.prepare("UPDATE shops SET phone = ? WHERE id = ?").bind(String(t.phone),i.id).run(),t.until&&/^\d{4}-\d{2}-\d{2}$/.test(t.until)&&await a.DB.prepare("UPDATE shops SET until = ? WHERE id = ?").bind(t.until,i.id).run(),p({ok:!0})}if(e==="events"){const r=i?"SELECT e.*, s.shop_name FROM events e JOIN shops s ON s.id = e.shop_id WHERE e.shop_id = ? ORDER BY e.id DESC LIMIT 200":"SELECT e.*, s.shop_name FROM events e JOIN shops s ON s.id = e.shop_id WHERE e.kind IN ('aktarim','hata','baska-bilgisayar') ORDER BY e.id DESC LIMIT 200",o=a.DB.prepare(r),{results:d}=await(i?o.bind(i.id):o).all();return p({events:d})}return e==="delete"?(await a.DB.prepare("DELETE FROM events WHERE shop_id = ?").bind(i.id).run(),await a.DB.prepare("DELETE FROM payments WHERE shop_id = ?").bind(i.id).run(),await a.DB.prepare("DELETE FROM shops WHERE id = ?").bind(i.id).run(),p({ok:!0})):s("Bilinmeyen işlem",404)}const M=[`CREATE TABLE IF NOT EXISTS shops (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    pass_hash TEXT NOT NULL, shop_name TEXT NOT NULL, phone TEXT, until TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
    machine TEXT, machine_name TEXT, last_seen TEXT, created TEXT NOT NULL, note TEXT)`,`CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, shop_id INTEGER NOT NULL, at TEXT NOT NULL,
    kind TEXT NOT NULL, summary TEXT, detail TEXT)`,"CREATE INDEX IF NOT EXISTS events_shop ON events(shop_id, at)",`CREATE TABLE IF NOT EXISTS payments (id INTEGER PRIMARY KEY AUTOINCREMENT, shop_id INTEGER NOT NULL, at TEXT NOT NULL,
    amount TEXT, months INTEGER, until TEXT)`,"CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL)"];let f=null;async function H(a){if(!a.DB)throw new Error("DB bağlı değil");for(const n of M)await a.DB.prepare(n).run();if(!a.TOKEN_SECRET||a.TOKEN_SECRET.length<32){let n=await a.DB.prepare("SELECT v FROM config WHERE k = 'token_secret'").first();if(!n){const e=new Uint8Array(32);crypto.getRandomValues(e);const t=Array.from(e,i=>i.toString(16).padStart(2,"0")).join("");await a.DB.prepare("INSERT OR IGNORE INTO config (k, v) VALUES ('token_secret', ?)").bind(t).run(),n=await a.DB.prepare("SELECT v FROM config WHERE k = 'token_secret'").first()}return n.v}return a.TOKEN_SECRET}var P={async fetch(a,n){const e=new URL(a.url);try{f||(f=H(n).catch(i=>{throw f=null,i}));const t={...n,TOKEN_SECRET:await f};return a.method==="POST"&&e.pathname==="/api/giris"?await C(t,a):a.method==="POST"&&e.pathname==="/api/kontrol"?await _(t,a):a.method==="POST"&&e.pathname==="/api/olay"?await I(t,a):e.pathname.startsWith("/yonetim/api/")?await U(t,a,e.pathname.slice(13)):e.pathname==="/"||e.pathname==="/yonetim"?new Response(z,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}}):s("Bulunamadı",404)}catch{return s("Sunucu hatası",500)}}};const z=`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Granicus Yönetim</title>
<style>
:root{color-scheme:light dark;--bg:light-dark(#f5f5f7,#1c1c1e);--card:light-dark(#fff,#2a2a2c);--ink:light-dark(#1d1d1f,#f5f5f7);--mute:light-dark(#6e6e73,#98989d);--line:light-dark(#e5e5ea,#3a3a3c);--blue:#0a84ff;--btn:light-dark(#0066cc,#0a84ff);--ok:light-dark(#1f8a3a,#30d158);--warn:light-dark(#b25e00,#ff9f0a);--bad:light-dark(#c4271c,#ff6961)}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:980px;margin:0 auto;padding:clamp(18px,4vw,44px) max(4vw,14px)}
header{display:flex;align-items:center;gap:12px;margin-bottom:20px;flex-wrap:wrap}
.logo{width:40px;height:40px;border-radius:10px;background:var(--blue);display:grid;place-items:center;flex:none}
h1{font-size:clamp(24px,4vw,32px);line-height:1.1;margin:0;letter-spacing:-.02em}
h2{font-size:17px;margin:0 0 12px}
.sub{color:var(--mute);font-size:14px;margin:2px 0 0}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:16px}
.stat{background:var(--card);border-radius:14px;padding:14px 16px}.stat b{display:block;font-size:28px;line-height:1.1;font-variant-numeric:tabular-nums}.stat span{color:var(--mute);font-size:13px}
.card{background:var(--card);border-radius:16px;padding:18px;margin-bottom:16px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
label{display:flex;flex-direction:column;gap:5px;font-size:13px;color:var(--mute)}
input,select{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;height:44px;padding:0 12px;width:100%}
button{font:inherit;font-weight:600;border:0;border-radius:10px;height:44px;padding:0 16px;cursor:pointer;background:var(--btn);color:#fff}
button.sec{background:var(--bg);color:var(--ink);border:1px solid var(--line)}button.red{background:transparent;color:var(--bad);border:1px solid var(--line)}
button:disabled{opacity:.45}
input:focus,select:focus,button:focus-visible{outline:3px solid color-mix(in srgb,var(--blue) 45%,transparent);outline-offset:1px}
.msg{font-size:14px;margin-top:10px;min-height:1.5em}.ok{color:var(--ok)}.bad{color:var(--bad)}.warn{color:var(--warn)}.mute{color:var(--mute)}
.shop{border-top:1px solid var(--line);padding:14px 0;display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1fr) auto;gap:10px;align-items:center}
.shop:first-child{border-top:0}
.pill{display:inline-block;font-size:12px;font-weight:600;padding:2px 8px;border-radius:99px;white-space:nowrap}
.pill.ok{background:color-mix(in srgb,var(--ok) 15%,transparent)}.pill.warn{background:color-mix(in srgb,var(--warn) 15%,transparent)}.pill.bad{background:color-mix(in srgb,var(--bad) 15%,transparent)}
.acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.acts button{height:36px;font-size:14px;padding:0 10px}
.ev{font-size:14px;border-top:1px solid var(--line);padding:8px 0}.ev:first-child{border-top:0}
.ev pre{white-space:pre-wrap;font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;background:var(--bg);border-radius:8px;padding:8px;margin:6px 0 0;max-height:240px;overflow:auto}
dialog{border:0;border-radius:16px;padding:20px;background:var(--card);color:var(--ink);width:min(420px,92vw)}dialog::backdrop{background:rgba(0,0,0,.4)}
#login{max-width:380px;margin:12vh auto}
@media(max-width:700px){.grid{grid-template-columns:minmax(0,1fr)}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.shop{grid-template-columns:minmax(0,1fr)}.acts{justify-content:flex-start}}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="logo"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h13l-4-4"/><path d="M20 16H7l4 4"/></svg></div>
    <div><h1>Granicus Yönetim</h1><p class="sub">Granicus Aktar dükkân hesapları, abonelikler ve hata kayıtları</p></div>
  </header>

  <section id="login" class="card" hidden>
    <h2>Yönetim girişi</h2>
    <form id="lf"><label>Yönetim şifresi<input id="ap" type="password" autocomplete="current-password" required></label>
    <div style="margin-top:12px"><button style="width:100%">Giriş</button></div><div class="msg bad" id="lm"></div></form>
  </section>

  <main id="app" hidden>
    <div class="stats">
      <div class="stat"><b id="s1">0</b><span>aktif dükkân</span></div>
      <div class="stat"><b id="s2">0</b><span>7 günde bitecek</span></div>
      <div class="stat"><b id="s3">0</b><span>bu ay aktarım</span></div>
      <div class="stat"><b id="s4">0</b><span>bu ay hata</span></div>
    </div>
    <section class="card">
      <h2>Yeni dükkân hesabı</h2>
      <form id="cf" class="grid" autocomplete="off">
        <label>Dükkân adı<input id="cn" required maxlength="80"></label>
        <label>Kullanıcı adı<input id="cu" required pattern="[a-zA-Z0-9._-]{3,32}" placeholder="örn. bigailetisim"></label>
        <label>Şifre<input id="cp" required minlength="6" placeholder="en az 6 karakter"></label>
        <label>Telefon (WhatsApp)<input id="ct" inputmode="tel" placeholder="05xx xxx xx xx"></label>
        <label>Süre<select id="cm"><option value="1">1 ay</option><option value="3">3 ay</option><option value="6">6 ay</option><option value="12">12 ay</option></select></label>
        <label>Alınan ücret (₺)<input id="ca" inputmode="decimal" placeholder="isteğe bağlı"></label>
        <div style="grid-column:1/-1;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button>Hesabı oluştur</button><a id="cw" target="_blank" rel="noopener" hidden style="font-weight:600;color:var(--blue)">Bilgileri WhatsApp’tan gönder</a></div>
      </form>
      <div class="msg" id="cmsg" role="status"></div>
    </section>
    <section class="card"><h2>Dükkânlar</h2><div id="list"></div><div class="mute" id="empty" hidden>Henüz dükkân yok.</div></section>
    <section class="card"><h2 id="evh">Son aktarımlar ve hatalar</h2><div id="events"></div></section>
  </main>
</div>

<dialog id="dlg"><form method="dialog" id="df">
  <h2 id="dt"></h2><div id="db" style="display:flex;flex-direction:column;gap:12px"></div>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="sec" value="cancel">Vazgeç</button><button id="dok" value="ok">Kaydet</button></div>
</form></dialog>

<script>
{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let pass = '';
try { pass = sessionStorage.getItem('gy') || ''; } catch (e) {}
let shops = [];
async function api(path, data) {
  const r = await fetch('/yonetim/api/' + path, { method: data ? 'POST' : 'GET', headers: { 'X-Admin': pass, 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { logout(); throw new Error(j.error || 'Giriş gerekli'); }
  if (!r.ok) throw new Error(j.error || 'İşlem başarısız');
  return j;
}
function logout() { pass = ''; try { sessionStorage.removeItem('gy'); } catch (e) {} $('app').hidden = true; $('login').hidden = false; }
function fmt(d) { if (!d) return ''; const [y, m, dd] = d.slice(0, 10).split('-'); return dd + '.' + m + '.' + y; }
function left(until) { return Math.round((Date.parse(until + 'T00:00:00Z') - Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z')) / 86400000) + 1; }
function when(iso) { if (!iso) return 'hiç'; const d = new Date(iso); return d.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }); }
function waLink(phone, text) {
  let d = String(phone || '').replace(/\\D/g, ''); if (d.startsWith('0')) d = d.slice(1); if (d.length === 10) d = '90' + d;
  return 'https://wa.me/' + (d.length >= 11 ? d : '') + '?text=' + encodeURIComponent(text);
}
async function load() {
  const r = await api('list');
  shops = r.shops || [];
  let a = 0, soon = 0, tr = 0, er = 0;
  $('list').innerHTML = shops.map((s) => {
    const l = left(s.until);
    const cls = !s.active || l <= 0 ? 'bad' : l <= 7 ? 'warn' : 'ok';
    const st = !s.active ? 'Kapalı' : l <= 0 ? 'Süresi doldu' : l <= 7 ? l + ' gün kaldı' : 'Aktif · ' + l + ' gün';
    if (s.active && l > 0) { a++; if (l <= 7) soon++; }
    tr += s.transfers; er += s.errors;
    return \`<div class="shop"><div><b>\${esc(s.shop_name)}</b> <span class="pill \${cls} \${cls}">\${esc(st)}</span><br><span class="mute" style="font-size:13px">\${esc(s.username)}\${s.phone ? ' · ' + esc(s.phone) : ''}</span></div>
      <div style="font-size:14px">Bitiş <b>\${esc(fmt(s.until))}</b><br><span class="mute">\${s.bound ? 'Bilgisayar: ' + esc(s.machine_name || 'bağlı') : 'Bilgisayar bağlanmadı'}</span></div>
      <div style="font-size:14px">\${s.transfers} aktarım · <span class="\${s.errors ? 'bad' : 'mute'}">\${s.errors} hata</span><br><span class="mute">Son görülme \${esc(when(s.last_seen))}</span></div>
      <div class="acts"><button data-a="extend" data-id="\${s.id}">Uzat</button><button class="sec" data-a="events" data-id="\${s.id}">Kayıtlar</button><button class="sec" data-a="pass" data-id="\${s.id}">Şifre</button>\${s.bound ? \`<button class="sec" data-a="release" data-id="\${s.id}">Bilgisayarı serbest bırak</button>\` : ''}<button class="red" data-a="toggle" data-id="\${s.id}">\${s.active ? 'Kapat' : 'Aç'}</button></div></div>\`;
  }).join('');
  $('empty').hidden = shops.length > 0;
  $('s1').textContent = a; $('s2').textContent = soon; $('s3').textContent = tr; $('s4').textContent = er;
  loadEvents();
}
async function loadEvents(id) {
  const r = await api('events', id ? { id } : {});
  const s = id && shops.find((x) => x.id === id);
  $('evh').textContent = s ? s.shop_name + ' · kayıtlar' : 'Son aktarımlar ve hatalar';
  $('events').innerHTML = (r.events || []).map((e) => \`<div class="ev"><span class="\${e.kind === 'hata' || e.kind === 'baska-bilgisayar' || e.kind === 'hatali-giris' ? 'bad' : e.kind === 'aktarim' ? 'ok' : 'mute'}">●</span> <b>\${esc(e.shop_name)}</b> · \${esc(when(e.at))}<br>\${esc(e.summary)}\${e.detail ? \`<details><summary class="mute">Ayrıntı</summary><pre>\${esc(e.detail)}</pre></details>\` : ''}</div>\`).join('') || '<div class="mute">Kayıt yok.</div>';
}
function ask(title, html) {
  return new Promise((res) => {
    $('dt').textContent = title; $('db').innerHTML = html; $('dlg').returnValue = '';
    $('dlg').showModal();
    $('dlg').addEventListener('close', () => res($('dlg').returnValue === 'ok'), { once: true });
  });
}
$('lf').addEventListener('submit', async (e) => {
  e.preventDefault(); pass = $('ap').value;
  try { await load(); try { sessionStorage.setItem('gy', pass); } catch (x) {} $('login').hidden = true; $('app').hidden = false; $('ap').value = ''; $('lm').textContent = ''; }
  catch (err) { $('lm').textContent = err.message; }
});
$('cf').addEventListener('submit', async (e) => {
  e.preventDefault(); const m = $('cmsg'); m.className = 'msg'; m.textContent = '';
  const d = { shopName: $('cn').value, username: $('cu').value, password: $('cp').value, phone: $('ct').value, months: $('cm').value, amount: $('ca').value };
  try {
    const r = await api('create', d);
    m.className = 'msg ok'; m.textContent = \`Hesap açıldı: \${d.shopName}, \${fmt(r.until)} tarihine kadar.\`;
    $('cw').href = waLink(d.phone, \`Merhaba \${d.shopName}, Granicus Aktar hesabınız hazır.\\n\\nKullanıcı adı: \${d.username}\\nŞifre: \${d.password}\\nAbonelik: \${fmt(r.until)} tarihine kadar\\n\\nProgramı açınca bu bilgilerle giriş yapın. Hesap tek bilgisayarda çalışır.\`);
    $('cw').hidden = false;
    $('cf').reset(); load();
  } catch (err) { m.className = 'msg bad'; m.textContent = err.message; }
});
$('list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const id = Number(b.dataset.id), s = shops.find((x) => x.id === id), a = b.dataset.a;
  try {
    if (a === 'events') { await loadEvents(id); $('evh').scrollIntoView({ behavior: 'smooth' }); return; }
    if (a === 'extend') {
      if (!(await ask(s.shop_name + ' · uzat', '<label>Süre<select id="xm"><option value="1">1 ay</option><option value="3">3 ay</option><option value="6">6 ay</option><option value="12">12 ay</option></select></label><label>Alınan ücret (₺)<input id="xa" inputmode="decimal"></label>'))) return;
      const r = await api('extend', { id, months: $('xm').value, amount: $('xa').value });
      $('cmsg').className = 'msg ok'; $('cmsg').textContent = \`\${s.shop_name} \${fmt(r.until)} tarihine kadar uzatıldı.\`;
    }
    if (a === 'pass') {
      if (!(await ask(s.shop_name + ' · yeni şifre', '<label>Yeni şifre<input id="xp" minlength="6"></label>'))) return;
      await api('update', { id, password: $('xp').value });
      $('cmsg').className = 'msg ok'; $('cmsg').textContent = 'Şifre değiştirildi.';
    }
    if (a === 'release') {
      if (!(await ask('Bilgisayarı serbest bırak', \`<p>\${esc(s.shop_name)} hesabı yeni bir bilgisayardan girilebilecek. Eski bilgisayar artık çalışmaz.</p>\`))) return;
      await api('update', { id, releaseMachine: true });
    }
    if (a === 'toggle') {
      if (s.active && !(await ask('Hesabı kapat', \`<p>\${esc(s.shop_name)} programı en geç birkaç dakika içinde kullanamaz hale gelir.</p>\`))) return;
      await api('update', { id, active: !s.active });
    }
    load();
  } catch (err) { $('cmsg').className = 'msg bad'; $('cmsg').textContent = err.message; }
});
if (pass) { load().then(() => { $('app').hidden = false; }).catch(() => logout()); } else logout();
}
<\/script>
</body>
</html>
`;export{P as default,E as hashPassword};
