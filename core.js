/**
 * TY Digital Lab - inti logika PWA: fungsi murni tanpa DOM, dipakai peramban dan uji Node.
 */
(function (root) {
  'use strict';

  var ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
  var AFFINITY_MIN = 30;

  /**
   * @param {number} n Bilangan bulat 0 sampai 99.
   * @return {string} Dua digit.
   */
  function pad2_(n) {
    return (n < 10 ? '0' : '') + n;
  }

  /**
   * @param {ArrayBuffer} buf Hasil digest.
   * @return {string} Heksadesimal huruf kecil.
   */
  function hex_(buf) {
    var bytes = new Uint8Array(buf), out = '', i;
    for (i = 0; i < bytes.length; i++) {
      out += ('0' + bytes[i].toString(16)).slice(-2);
    }
    return out;
  }

  /**
   * @param {number} ms Waktu epoch.
   * @return {string} Format YYYYMMDDTHHMMSSZ untuk URL kalender.
   */
  function stamp_(ms) {
    return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }

  /**
   * @param {*} text Teks waktu.
   * @return {number} Milidetik epoch, atau NaN bila bukan ISO-8601 UTC bentuk ketat.
   */
  function parseIso(text) {
    if (typeof text !== 'string' || !ISO_RE.test(text)) {
      return NaN;
    }
    return Date.parse(text);
  }

  /**
   * Status efektif: akun TERKUNCI yang jam pulihnya sudah lewat dianggap SIAP.
   * @param {Object} akun Baris akun dari API.
   * @param {number} nowMs Waktu sekarang (epoch ms).
   * @return {string} Status efektif.
   */
  function effectiveStatus(akun, nowMs) {
    var ready = parseIso(akun.siapPada);
    if (akun.status === 'TERKUNCI' && !isNaN(ready) && ready <= nowMs) {
      return 'SIAP';
    }
    return akun.status;
  }

  /**
   * @param {Object} akun Baris akun.
   * @param {number} nowMs Waktu sekarang.
   * @return {number} Sisa milidetik hingga siap; 0 bila siap; Infinity bila terblokir, nonaktif, atau tanpa jam.
   */
  function remainingMs(akun, nowMs) {
    var st = effectiveStatus(akun, nowMs), ready = parseIso(akun.siapPada);
    if (st === 'SIAP') {
      return 0;
    }
    if (st === 'TERBLOKIR' || st === 'NONAKTIF' || isNaN(ready)) {
      return Infinity;
    }
    return Math.max(0, ready - nowMs);
  }

  /**
   * @param {number} ms Sisa waktu.
   * @return {string} Siap, "m d" di bawah sejam, "j m" di bawah sehari, "h j" selebihnya, atau "-" bila tak terhingga.
   */
  function formatCountdown(ms) {
    var sec, h, m;
    if (ms === Infinity) {
      return '-';
    }
    if (typeof ms !== 'number' || isNaN(ms) || ms < 1000) {
      return 'Siap';
    }
    sec = Math.floor(ms / 1000);
    h = Math.floor(sec / 3600);
    m = Math.floor((sec % 3600) / 60);
    if (h >= 24) {
      return Math.floor(h / 24) + 'h ' + pad2_(h % 24) + 'j';
    }
    return h > 0 ? h + 'j ' + pad2_(m) + 'm' : m + 'm ' + pad2_(sec % 60) + 'd';
  }

  /**
   * @param {string} iso Waktu ISO-8601 UTC.
   * @param {string=} tz Zona waktu IANA; bawaan Asia/Jakarta.
   * @return {string} Jam bentuk 13.10, atau "-" bila waktu tidak sah.
   */
  function formatClock(iso, tz) {
    var ms = parseIso(iso);
    if (isNaN(ms)) {
      return '-';
    }
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: tz || 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).format(new Date(ms)).replace(':', '.');
  }

  /**
   * Aturan sama persis dengan canonicalEmail_ di backend (deteksi duplikat).
   * @param {string} email Alamat surel.
   * @return {string} Bentuk kanonik.
   */
  function canonicalEmail(email) {
    var e = String(email === null || email === undefined ? '' : email).trim().toLowerCase();
    var at = e.lastIndexOf('@'), local, domain;
    if (at < 1) {
      return e;
    }
    local = e.slice(0, at);
    domain = e.slice(at + 1);
    if (domain === 'googlemail.com') {
      domain = 'gmail.com';
    }
    if (domain === 'gmail.com') {
      local = local.split('+')[0].replace(/\./g, '');
    }
    return local + '@' + domain;
  }

  /**
   * @param {string} email Alamat surel.
   * @return {string} Gmail, Yahoo, Tuta, Proton, atau Lainnya (sama dengan backend).
   */
  function providerOf(email) {
    var s = String(email), domain = s.slice(s.lastIndexOf('@') + 1).toLowerCase();
    if (domain === 'gmail.com' || domain === 'googlemail.com') {
      return 'Gmail';
    }
    if (domain.indexOf('yahoo.') === 0) {
      return 'Yahoo';
    }
    if (domain === 'tutamail.com' || domain === 'tuta.com' || domain === 'tuta.io') {
      return 'Tuta';
    }
    if (domain === 'protonmail.com' || domain === 'proton.me' || domain === 'pm.me') {
      return 'Proton';
    }
    return 'Lainnya';
  }

  /**
   * @param {string} email Alamat surel.
   * @return {string} Alamat tersamar untuk layar, mis. c***@gmail.com; "***" bila tidak sah.
   */
  function maskEmail(email) {
    var s = String(email === null || email === undefined ? '' : email).trim();
    var at = s.lastIndexOf('@');
    if (at < 1 || at === s.length - 1) {
      return '***';
    }
    return s.charAt(0) + '***' + s.slice(at);
  }

  /**
   * @param {Array<Object>} akunList Semua akun.
   * @param {number} nowMs Waktu sekarang.
   * @return {Array<Object>} Salinan terurut: paling cepat siap lebih dulu; seri menurut id.
   */
  function rankByReady(akunList, nowMs) {
    return akunList.slice().sort(function (a, b) {
      var d = remainingMs(a, nowMs) - remainingMs(b, nowMs);
      if (d !== 0 && !isNaN(d)) {
        return d;
      }
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    });
  }

  /**
   * Skor = menit hingga siap dikurangi 30 bila akun pernah memegang aplikasi itu; makin kecil makin baik.
   * Akun TERBLOKIR, NONAKTIF, tanpa jam, atau AKTIF pada aplikasi lain tidak direkomendasikan.
   * @param {Array<Object>} akunList Semua akun.
   * @param {Array<Object>} sesiList Riwayat sesi (akunId, appId).
   * @param {string} appId Aplikasi tujuan.
   * @param {number} nowMs Waktu sekarang.
   * @return {Array<Object>} Daftar {id, etaMenit, afinitas, skor} terurut.
   */
  function recommend(akunList, sesiList, appId, nowMs) {
    var held = {}, out = [];
    sesiList.forEach(function (s) {
      if (s.appId === appId) {
        held[s.akunId] = true;
      }
    });
    akunList.forEach(function (a) {
      var st = effectiveStatus(a, nowMs), rem = remainingMs(a, nowMs), eta, aff = held[a.id] === true;
      if (st === 'AKTIF' && a.appId === appId) {
        rem = 0;
      } else if (st === 'AKTIF' || !isFinite(rem)) {
        return;
      }
      eta = Math.ceil(rem / 60000);
      out.push({id: a.id, etaMenit: eta, afinitas: aff, skor: eta - (aff ? AFFINITY_MIN : 0)});
    });
    return out.sort(function (x, y) {
      return (x.skor - y.skor) || (x.etaMenit - y.etaMenit) || (x.id < y.id ? -1 : (x.id > y.id ? 1 : 0));
    });
  }

  /**
   * @param {Object} info {appNama, dariAkun, keAkun, tahapSelesai, berkas:[{nama,bayt,sha8}], sisa, langkah}.
   * @return {string} Prompt serah-terima; tanpa alamat surel.
   */
  function buildHandoffPrompt(info) {
    var lines = ['Lanjutkan pekerjaan ' + info.appNama + '.'], files = info.berkas || [];
    lines.push('Dari akun ' + info.dariAkun + ' ke akun ' + info.keAkun + '.');
    lines.push('Tahap terakhir yang selesai: ' + (info.tahapSelesai || '-'));
    lines.push('Berkas serah:');
    files.forEach(function (b) {
      lines.push('- ' + b.nama + ', ' + b.bayt + ' bayt, SHA-256 awal ' + b.sha8);
    });
    if (files.length === 0) {
      lines.push('- (tidak ada)');
    }
    lines.push('Sisa pekerjaan: ' + (info.sisa || '-'));
    lines.push('Langkah berikutnya: ' + (info.langkah || '-'));
    lines.push('Lampirkan HANDOFF terbaru dan catatan akun, lalu ketik: Lanjutkan');
    return lines.join('\n');
  }

  /**
   * @param {string} title Judul acara.
   * @param {string} readyIso Jam pulih ISO-8601 UTC.
   * @param {number=} minutes Durasi acara; bawaan 15.
   * @return {string} URL templat Google Calendar, atau "" bila waktu tidak sah.
   */
  function calendarUrl(title, readyIso, minutes) {
    var s = parseIso(readyIso);
    if (isNaN(s)) {
      return '';
    }
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) +
      '&dates=' + stamp_(s) + '/' + stamp_(s + (minutes || 15) * 60000);
  }

  /**
   * Jam WIB yang diketik pengguna menjadi waktu UTC berikutnya (hari ini bila belum lewat, selain itu besok).
   * @param {string} text Jam bentuk 13.20, 13:20, atau 1320.
   * @param {number} nowMs Waktu sekarang.
   * @return {string} ISO-8601 UTC, atau "" bila format tidak sah.
   */
  function nextWibIso(text, nowMs) {
    var m = /^(\d{1,2})[.:]?(\d{2})$/.exec(String(text).trim()), h, mi, d, ms;
    if (!m) {
      return '';
    }
    h = +m[1];
    mi = +m[2];
    if (h > 23 || mi > 59) {
      return '';
    }
    d = new Date(nowMs + 7 * 3600000);
    ms = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, mi) - 7 * 3600000;
    return new Date(ms <= nowMs ? ms + 86400000 : ms).toISOString();
  }

  /**
   * Token API: SHA-256 dari "tydl:v1:" + kata sandi terpangkas (kontrak backend).
   * @param {string} password Kata sandi.
   * @return {Promise<string>} Heksadesimal 64 karakter.
   */
  function tokenFor(password) {
    var g = typeof globalThis !== 'undefined' ? globalThis : root;
    var text = String(password === null || password === undefined ? '' : password).trim();
    return g.crypto.subtle.digest('SHA-256', new TextEncoder().encode('tydl:v1:' + text)).then(hex_);
  }

  var api = {
    parseIso: parseIso, effectiveStatus: effectiveStatus, remainingMs: remainingMs,
    formatCountdown: formatCountdown, formatClock: formatClock, canonicalEmail: canonicalEmail,
    providerOf: providerOf, maskEmail: maskEmail, rankByReady: rankByReady, recommend: recommend,
    buildHandoffPrompt: buildHandoffPrompt, calendarUrl: calendarUrl, tokenFor: tokenFor,
    nextWibIso: nextWibIso
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TYDL = api;
  }
})(typeof self !== 'undefined' ? self : this);
