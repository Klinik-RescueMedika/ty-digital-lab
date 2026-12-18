/**
 * TY Digital Lab - aplikasi PWA bagian 1: masuk, dasbor akun, rekomendasi, aksi sesi.
 * Bagian 2 menambah tampilan lewat window.TYApp.views dan window.TYApp.nav.
 */
(function () {
  'use strict';

  var T = window.TYDL, CFG = window.TYDL_CONFIG || {}, VIEWS = {}, NAV = [['dasbor', 'Dasbor']];
  var S = {key: '', dev: '', data: null, offset: 0, online: true, cacheAt: 0, lastErr: '', opener: null};
  var CHIP = {SIAP: 'chip chip--siap', AKTIF: 'chip chip--aktif', TERKUNCI: 'chip chip--terkunci',
    TERBLOKIR: 'chip chip--terblokir', NONAKTIF: 'chip chip--nonaktif'};
  var ICON = {SIAP: '\u2713', AKTIF: '\u25B6', TERKUNCI: '\u25F7', TERBLOKIR: '\u2298', NONAKTIF: '\u2013'};
  var LABEL = {SIAP: 'Siap', AKTIF: 'Aktif', TERKUNCI: 'Terkunci', TERBLOKIR: 'Terblokir', NONAKTIF: 'Nonaktif'};

  /** Membaca localStorage; kosong bila penyimpanan diblokir. */
  function lsGet(k) {
    try {
      return window.localStorage.getItem(k) || '';
    } catch (e) {
      return '';
    }
  }

  /** Menulis localStorage (null menghapus); diam bila penyimpanan diblokir. */
  function lsSet(k, v) {
    try {
      if (v === null) {
        window.localStorage.removeItem(k);
      } else {
        window.localStorage.setItem(k, v);
      }
    } catch (e) {
      return;
    }
  }

  /** Membuat galat berkode. */
  function fail(code, message) {
    var e = new Error(message);
    e.code = code;
    return e;
  }

  /** Membangun elemen DOM; teks lewat textContent, tanpa menyisipkan HTML mentah. */
  function h(tag, attrs, kids) {
    var e = document.createElement(tag), k, v;
    attrs = attrs || {};
    for (k in attrs) {
      v = attrs[k];
      if (Object.prototype.hasOwnProperty.call(attrs, k) && v !== null && v !== false && v !== undefined) {
        if (k === 'text') {
          e.textContent = attrs[k];
        } else if (k.slice(0, 2) === 'on') {
          e.addEventListener(k.slice(2), attrs[k]);
        } else {
          e.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
        }
      }
    }
    (kids || []).forEach(function (c) {
      if (c) {
        e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    });
    return e;
  }

  /** Waktu server perkiraan (koreksi selisih jam perangkat). */
  function nowMs() {
    return Date.now() + S.offset;
  }

  /** Memanggil API Apps Script; mengembalikan data atau menolak dengan galat berkode. */
  function api(action, payload) {
    var url = CFG.apiUrl || lsGet('tydl.url'), ctl = new AbortController(), timer;
    if (!url) {
      return Promise.reject(fail('VALIDASI', 'URL Web App belum diisi.'));
    }
    timer = setTimeout(function () { ctl.abort(); }, 30000);
    return fetch(url, {
      method: 'POST', redirect: 'follow', signal: ctl.signal, headers: {'Content-Type': 'text/plain;charset=utf-8'},
      body: JSON.stringify({action: action, key: S.key, device: S.dev, payload: payload || {}})
    }).then(function (r) {
      return r.json();
    }).then(function (j) {
      if (!j.ok) {
        throw fail(j.error.code, j.error.message);
      }
      S.offset = Date.parse(j.serverTime) - Date.now();
      return j.data;
    }).catch(function (e) {
      throw e.code ? e : fail('JARINGAN', 'Tidak dapat menghubungi server. Periksa sambungan internet.');
    }).then(function (d) {
      clearTimeout(timer);
      return d;
    }, function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  /** Menampilkan pesan singkat pada wilayah aria-live. */
  function toast(msg) {
    var n = h('div', {class: 'toast', text: msg});
    document.getElementById('toasts').appendChild(n);
    setTimeout(function () { if (n.parentNode) { n.parentNode.removeChild(n); } }, 5000);
  }

  /** Tombol. */
  function btn(text, cls, fn, disabled) {
    return h('button', {class: cls, type: 'button', text: text, onclick: fn, disabled: disabled});
  }

  /** Kotak isian berlabel; control harus punya id. */
  function field(label, control, hint) {
    return h('div', {class: 'field'}, [h('label', {'for': control.id, text: label}), control,
      hint ? h('span', {class: 'field__hint', text: hint}) : null]);
  }

  /** Chip status: ikon dan teks, bukan hanya warna. */
  function chipNode(st, count) {
    return h('span', {class: CHIP[st] || CHIP.NONAKTIF}, [h('span', {'aria-hidden': 'true', text: ICON[st] || ''}),
      (count ? count + ' ' : '') + (LABEL[st] || st)]);
  }

  /** Mencari baris menurut id. */
  function byId(list, id) {
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        return list[i];
      }
    }
    return null;
  }

  /** Nama aplikasi menurut id. */
  function appName(id) {
    var p = byId(S.data.aplikasi || [], id);
    return p ? p.nama : id;
  }

  /** Menutup dialog dan mengembalikan fokus. */
  function closeDialog() {
    var d = document.getElementById('dlg');
    if (d.close) {
      d.close();
    }
    d.removeAttribute('open');
    if (S.opener && document.body.contains(S.opener)) {
      S.opener.focus();
    } else {
      document.getElementById('main').focus();
    }
  }

  /** Dialog formulir. onOk mengembalikan teks galat (tetap terbuka) atau Promise; tolakan tampil sebagai galat. */
  function dialog(title, fields, okLabel, onOk) {
    var d = document.getElementById('dlg'), msg = h('p', {class: 'field__error', role: 'alert'}), f, first;
    var ok = h('button', {class: 'btn btn--primary', type: 'submit', text: okLabel});
    f = h('form', {onsubmit: function (e) {
      e.preventDefault();
      msg.textContent = '';
      ok.disabled = true;
      ok.setAttribute('aria-busy', 'true');
      Promise.resolve(onOk()).then(function (m) {
        if (typeof m === 'string') {
          msg.textContent = m;
        } else {
          closeDialog();
        }
      }, function (er) {
        msg.textContent = er.message;
      }).then(function () {
        ok.disabled = false;
        ok.removeAttribute('aria-busy');
      });
    }}, [h('h2', {id: 'dlg-title', text: title})].concat(fields, [msg,
      h('div', {class: 'card__head'}, [btn('Batal', 'btn btn--ghost', closeDialog), ok])]));
    d.textContent = '';
    d.appendChild(f);
    S.opener = document.activeElement;
    if (d.showModal && !d.open) {
      d.showModal();
    } else {
      d.setAttribute('open', '');
    }
    first = f.querySelector('input,select,textarea');
    (first || ok).focus();
  }

  /** Menjalankan aksi tulis, memuat ulang data, dan menangani konflik revisi. */
  function act(action, payload, okMsg) {
    return api(action, payload).then(function () {
      toast(okMsg);
      return load();
    }, function (e) {
      if (e.code === 'KONFLIK') {
        toast('Data berubah di perangkat lain. Dimuat ulang, silakan ulangi.');
        load();
      }
      throw e;
    });
  }

  /** Aksi cepat tanpa dialog; galat ditampilkan sebagai pesan. */
  function quick(action, payload, okMsg) {
    act(action, payload, okMsg).catch(function (e) { toast(e.message); });
  }

  /** Dialog mulai sesi. */
  function openMulai(a, appId) {
    var sel = h('select', {class: 'input', id: 'f-app'}, (S.data.aplikasi || []).map(function (p) {
      return h('option', {value: p.id, text: p.nama});
    })), note = h('input', {class: 'input', id: 'f-cat', type: 'text', maxlength: '200'});
    var force = h('input', {id: 'f-force', type: 'checkbox'});
    var fields = [field('Aplikasi', sel), field('Catatan (opsional)', note)];
    if (appId || a.appTerakhir) {
      sel.value = appId || a.appTerakhir;
    }
    if (!sel.value && sel.options.length) {
      sel.selectedIndex = 0;
    }
    if (T.effectiveStatus(a, nowMs()) !== 'SIAP') {
      fields.push(h('label', {class: 'row'}, [force, 'Paksa mulai meski akun belum siap']));
    }
    dialog('Mulai sesi - ' + a.alias, fields, 'Mulai', function () {
      return act('akun.mulai', {id: a.id, appId: sel.value, catatan: note.value.trim(),
        paksa: force.checked ? 'YA' : undefined, ifRev: Number(a.rev)}, a.alias + ' memulai sesi.');
    });
  }

  /** Dialog atur jam pulih (WIB). */
  function openKunci(a) {
    var t = h('input', {class: 'input', id: 'f-jam', type: 'text', inputmode: 'decimal', placeholder: '13.20'});
    var jam = field('Jam siap (WIB)', t, 'Contoh: 13.20. Jika sudah lewat, dipakai besok.');
    dialog('Atur jam pulih - ' + a.alias, [jam], 'Simpan', function () {
        var iso = T.nextWibIso(t.value, nowMs());
        if (!iso) {
          return 'Isi jam dengan format 13.20 (00.00 sampai 23.59).';
        }
        return act('akun.kunci', {id: a.id, siapPada: iso, dasar: 'TERKONFIRMASI', ifRev: Number(a.rev)},
          a.alias + ' terkunci sampai ' + T.formatClock(iso) + ' WIB.');
      });
  }

  /** Dialog selesaikan sesi. */
  function openSelesai(a) {
    var tg = h('input', {id: 'f-tg', type: 'checkbox'}), note = h('input', {class: 'input', id: 'f-cat', type: 'text'});
    dialog('Selesaikan sesi - ' + a.alias, [field('Catatan (opsional)', note),
      h('label', {class: 'row'}, [tg, 'Tandai sebagai tonggak'])], 'Selesai', function () {
      return act('akun.selesai', {id: a.id, tonggak: tg.checked ? 'YA' : undefined, catatan: note.value.trim(),
        ifRev: Number(a.rev)}, a.alias + ' selesai.');
    });
  }

  /** Kartu satu akun. */
  function akunCard(a, now) {
    var st = T.effectiveStatus(a, now), appId = a.appId || a.appTerakhir, ro = !S.online, btns = [];
    var ready = T.parseIso(a.siapPada), timed = st !== 'SIAP' && !isNaN(ready);
    if (st === 'SIAP') {
      btns.push(btn('Mulai sesi', 'btn btn--primary', function () { openMulai(a, ''); }, ro));
    }
    if (st === 'AKTIF') {
      btns.push(btn('Selesaikan sesi', 'btn btn--primary', function () { openSelesai(a); }, ro));
    }
    if (st === 'AKTIF' || st === 'TERKUNCI') {
      btns.push(btn('Atur jam pulih', 'btn', function () { openKunci(a); }, ro));
    }
    if (st !== 'SIAP' && st !== 'AKTIF') {
      btns.push(btn('Tandai siap', 'btn btn--ghost', function () {
        quick('akun.siap', {id: a.id, ifRev: Number(a.rev)}, a.alias + ' siap.');
      }, ro));
    }
    return h('article', {class: 'card', 'aria-labelledby': 'h-' + a.id}, [
      h('div', {class: 'card__head'}, [h('h3', {id: 'h-' + a.id, text: a.alias}), chipNode(st)]),
      h('p', {class: 'muted mono', text: T.maskEmail(a.email) + ' \u00B7 ' +
        (a.penyedia || T.providerOf(a.email))}),
      h('p', {text: appId ? 'Aplikasi: ' + appName(appId) : 'Belum memegang aplikasi'}),
      h('p', {class: 'countdown', 'data-ready': timed ? a.siapPada : null, 'data-st': st,
        text: st === 'SIAP' ? 'Siap sekarang' : T.formatCountdown(T.remainingMs(a, now))}),
      timed ? h('p', {class: 'muted', text: 'Siap pukul ' + T.formatClock(a.siapPada) + ' WIB' +
        (a.dasarSiap ? ' (' + String(a.dasarSiap).toLowerCase() + ')' : '')}) : null,
      h('div', {class: 'card__head'}, btns)
    ]);
  }

  /** Kotak rekomendasi: tiga akun terbaik untuk aplikasi yang dipilih. */
  function recBox(now) {
    var apps = S.data.aplikasi || [], list = h('ol', {class: 'list'});
    var sel = h('select', {class: 'input', id: 'f-rec'}, apps.map(function (p) {
      return h('option', {value: p.id, text: p.nama});
    }));

    /** Mengisi daftar rekomendasi. */
    function fill() {
      var r = T.recommend(S.data.akun || [], S.data.sesi || [], sel.value, now).slice(0, 3);
      list.textContent = '';
      if (r.length === 0) {
        list.appendChild(h('li', {class: 'empty', text: 'Belum ada akun yang dapat dipakai.'}));
      }
      r.forEach(function (x) {
        var a = byId(S.data.akun, x.id), when = x.etaMenit === 0 ? 'siap sekarang' :
          'siap dalam ' + T.formatCountdown(x.etaMenit * 60000);
        list.appendChild(h('li', {class: 'row'}, [h('span', {text: a.alias + ' - ' + when +
          (x.afinitas ? ' (pernah memegang aplikasi ini)' : '')}),
        btn('Mulai', 'btn', function () { openMulai(a, sel.value); }, !S.online)]));
      });
    }

    sel.addEventListener('change', fill);
    fill();
    return h('div', {class: 'card'}, [field('Aplikasi yang akan dikerjakan', sel), list]);
  }

  /** Tampilan dasbor. */
  VIEWS.dasbor = function (root) {
    var now = nowMs(), akun = S.data.akun || [], n = {}, sum = h('p', {});
    akun.forEach(function (a) {
      var s = T.effectiveStatus(a, now);
      n[s] = (n[s] || 0) + 1;
    });
    Object.keys(LABEL).forEach(function (s) {
      if (n[s]) {
        sum.appendChild(chipNode(s, n[s]));
        sum.appendChild(document.createTextNode(' '));
      }
    });
    root.appendChild(h('h1', {text: 'Dasbor akun'}));
    root.appendChild(sum);
    root.appendChild(h('h2', {text: 'Akun berikutnya'}));
    root.appendChild(recBox(now));
    root.appendChild(h('h2', {text: 'Semua akun (' + akun.length + ')'}));
    root.appendChild(akun.length === 0 ? h('p', {class: 'empty', text: 'Belum ada akun.'}) :
      h('div', {class: 'grid'}, T.rankByReady(akun, now).map(function (a) { return akunCard(a, now); })));
  };

  /** Tampilan masuk: kata sandi diubah menjadi token; kata sandi tidak disimpan. */
  function loginView(root) {
    var pw = h('input', {class: 'input', id: 'f-pw', type: 'password',
      autocomplete: 'current-password', required: true});
    var url = CFG.apiUrl ? null : h('input', {class: 'input', id: 'f-url', type: 'url', value: lsGet('tydl.url'),
      placeholder: 'https://script.google.com/macros/s/.../exec'});
    var msg = h('p', {class: 'field__error', role: 'alert'});
    var ok = h('button', {class: 'btn btn--primary', type: 'submit', text: 'Masuk'});
    root.appendChild(h('h1', {text: 'Masuk'}));
    root.appendChild(h('form', {class: 'card', onsubmit: function (e) {
      e.preventDefault();
      msg.textContent = '';
      pw.removeAttribute('aria-invalid');
      ok.disabled = true;
      if (url) {
        lsSet('tydl.url', url.value.trim());
      }
      T.tokenFor(pw.value).then(function (tok) {
        S.key = tok;
        return api('bootstrap');
      }).then(function (d) {
        lsSet('tydl.key', S.key);
        accept(d);
      }, function (er) {
        S.key = '';
        pw.setAttribute('aria-invalid', 'true');
        msg.textContent = er.code === 'AUTH' ? 'Kata sandi salah.' : er.message;
      }).then(function () { ok.disabled = false; });
    }}, [url ? field('URL Web App', url) : null, field('Kata sandi', pw), msg, ok]));
  }

  /** Tampilan menunggu data atau galat muat. */
  function loadingView(root) {
    root.appendChild(h('h1', {text: 'Memuat data'}));
    root.appendChild(S.lastErr ? h('div', {class: 'empty'}, [h('p', {text: S.lastErr}),
      btn('Coba lagi', 'btn btn--primary', function () { S.lastErr = ''; render(); load(); })]) :
      h('div', {class: 'skeleton', 'aria-hidden': 'true'}));
  }

  /** Menggambar ulang seluruh layar sesuai status masuk, data, dan rute. */
  function render() {
    var root = document.getElementById('main'), nav = document.getElementById('nav');
    var acts = document.getElementById('actions'), bn = document.getElementById('banner'), route;
    root.textContent = '';
    nav.textContent = '';
    acts.textContent = '';
    bn.hidden = S.online;
    bn.textContent = S.online ? '' : 'Mode luring: data terakhir dimuat pukul ' +
      T.formatClock(new Date(S.cacheAt).toISOString()) + ' WIB. Perubahan dinonaktifkan.';
    if (!S.key) {
      loginView(root);
      return;
    }
    if (!S.data) {
      loadingView(root);
      return;
    }
    route = window.location.hash.slice(1);
    if (!VIEWS[route]) {
      route = 'dasbor';
    }
    NAV.forEach(function (n) {
      nav.appendChild(h('button', {class: 'tab', type: 'button', text: n[1],
        'aria-current': n[0] === route ? 'page' : null, onclick: function () { window.location.hash = n[0]; }}));
    });
    acts.appendChild(btn('Muat ulang', 'btn btn--ghost', function () { load(); }));
    acts.appendChild(btn('Keluar', 'btn btn--ghost', logout));
    VIEWS[route](root);
  }

  /** Menerima data bootstrap baru. */
  function accept(d) {
    S.data = d;
    S.online = true;
    S.cacheAt = Date.now();
    lsSet('tydl.cache', JSON.stringify({t: S.cacheAt, d: d}));
    render();
  }

  /** Memuat data dari server; bila gagal memakai salinan tersimpan. */
  function load() {
    return api('bootstrap').then(accept, function (e) {
      var c = lsGet('tydl.cache'), o = null;
      if (e.code === 'AUTH') {
        logout();
        toast('Sesi berakhir. Silakan masuk lagi.');
        return;
      }
      try {
        o = c ? JSON.parse(c) : null;
      } catch (x) {
        o = null;
      }
      if (o && o.d) {
        S.data = o.d;
        S.online = false;
        S.cacheAt = o.t;
        toast('Tidak terhubung. Menampilkan data tersimpan.');
      } else {
        S.data = null;
        S.lastErr = e.message;
      }
      render();
    });
  }

  /** Keluar: token dan salinan data dihapus dari perangkat. */
  function logout() {
    S.key = '';
    S.data = null;
    lsSet('tydl.key', null);
    lsSet('tydl.cache', null);
    render();
  }

  /** Memperbarui hitung mundur tiap detik; menggambar ulang saat akun terkunci menjadi siap. */
  function tick() {
    var now = nowMs(), stale = false;
    Array.prototype.forEach.call(document.querySelectorAll('[data-ready]'), function (el) {
      var ms = Date.parse(el.getAttribute('data-ready')) - now;
      if (ms < 1000 && el.getAttribute('data-st') === 'TERKUNCI') {
        stale = true;
      } else {
        el.textContent = T.formatCountdown(ms);
      }
    });
    if (stale) {
      render();
    }
  }

  /** Menyalakan aplikasi. */
  function boot() {
    S.dev = lsGet('tydl.dev');
    if (!S.dev) {
      S.dev = 'web-' + Math.random().toString(36).slice(2, 8);
      lsSet('tydl.dev', S.dev);
    }
    S.key = lsGet('tydl.key');
    window.addEventListener('hashchange', render);
    window.addEventListener('online', function () { if (S.key) { load(); } });
    window.addEventListener('offline', function () { S.online = false; render(); });
    setInterval(function () { if (!document.hidden) { tick(); } }, 1000);
    window.TYApp = {views: VIEWS, nav: NAV, S: S, api: api, h: h, btn: btn, field: field, chipNode: chipNode,
      toast: toast, dialog: dialog, act: act, quick: quick, load: load, render: render, nowMs: nowMs, byId: byId};
    render();
    if (S.key) {
      load();
    }
  }

  boot();
})();
