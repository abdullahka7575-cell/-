// رمز دخول العميل برسالة نصية من مزود سعودي بدل رسائل Google. الحساب نفسه يبقى في Firebase بنفس الرقم
const crypto = require('crypto'), admin = require('firebase-admin');
const DB_URL = 'https://alrewaq-alennaby-default-rtdb.asia-southeast1.firebasedatabase.app';
const ORIGINS = ['https://alrewaqalennaby.com', 'https://www.alrewaqalennaby.com', 'https://abdullahka7575-cell.github.io'];
const API = 'https://api.authentica.sa/api/v2';
admin.initializeApp({ databaseURL: DB_URL });
const db = () => admin.database(), clean = s => String(s || '').trim(), sha = s => crypto.createHash('sha256').update(s).digest();
const KEY = () => clean(process.env.SMS_KEY), HOUR = 3600000, LIFE = 600000, GAP = 45000;
const PER_HOUR = 5, PER_DAY = 10, IP_HOUR = 60, ALL_DAY = 400, TRIES = 5;
// لا نخزن الرقم ولا الرمز، بس بصمتهم
const mac = s => crypto.createHmac('sha256', KEY()).update(s).digest('hex');

async function call(path, body) {
  const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-Authorization': KEY() }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok && j.success !== false && j.status !== false, code: r.status, j };
}
// عداد لكل ساعة أو يوم، يحمي الرصيد من العبث
async function under(name, max, span) {
  const slot = Math.floor(Date.now() / span);
  const t = await db().ref('otpCount/' + name).transaction(c => (c && c.s === slot ? (c.n >= max ? undefined : { s: slot, n: c.n + 1 }) : { s: slot, n: 1 }));
  return t.committed;
}
async function send(phone, ip) {
  const ref = db().ref('otpCodes/' + mac(phone).slice(0, 40)), code = String(crypto.randomInt(0, 1000000)).padStart(6, '0'), now = Date.now();
  const t = await ref.transaction(c => {
    const sent = Object.values((c && c.sent) || {}).filter(x => now - x < 24 * HOUR);
    if (sent.some(x => now - x < GAP) || sent.filter(x => now - x < HOUR).length >= PER_HOUR || sent.length >= PER_DAY) return undefined;
    return { h: mac(phone + code), at: now, left: TRIES, sent: [...sent, now] };
  });
  if (!t.committed) return 'TOO_MANY';
  if (!await under('ip/' + mac(ip).slice(0, 24), IP_HOUR, HOUR) || !await under('all', ALL_DAY, 24 * HOUR)) { console.error('sms limit reached'); return 'TOO_MANY'; }
  let r; try { r = await call('/send-otp', { method: 'sms', phone, otp: code }); } catch (e) { r = { code: e.name, j: {} }; }
  if (r.ok) return 'OK';
  console.error('sms failed', r.code, JSON.stringify(r.j).replace(/\d{6,}/g, '***').slice(0, 300));
  // ما وصل شي للعميل، فما نحسبها عليه
  await ref.transaction(c => (c && c.at === now ? { sent: Object.values(c.sent || {}).filter(x => x !== now) } : c)).catch(() => {});
  return 'SEND_FAILED';
}
async function verify(phone, code) {
  const ref = db().ref('otpCodes/' + mac(phone).slice(0, 40)), h = mac(phone + code); let out = 'EXPIRED';
  await ref.transaction(c => {
    if (c === null) return null;
    if (!c.h || Date.now() - c.at > LIFE) { out = 'EXPIRED'; return undefined; }
    if (!(c.left > 0)) { out = 'TOO_MANY'; return undefined; }
    if (c.h !== h) { out = 'CODE'; return { ...c, left: c.left - 1 }; }
    out = 'OK'; return { sent: c.sent || null }; // الرمز يستخدم مرة وحدة
  });
  return out;
}
async function tokenFor(phone) {
  const auth = admin.auth(); let u;
  try { u = await auth.getUserByPhoneNumber(phone); }
  catch (e) {
    if (e.code !== 'auth/user-not-found') throw e;
    try { u = await auth.createUser({ phoneNumber: phone }); }
    catch (x) { if (x.code !== 'auth/phone-number-already-exists') throw x; u = await auth.getUserByPhoneNumber(phone); }
  }
  return u.disabled ? null : auth.createCustomToken(u.uid);
}
exports.otp = async (req, res) => {
  const origin = req.get('origin'), fail = (code, error) => res.status(code).json({ error });
  if (ORIGINS.includes(origin)) res.set({ 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '3600' });
  if (req.method === 'OPTIONS') return res.status(204).send('');
  if (req.method !== 'POST') return fail(405, 'METHOD');
  const b = req.body || {}, given = clean(req.get('X-Alrewaq-Secret')), secret = clean(process.env.WEBHOOK_SECRET);
  if (given) { // فحص التركيب
    if (secret.length < 20 || !crypto.timingSafeEqual(sha(secret), sha(given))) return fail(401, 'SECRET');
    const out = { key: false, sign: false };
    try { const r = await call('/balance'); out.key = r.ok; out.balance = (r.j.data || {}).balance; if (!r.ok) out.why = r.code; } catch (e) { out.why = e.name; }
    try { out.sign = Boolean(await admin.auth().createCustomToken('install-check')); } catch (e) { out.signWhy = clean(e.message).slice(0, 200); }
    return res.json(out);
  }
  if (!ORIGINS.includes(origin)) return fail(403, 'ORIGIN');
  const phone = b.phone;
  if (typeof phone !== 'string' || !/^\+9665\d{8}$/.test(phone)) return fail(400, 'BAD');
  try {
    if (b.action === 'send') { const r = await send(phone, clean(clean(req.get('x-forwarded-for')).split(',').pop())); return r === 'OK' ? res.json({ ok: true }) : fail(r === 'TOO_MANY' ? 429 : 502, r); }
    if (b.action !== 'verify' || typeof b.code !== 'string' || !/^\d{6}$/.test(b.code)) return fail(400, 'BAD');
    const r = await verify(phone, b.code); if (r !== 'OK') return fail(r === 'TOO_MANY' ? 429 : 400, r);
    const token = await tokenFor(phone); return token ? res.json({ token }) : fail(403, 'DISABLED');
  } catch (e) { console.error('otp', clean(e.code || e.message).slice(0, 200)); return fail(500, 'SERVER'); }
};
