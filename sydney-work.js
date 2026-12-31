/* Sydney map, the thinking part (runs beside the page, so the map never waits): finds addresses and works out the way between stops.
   Everything comes from the files kept on this device. No address leaves it. */
'use strict';
var CLS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified', 'service', 'unknown'], REAL = [0.9, 0.6, 0.58, 0.58, 0.58, 0.55, 0.8, 0.55, 0.8, 0.8];      // part of the limit really driven, lights and all
var A = null, R = null;
function reader(b) { var i = 0; return { at: function (n) { if (n !== undefined) i = n; return i; }, end: function () { return i >= b.length; }, b: function () { return b[i++]; }, v: function () { var r = 0, m = 1, c; do { c = b[i++]; r += (c & 127) * m; m *= 128; } while (c > 127); return r; }, z: function () { var n = this.v(); return n % 2 ? -(n + 1) / 2 : n / 2; }, t: function () { var n = this.v(), s = ''; for (; n > 0; n--) s += String.fromCharCode(b[i++]); return s; } }; }

/* ---------- addresses ---------- */
var WORD = { STREET: 'ST', ROAD: 'RD', AVENUE: 'AV', AVE: 'AV', HIGHWAY: 'HWY', PARADE: 'PDE', LANE: 'LN', LA: 'LN', DRIVE: 'DR', DRV: 'DR', PLACE: 'PL', COURT: 'CT', CRESCENT: 'CR', CRES: 'CR', CRS: 'CR', BOULEVARD: 'BVD', BOULEVARDE: 'BVD', BLVD: 'BVD', BLVDE: 'BVD', TERRACE: 'TCE', TER: 'TCE', CIRCUIT: 'CCT', CIRCLE: 'CIR', SQUARE: 'SQ', CLOSE: 'CL', GROVE: 'GR', GRV: 'GR', ESPLANADE: 'ESP', FREEWAY: 'FWY', MOTORWAY: 'MWY', PARKWAY: 'PWY', PKWY: 'PWY', ARCADE: 'ARC', ALLEY: 'ALY', WALK: 'WK', PROMENADE: 'PROM', MOUNT: 'MT', SAINT: 'ST', NORTH: 'N', SOUTH: 'S', EAST: 'E', WEST: 'W', FORT: 'FT', AND: '&' };
var TYPE = {}; 'ST RD AV HWY PDE LN DR PL CT CR BVD TCE CCT CIR SQ CL GR ESP FWY MWY PWY ARC ALY WK PROM WAY MALL ROW MEWS QUAY WHARF LOOP LINK RISE VIEW GARDENS'.split(' ').forEach(function (t) { TYPE[t] = 1; });
var TYPO = { STEET: 'ST', STRET: 'ST', SREET: 'ST', ROD: 'RD', ST0: 'ST', AVENU: 'AV', AVENEU: 'AV', HIGHWY: 'HWY', PARADAE: 'PDE' };
function words(s) { return String(s || '').toUpperCase().replace(/['’`.]/g, '').replace(/&/g, ' & ').replace(/[^A-Z0-9&\/\-]+/g, ' ').trim().split(' ').filter(Boolean).map(function (w) { return WORD[w] || TYPO[w] || w; }); }
function loadAddresses(b) {
  var r = reader(b), n = r.v(), subs = [], byName = {}, i;
  for (i = 0; i < n; i++) subs.push({ n: r.t(), p: r.v(), y: 0, x: 0, c: 0, l: [] });
  var S = [], name = {}, m = r.v();
  for (i = 0; i < m; i++) {
    var t = r.t(), s = r.v(), len = r.v(), at = r.at(), k = words(t.replace(/-/g, ' ')).join(' '); r.at(at + len);
    var o = { t: t, k: k, s: s, at: at }; S.push(o); (name[k] = name[k] || []).push(o); subs[s].l.push(o);
  }
  A = { b: b, subs: subs, streets: S, name: name, near: {} };
  S.forEach(function (o) { var q = reader(b); q.at(o.at); var c = q.v(), f = q.v() % 8; if (f & 1) q.b(); if (f & 2) q.v(); if (f & 4) q.b(); var y = q.z(), x = q.z(), u = subs[o.s]; o.y = y; o.x = x; u.y += y; u.x += x; u.c++; });
  subs.forEach(function (u) { if (u.c) { u.y /= u.c; u.x /= u.c; } u.k = words(u.n).join(' '); (byName[u.k] = byName[u.k] || []).push(u); }); A.sub = byName;
}
function numbers(o) {
  if (o.nums) return o.nums; var r = reader(A.b), l = [], n = 0, y = 0, x = 0; r.at(o.at);
  for (var c = r.v(); c > 0; c--) { var h = r.v(), f = h % 8, e = { a: '', to: 0 }; n += (h - f) / 8; e.n = n; if (f & 1) e.a = String.fromCharCode(r.b()); if (f & 2) e.to = n + r.v(); if (f & 4) r.b(); y += r.z(); x += r.z(); e.y = y; e.x = x; l.push(e); }
  return o.nums = l;
}
function far(a, b) { var dy = (a.y - b.y) * 1.112, dx = (a.x - b.x) * 0.923; return Math.sqrt(dy * dy + dx * dx); }      // metres
function like(a, b, max) {            // letters that differ
  if (Math.abs(a.length - b.length) > max) return 99; var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
  for (i = 1; i <= a.length; i++) { var d = p[0], low = p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; if (p[j] < low) low = p[j]; } if (low > max) return 99; }
  return p[b.length];
}
var ALSO = { CBD: 'SYDNEY', 'SYDNEY CBD': 'SYDNEY', 'KINGS CROSS': 'POTTS POINT', 'BROADWAY': 'ULTIMO', 'WORLD SQUARE': 'SYDNEY', 'CHINATOWN': 'HAYMARKET', 'DARLING HARBOUR': 'SYDNEY', 'WYNYARD': 'SYDNEY', 'THE ROCKS': 'THE ROCKS' };
function suburbOf(w) {                // the suburb(s) these words end with: { l: suburbs, n: words used }
  for (var n = Math.min(4, w.length); n > 0; n--) { var k = w.slice(-n).join(' '), l = A.sub[k] || A.sub[ALSO[k] && words(ALSO[k]).join(' ')]; if (l) return { l: l, n: n }; }
  return null;
}
/* text, suburb -> { y, x (degrees), how: 'ok' | 'near' (that number isn't listed) | 'street' | 'suburb', found, note } or null */
function find(text, suburb) {
  var pin = String(text || '').match(/^\s*(-3\d\.\d+)\s*,\s*(1[45]\d\.\d+)\s*$/); if (pin) return { y: +pin[1], x: +pin[2], how: 'ok', found: 'the spot given' };
  var clean = function (s) { return words(String(s || '').replace(/\baustralia\b/gi, ' ').replace(/\bn\.?s\.?w\.?\b/gi, ' ').replace(/\bnew south wales\b/gi, ' ')); }, w = clean(text), sw = clean(suburb), pc = 0;
  [w, sw].forEach(function (l) { var e = l[l.length - 1]; if (/^2\d{3}$/.test(e) && l.length > (l === sw ? 0 : 2)) { pc = pc || +e; l.pop(); } });
  var sub = sw.length ? suburbOf(sw) : null, own = w.length > 2 ? suburbOf(w) : null, S = sub ? sub.l : null;
  if (!sub && sw.length) { var g = null, sk = sw.join(' '); if (sk.length > 4) A.subs.forEach(function (u) { var d = like(sk, u.k, 2); if (d < 3 && (!g || d < g.d)) g = { d: d, u: u }; }); if (g) S = [g.u]; }
  if (own && !TYPE[w[w.length - 1]] && (!S || own.l.some(function (u) { return S.indexOf(u) !== -1; }))) { S = S || own.l; w = w.slice(0, -own.n); }
  else if (own && !TYPE[w[w.length - 1]] && w.slice(0, -own.n).some(function (t) { return TYPE[t]; })) { S = S.concat(own.l); w = w.slice(0, -own.n); }      // two suburbs given: either may be right
  if (S && pc) { var both = S.filter(function (u) { return u.p === pc; }); S = both.length ? both : S.concat(A.subs.filter(function (u) { return u.p === pc; })); } if (!S && pc) S = A.subs.filter(function (u) { return u.p === pc; });
  var home = S && S.length ? S : null, gap = function (o) { return !home ? 0 : home.indexOf(A.subs[o.s]) !== -1 ? 0 : Math.min.apply(null, home.map(function (u) { return u.c ? far(u, o) : 1e9; })); };
  w = w.join(' ').replace(/(\d) ?- ?(\d)/g, '$1-$2').replace(/(\d[A-Z]?) ?\/ ?(?=\d)/g, '$1/ ').split(' ').filter(function (t) { return t && t !== '-'; });
  var best = null, take = function (c) { if (c && (!best || c.score > best.score)) best = c; };
  for (var i = 0; i < w.length; i++) for (var n = Math.min(6, w.length - i); n > 0; n--) {
    var part = w.slice(i, i + n); if (/^\d/.test(part[0]) && part.length === 1) continue; if (part.length === 1 && TYPE[part[0]]) continue;
    var k = part.join(' '), typed = TYPE[part[part.length - 1]] || (n > 2 && TYPE[part[part.length - 2]]), l = A.name[k], off = 0;
    var no = i ? w[i - 1].match(/^(\d+)([A-Z]?)(?:-(\d+)[A-Z]?)?$/) : null; if (!no && i > 1 && w[i - 1].length === 1) no = (w[i - 2] + w[i - 1]).match(/^(\d+)([A-Z])$/);
    if (!l && !(typed || no)) continue;
    if (!l && home) {                 // a spelling slip, or no "St": only in or around the suburb given
      l = []; var slip = k.length > 11 ? 2 : k.length > 5 ? 1 : 0, stem = typed ? null : k + ' ', bare = typed && part.length > 1 ? part.slice(0, -1).join(' ') : null, d0 = 9;
      around(home).forEach(function (o) {
        var d = stem && o.k.indexOf(stem) === 0 && TYPE[o.k.slice(stem.length)] ? 1 : slip && typed ? like(k, o.k, slip) : 99; if (d > slip && d !== 1 && bare && bare.length > 3 && o.k.indexOf(bare + ' ') === 0 && TYPE[o.k.slice(bare.length + 1)]) d = 2;      // Road for Street
        if (d < 3) { if (d < d0) { d0 = d; l = []; } if (d === d0) l.push(o); } }); off = d0;
      if (!l.length) continue;
    }
    if (!l) continue;
    l.forEach(function (o) {
      var m = gap(o); if (home && m > 6000) return; if (!home && l.length > 1 && !no) return;
      var s = 100 + n * 6 - off * 12 - m / 150 + (typed ? 10 : 0), hit = null;
      if (no) hit = number(o, +no[1], no[2], +(no[3] || 0)); s += hit ? (hit.q === 'ok' ? 60 : hit.gap < 12 ? 30 : 5) : 0;
      take({ score: s, o: o, hit: hit, no: no, m: m, off: off, ties: !home && l.length > 1 });
    });
  }
  var corner = String(text || '').match(/^(?:.*\b(?:cnr|corner|cor)\b\.?(?: of)? )?([a-z' ]+?)\s*(?:&|\band\b|\/)\s*([a-z' ]+?)(?:,.*)?$/i), cr = corner && home && !(best && best.hit) ? cross(home, words(corner[1]).join(' '), words(corner[2]).join(' ')) : null;
  if (cr) return { y: cr.y / 1e5, x: cr.x / 1e5, how: 'ok', found: 'corner of ' + nice(cr.a.t) + ' and ' + nice(cr.b.t) + ', ' + nice(A.subs[cr.a.s].n), note: '' };
  function nice(t) { return t.toLowerCase().replace(/(^|[\s\-\/])[a-z]/g, function (c) { return c.toUpperCase(); }); }
  if (best && !(best.ties && best.hit && l_count(best) > 1)) {
    var u = A.subs[best.o.s], away = home && home.indexOf(u) === -1, name = nice(best.o.t) + ', ' + nice(u.n), h = best.hit, note = away ? 'found in ' + nice(u.n) : best.off ? 'spelled ' + nice(best.o.t) : '';
    if (h) return { y: h.y / 1e5, x: h.x / 1e5, how: (best.m > 2500 && !best.ties) || (h.q !== 'ok' && h.gap > 25) ? 'check' : h.q === 'ok' ? 'ok' : 'near', found: (h.q === 'ok' ? h.t + ' ' : 'near number ' + h.t + ' ') + name, note: note };
    var all = numbers(best.o), mid = all[Math.floor(all.length / 2)]; return { y: mid.y / 1e5, x: mid.x / 1e5, how: 'street', found: name, note: note };
  }
  if (home) { var c = home[0]; if (c.c) return { y: c.y / 1e5, x: c.x / 1e5, how: 'suburb', found: nice(c.n), note: '' }; }
  return null;
}
/* A corner: where the two streets' numbers come closest */
function cross(home, a, b) {
  var l = around(home), pick = function (k) { return l.filter(function (o) { return o.k === k || (o.k.indexOf(k + ' ') === 0 && TYPE[o.k.slice(k.length + 1)]); }); }, P = pick(a), Q = pick(b), best = null;
  P.forEach(function (o) { Q.forEach(function (p) { if (o === p) return; numbers(o).forEach(function (u) { numbers(p).forEach(function (v) { var d = far(u, v); if (d < 90 && (!best || d < best.d)) best = { d: d, y: (u.y + v.y) / 2, x: (u.x + v.x) / 2, a: o, b: p }; }); }); }); });
  return best;
}
function l_count(b) { var n = 0; (A.name[b.o.k] || []).forEach(function (o) { var h = number(o, +b.no[1], b.no[2], +(b.no[3] || 0)); if (h && h.q === 'ok' && far(o, b.o) > 1500) n++; }); return n + 1; }
function around(home) { var key = home.map(function (u) { return u.n + u.p; }).join('|'); if (A.near[key]) return A.near[key]; var l = []; A.subs.forEach(function (u) { if (home.some(function (h) { return h === u || (u.c && h.c && far(h, u) < 4000); })) l = l.concat(u.l); }); return A.near[key] = l; }
/* The number on this street: itself, the range it's in, or the closest one on the same side */
function number(o, n, letter, to) {
  var l = numbers(o), exact = null, inside = null, close = null, say = function (e) { return e.n + e.a + (e.to ? '-' + e.to : ''); };
  l.forEach(function (e) {
    if (e.n === n && e.a === letter && !(to && e.to && e.to !== to)) { if (!exact || (to && e.to === to) || (!to && !e.to)) exact = e; }
    else if (!inside && ((e.to && n >= e.n && n <= e.to && (n - e.n) % 2 === 0) || (to && e.n >= n && e.n <= to && (e.n - n) % 2 === 0) || (e.n === n))) inside = e;
    if (!e.n) return; var d = Math.abs(e.n - n) + ((e.n - n) % 2 ? 6 : 0); if (!close || d < close.d) close = { d: d, e: e };
  });
  var e = exact || inside; if (e) return { q: 'ok', y: e.y, x: e.x, t: say(e) };
  return close && close.e.n ? { q: 'near', gap: close.d, y: close.e.y, x: close.e.x, t: say(close.e) } : null;
}

/* Street numbers inside a view, for when the map is close: [[lat, lng, text], ...] */
function inView(y0, x0, y1, x1) {
  y0 *= 1e5; x0 *= 1e5; y1 *= 1e5; x1 *= 1e5; var out = [], mid = { y: (y0 + y1) / 2, x: (x0 + x1) / 2 };
  A.subs.forEach(function (u) { if (!u.c || far(u, mid) > 9000) return; u.l.forEach(function (o) {
    if (!o.box) { var b = o.box = [1e9, 1e9, -1e9, -1e9]; numbers(o).forEach(function (e) { b[0] = Math.min(b[0], e.y); b[1] = Math.min(b[1], e.x); b[2] = Math.max(b[2], e.y); b[3] = Math.max(b[3], e.x); }); o.nums = null; }
    if (o.box[2] < y0 || o.box[0] > y1 || o.box[3] < x0 || o.box[1] > x1) return;
    numbers(o).forEach(function (e) { if (e.n && e.y > y0 && e.y < y1 && e.x > x0 && e.x < x1) out.push([e.y / 1e5, e.x / 1e5, e.n + e.a + (e.to ? '-' + e.to : '')]); });
  }); });
  return out.slice(0, 3000);
}

/* ---------- roads ---------- */
function loadRoads(b) {
  var r = reader(b), n = r.v(), Y = new Int32Array(n), X = new Int32Array(n), y = 0, x = 0, i, j;
  for (i = 0; i < n; i++) { Y[i] = y += r.z(); X[i] = x += r.z(); }
  var m = r.v(), F = new Int32Array(m), T = new Int32Array(m), S = new Float32Array(m * 2), ok = new Uint8Array(m), M = new Int32Array(m), G = new Int32Array(m), K = new Uint8Array(m), toll = new Uint8Array(m), a = 0;
  for (i = 0; i < m; i++) {
    a += r.v(); F[i] = a; T[i] = a + r.z(); M[i] = r.v(); var s = r.b(), c = r.b(); K[i] = c & 15; ok[i] = s >> 6; toll[i] = (s & 32 ? 1 : 0) | (c & 16 ? 2 : 0); S[i] = M[i] / ((s & 31) * 5 / 3.6 * REAL[c & 15]); G[i] = r.at(); for (j = r.v(); j > 0; j--) { r.v(); r.v(); }
  }
  // the directed pieces that leave each node: piece * 2, + 1 when driven backwards
  var at = new Int32Array(n + 2), out; for (i = 0; i < m; i++) { if (ok[i] & 1) at[F[i] + 1]++; if (ok[i] & 2) at[T[i] + 1]++; } for (i = 0; i <= n; i++) at[i + 1] += at[i];
  out = new Int32Array(at[n]); var put = at.slice(); for (i = 0; i < m; i++) { if (ok[i] & 1) out[put[F[i]]++] = i * 2; if (ok[i] & 2) out[put[T[i]]++] = i * 2 + 1; }
  var no = new Set(), p = 0; for (i = r.v(); i > 0; i--) { p += r.v(); no.add(p * 2097152 + (p + r.z())); }
  // pieces by square of about 500 m, to find the road at an address
  var box = new Map(), key = function (y, x) { return Math.floor(y / 500) * 100000 + Math.floor(x / 500); }, add = function (y, x, e) { var k = key(y, x), l = box.get(k); if (!l) box.set(k, l = []); if (l[l.length - 1] !== e) l.push(e); };
  R = { b: b, Y: Y, X: X, F: F, T: T, S: S, M: M, G: G, K: K, ok: ok, toll: toll, at: at, out: out, no: no, box: box, key: key, d: new Float32Array(m * 2), from: new Int32Array(m * 2), seen: new Uint32Array(m * 2), shut: new Uint32Array(m * 2), run: 0 };
  // only roads that can be reached from everywhere and left again: from the busiest-looking start, once along the roads and once against them
  var reach = function (back) { var s = new Uint8Array(n), q = [hub], c = 1; s[hub] = 1; while (q.length) { var u = q.pop(), l = back ? into[u] : null, a = back ? 0 : at[u], z = back ? (l ? l.length : 0) : at[u + 1]; for (; a < z; a++) { var d = back ? l[a] : out[a], v = back ? (d & 1 ? T[d >> 1] : F[d >> 1]) : (d & 1 ? F[d >> 1] : T[d >> 1]); if (!s[v]) { s[v] = 1; c++; q.push(v); } } } return { s: s, c: c }; };
  var into = new Array(n); for (i = 0; i < m; i++) { if (ok[i] & 1) (into[T[i]] = into[T[i]] || []).push(i * 2); if (ok[i] & 2) (into[F[i]] = into[F[i]] || []).push(i * 2 + 1); }
  var hub = 0, go, come; for (i = 0; i < m; i++) if (K[i] === 2 && at[F[i] + 1] - at[F[i]] > 2) { hub = F[i]; go = reach(false); if (go.c > n / 2) { come = reach(true); if (come.c > n / 2) break; } }
  for (i = 0; i < m; i++) { if (K[i] === 0 || !go.s[F[i]] || !come.s[F[i]] || !go.s[T[i]] || !come.s[T[i]]) continue; var l = shape(i); for (j = 0; j < l.length; j += 2) { add(l[j], l[j + 1], i); if (j) { var q = Math.floor(Math.max(Math.abs(l[j] - l[j - 2]), Math.abs(l[j + 1] - l[j - 1])) / 400); for (var u = 1; u <= q; u++) add(l[j - 2] + (l[j] - l[j - 2]) * u / (q + 1), l[j - 1] + (l[j + 1] - l[j - 1]) * u / (q + 1), i); } } }
}
function shape(e) { var r = reader(R.b), l = [R.Y[R.F[e]], R.X[R.F[e]]], y = l[0], x = l[1]; r.at(R.G[e]); for (var c = r.v(); c > 0; c--) { y += r.z(); x += r.z(); l.push(y, x); } l.push(R.Y[R.T[e]], R.X[R.T[e]]); return l; }
/* The road at a place: { e, t: how far along (0-1), y, x } */
function snap(p) {
  var y = p[0] * 1e5, x = p[1] * 1e5, best = null;
  for (var ring = 1; ring < 8 && !best; ring += 2) for (var i = -ring; i <= ring; i++) for (var j = -ring; j <= ring; j++) (R.box.get(R.key(y + i * 500, x + j * 500)) || []).forEach(function (e) {
    var l = shape(e), len = 0, at = 0, d = 1e18, py, px; 
    for (var k = 2; k < l.length; k += 2) {
      var ay = l[k - 2], ax = l[k - 1], dy = (l[k] - ay) * 1.2, dx = l[k + 1] - ax, s = dy * dy + dx * dx, u = s ? Math.max(0, Math.min(1, ((y - ay) * 1.2 * dy + (x - ax) * dx) / s)) : 0, ey = (y - ay) * 1.2 - dy * u, ex = x - ax - dx * u, q = ey * ey + ex * ex, L = Math.sqrt(s);
      if (q < d) { d = q; at = len + L * u; py = ay + (l[k] - ay) * u; px = ax + dx * u; } len += L;
    }
    d = Math.sqrt(d) + (R.K[e] >= 8 ? 25 : 0);      // a street before a driveway
    if (!best || d < best.d) best = { d: d, e: e, t: len ? at / len : 0, y: py, x: px };
  });
  return best;
}
function turnCost(a, b) {             // seconds lost in a turn, more to the right than to the left
  var l = shape(a >> 1), k = shape(b >> 1), n = l.length, i = a & 1 ? [2, 3, 0, 1] : [n - 4, n - 3, n - 2, n - 1], m = k.length, j = b & 1 ? [m - 2, m - 1, m - 4, m - 3] : [0, 1, 2, 3];
  var y1 = (l[i[2]] - l[i[0]]) * 1.2, x1 = l[i[3]] - l[i[1]], y2 = (k[j[2]] - k[j[0]]) * 1.2, x2 = k[j[3]] - k[j[1]], g = Math.atan2(x1 * y2 - y1 * x2, x1 * x2 + y1 * y2); return g < -0.8 ? 10 : g > 0.8 ? 5 : 0;      // g < 0: to the right
}
/* The quickest way between two places on the roads: { s: seconds, m: metres, line: [[lat, lng], ...] } or null */
function way(p, q, noToll) {
  var a = snap(p), b = snap(q); if (!a || !b) return null; var run = ++R.run, H = [], HP = [], goal = -1, best = 1e18, X = R.X, Y = R.Y;
  var sec = function (d) { return R.S[d >> 1] + (noToll && R.toll[d >> 1] & (d & 1 ? 2 : 1) ? 900 : 0); }, est = function (d) { var n = d & 1 ? R.F[d >> 1] : R.T[d >> 1], y = (Y[n] - b.y) * 1.112, x = (X[n] - b.x) * 0.923; return Math.sqrt(y * y + x * x) / 25; };
  var push = function (d, f) { var i = H.length; H.push(d); HP.push(f); while (i) { var u = (i - 1) >> 1; if (HP[u] <= f) break; H[i] = H[u]; HP[i] = HP[u]; i = u; } H[i] = d; HP[i] = f; };
  var pop = function () { var r = H[0], d = H.pop(), f = HP.pop(), n = H.length, i = 0; if (n) { for (;;) { var c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && HP[c + 1] < HP[c]) c++; if (HP[c] >= f) break; H[i] = H[c]; HP[i] = HP[c]; i = c; } H[i] = d; HP[i] = f; } return r; };
  var into = function (d) { return d & 1 ? 1 - b.t : b.t; }, open = function (d, c, f) { if (R.seen[d] === run && R.d[d] <= c) return; R.seen[d] = run; R.d[d] = c; R.from[d] = f; push(d, c + est(d)); };
  // R.d[d] = seconds to the end of directed piece d
  [0, 1].forEach(function (k) { if (R.ok[a.e] & (k ? 2 : 1)) { var d = a.e * 2 + k, t = k ? 1 - a.t : a.t; if (a.e === b.e && into(d) >= t) { var c = R.S[a.e] * (into(d) - t); if (c < best) { best = c; goal = -2 - d; } } open(d, R.S[a.e] * (1 - t), -1); } });
  while (H.length) {
    if (HP[0] >= best) break; var d = pop(); if (R.shut[d] === run) continue; R.shut[d] = run; var n = d & 1 ? R.F[d >> 1] : R.T[d >> 1], c = R.d[d], one = R.at[n + 1] - R.at[n] < 3;
    for (var i = R.at[n]; i < R.at[n + 1]; i++) {
      var o = R.out[i]; if (o === (d ^ 1) || R.shut[o] === run || R.no.has(d * 2097152 + o)) continue; var t = c + (one ? 0 : turnCost(d, o));
      if (o >> 1 === b.e) { var z = t + R.S[b.e] * into(o); if (z < best) { best = z; goal = o; R.last = d; } }
      open(o, t + sec(o), d);
    }
  }
  if (goal === -1) return null;
  var pts = [], len = 0, piece = function (d, f, t) { var l = shape(d >> 1), k = []; for (var i = 0; i < l.length; i += 2) k.push([l[i], l[i + 1]]); if (d & 1) k.reverse(); len += R.M[d >> 1] * (t - f); return f > 0 || t < 1 ? cut(k, f, t) : k; };
  if (goal < -1) { var g = -2 - goal; pts = piece(g, g & 1 ? 1 - a.t : a.t, into(g)); }
  else { var chain = [], e = R.last; while (e !== -1) { chain.push(e); e = R.from[e]; } chain.reverse(); chain.forEach(function (d, i) { pts = pts.concat(piece(d, i ? 0 : d & 1 ? 1 - a.t : a.t, 1)); }); pts = pts.concat(piece(goal, 0, into(goal))); }
  return { s: best, m: len, line: pts.filter(function (v, i) { return !i || v[0] !== pts[i - 1][0] || v[1] !== pts[i - 1][1]; }).map(function (v) { return [v[0] / 1e5, v[1] / 1e5]; }) };
}
function cut(l, f, t) {
  var len = [0], i; for (i = 1; i < l.length; i++) len.push(len[i - 1] + Math.sqrt(Math.pow((l[i][0] - l[i - 1][0]) * 1.2, 2) + Math.pow(l[i][1] - l[i - 1][1], 2))); var L = len[len.length - 1], a = f * L, b = t * L, out = [], at = function (s) { for (var i = 1; i < l.length - 1 && len[i] < s; i++); var g = len[i] - len[i - 1], u = g ? (s - len[i - 1]) / g : 0; return [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * u, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * u]; };
  if (l.length < 2) return l; out.push(at(a)); for (i = 0; i < l.length; i++) if (len[i] > a && len[i] < b) out.push(l[i]); out.push(at(b)); return out;
}

/* ---------- questions from the page: { id, do, ... } ---------- */
if (typeof importScripts === 'function' && typeof self !== 'undefined') self.onmessage = function (e) {
  var q = e.data, say = function (r) { self.postMessage({ id: q.id, r: r }); };
  try {
    if (q.do === 'load') { if (q.addresses) loadAddresses(new Uint8Array(q.addresses)); if (q.roads) loadRoads(new Uint8Array(q.roads)); say(true); }
    else if (q.do === 'find') say(q.list.map(function (a) { var p = a[2] ? find(a[2], /,/.test(a[2]) ? '' : a[1]) : null; return p && (p.how === 'ok' || p.how === 'near') ? p : find(a[0], a[1]); }));
    else if (q.do === 'numbers') say(inView(q.b[0], q.b[1], q.b[2], q.b[3]));
    else if (q.do === 'way') say(way(q.a, q.b, q.noToll));
  } catch (x) { self.postMessage({ id: q.id, e: String(x && x.message || x) }); }
};
if (typeof module !== 'undefined') module.exports = { inView: inView, loadAddresses: loadAddresses, loadRoads: loadRoads, find: find, way: way, snap: snap, info: function () { return { A: A, R: R }; } };
