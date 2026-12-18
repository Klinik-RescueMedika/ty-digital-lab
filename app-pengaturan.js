/**
 * TY Digital Lab - aplikasi PWA bagian 2b: tampilan Log dan Pengaturan (tema, konfigurasi, cadangan, kesehatan).
 */
(function () {
  'use strict';

  var A = window.TYApp, T = window.TYDL, h = A.h, S = A.S, THEME_KEY = 'tydl.theme';
  var FIELDS = [['jendelaJam', 'Jendela pulih akun (jam)', 'n'], ['menitSebelum', 'Pengingat sebelum siap (menit)',
    'n'],
    ['emailPengingat', 'Surel pengingat', 'yn'], ['cadanganEmail', 'Surel cadangan mingguan', 'yn'],
    ['retensiLogHari', 'Simpan log (hari)', 'n'], ['maksLog', 'Maksimal baris log', 'n'],
    ['retensiSerahHari', 'Simpan serah-terima (hari)', 'n'], ['zonaWaktu', 'Zona waktu', 't']];

  /** Membaca localStorage; kosong bila penyimpanan diblokir. */
  function lsGet(k) {
    try {
      return window.localStorage.getItem(k) || '';
    } catch (e) {
      return '';
    }
  }

  /** Menulis localStorage; diam bila penyimpanan diblokir. */
  function lsSet(k, v) {
    try {
      window.localStorage.setItem(k, v);
    } catch (e) {
      return;
    }
  }

  /** Memasang tema terang atau gelap; nilai lain menghapus atribut sehingga mengikuti sistem. */
  function applyTheme(v) {
    var r = document.documentElement;
    if (v === 'light' || v === 'dark') {
      r.setAttribute('data-theme', v);
    } else {
      r.removeAttribute('data-theme');
    }
  }

  /** Tanggal dan jam WIB ringkas dari waktu ISO. */
  function stamp(iso) {
    var ms = T.parseIso(iso);
    if (isNaN(ms)) {
      return '-';
    }
    return new Intl.DateTimeFormat('id-ID', {timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(new Date(ms));
  }

  /** Bagian berjudul dalam kartu. */
  function section(title, kids) {
    return h('section', {class: 'card'}, [h('h2', {text: title})].concat(kids));
  }

  /** Baris daftar teks. */
  function li(text) {
    return h('li', {class: 'row', text: text});
  }

  /** Kotak pilihan tema. */
  function temaBox() {
    var sel = h('select', {class: 'input', id: 'f-tema'}, [['', 'Ikuti sistem'], ['light', 'Terang'], ['dark', 'Gelap']]
      .map(function (p) { return h('option', {value: p[0], text: p[1]}); }));
    sel.value = lsGet(THEME_KEY);
    sel.addEventListener('change', function () {
      lsSet(THEME_KEY, sel.value);
      applyTheme(sel.value);
      A.toast('Tema diganti.');
    });
    return section('Tema', [A.field('Tampilan', sel)]);
  }

  /** Kotak konfigurasi: hanya nilai yang berubah yang dikirim. */
  function konfigBox() {
    var cur = S.data.konfig || {}, inputs = {}, msg = h('p', {class: 'field__error', role: 'alert'});
    var kids = FIELDS.map(function (f) {
      var c = f[2] === 'yn' ? h('select', {class: 'input', id: 'f-k-' + f[0]}, [['YA', 'Ya'], ['TIDAK', 'Tidak']]
        .map(function (p) { return h('option', {value: p[0], text: p[1]}); })) :
        h('input', {class: 'input', id: 'f-k-' + f[0], type: 'text', inputmode: f[2] === 'n' ? 'numeric' : null});
      c.value = cur[f[0]] === undefined ? '' : String(cur[f[0]]);
      inputs[f[0]] = c;
      return A.field(f[1], c);
    });
    var form = h('form', {id: 'f-konfig', onsubmit: function (e) {
      var diff = {}, n = 0;
      e.preventDefault();
      msg.textContent = '';
      FIELDS.forEach(function (f) {
        if (inputs[f[0]].value.trim() !== String(cur[f[0]] === undefined ? '' : cur[f[0]])) {
          diff[f[0]] = inputs[f[0]].value.trim();
          n++;
        }
      });
      if (n === 0) {
        msg.textContent = 'Tidak ada perubahan.';
        return;
      }
      A.act('konfig.simpan', {nilai: diff},
        'Konfigurasi disimpan.').catch(function (er) { msg.textContent = er.message; });
    }}, kids.concat([msg, h('button', {class: 'btn btn--primary', type: 'submit', text: 'Simpan konfigurasi',
      disabled: !S.online})]));
    return section('Konfigurasi', [form]);
  }

  /** Mengunduh teks sebagai berkas. */
  function download(name, text) {
    var url = URL.createObjectURL(new Blob([text], {type: 'application/json'})), a = h('a', {href: url,
      download: name});
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /** Mengunduh cadangan penuh dari backend. */
  function exportBackup() {
    A.api('cadangan.ekspor').then(function (d) {
      download('tydl-cadangan-' + new Date(A.nowMs()).toISOString().slice(0, 10) + '.json', JSON.stringify(d, null, 1));
      A.toast('Cadangan diunduh. Simpan di tempat aman di luar Google Drive ini.');
    }, function (e) { A.toast(e.message); });
  }

  /** Laporan hasil impor. */
  function showReport(r) {
    var items = ['Akun baru ' + r.akunBaru + ', diperbarui ' + r.akunDiperbarui,
      'Aplikasi baru ' + r.aplikasiBaru + ', diperbarui ' + r.aplikasiDiperbarui,
      'Sesi baru ' + r.sesiBaru + ', sudah ada ' + r.sesiSudahAda, 'Serah-terima baru ' + r.serahBaru,
      'Konfigurasi diterapkan ' + r.konfigDiterapkan, 'Dilewati: ' + (r.dilewati || []).length];
    (r.peringatan || []).slice(0, 5).forEach(function (x) { items.push('Peringatan: ' + x); });
    (r.dilewati || []).slice(0, 5).forEach(function (x) { items.push('Dilewati ' + x.entitas + ' ' + x.id + ': ' +
      x.alasan); });
    A.dialog('Laporan impor', [h('ul', {class: 'list'}, items.map(li))], 'Tutup', function () { return undefined; });
  }

  /** Konfirmasi lalu impor cadangan. */
  function confirmImport(name, data) {
    A.dialog('Impor cadangan', [h('p', {text: 'Berkas: ' + name +
      '. Impor menambah dan memperbarui data, tidak menghapus apa pun. ' +
      'Akun AKTIF pada cadangan diturunkan menjadi SIAP. Lanjutkan?'})], 'Impor', function () {
      return A.api('cadangan.impor', {data: data}).then(function (rep) {
        return A.load().then(function () {
          setTimeout(function () { showReport(rep); }, 0);
        });
      });
    });
  }

  /** Membaca berkas pilihan dan memeriksa bahwa itu cadangan TY Digital Lab. */
  function readFile(input) {
    var f = input.files && input.files[0], rd = new FileReader();
    if (!f) {
      return;
    }
    rd.onload = function () {
      var d = null;
      try {
        d = JSON.parse(String(rd.result));
      } catch (e) {
        d = null;
      }
      input.value = '';
      if (!d || typeof d !== 'object' || d.format !== 'tydl-backup') {
        A.toast('Berkas bukan cadangan TY Digital Lab (JSON tidak sah).');
        return;
      }
      confirmImport(f.name, d);
    };
    rd.onerror = function () { A.toast('Berkas tidak dapat dibaca.'); };
    rd.readAsText(f);
  }

  /** Kotak cadangan. */
  function cadanganBox() {
    var off = !S.online, file = h('input', {class: 'input', id: 'f-impor', type: 'file',
      accept: '.json,application/json',
      disabled: off});
    file.addEventListener('change', function () { readFile(file); });
    return section('Cadangan', [h('p', {class: 'muted',
      text: 'Unduh cadangan berkala. Impor hanya menambah dan memperbarui data.'}),
      h('p', {}, [A.btn('Unduh cadangan', 'btn btn--primary', exportBackup, off)]),
      A.field('Impor cadangan (berkas .json)', file)]);
  }

  /** Baris-baris ringkasan kesehatan sistem. */
  function sehatLines(d) {
    var j = d.jumlah || {}, p = d.pemicu || [], miss = d.pemicuHilang || [];
    return ['Versi backend: ' + d.versi, 'Jumlah baris: akun ' + j.akun + ', aplikasi ' + j.aplikasi + ', sesi ' +
      j.sesi +
      ', serah-terima ' + j.serah + ', log ' + j.log, 'Pemicu terpasang: ' + p.length + ' (' + p.join(', ') + ')',
    miss.length ? 'PERINGATAN pemicu hilang: ' + miss.join(', ') : 'Semua pemicu terpasang.',
    'Sisa kuota surel hari ini: ' + d.kuotaSurelSisa,
    'Cadangan terakhir: ' + (d.cadanganTerakhir ? stamp(d.cadanganTerakhir) + ' WIB' : 'belum ada')];
  }

  /** Kotak kesehatan sistem. */
  function sehatBox() {
    var out = h('ul', {class: 'list', 'aria-live': 'polite'});
    var b = A.btn('Periksa sekarang', 'btn', function () {
      out.textContent = '';
      A.api('kesehatan').then(function (d) {
        sehatLines(d).forEach(function (t) { out.appendChild(li(t)); });
      }, function (e) { out.appendChild(li(e.message)); });
    }, !S.online);
    return section('Kesehatan sistem', [h('p', {}, [b]), out]);
  }

  /** Tampilan pengaturan. */
  A.views.pengaturan = function (root) {
    root.appendChild(h('h1', {text: 'Pengaturan'}));
    root.appendChild(h('div', {class: 'grid'}, [temaBox(), konfigBox(), cadanganBox(), sehatBox()]));
  };

  /** Tampilan log aktivitas, 50 entri per halaman, terbaru lebih dulu. */
  A.views.log = function (root) {
    var list = h('ol', {class: 'list'}), note = h('p', {class: 'muted', role: 'status'}), got = 0, more;

    /** Memuat satu halaman log. */
    function page() {
      note.textContent = 'Memuat...';
      A.api('log.daftar', {limit: 50, offset: got}).then(function (d) {
        if (!root.isConnected) {
          return;
        }
        d.items.forEach(function (x) {
          list.appendChild(h('li', {class: 'row'}, [h('span', {class: 'muted mono', text: stamp(x.waktu)}),
            h('span', {text: x.aksi + ' - ' + x.ringkasan})]));
        });
        got += d.items.length;
        note.textContent = d.total === 0 ? 'Belum ada aktivitas.' : 'Menampilkan ' + got + ' dari ' + d.total + '.';
        if (got < d.total && !more.parentNode) {
          root.appendChild(more);
        } else if (got >= d.total && more.parentNode) {
          more.parentNode.removeChild(more);
        }
      }, function (e) { note.textContent = e.message; });
    }

    more = A.btn('Muat lebih banyak', 'btn', page);
    root.appendChild(h('h1', {text: 'Log aktivitas'}));
    if (!S.online) {
      root.appendChild(h('p', {class: 'empty', text: 'Log memerlukan sambungan internet.'}));
      return;
    }
    root.appendChild(list);
    root.appendChild(note);
    page();
  };

  applyTheme(lsGet(THEME_KEY));
  A.nav.push(['log', 'Log'], ['pengaturan', 'Pengaturan']);
  A.render();
})();
