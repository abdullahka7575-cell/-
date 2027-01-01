const net = require('net'), tls = require('tls'), http = require('http'), https = require('https');
const crypto = require('crypto'), admin = require('firebase-admin');
const DB_URL = 'https://alrewaq-alennaby-default-rtdb.asia-southeast1.firebasedatabase.app';
const SITE = 'https://alrewaqalennaby.com', ORIGINS = [SITE, 'https://www.alrewaqalennaby.com'];
const BASE = process.env.TUWAIQ_BASE || 'https://onboarding-prod.tuwaiqpay.com.sa';
// مهلة واحدة من لحظة قبول الطلب، لا تتجدد. من فتح صفحة الدفع يُنتظر دقيقتين إضافيتين قبل الإلغاء
const PAY_WINDOW = 600000, GRACE = 60000, GRACE_OPENED = 120000, METHODS = ['MADA', 'VISA', 'MASTER'];
admin.initializeApp({ databaseURL: DB_URL });
const db = () => admin.database(), NOW = admin.database.ServerValue.TIMESTAMP;
const sha = s => crypto.createHash('sha256').update(s).digest();
const clean = s => String(s || '').trim();
const get = async p => (await db().ref(p).get()).val();
// أرقام العمليات قد تحوي رموزاً لا تقبلها قاعدة البيانات كمفتاح، فنخزنها مختصرة
const txKey = tx => sha(tx).toString('hex').slice(0, 40);
// الدليل يذكر رابطاً كاملاً، وقد يصل بدون https أو بـ http
function payLink(v) {
  const s = clean(v); if (!s) return null;
  try { const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s.replace(/^\/\//, '')); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null; u.protocol = 'https:'; return u.href; } catch (e) { return null; }
}
const okId = s => /^[\w-]{3,100}$/.test(s);

// ---------- طويق باي ----------
let token = null;
// رفض بلا سبب مكتوب: نسجل من رد علينا (جدار حماية أم نظامهم نفسه) دون أي بيانات دخول
function refusal(r, text) {
  let t = text.replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  for (const s of [process.env.TUWAIQ_PASS, clean(process.env.TUWAIQ_USER)]) if (s) t = t.split(s).join('***');
  return JSON.stringify({ server: r.headers.get('server'), ray: r.headers.get('cf-ray') || undefined, type: r.headers.get('content-type'), ref: r.headers.get('x-correlation-id') || undefined, retryAfter: r.headers.get('retry-after') || undefined, body: t.slice(0, 200) });
}
// الطريق الاحتياطي: خادم سعودي يمرر الاتصال كما هو، والتشفير بيننا وبين طويق باي مباشرة
function relaySend(url, { headers, body, signal }) {
  const [host, port, key] = clean(process.env.RELAY).split(':');
  const u = new URL(url), secure = u.protocol === 'https:';
  return new Promise((ok, bad) => {
    const raw = net.connect(Number(port), host), hello = `${Math.floor(Date.now() / 1000)} ${crypto.randomBytes(12).toString('hex')}`;
    raw.on('error', bad);
    raw.write(`${hello} ${crypto.createHmac('sha256', key).update(hello).digest('hex')}\n`);
    const socket = secure ? tls.connect({ socket: raw, servername: u.hostname }) : raw;
    socket.on('error', bad); raw.on('close', () => bad(new Error('relay closed')));
    const req = (secure ? https : http).request(u, { method: 'POST', signal, createConnection: () => socket, headers: { ...headers, 'Content-Length': Buffer.byteLength(body), Connection: 'close' } }, res => {
      const parts = []; res.on('data', c => parts.push(c)); res.on('error', bad);
      res.on('end', () => { raw.destroy(); ok({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, headers: { get: n => [].concat(res.headers[n] ?? null)[0] }, text: async () => Buffer.concat(parts).toString('utf8') }); });
    });
    req.on('error', e => { raw.destroy(); bad(e); }); req.end(body);
  });
}
// نتصل بطويق باي مباشرة. إذا حجبنا جدار الحماية (403 بصفحة لا بيانات) أو تعذر فتح الاتصال نمر بالخادم السعودي إن وجد
// انقطاع الرد بعد الإرسال لا نعيده، حتى لا تنشأ فاتورتان
let via = 'direct', relayUntil = 0;
const NOT_SENT = ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'UND_ERR_CONNECT_TIMEOUT'];
async function send(url, o) {
  const relay = clean(process.env.RELAY).split(':').length === 3;
  if (!relay || Date.now() > relayUntil) {
    via = 'direct'; let why;
    try {
      const r = await fetch(url, { method: 'POST', ...o });
      if (!relay || r.status !== 403 || /json/i.test(r.headers.get('content-type') || '')) return r;
      why = 'blocked'; await r.text().catch(() => '');
    } catch (e) { why = e.cause && e.cause.code; if (!relay || !NOT_SENT.includes(why)) throw e; }
    relayUntil = Date.now() + 600000; console.error('direct', why, '- using relay');
  }
  via = 'relay'; return relaySend(url, o);
}
async function call(path, body, auth) {
  const r = await send(BASE + path, { signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Language': 'ar', ...(auth ? { Authorization: 'Bearer ' + auth } : {}) }, body: JSON.stringify(body) });
  const text = await r.text().catch(() => ''); let d = {}; try { d = JSON.parse(text) || {}; } catch (e) {}
  if (!r.ok) throw Object.assign(new Error(`tuwaiq ${path} ${r.status} ${clean(d.errorCode || d.message || d.error).slice(0, 200) || refusal(r, text)}`), { status: r.status, badToken: r.status === 401 || (r.status === 403 && /TOKEN/i.test(clean(d.errorCode || d.message || d.error))) });
  return d.data || {};
}
async function login() {
  const username = clean(process.env.TUWAIQ_USER), d = await call('/api/v1/auth/authenticate', { username, userNameType: username.includes('@') ? 'EMAIL' : 'MOBILE', password: process.env.TUWAIQ_PASS });
  if (!d.access_token) throw new Error('tuwaiq login: no token');
  return token = d.access_token;
}
// دخول واحد مشترك للطلبات المتزامنة. التصريح ينتهي بسرعة أو بدخول جديد للحساب، ويرد طويق باي عندها 403 EXPIRED_TOKEN
let logging = null;
const freshToken = () => logging || (logging = login().finally(() => { logging = null; }));
async function createBill(body) {
  for (let n = 1; ; n++) {
    const used = token || await freshToken();
    try { return await call('/api/v1/integration/bills', body, used); }
    catch (e) { if (!e.badToken || n === 3) throw e; if (token === used) token = null; }
  }
}

// ---------- العميل يطلب رابط الدفع أو يحوّل إلى كاش ----------
exports.tuwaiqPay = async (req, res) => {
  const origin = req.get('origin');
  if (ORIGINS.includes(origin)) res.set({ 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '3600' });
  if (req.method === 'OPTIONS') return res.status(204).send('');
  const fail = (code, error) => res.status(code).json({ error });
  // فحص يشغله سكربت التركيب فقط: هل يقبل طويق باي دخول الخادم الآن؟
  const secret = clean(process.env.WEBHOOK_SECRET), given = req.get('X-Alrewaq-Secret');
  if (req.method === 'POST' && given && secret.length >= 20 && crypto.timingSafeEqual(sha(secret), sha(clean(given)))) {
    const ip = await fetch('https://checkip.amazonaws.com', { signal: AbortSignal.timeout(5000) }).then(r => r.text()).then(clean).catch(() => '?');
    try { await login(); return res.json({ login: 'OK', via, ip }); } catch (e) { return res.json({ login: 'FAILED', via, ip, why: e.message }); }
  }
  if (req.method !== 'POST') return fail(405, 'METHOD');
  let user;
  try { user = await admin.auth().verifyIdToken(clean(req.get('authorization')).replace(/^Bearer /, '')); } catch (e) { return fail(401, 'LOGIN'); }
  const id = clean(req.body && req.body.orderId), action = req.body && req.body.action;
  if (!okId(id)) return fail(400, 'BAD_ORDER');
  try {
    const o = await get('orders/' + id);
    if (!o || o.uid !== user.uid) return fail(404, 'BAD_ORDER');
    const p = o.payment || {};
    if (p.status === 'CAPTURED') return fail(409, 'PAID');
    if (o.status !== 'AWAITING' || p.method !== 'دفع إلكتروني') return fail(409, 'NOT_WAITING');
    if (action === 'cash') { await db().ref(`orders/${id}/switchCash`).set(true); return res.json({ ok: true }); }
    const deadline = Number(o.payAskedAt) + PAY_WINDOW;
    if (action === 'expire') {
      const t = await db().ref('orders/' + id).transaction(c => {
        if (c === null) return null;
        const due = Number(c.payAskedAt) + PAY_WINDOW + (c.payOpened ? GRACE_OPENED : GRACE);
        if (c.status !== 'AWAITING' || (c.payment || {}).status === 'CAPTURED' || c.switchCash === true || !(Date.now() > due)) return undefined;
        return { ...c, status: 'REJECTED', rejectReason: 'PAYMENT_TIMEOUT' };
      });
      if (!t.committed || !t.snapshot.exists()) return res.json({ cancelled: false });
      await db().ref('orderTracking/' + id).update({ status: 'REJECTED', rejectReason: 'PAYMENT_TIMEOUT', updatedAt: NOW });
      return res.json({ cancelled: true });
    }
    if (action !== 'pay') return fail(400, 'BAD_ACTION');
    if (o.switchCash === true) return fail(409, 'NOT_WAITING');
    if (!(Date.now() < deadline)) return fail(410, 'EXPIRED');

    // فاتورة واحدة لكل طلب: ضغطتان متتاليتان لا تنشئان فاتورتين
    const slot = db().ref('payments/' + id), lock = crypto.randomBytes(8).toString('hex');
    const t = await slot.transaction(c => {
      if (c && (c.link || (c.lock && c.lockAt > Date.now() - 45000))) return undefined;
      return { lock, lockAt: Date.now() };
    });
    if (!t.committed) {
      const c = t.snapshot.val() || {};
      if (!c.link) return fail(409, 'BUSY');
      return c.until > Date.now() + 5000 ? res.json({ link: c.link, until: c.until }) : fail(410, 'EXPIRED');
    }
    try {
      const amount = Math.round(Number(o.total) * 100) / 100;
      if (!(amount > 0)) throw new Error('bad amount');
      const phone = user.phone_number || '+966' + clean(o.phone).replace(/\D/g, '').replace(/^(00966|966|0)/, '');
      const b = await createBill({ amount, supportedPaymentMethods: METHODS, description: `طلب رقم #${clean(o.displayId || id)} - الرواق العنابي`, customerName: (clean(String(o.customer || '').split('(')[0]) || 'عميل الرواق').slice(0, 100), customerMobilePhone: phone, includeVat: false, continueWithMaxCharge: false, english: false, redirectUrl: `${SITE}/?paid=${encodeURIComponent(id)}` });
      const tx = clean(b.transactionId), link = payLink(b.link);
      const shape = JSON.stringify({ billId: b.billId, amount: b.amount, txLength: tx.length, txSymbols: tx.replace(/[\w-]/g, '').slice(0, 10), linkStart: clean(b.link).slice(0, 40) });
      if (!link || !tx || tx.length > 500 || !b.billId || Number(b.amount) !== amount) throw new Error('unexpected bill ' + shape);
      console.log('bill', id, shape);
      const life = Date.parse(b.expireDate) - Date.parse(b.createdAt), until = Date.now() + (life >= 60000 && life <= 3600000 ? life : 900000);
      await db().ref().update({ [`payments/${id}`]: { link, until, amount, billId: b.billId, transactionId: tx, uid: user.uid, createdAt: NOW }, [`paymentTx/${txKey(tx)}`]: id, [`orders/${id}/payOpened`]: true });
      return res.json({ link, until });
    } catch (e) { await slot.transaction(c => (c && c.lock === lock ? null : c === null ? null : undefined)).catch(() => {}); throw e; }
  } catch (e) { console.error('pay', id, e.message); return fail(502, 'GATEWAY'); }
};

// ---------- إشعار طويق باي بنجاح الدفع: المصدر الوحيد لاعتبار الطلب مدفوعاً ----------
async function applyPayment(raw) {
  let td; try { td = JSON.parse(raw).transactionDetails; } catch (e) { return 'NOT_JSON'; }
  if (!td || !td.bill) return 'NO_DETAILS';
  const tx = clean(td.transactionId);
  if (!tx || tx.length > 500) return 'BAD_TX';
  const id = await get('paymentTx/' + txKey(tx));
  if (!id) return 'UNKNOWN_TX';
  // الدليل يذكر PAID، والإشعار الحقيقي يصل بـ APPROVED. حالة العملية نفسها شرط في الحالتين
  if (!['PAID', 'APPROVED'].includes(td.bill.status) || !['PENDING_SETTLEMENT', 'SETTLED'].includes(td.transactionStatus)) return 'NOT_PAID';
  const [pay, o] = await Promise.all([get('payments/' + id), get('orders/' + id)]);
  // الفاتورة أنشأناها نحن: رقم العملية ورقم الفاتورة والمبلغ تكفي. صيغة العملة عندهم تختلف عن الدليل فنسجلها فقط
  if (!pay) return 'MISMATCH_NO_BILL';
  if (String(pay.billId) !== String(td.bill.id)) return 'MISMATCH_BILL';
  if (!(Number(td.bill.amount) > 0) || Number(pay.amount) !== Number(td.bill.amount)) return 'MISMATCH_AMOUNT';
  if (!td.bill.currency || td.bill.currency.code !== 'SAR') console.log('currency', JSON.stringify(td.bill.currency || null).slice(0, 150));
  const up = { [`payments/${id}/paidAt`]: pay.paidAt || NOW };
  if (!o) { await db().ref().update(up); return 'ORDER_GONE'; }
  if (!['CAPTURED', 'REFUNDED'].includes((o.payment || {}).status)) Object.assign(up, { [`orders/${id}/payment/status`]: 'CAPTURED', [`orders/${id}/payment/paidAt`]: NOW, [`orders/${id}/payment/transactionId`]: tx, [`orders/${id}/payment/billId`]: td.bill.id, [`orderTracking/${id}/paid`]: true });
  await db().ref().update(up);
  return 'OK';
}
exports.tuwaiqWebhook = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('ok');
  const want = clean(process.env.WEBHOOK_SECRET), got = clean(req.get('X-Alrewaq-Secret'));
  if (want.length < 20 || !crypto.timingSafeEqual(sha(want), sha(got))) return res.status(401).send('unauthorized');
  const raw = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {});
  if (raw.length > 50000) return res.status(413).send('too large');
  try {
    // يشغله سكربت التركيب فقط: يعيد قراءة الإشعارات المحفوظة التي لم تُقبل
    if (req.body && req.body.replay === true) {
      const out = {};
      for (const [k, e] of Object.entries(await get('paymentEvents') || {})) if (['NOT_PAID', 'MISMATCH'].includes(e.result)) { const r = await applyPayment(e.raw); if (r !== e.result) { await db().ref(`paymentEvents/${k}/result`).set(r); out[r] = (out[r] || 0) + 1; } }
      return res.json({ replayed: out });
    }
    const result = await applyPayment(raw);
    if (result !== 'OK') console.error('webhook', result);
    await db().ref('paymentEvents/' + sha(raw).toString('hex').slice(0, 32)).update({ at: NOW, raw, result });
    return res.status(200).json({ ok: true });
  } catch (e) { console.error('webhook', e.message); return res.status(500).send('retry'); }
};
