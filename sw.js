// إشعارات الطلبات فقط. لا يحفظ أي صفحة، فالتحديثات تصل كالعادة
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'الرواق العنابي', { body: d.body || '', tag: d.tag || 'alrewaq', renotify: true, icon: 'logo.png', dir: 'rtl', lang: 'ar', vibrate: [300, 120, 300], data: { order: d.order || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const order = (e.notification.data || {}).order || '', home = self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(home));
    if (!open) return self.clients.openWindow(home + (order ? '?order=' + encodeURIComponent(order) : ''));
    open.postMessage({ pushOpen: true, order });
    return open.focus();
  }));
});
