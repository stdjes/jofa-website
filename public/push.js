// Shows JOFA notifications, even when the website is closed, and opens the right page when one is tapped. It does nothing else: it never
// sits between the phone and the website, and it keeps no copies of pages.
const HOME = self.location.origin, text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
// Only a page on this website is ever opened.
const page = u => { try { const x = new URL(text(u, 300) || '/', HOME); return x.origin === HOME ? x.href : HOME + '/'; } catch { return HOME + '/'; } };
// The number on the JOFA icon is how many notifications are still waiting. Phones without one ignore this. Android shows its own dot or number.
const count = async () => { try { const n = (await self.registration.getNotifications()).length; await (n ? self.navigator.setAppBadge?.(n) : self.navigator.clearAppBadge?.()); } catch { /* the notification matters more than the number */ } };
// A page that is open and in view shows it too, because a computer set to hide notifications would otherwise show nothing.
const tellPages = async m => { try { for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) if (c.visibilityState === 'visible') c.postMessage(m); } catch { /* the notification itself matters more */ } };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() || {}; } catch { /* an empty one still has to show something */ }
  const tag = text(d.g, 60), title = text(d.t, 120) || 'JOFA', body = text(d.b, 400) || (d.t ? '' : 'There is something new on the website.');
  e.waitUntil(self.registration.showNotification(title, { body, icon: '/img/icon-192.png', badge: '/img/badge-96.png', data: { u: page(d.u) }, lang: 'en-GB', ...(tag ? { tag, renotify: true } : {}) }).finally(() => tellPages({ jofa: 'push', title, body, url: page(d.u), tag })).then(count));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = page(e.notification.data?.u);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const open = l.find(c => c.url === url); return open ? open.focus() : self.clients.openWindow(url); }).finally(count));
});
self.addEventListener('notificationclose', e => e.waitUntil(count()));
// Browsers sometimes change a phone's address. The choices move to the new one.
self.addEventListener('pushsubscriptionchange', e => e.waitUntil((async () => {
  const old = e.oldSubscription, sub = e.newSubscription || (old && await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: old.options.applicationServerKey })); if (!sub) return;
  await fetch('/api/push/swap', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: old?.endpoint || '', sub }) });
})()));
