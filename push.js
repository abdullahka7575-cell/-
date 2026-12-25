// إشعارات الجوال، نفس الملف في الصفحات الثلاث. يعمل فقط إذا جهز الخادم (settings/pushKey)
// paint(state): none لا شيء | install آيفون يحتاج إضافة للشاشة | ask زر التفعيل | blocked مقفلة من الجهاز | on شغالة
function initPush({ role, db, user, token, paint, opened }) {
  const API = 'https://asia-southeast1-alrewaq-alennaby.cloudfunctions.net/push', MARK = 'ALREWAQ_PUSH_' + role, DAY = 86400000;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const able = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let key = null, seq = 0;
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const text = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function register(hello) {
    const uid = user(); if (!uid) return false;
    await navigator.serviceWorker.register('sw.js');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey && text(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    let mark = {}; try { mark = JSON.parse(localStorage.getItem(MARK)) || {}; } catch (e) {}
    if (!hello && mark.uid === uid && mark.end === sub.endpoint && Date.now() - mark.at < DAY) return true;
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await token() }, body: JSON.stringify({ role, sub: sub.toJSON(), hello: Boolean(hello) }) });
    if (!r.ok) throw new Error('PUSH ' + r.status);
    if (user() !== uid) { await sub.unsubscribe(); return false; } // خرج من حسابه أثناء التسجيل
    localStorage.setItem(MARK, JSON.stringify({ uid, end: sub.endpoint, at: Date.now() }));
    return true;
  }
  async function refresh() {
    const n = ++seq, show = s => { if (n === seq) paint(s); };
    if (!user()) return show('none');
    try { if (!key) { const r = await fetch(db + '/settings/pushKey.json', { cache: 'no-store' }); key = r.ok ? await r.json() : null; } } catch (e) {}
    if (!key || typeof key !== 'string') return show('none');
    if (!able) return show(ios && !installed ? 'install' : 'none');
    if (Notification.permission === 'denied') return show('blocked');
    if (Notification.permission !== 'granted') return show('ask');
    try { show(await register(false) ? 'on' : 'none'); } catch (e) { show('ask'); }
  }
  // لازم تُستدعى من ضغطة المستخدم مباشرة
  async function enable() {
    const n = ++seq, p = await Notification.requestPermission();
    if (p !== 'granted') { if (n === seq) paint(p === 'denied' ? 'blocked' : 'ask'); return false; }
    try { const ok = await register(true); if (n === seq) paint(ok ? 'on' : 'none'); return ok; } catch (e) { if (n === seq) paint('ask'); return false; }
  }
  // عند تسجيل الخروج: الجهاز يوقف استقبال إشعارات الحساب حتى لو النت مقطوع
  async function off() {
    seq++; paint('none');
    try { localStorage.removeItem(MARK); const reg = able && await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
  }
  if (able) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.pushOpen) opened(e.data.order || ''); });
  return { refresh, enable, off, test: () => register(true) };
}
