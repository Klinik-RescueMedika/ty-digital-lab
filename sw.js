/**
 * TY Digital Lab - service worker: menyimpan cangkang aplikasi agar terbuka saat luring.
 * Panggilan API (lintas asal) dan permintaan selain GET tidak pernah dicegat atau disimpan.
 */
'use strict';

var VERSION = 'v1.0.0';
var CACHE = 'tydl-shell-' + VERSION;
var SHELL = ['./', 'index.html', 'offline.html', 'styles.css', 'config.js', 'core.js', 'app.js', 'app-lanjut.js',
  'app-pengaturan.js', 'register-sw.js', 'manifest.webmanifest', 'logo-mark.svg', 'icons/icon-192.png',
  'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return Promise.all(SHELL.map(function (u) {
      return cache.add(new Request(u, {cache: 'reload'}));
    }));
  }).then(function () {
    return self.skipWaiting();
  }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) {
      return k.indexOf('tydl-shell-') === 0 && k !== CACHE;
    }).map(function (k) {
      return caches.delete(k);
    }));
  }).then(function () {
    return self.clients.claim();
  }));
});

self.addEventListener('fetch', function (event) {
  var req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(function () {
      return caches.match('index.html').then(function (hit) {
        return hit || caches.match('offline.html');
      });
    }));
    return;
  }
  event.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (res) {
      var copy;
      if (res && res.ok) {
        copy = res.clone();
        caches.open(CACHE).then(function (c) { return c.put(req, copy); });
      }
      return res;
    });
    if (hit) {
      net.catch(function () { return undefined; });
      return hit;
    }
    return net;
  }));
});
