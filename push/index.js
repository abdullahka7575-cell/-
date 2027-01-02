// إشعارات الطلبات: push تسجل الأجهزة، و pushOrder تعمل لحالها مع كل تغيير في أي طلب
const crypto = require('crypto'), admin = require('firebase-admin'), webpush = require('web-push');
const functions = require('@google-cloud/functions-framework');
const DB_URL = 'https://alrewaq-alennaby-default-rtdb.asia-southeast1.firebasedatabase.app';
const SITE = 'https://alrewaqalennaby.com', ORIGINS = [SITE, 'https://www.alrewaqalennaby.com', 'https://abdullahka7575-cell.github.io'];
// لا نرسل إلا لخوادم إشعارات المتصفحات المعروفة
const PUSH_HOSTS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;
const MAX_DEVICES = 10, OLD = 12 * 3600000;
admin.initializeApp({ databaseURL: DB_URL });
const db = () => admin.database(), NOW = admin.database.ServerValue.TIMESTAMP;
const clean = s => String(s || '').trim(), sha = s => crypto.createHash('sha256').update(s).digest();
const okKey = s => /^[\w-]{3,128}$/.test(s);
const get = async p => (await db().ref(p).get()).val();
const VAPID = JSON.parse(process.env.VAPID);
webpush.setVapidDetails(SITE, VAPID.publicKey, VAPID.privateKey);

function readSub(s) {
  try {
    const u = new URL(s.endpoint), k = s.keys;
    if (u.protocol !== 'https:' || u.port || !PUSH_HOSTS.test(u.hostname) || s.endpoint.length > 1500) return null;
    if (Buffer.from(k.p256dh, 'base64url').length !== 65 || Buffer.from(k.auth, 'base64url').length !== 16) return null;
    return { endpoint: s.endpoint, keys: { p256dh: k.p256dh, auth: k.auth } };
  } catch (e) { return null; }
}
async function sendTo(path, msg, ttl) {
  // ترجع عدد الأجهزة اللي استلم خادم إشعاراتها الرسالة
  const subs = Object.entries(await get(path) || {});
  const done = await Promise.all(subs.map(async ([k, s]) => {
    for (let i = 0; ; i++) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(msg), { TTL: ttl, urgency: 'high', timeout: 10000 }); return 1; }
      catch (e) {
        // الجهاز ألغى الإشعارات أو حذف التطبيق
        if (e.statusCode === 404 || e.statusCode === 410) { await db().ref().update({ [`${path}/${k}`]: null, [`pushEnds/${k}`]: null }); return 0; }
        // عطل مؤقت: نعيد مرتين قبل ما نستسلم
        if (i < 2 && (!e.statusCode || e.statusCode === 429 || e.statusCode >= 500)) { await new Promise(r => setTimeout(r, RETRY[i])); continue; }
        console.error('push', path.split('/')[1], e.statusCode || e.message, clean(e.body).slice(0, 150)); return 0;
      }
    }
  }));
  return done.reduce((a, b) => a + b, 0);
}
const RETRY = [1000, 4000];
const toShop = async (msg, ttl) => Promise.all(Object.keys(await get('pushSubs/shop') || {}).map(u => sendTo('pushSubs/shop/' + u, msg, ttl)));

// ---------- تسجيل جهاز ----------
// صلاحية الإدارة تتحقق منها قواعد قاعدة البيانات نفسها: لا يقرأ هذا المسار إلا حساب الإدارة
const isShop = async token => (await fetch(`${process.env.RULES_URL || DB_URL}/pushSubs/shop.json?shallow=true&auth=${encodeURIComponent(token)}${process.env.RULES_NS || ''}`, { signal: AbortSignal.timeout(10000) })).status === 200;
const isDriver = async uid => (await db().ref('drivers').orderByChild('uid').equalTo(uid).get()).exists();
exports.push = async (req, res) => {
  const origin = req.get('origin'), fail = (code, error) => res.status(code).json({ error });
  if (ORIGINS.includes(origin)) res.set({ 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '3600' });
  if (req.method === 'OPTIONS') return res.status(204).send('');
  if (req.method !== 'POST') return fail(405, 'METHOD');
  const body = req.body || {}, secret = clean(process.env.WEBHOOK_SECRET), given = clean(req.get('X-Alrewaq-Secret'));
  if (given) {
    if (secret.length < 20 || !crypto.timingSafeEqual(sha(secret), sha(given))) return fail(401, 'SECRET');
    return selfTest(res);
  }
  const token = clean(req.get('authorization')).replace(/^Bearer /, ''); let user;
  try { user = await admin.auth().verifyIdToken(token); } catch (e) { return fail(401, 'LOGIN'); }
  if (body.action === 'history') {
    if (!okKey(user.uid) || !/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(body.day)) return fail(400, 'BAD');
    try { return await isDriver(user.uid) ? res.json({ day: body.day, orders: await driverDay(user.uid, body.day) }) : fail(403, 'ROLE'); }
    catch (e) { console.error('history', e.message); return fail(500, 'SERVER'); }
  }
  if (body.action === 'rate') {
    try { const r = await saveRating(user.uid, body); return r === 'OK' ? res.json({ ok: true }) : fail(r === 'BAD' ? 400 : 409, r); }
    catch (e) { console.error('rate', e.message); return fail(500, 'SERVER'); }
  }
  if (body.action === 'block') {
    try {
      if (!await isShop(token)) return fail(403, 'ROLE');
      const r = await setBlocked(body); return typeof r === 'string' ? fail(r === 'BAD' ? 400 : 409, r) : res.json(r);
    } catch (e) { console.error('block', clean(e.code || e.message).slice(0, 200)); return fail(500, 'SERVER'); }
  }
  const role = body.role, sub = readSub(body.sub);
  if (!['customer', 'driver', 'shop'].includes(role) || !sub || !okKey(user.uid)) return fail(400, 'BAD');
  try {
    if (role === 'shop' && !await isShop(token) || role === 'driver' && !await isDriver(user.uid)) return fail(403, 'ROLE');
    const k = sha(sub.endpoint).toString('hex').slice(0, 32), path = `pushSubs/${role}/${user.uid}`;
    const [old, mine] = await Promise.all([get('pushEnds/' + k), get(path)]);
    const up = { [`${path}/${k}`]: { ...sub, at: Date.now() }, [`pushEnds/${k}`]: path };
    // الجهاز نفسه دخل بحساب ثاني: إشعارات الحساب الأول ما توصل له
    if (old && old !== path) up[`${old}/${k}`] = null;
    Object.entries(mine || {}).filter(([x]) => x !== k).sort((a, b) => b[1].at - a[1].at).slice(MAX_DEVICES - 1).forEach(([x]) => { up[`${path}/${x}`] = up[`pushEnds/${x}`] = null; });
    await db().ref().update(up);
    if (body.hello === true) await webpush.sendNotification(sub, JSON.stringify({ title: 'الإشعارات شغالة ✅', body: HELLO[role], tag: 'hello' }), { TTL: 300, urgency: 'high', timeout: 10000 }).catch(e => console.error('hello', e.statusCode || e.message, clean(e.body).slice(0, 150)));
    return res.json({ ok: true });
  } catch (e) { console.error('register', e.message); return fail(500, 'SERVER'); }
};
// ---------- سجل المندوب: طلباته المسلّمة في يوم واحد، بدون جوال العميل وموقعه ----------
// اليوم بتوقيت السعودية، نفس حساب لوحة التحكم
const workDay = ts => new Date(Number(ts) + 3 * 3600000).toISOString().slice(0, 10);
async function driverDay(uid, day) {
  // الأرشيف بدون فهرس، فنقرأ اليوم كامل ونصفّي هنا
  const [arch, live] = await Promise.all([get('archive/' + day), db().ref('orders').orderByChild('driverUid').equalTo(uid).get()]);
  const old = Object.fromEntries(Object.entries(arch || {}).filter(([, o]) => o && o.driverUid === uid)), now = live.val() || {};
  const all = { ...Object.fromEntries(Object.entries(now).filter(([, o]) => Number(o.ts) && workDay(o.ts) === day)), ...old };
  return Object.entries(all).filter(([, o]) => ['DONE', 'DELIVERED', 'COMPLETED', 'COMPLETE'].includes(clean(o.status).toUpperCase())).map(([id, o]) => {
    const p = o.payment && typeof o.payment === 'object' ? o.payment : {}, text = clean(o.customer);
    return { id, displayId: clean(o.displayId || id), ts: Number(o.ts) || 0, createdAt: clean(o.createdAt), total: Number(o.total) || 0,
      subtotal: Number(o.subtotal) || 0, deliveryFee: Number(o.deliveryFee) || 0, discount: Number(o.discount) || 0, linePrices: Object.values(o.linePrices || {}).slice(0, 100).map(Number),
      name: clean(text.split(/[(|]/)[0].replace(/[+\d]{7,}/g, '')).slice(0, 60), items: clean(o.itemsSummary || o.kitchen).slice(0, 1500),
      payment: { method: clean(p.method || (typeof o.payment === 'string' ? o.payment : (text.match(/الدفع:\s*([^|)]+)/) || [])[1])), status: clean(p.status), provider: clean(p.provider) } };
  }).sort((a, b) => b.ts - a.ts);
}
// ---------- حظر عميل: حسابه يتوقف فلا يدخل ولا يطلب بنفس الرقم ----------
async function setBlocked(b) {
  const auth = admin.auth(), uid = clean(b.uid), phone = clean(b.phone), on = b.on, miss = e => { if (e.code !== 'auth/user-not-found') throw e; return null; };
  if (typeof on !== 'boolean' || (uid ? !okKey(uid) : !/^\+9665\d{8}$/.test(phone))) return 'BAD';
  let u = uid ? await auth.getUser(uid).catch(miss) : await auth.getUserByPhoneNumber(phone).catch(miss);
  // رقم ما طلب من قبل: ننشئ حسابه موقوف
  if (!u && !uid && on) u = await auth.createUser({ phoneNumber: phone, disabled: true });
  if (!u) return 'NOT_FOUND';
  // حسابات العملاء فقط: الإدارة والمناديب لا ينحظرون من هنا
  if (!u.phoneNumber || u.email || !okKey(u.uid) || await get('admins/' + u.uid) || await isDriver(u.uid)) return 'STAFF';
  const short = x => clean(typeof x === 'string' ? x : '').slice(0, 60), row = on ? { phone: u.phoneNumber, name: short(b.name), order: short(b.order), at: Date.now() } : null;
  // القائمة أولاً عند الحظر: منها نرفض أي طلب يرسله قبل ما ينتهي دخوله الحالي
  if (on) await db().ref('blocked/' + u.uid).set(row);
  await auth.updateUser(u.uid, { disabled: on });
  if (on) await auth.revokeRefreshTokens(u.uid); else await db().ref('blocked/' + u.uid).remove();
  return { uid: u.uid, blocked: row };
}
// الدخول المفتوح يبقى إلى ساعة بعد الحظر، فنرفض طلبه الجديد لحاله
async function refuseBlocked(id, o) {
  if (!o || o.status !== 'NEW' || o.isDemo || o.pushTest || !okKey(clean(o.uid)) || !await get('blocked/' + o.uid)) return false;
  const t = await db().ref('orders/' + id).transaction(c => (c === null ? null : c.status === 'NEW' ? { ...c, status: 'REJECTED' } : undefined));
  if (!t.committed || !t.snapshot.exists()) return false;
  await db().ref('orderTracking/' + id).update({ status: 'REJECTED', updatedAt: NOW });
  return true;
}
// ---------- تقييم العميل لطلبه: مرة وحدة، وبعد التسليم فقط ----------
const RATE_DAYS = 7 * 86400000;
async function saveRating(uid, b) {
  const id = clean(b.order), stars = b.stars, note = (typeof b.note === 'string' ? b.note : '').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, 300);
  if (!okKey(id) || ![1, 2, 3, 4, 5].includes(stars)) return 'BAD';
  let o = await get('orders/' + id);
  if (!o) { const day = await get(`orderTracking/${id}/archivedDay`); if (/^20\d\d-\d\d-\d\d$/.test(day)) o = await get(`archive/${day}/${id}`); }
  if (!o || o.uid !== uid || o.isDemo || !['DONE', 'DELIVERED', 'COMPLETED', 'COMPLETE'].includes(clean(o.status).toUpperCase())) return 'NOT_ALLOWED';
  if (!(Date.now() - Number(o.ts) < RATE_DAYS)) return 'LATE';
  const p = clean(o.phone), row = { orderId: id, displayId: clean(o.displayId || id), stars, note, at: Date.now(), name: clean(clean(o.customer).split(/[(|]/)[0]).slice(0, 60), type: o.type === 'PICKUP' ? 'PICKUP' : 'DELIVERY', driver: clean(o.assignedDriverName).slice(0, 60), phone: p.slice(0, 20) };
  const t = await db().ref(`ratings/${workDay(o.ts)}/${id}`).transaction(c => (c ? undefined : row));
  if (!t.committed) return 'DONE_BEFORE';
  // علامة على الطلب عشان ما نسأل العميل من جهاز ثاني، وما ترجّع طلب انتقل للأرشيف
  await db().ref('orders/' + id).transaction(c => (c === null ? null : { ...c, rating: stars })).catch(e => console.error('rate mark', e.message));
  if (stars <= 3) {
    const msg = { title: `تقييم ${stars} من 5 للطلب #${row.displayId}`, body: note.slice(0, 120) || 'العميل ما كتب ملاحظة.', tag: 'rate-' + id };
    await Promise.all(Object.keys(await get('pushSubs/shop') || {}).map(u => sendTo('pushSubs/shop/' + u, msg, 86400))).catch(e => console.error('rate push', e.message));
  }
  return 'OK';
}
const HELLO = { customer: 'بنبلغك هنا أول ما يتحدث طلبك.', driver: 'أي طلب يُسند لك بيوصلك هنا.', shop: 'أي طلب جديد بيوصلك هنا.' };

// ---------- وش نرسل ولمين ----------
// طلب مسند لمندوب ولسا ما قبله، حتى لو الكاشير حوّله «مع المندوب» قبل الإسناد
const waiting = o => Boolean(o && o.type !== 'PICKUP' && !o.pushTest && okKey(clean(o.driverUid)) && o.driverAccepted !== true && ['PREPARING', 'READY', 'OUT'].includes(clean(o.status).toUpperCase()) && Date.now() - Number(o.ts) < OLD);
const remindMsg = (id, o) => ({ title: `تذكير: الطلب #${clean(o.displayId || id)} ينتظرك`, body: 'افتح البوابة واقبل الطلب.', tag: 'o-' + id });
function notesFor(id, o) {
  const st = clean(o.status).toUpperCase(), p = o.payment || {}, paid = p.status === 'CAPTURED', online = p.method === 'دفع إلكتروني', no = '#' + clean(o.displayId || id), pickup = o.type === 'PICKUP', out = [];
  // CANCELLED: ألغاه المطعم من اللوحة بعد القبول
  const byShop = st === 'REJECTED' && o.rejectReason === 'CANCELLED', refunded = st === 'REJECTED' && p.status === 'REFUNDED', late = o.rejectReason === 'PAYMENT_TIMEOUT';
  const shop = (key, title, body) => out.push({ key: 'shop-' + key, to: 'shop', ttl: 3600, msg: { title, body, tag: 'o-' + id } });
  const cust = (title, body, ttl, key) => { if (o.uid && !o.isDemo) out.push({ key: 'cust-' + (key || st), to: 'customer/' + o.uid, ttl: ttl || 3600, msg: { title, body, tag: 'o-' + id, order: id } }); };
  if (st === 'NEW') shop('new', `طلب جديد ${no}`, `${pickup ? 'استلام' : 'توصيل'}، ${Number(o.total) || 0} ر.س${online ? '، دفع إلكتروني' : ''}`);
  if (paid && st === 'AWAITING') shop('paid', `وصل دفع الطلب ${no}`, 'ابدأ التجهيز.');
  // الدفع كان قبل الإلغاء إلا إذا تحول الطلب لكاش ووصل دفعه بعدها
  if (paid && st === 'REJECTED' && (!byShop || o.switchCash === true)) shop('late', `وصل دفع لطلب ملغي ${no}`, byShop ? 'افتح اللوحة ورجّع المبلغ للعميل.' : 'افتح اللوحة وقرر: تجهزه أو ترجع المبلغ.');
  if (o.switchCash === true && st === 'AWAITING' && !paid) shop('cash', `الطلب ${no} صار كاش`, 'العميل بيدفع عند الاستلام، ابدأ التجهيز.');
  if (st === 'AWAITING' && !paid && !o.switchCash) cust('المطعم قبل طلبك، كمّل الدفع', `طلب ${no}: عندك 10 دقايق للدفع، وبعدها يتلغى.`, 540);
  if (st === 'PREPARING') cust(paid ? 'وصل دفعك، بدأنا نجهز طلبك' : 'قبلنا طلبك وبدأنا نجهزه', `طلب ${no}`);
  if (st === 'READY' && pickup) cust('طلبك جاهز', `طلب ${no}: تفضل استلمه من الفرع.`);
  if (st === 'OUT') cust('طلبك في الطريق', `طلب ${no} مع المندوب.`);
  if (st === 'DONE') cust('تم تسليم طلبك، بالعافية', `طلب ${no}: كيف كان؟ اضغط وقيّمه.`);
  if (refunded) cust('رجعنا لك المبلغ', `طلب ${no}: ممكن ياخذ وقت لين يظهر في حسابك.`, 86400, 'REFUNDED');
  else if (byShop) cust('المطعم ألغى طلبك', paid ? `طلب ${no}: بيرجع لك المبلغ كامل.` : `طلب ${no}: إذا عندك سؤال تواصل معنا.`, 86400);
  else if (st === 'REJECTED' && !paid) cust(late ? 'تلغى طلبك لعدم الدفع' : 'نعتذر، ما قدرنا نقبل طلبك', late ? `طلب ${no}: تقدر تعيده من «طلباتي».` : `طلب ${no}`);
  const d = clean(o.driverUid);
  if (waiting(o)) {
    out.push({ key: 'drv-' + d, to: 'driver/' + d, ttl: 1800, msg: { title: `طلب جديد لك ${no}`, body: 'افتح البوابة واقبل الطلب.', tag: 'o-' + id } });
    // زر «نبّه المندوب» في اللوحة
    if (Number(o.remindAt)) out.push({ key: 'ring-' + Number(o.remindAt), to: 'driver/' + d, ttl: 1800, msg: remindMsg(id, o) });
  }
  if (d && byShop) out.push({ key: 'cxl-' + d, to: 'driver/' + d, ttl: 3600, msg: { title: `تلغى الطلب ${no}`, body: 'لا توصله. إذا الطلب معك رجّعه للمطعم.', tag: 'o-' + id } });
  return out.filter(n => n.to === 'shop' || okKey(n.to.split('/')[1]));
}
// ---------- عدد طلبات التوصيل الجارية: منه يحسب موقع العميل وقت التوصيل ----------
const ENDED = ['DONE', 'DELIVERED', 'COMPLETED', 'COMPLETE', 'REJECTED', 'REJECT', 'CANCELLED', 'CANCELED'];
const running = o => Boolean(o && o.type === 'DELIVERY' && !o.isDemo && !o.pushTest && Date.now() - Number(o.ts) < OLD && !ENDED.includes(clean(o.status).toUpperCase()));
async function saveLoad() {
  // نعيد العد بعد الكتابة: لو تغيّر طلب ثاني بنفس اللحظة ما يبقى رقم قديم
  for (let i = 0, last = -1; i < 5; i++) {
    const n = Object.keys(await get('deliveryActive') || {}).length;
    if (n === last) return;
    if (await get('settings/deliveryLoad') !== n) await db().ref('settings/deliveryLoad').set(n);
    last = n;
  }
}
async function trackDelivery(id, o) {
  await db().ref('deliveryActive/' + id).set(running(o) ? Number(o.ts) : null);
  await saveLoad();
}
async function recountDelivery() {
  const ids = Object.keys(await get('deliveryActive') || {}).filter(okKey);
  await Promise.all(ids.map(async id => { if (!running(await get('orders/' + id))) await db().ref('deliveryActive/' + id).remove(); }));
  await saveLoad();
}
async function onOrder(id) {
  let o = await get('orders/' + id);
  if (await refuseBlocked(id, o)) o = await get('orders/' + id);
  // قائمة صغيرة بالطلبات التي تنتظر الدفع، يمر عليها sweepUnpaid كل دقيقة
  await db().ref('awaiting/' + id).set(o && o.status === 'AWAITING' && !o.pushTest && (o.payment || {}).status !== 'CAPTURED' && o.switchCash !== true ? Number(o.payAskedAt) || Date.now() : null);
  await trackDelivery(id, o);
  await trackWaiting(id, o);
  if (!o) return db().ref('pushSent/' + id).remove();
  if (o.pushTest === true) return db().ref('pushCheck/' + id).set(NOW);
  if (Date.now() - Number(o.ts) > OLD) return;
  // المندوب سُحب منه الطلب: لو رجع له ينبّه من جديد
  const sent = await get('pushSent/' + id) || {}, off = Object.keys(sent).filter(k => /^(drv|noDevice)-/.test(k) && k.slice(k.indexOf('-') + 1) !== clean(o.driverUid));
  await Promise.all(off.map(k => db().ref(`pushSent/${id}/${k}`).remove()));
  await Promise.all(notesFor(id, o).filter(n => !sent[n.key]).map(async n => {
    // كل إشعار مرة وحدة، حتى لو تغيّر الطلب مرتين بنفس اللحظة
    const t = await db().ref(`pushSent/${id}/${n.key}`).transaction(c => (c ? undefined : Date.now()));
    if (!t.committed) return;
    if (n.to === 'shop') return toShop(n.msg, n.ttl);
    const ok = await sendTo('pushSubs/' + n.to, n.msg, n.ttl);
    if (n.key.startsWith('drv-') || n.key.startsWith('ring-')) await driverTold(id, o, ok);
  }));
}
// ---------- الطلب اللي ما قبله المندوب: نذكّره كل دقيقة، ونبلغ المطعم ----------
const REMIND = 10, TELL_SHOP = 3;
async function trackWaiting(id, o) {
  const ref = db().ref('driverWait/' + id), d = clean((o || {}).driverUid);
  if (!waiting(o)) return ref.remove();
  await ref.transaction(c => (c && c.d === d ? undefined : { d, at: Date.now(), last: Date.now(), n: 0 }));
}
// علامة على الطلب تقرأها اللوحة: sent انرسل لجواله، none ما عنده جهاز مسجل
async function driverTold(id, o, ok) {
  const to = ok ? 'sent' : 'none', uid = clean(o.driverUid);
  if (o.drvPush !== to) await db().ref('orders/' + id).transaction(c => (c === null ? null : clean(c.driverUid) !== uid || c.drvPush === to ? undefined : { ...c, drvPush: to }));
  if (ok) return;
  const t = await db().ref(`pushSent/${id}/noDevice-${uid}`).transaction(c => (c ? undefined : Date.now()));
  if (t.committed) await toShop({ title: `المندوب ما وصله تنبيه الطلب #${clean(o.displayId || id)}`, body: `جوال ${clean(o.assignedDriverName).slice(0, 40) || 'المندوب'} ما عليه إشعارات. كلّمه الحين.`, tag: 'w-' + id }, 1800);
}
async function remindOne(id) {
  const ref = db().ref('driverWait/' + id), o = await get('orders/' + id);
  if (!waiting(o)) return ref.remove();
  const now = Date.now(), t = await ref.transaction(c => (c === null ? null : c.d !== clean(o.driverUid) || c.n >= REMIND || now - c.last < 45000 ? undefined : { ...c, last: now, n: c.n + 1 }));
  if (!t.committed || !t.snapshot.exists()) return;
  const n = t.snapshot.val().n;
  await driverTold(id, o, await sendTo('pushSubs/driver/' + clean(o.driverUid), remindMsg(id, o), 300));
  if (n === TELL_SHOP) await toShop({ title: `المندوب ما قبل الطلب #${clean(o.displayId || id)}`, body: `${clean(o.assignedDriverName).slice(0, 40) || 'المندوب'} له 3 دقايق ما رد. كلّمه أو غيّر المندوب.`, tag: 'w-' + id }, 1800);
}
functions.cloudEvent('pushOrder', async e => {
  const m = /orders\/([\w-]{3,100})$/.exec(clean(e.ref || e.subject));
  if (!m) return console.error('event', clean(e.ref || e.subject).slice(0, 100));
  await onOrder(m[1]);
});

// ---------- إلغاء الطلب غير المدفوع حتى لو اللوحة وصفحة العميل مقفولتين ----------
const PAY_WINDOW = 600000, GRACE = 60000, GRACE_OPENED = 120000; // نفس مهلة خادم الدفع
async function sweepOne(id) {
  const ref = db().ref('orders/' + id), o = (await ref.get()).val();
  if (!o || o.status !== 'AWAITING') return db().ref('awaiting/' + id).remove();
  const t = await ref.transaction(c => {
    if (c === null) return null;
    const due = Number(c.payAskedAt) + PAY_WINDOW + (c.payOpened ? GRACE_OPENED : GRACE);
    if (c.status !== 'AWAITING' || (c.payment || {}).status === 'CAPTURED' || c.switchCash === true || !(Date.now() > due)) return undefined;
    return { ...c, status: 'REJECTED', rejectReason: 'PAYMENT_TIMEOUT' };
  });
  if (!t.committed || !t.snapshot.exists()) return;
  await db().ref().update({ [`orderTracking/${id}/status`]: 'REJECTED', [`orderTracking/${id}/rejectReason`]: 'PAYMENT_TIMEOUT', [`orderTracking/${id}/updatedAt`]: NOW, ['awaiting/' + id]: null });
  console.log('cancelled unpaid', id);
}
exports.sweepUnpaid = async (req, res) => {
  const [ids, wait] = await Promise.all(['awaiting', 'driverWait'].map(async p => Object.keys(await get(p) || {}).filter(okKey)));
  const r = await Promise.allSettled([...ids.map(sweepOne), ...wait.map(remindOne), recountDelivery()]), bad = r.filter(x => x.status === 'rejected');
  bad.forEach(x => console.error('sweep', x.reason && x.reason.message));
  return res.status(bad.length ? 500 : 200).json({ checked: ids.length });
};

// يشغله سكربت التركيب: يتأكد أن تغيير الطلبات يوصل فعلاً، وبعدها فقط يظهر زر الإشعارات في الصفحات
async function selfTest(res) {
  const id = 'pushtest-' + crypto.randomBytes(5).toString('hex'); let ok = false, cancel = false;
  try {
    await db().ref('orders/' + id).set({ id, status: 'DONE', pushTest: true, ts: Date.now() });
    for (let i = 0; i < 40 && !ok; i++) { await new Promise(r => setTimeout(r, 1000)); ok = Boolean(await get('pushCheck/' + id)); }
    if (ok) await db().ref('settings').update({ pushKey: VAPID.publicKey, rateOn: true, blockOn: true });
    // الطلبات الجارية وقت التركيب تدخل في العد
    await Promise.all(Object.entries(await get('orders') || {}).filter(([k, o]) => okKey(k) && running(o)).map(([k, o]) => db().ref('deliveryActive/' + k).set(Number(o.ts))));
    await saveLoad();
    // مؤقت الإلغاء: نضع اسماً لطلب غير موجود، والمرور القادم يشيله
    await db().ref('awaiting/' + id).set(1);
    for (let i = 0; i < 80 && !cancel; i++) { await new Promise(r => setTimeout(r, 1000)); cancel = !await get('awaiting/' + id); }
    return res.json({ trigger: ok, cancel });
  } catch (e) { return res.status(500).json({ trigger: false, why: e.message }); }
  finally { await db().ref().update({ ['orders/' + id]: null, ['pushCheck/' + id]: null, ['awaiting/' + id]: null }).catch(() => {}); }
}
