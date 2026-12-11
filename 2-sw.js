/* Offline shell + background push. App files are cached, data calls always go to the network. */
var V = 'bp-v5', FILES = ['./', 'index.html', 'manifest.json', '4-icon-192.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return Promise.all(FILES.map(function (f) { return c.add(f).catch(function () {}); })); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-store' }).then(function (r) { var cp = r.clone(); caches.open(V).then(function (c) { c.put(e.request, cp); }); return r; }).catch(function () { return caches.match(e.request).then(function (m) { return m || caches.match('index.html'); }); }));
});

/* background push: the server sends a tickle (no payload), so show the platform's "something new" card */
var TITLE = 'بكالوريا بلس', BODY = 'فيه جديد على المنصة. افتحها تشوف';
self.addEventListener('push', function (e) {
  var body = BODY, fromServer = false;
  try { if (e.data) { var t = e.data.text(); if (t) { body = t; fromServer = true; } } } catch (err) {}
  e.waitUntil((async function () {
    /* camp reminder: the app saves the next camp in the cache; the server tickle shows its text once, within 32 minutes of the start */
    try {
      var ch = await caches.open(V), m = await ch.match('camp-info');
      if (m && !fromServer) { var c = await m.json(), left = c.start - Date.now(); if (!c.shown && left > 0 && left <= 32 * 60000) { body = 'معسكر ' + c.name + ' بيبدأ بعد ' + Math.max(1, Math.round(left / 60000)) + ' دقيقة' + (c.joined ? '. جهّز مادتك وابعد الموبايل.' : '. لسه تقدر تنضم.'); c.shown = true; await ch.put('camp-info', new Response(JSON.stringify(c))); } }
    } catch (err) {}
    await self.registration.showNotification(TITLE, { body: body, icon: '4-icon-192.png', badge: '4-icon-192.png', dir: 'rtl', lang: 'ar', data: { url: './' } });
    try { var c2 = await caches.open(V); await c2.put('last-push', new Response(JSON.stringify({ ts: Date.now() }))); } catch (err) {}
  })());
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (ls) {
    for (var i = 0; i < ls.length; i++) if (ls[i].url.indexOf(location.origin) === 0) return ls[i].focus();
    return clients.openWindow('./');
  }));
});
