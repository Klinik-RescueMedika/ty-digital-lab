/**
 * Mendaftarkan service worker dan memberi tahu bila versi baru terpasang.
 */
(function () {
  'use strict';

  if (!('serviceWorker' in navigator)) {
    return;
  }
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        if (!w) {
          return;
        }
        w.addEventListener('statechange', function () {
          if (w.state === 'installed' && navigator.serviceWorker.controller && window.TYApp) {
            window.TYApp.toast('Versi baru terpasang. Muat ulang halaman untuk memakainya.');
          }
        });
      });
    }, function () { return undefined; });
  });
})();
