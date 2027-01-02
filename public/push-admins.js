// Shows the JOFA Admins app's notifications, even when it is closed: how many chat messages are new, and nothing about what they say.
// It opens the app it belongs to, whose address it reads from its own sign-up, so no address is written here.
const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', CHAT = self.registration.scope + '#chats';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() || {}; } catch { /* an empty one still has to show something */ }
  const title = text(d.t, 80) || 'New messages', body = text(d.b, 120) || 'JOFA team chat', n = Number.isInteger(d.n) ? d.n : 0;
  const tell = text(d.a, 400) && fetch(self.registration.scope.replace(/\/$/, '') + '/do/chatgot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a: d.a }) }).catch(() => {}); // for the two ticks beside the message
  // The same name each time, so "2 new messages" takes the place of "1 new message".
  e.waitUntil(Promise.all([tell, self.registration.showNotification(title, { body, icon: '/img/admins-192.png', badge: '/img/badge-96.png', lang: 'en-GB', tag: text(d.g, 20) || 'chat', renotify: true }), n ? Promise.resolve(self.navigator.setAppBadge?.(n)).catch(() => {}) : 0,
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.forEach(c => c.postMessage({ jofaAdmins: 'push', tag: text(d.g, 20) })))]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const mine = c => c.url.split('#')[0].replace(/\/$/, '') === self.registration.scope.replace(/\/$/, '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const open = l.find(mine); if (!open) return self.clients.openWindow(CHAT); open.postMessage({ jofaAdmins: 'chats' }); return open.focus(); }));
});
