/**
 * TY Digital Lab - aplikasi PWA bagian 2a: tampilan Aplikasi dan Serah-terima, dipasang lewat window.TYApp.
 */
(function () {
  'use strict';

  var A = window.TYApp, T = window.TYDL, h = A.h, S = A.S;
  var TAHAP = {BELUM_DIATUR: 'Belum diatur', RENCANA: 'Rencana', MISI_1: 'Misi 1', MISI_2: 'Misi 2', GOAL: 'Goal',
    GOLIVE: 'Go-Live', PEMELIHARAAN: 'Pemeliharaan', TERTUNDA: 'Tertunda'};

  /** Opsi select dari pasangan [nilai, teks]. */
  function opts(pairs) {
    return pairs.map(function (p) {
      return h('option', {value: p[0], text: p[1]});
    });
  }

  /** Pasangan [id, alias] semua akun. */
  function akunPairs() {
    return (S.data.akun || []).map(function (a) { return [a.id, a.alias]; });
  }

  /** Alias akun menurut id. */
  function alias(id) {
    var a = A.byId(S.data.akun || [], id);
    return a ? a.alias : (id || '-');
  }

  /** Nama aplikasi menurut id. */
  function appLabel(id) {
    var p = A.byId(S.data.aplikasi || [], id);
    return p ? p.nama : (id || '-');
  }

  /** Teks Ya atau Tidak. */
  function yn(v) {
    return v === 'YA' ? 'Ya' : 'Tidak';
  }

  /** Dialog tambah atau ubah aplikasi; p kosong berarti aplikasi baru. */
  function openApp(p) {
    var c = p || {tahap: 'BELUM_DIATUR', prioritas: '3', akunId: '', devOk: 'TIDAK', prodOk: 'TIDAK',
      backupOk: 'TIDAK'};
    var nama = h('input', {class: 'input', id: 'f-nama', type: 'text', maxlength: '60', value: c.nama || ''});
    var tahap = h('select', {class: 'input', id: 'f-tahap'}, opts(Object.keys(TAHAP).map(function (k) {
      return [k, TAHAP[k]];
    })));
    var prio = h('select', {class: 'input', id: 'f-prio'}, opts([['1', '1 (tertinggi)'], ['2', '2'], ['3', '3'], ['4',
      '4'],
      ['5', '5 (terendah)']]));
    var pem = h('select', {class: 'input', id: 'f-pem'}, opts([['',
      p ? '(tidak diubah)' : '(belum ada)']].concat(akunPairs())));
    var dev = h('input', {id: 'f-dev', type: 'checkbox', checked: c.devOk === 'YA'});
    var prod = h('input', {id: 'f-prod', type: 'checkbox', checked: c.prodOk === 'YA'});
    var bak = h('input', {id: 'f-bak', type: 'checkbox', checked: c.backupOk === 'YA'});
    var cat = h('input', {class: 'input', id: 'f-cat', type: 'text', maxlength: '300', value: c.catatan || ''});
    tahap.value = c.tahap;
    prio.value = String(c.prioritas);
    pem.value = c.akunId || '';
    A.dialog(p ? 'Ubah aplikasi' : 'Tambah aplikasi', [A.field('Nama aplikasi', nama), A.field('Tahap', tahap),
      A.field('Prioritas', prio), A.field('Pemegang (akun)', pem), h('label', {class: 'row'}, [dev,
        'Development selesai']),
      h('label', {class: 'row'}, [prod, 'Production berjalan']), h('label', {class: 'row'}, [bak, 'Cadangan tersedia']),
      A.field('Catatan', cat)], 'Simpan', function () {
      var pay = {nama: nama.value.trim(), tahap: tahap.value, prioritas: Number(prio.value),
        devOk: dev.checked ? 'YA' : 'TIDAK',
        prodOk: prod.checked ? 'YA' : 'TIDAK', backupOk: bak.checked ? 'YA' : 'TIDAK', catatan: cat.value.trim()};
      if (!pay.nama) {
        return 'Nama aplikasi wajib diisi.';
      }
      if (pem.value) {
        pay.akunId = pem.value;
      }
      if (p) {
        pay.id = p.id;
        pay.ifRev = Number(p.rev);
      }
      return A.act('app.simpan', pay, 'Aplikasi disimpan.');
    });
  }

  /** Kartu satu aplikasi. */
  function appCard(p) {
    return h('article', {class: 'card', 'aria-labelledby': 'p-' + p.id}, [
      h('div', {class: 'card__head'}, [h('h3', {id: 'p-' + p.id, text: p.nama}), h('span', {class: 'muted',
        text: TAHAP[p.tahap] || p.tahap})]),
      h('p', {text: 'Prioritas ' + p.prioritas + ' \u00B7 Pemegang: ' + alias(p.akunId)}),
      h('p', {class: 'muted', text: 'Development: ' + yn(p.devOk) + ' \u00B7 Production: ' + yn(p.prodOk) +
        ' \u00B7 Cadangan: ' + yn(p.backupOk)}),
      p.catatan ? h('p', {class: 'muted', text: p.catatan}) : null,
      A.btn('Ubah', 'btn', function () { openApp(p); }, !S.online)
    ]);
  }

  /** Tampilan daftar aplikasi. */
  A.views.aplikasi = function (root) {
    var apps = (S.data.aplikasi || []).slice().sort(function (a, b) {
      return (Number(a.prioritas) - Number(b.prioritas)) || (a.nama < b.nama ? -1 : 1);
    });
    root.appendChild(h('h1', {text: 'Aplikasi'}));
    root.appendChild(h('p', {}, [A.btn('Tambah aplikasi', 'btn btn--primary', function () { openApp(null); },
      !S.online)]));
    root.appendChild(apps.length === 0 ? h('p', {class: 'empty', text: 'Belum ada aplikasi.'}) :
      h('div', {class: 'grid'}, apps.map(appCard)));
  };

  /** Teks berkas (dipisah garis tegak) menjadi daftar {nama, bayt, sha8}. */
  function parseBerkas(text) {
    return String(text || '').split('|').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) {
      var q = x.split(',');
      return {nama: q[0].trim(), bayt: (q[1] || '-').trim(), sha8: (q[2] || '-').trim()};
    });
  }

  /** Prompt serah-terima dari satu catatan serah. */
  function promptOf(r) {
    return T.buildHandoffPrompt({appNama: appLabel(r.appId), dariAkun: alias(r.dariAkun), keAkun: alias(r.keAkun),
      tahapSelesai: r.tahapSelesai, berkas: parseBerkas(r.berkas), sisa: r.sisa, langkah: r.langkah});
  }

  /** Dialog prompt siap salin. */
  function showPrompt(text) {
    var ta = h('textarea', {class: 'input', id: 'f-prompt', rows: '12', readonly: true});
    ta.value = text;
    A.dialog('Prompt serah-terima', [A.field('Salin, lalu tempel di percakapan baru', ta)], 'Salin', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(function () {
          A.toast('Prompt disalin.');
        }, function () {
          return 'Penyalinan ditolak. Pilih teks di kotak lalu salin manual.';
        });
      }
      ta.select();
      return 'Peramban tidak mendukung salin otomatis. Teks sudah dipilih; salin manual.';
    });
  }

  /** Dialog buat serah-terima; setelah tersimpan, prompt ditampilkan. */
  function openSerah() {
    var apps = S.data.aplikasi || [], tx = {class: 'input', type: 'text'}, area = {class: 'input', rows: '3'};
    var app = h('select', {class: 'input', id: 'f-app'}, opts(apps.map(function (p) { return [p.id, p.nama]; })));
    var dari = h('select', {class: 'input', id: 'f-dari'}, opts(akunPairs()));
    var ke = h('select', {class: 'input', id: 'f-ke'}, opts(akunPairs()));
    var tahap = h('input', {class: tx.class, id: 'f-tahap', type: 'text', maxlength: '200'});
    var berkas = h('textarea', {class: area.class, id: 'f-berkas', rows: '3', placeholder: 'Code.gs, 61626, d466725d'});
    var sisa = h('textarea', {class: area.class, id: 'f-sisa', rows: '2', maxlength: '1000'});
    var langkah = h('textarea', {class: area.class, id: 'f-langkah', rows: '2', maxlength: '500'});

    /** Mengisi pemegang aplikasi sebagai akun asal dan rekomendasi terbaik sebagai akun tujuan. */
    function preset() {
      var p = A.byId(apps, app.value), r = T.recommend(S.data.akun || [], S.data.sesi || [], app.value, A.nowMs());
      if (p && p.akunId) {
        dari.value = p.akunId;
      }
      r = r.filter(function (x) { return x.id !== dari.value; });
      if (r.length) {
        ke.value = r[0].id;
      }
    }

    app.addEventListener('change', preset);
    preset();
    A.dialog('Buat serah-terima', [A.field('Aplikasi', app), A.field('Dari akun', dari), A.field('Ke akun', ke),
      A.field('Tahap terakhir yang selesai', tahap), A.field('Berkas serah (satu per baris: nama, bayt, 8 awal hash)',
        berkas),
      A.field('Sisa pekerjaan', sisa), A.field('Langkah berikutnya (wajib)', langkah)], 'Buat', function () {
      var lines = berkas.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean), text, pay;
      if (dari.value === ke.value) {
        return 'Akun asal dan tujuan harus berbeda.';
      }
      if (!langkah.value.trim()) {
        return 'Langkah berikutnya wajib diisi.';
      }
      pay = {dariAkun: dari.value, keAkun: ke.value, appId: app.value, langkah: langkah.value.trim(),
        tahapSelesai: tahap.value.trim(), berkas: lines.join(' | '), sisa: sisa.value.trim()};
      text = promptOf({appId: app.value, dariAkun: dari.value, keAkun: ke.value, tahapSelesai: pay.tahapSelesai,
        berkas: pay.berkas, sisa: pay.sisa, langkah: pay.langkah});
      return A.act('serah.buat', pay, 'Serah-terima dibuat.').then(function () {
        setTimeout(function () { showPrompt(text); }, 0);
      });
    });
  }

  /** Kartu satu catatan serah-terima. */
  function serahCard(r) {
    var open = r.status !== 'SELESAI', btns = [A.btn('Lihat prompt', 'btn', function () { showPrompt(promptOf(r)); })];
    if (open) {
      btns.push(A.btn('Tandai selesai', 'btn btn--primary', function () {
        A.quick('serah.selesai', {id: r.id}, 'Serah-terima ' + r.id + ' selesai.');
      }, !S.online));
    }
    return h('article', {class: 'card', 'aria-labelledby': 'h-' + r.id}, [
      h('div', {class: 'card__head'}, [h('h3', {id: 'h-' + r.id, text: r.id}), h('span', {class: 'muted',
        text: open ? 'Terbuka' : 'Selesai'})]),
      h('p', {text: alias(r.dariAkun) + ' ke ' + alias(r.keAkun) + ' \u00B7 ' + appLabel(r.appId)}),
      h('p', {class: 'muted', text: 'Langkah berikutnya: ' + r.langkah}),
      h('div', {class: 'card__head'}, btns)
    ]);
  }

  /** Tampilan serah-terima. */
  A.views.serah = function (root) {
    var list = (S.data.serah || []).slice().reverse();
    root.appendChild(h('h1', {text: 'Serah-terima'}));
    root.appendChild(h('p', {}, [A.btn('Buat serah-terima', 'btn btn--primary', openSerah, !S.online)]));
    root.appendChild(list.length === 0 ? h('p', {class: 'empty', text: 'Belum ada serah-terima.'}) :
      h('div', {class: 'grid'}, list.map(serahCard)));
  };

  A.nav.push(['aplikasi', 'Aplikasi'], ['serah', 'Serah-terima']);
  A.render();
})();
