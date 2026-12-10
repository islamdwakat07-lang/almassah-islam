/* نواة قراءة ملفات أوتوكاد (DXF/DWG) — منسوخة من أداة أوتوكاد: تحليل الملف وتحويله لعناصر بإحداثيات حقيقية */

/* =============================== الألوان ACI =============================== */
const ACI_BASE = { 1: "#ff3b30", 2: "#ffee33", 3: "#32e04a", 4: "#33e6e6", 5: "#3b6bff", 6: "#ff40ff", 7: "#f2f2f2", 8: "#8a8a8a", 9: "#c8c8c8" };
function aci(i) {
  i = Math.abs(i | 0);
  if (ACI_BASE[i]) return ACI_BASE[i];
  if (i >= 250) { const g = Math.round(51 + (i - 250) * 40.8); return `rgb(${g},${g},${g})`; }
  if (i < 10) return "#f2f2f2";
  const h = Math.floor((i - 10) / 10) * 15, k = i % 10, v = [1, 1, .8, .8, .65, .65, .5, .5, .35, .35][k], s = k % 2 ? .5 : 1;
  const f = n => { const kk = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(kk, 4 - kk, 1)))); };
  return `rgb(${f(5)},${f(3)},${f(1)})`;
}

/* =============================== DXF → عناصر =============================== */
function parseDXF(txt) {
  const L = txt.split(/\r?\n/), P = [];
  for (let i = 0; i + 1 < L.length; i += 2) { const c = parseInt(L[i], 10); let v = L[i + 1].replace(/\s+$/, ""); if ((c === 8 || c === 2) && v.includes("\\U+")) v = uni(v); P.push([c, v]); }
  const layers = {}, blocks = {}, model = [];
  let sec = null, i = 0;
  const readEnt = () => { const e = { t: P[i][1], g: [] }; i++; while (i < P.length && P[i][0] !== 0) { e.g.push(P[i]); i++; } return e; };
  while (i < P.length) {
    const [c, v] = P[i];
    if (c === 0 && v === "SECTION") { sec = P[i + 1] && P[i + 1][1]; i += 2; continue; }
    if (c === 0 && v === "ENDSEC") { sec = null; i++; continue; }
    if (sec === "TABLES" && c === 0 && v === "LAYER") {
      const e = readEnt(); let n = "", col = 7; e.g.forEach(([k, x]) => { if (k === 2) n = x; if (k === 62) col = +x; });
      if (n) layers[n] = { c: Math.abs(col) || 7, on: col >= 0 }; continue;
    }
    if (sec === "BLOCKS" && c === 0 && v === "BLOCK") {
      const h = readEnt(); let name = "", bx = 0, by = 0; h.g.forEach(([k, x]) => { if (k === 2) name = x; if (k === 10) bx = +x; if (k === 20) by = +x; });
      const ents = [];
      while (i < P.length && !(P[i][0] === 0 && P[i][1] === "ENDBLK")) { if (P[i][0] === 0) ents.push(readEnt()); else i++; }
      if (i < P.length) readEnt();
      blocks[name] = { bx, by, ents: group(ents) }; continue;
    }
    if (sec === "ENTITIES" && c === 0) { model.push(readEnt()); continue; }
    i++;
  }
  return { layers, blocks, model: group(model) };
}
function group(list) {
  const out = []; let cur = null;
  for (const e of list) {
    if ((e.t === "VERTEX" || e.t === "ATTRIB") && cur) { cur.kids.push(e); continue; }
    if (e.t === "SEQEND") { cur = null; continue; }
    e.kids = []; out.push(e);
    cur = (e.t === "POLYLINE" || (e.t === "INSERT" && e.g.some(([k, v]) => k === 66 && +v === 1))) ? e : null;
  }
  return out;
}
const gv = (e, k, d) => { const p = e.g.find(x => x[0] === k); return p ? p[1] : d; };
const gn = (e, k, d = 0) => { const v = gv(e, k, null); return v == null ? d : +v; };
const uni = s => String(s).replace(/\\U\+([0-9A-Fa-f]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
const mtextPlain = s => uni(s).replace(/\\P/g, "\n").replace(/\\[ACcFfHhQTWp][^;]*;/g, "").replace(/\\[LlOoKkNn]/g, "").replace(/[{}]/g, "").replace(/\\S([^;]*);/g, "$1").replace(/%%[cC]/g, "Ø").replace(/%%[dD]/g, "°").replace(/%%[pP]/g, "±");

/* تحويل كتلة: p' = R·S·(p − base) + ins */
const T0 = { sx: 1, sy: 1, r: 0, bx: 0, by: 0, x: 0, y: 0 };
function tp(T, x, y) {
  const X = (x - T.bx) * T.sx, Y = (y - T.by) * T.sy, c = Math.cos(T.r), s = Math.sin(T.r);
  return [X * c - Y * s + T.x, X * s + Y * c + T.y];
}
function convert(D) {
  const out = [], seen = {};
  const layerOf = (e, pl) => { const l = gv(e, 8, "0"); return l === "0" && pl ? pl : l; };
  const colorOf = (e, pc) => { const c = gn(e, 62, 256); return c === 0 ? (pc == null ? 7 : pc) : c === 256 ? null : Math.abs(c); };
  function walk(list, X, pl, pc, depth) {
    const P = (x, y) => X ? X(x, y) : [x, y];
    const sc = X ? X.k : 1, rot = X ? X.rot : 0, mir = X ? X.mir : false;
    for (const e of list) {
      const ly = layerOf(e, pl), c = colorOf(e, pc), base = { ly, col: c };
      const ex = gn(e, 230, 1) < 0;  // OCS مقلوب
      const O = (x, y) => P(ex ? -x : x, y);
      try {
        switch (e.t) {
          case "LINE": out.push({ ...base, t: "L", p: [P(gn(e, 10), gn(e, 20)), P(gn(e, 11), gn(e, 21))], z: [gn(e, 30), gn(e, 31)] }); break;
          case "LWPOLYLINE": {
            const p = [], b = []; let cur = null;
            for (const [k, v] of e.g) { if (k === 10) { cur = [+v, 0]; p.push(cur); b.push(0); } else if (k === 20 && cur) cur[1] = +v; else if (k === 42 && cur) b[b.length - 1] = +v; }
            if (p.length < 2) break;
            const fl = (ex !== mir) ? -1 : 1;
            out.push({ ...base, t: "P", p: p.map(q => O(q[0], q[1])), b: b.map(x => x * fl), cl: !!(gn(e, 70) & 1), el: gn(e, 38) }); break;
          }
          case "POLYLINE": {
            const fl0 = gn(e, 70); if (fl0 & (16 | 64)) break;
            const vs = e.kids.filter(k => k.t === "VERTEX" && !(gn(k, 70) & 16));
            if (vs.length < 2) break;
            const fl = (ex !== mir) ? -1 : 1;
            out.push({ ...base, t: "P", p: vs.map(k => O(gn(k, 10), gn(k, 20))), b: vs.map(k => gn(k, 42) * fl), zz: vs.map(k => gn(k, 30)), cl: !!(fl0 & 1) }); break;
          }
          case "CIRCLE": out.push({ ...base, t: "C", c: O(gn(e, 10), gn(e, 20)), r: gn(e, 40) * sc }); break;
          case "ARC": {
            let a0 = gn(e, 50), a1 = gn(e, 51); if (ex) [a0, a1] = [180 - a1, 180 - a0];
            if (mir) [a0, a1] = [180 - a1, 180 - a0];
            out.push({ ...base, t: "A", c: O(gn(e, 10), gn(e, 20)), r: gn(e, 40) * sc, a0: a0 + rot, a1: a1 + rot }); break;
          }
          case "ELLIPSE": {
            const cx = gn(e, 10), cy = gn(e, 20), mx = gn(e, 11), my = gn(e, 21), ra = gn(e, 40, 1); let t0 = gn(e, 41, 0), t1 = gn(e, 42, 2 * Math.PI);
            if (t1 <= t0) t1 += 2 * Math.PI; const n = 64, p = [];
            for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n, ct = Math.cos(t), st = Math.sin(t); p.push(P(cx + mx * ct - my * ra * st, cy + my * ct + mx * ra * st)); }
            out.push({ ...base, t: "P", p, b: p.map(() => 0), cl: false }); break;
          }
          case "SPLINE": {
            const pick = (kx, ky) => { const p = []; let cur = null; for (const [k, v] of e.g) { if (k === kx) { cur = [+v, 0]; p.push(cur); } else if (k === ky && cur) cur[1] = +v; } return p; };
            let p = pick(11, 21); if (p.length < 2) p = pick(10, 20); if (p.length < 2) break;
            out.push({ ...base, t: "P", p: p.map(q => P(q[0], q[1])), b: p.map(() => 0), cl: !!(gn(e, 70) & 1) }); break;
          }
          case "POINT": out.push({ ...base, t: "PT", p: P(gn(e, 10), gn(e, 20)), z: gn(e, 30) }); break;
          case "TEXT": case "ATTDEF": {
            if (e.t === "ATTDEF") break;
            const al = gn(e, 72) || gn(e, 73), x = al ? gn(e, 11, gn(e, 10)) : gn(e, 10), y = al ? gn(e, 21, gn(e, 20)) : gn(e, 20);
            const s = uni(gv(e, 1, "")); if (!s.trim()) break;
            out.push({ ...base, t: "T", p: P(x, y), h: gn(e, 40, 1) * sc, s, r: gn(e, 50) + rot, al: gn(e, 72), z: gn(e, 30) }); break;
          }
          case "MTEXT": {
            let s = ""; e.g.forEach(([k, v]) => { if (k === 3) s += v; }); s += gv(e, 1, "");
            s = mtextPlain(s); if (!s.trim()) break;
            let r = gn(e, 50); const dx = gn(e, 11, 0), dy = gn(e, 21, 0); if (dx || dy) r = Math.atan2(dy, dx) * 180 / Math.PI;
            out.push({ ...base, t: "T", p: P(gn(e, 10), gn(e, 20)), h: gn(e, 40, 1) * sc, s, r: r + rot, mt: 1 }); break;
          }
          case "DIMENSION": case "INSERT": {
            const name = gv(e, 2, ""), B = blocks[name]; if (!B || depth > 5) { if (e.t === "INSERT") out.push({ ...base, t: "X", p: P(gn(e, 10), gn(e, 20)), z: gn(e, 30), n: name }); break; }
            let X2;
            if (e.t === "DIMENSION") X2 = X;
            else {
              const ix = gn(e, 10), iy = gn(e, 20), sx = gn(e, 41, 1), sy = gn(e, 42, 1), r = gn(e, 50) * Math.PI / 180;
              const loc = (x, y) => { const XX = (x - B.bx) * sx, YY = (y - B.by) * sy, c = Math.cos(r), s = Math.sin(r); return [XX * c - YY * s + ix, XX * s + YY * c + iy]; };
              X2 = (x, y) => { const q = loc(x, y); return X ? X(q[0], q[1]) : q; };
              X2.k = sc * Math.abs(sx); X2.rot = rot + gn(e, 50); X2.mir = mir !== (sx * sy < 0);
              out.push({ ...base, t: "X", p: P(ix, iy), z: gn(e, 30), n: name });
            }
            walk(B.ents, X2, ly, c == null ? (pc == null ? null : pc) : c, depth + 1);
            for (const a of e.kids) if (a.t === "ATTRIB") { const s = uni(gv(a, 1, "")); if (s.trim()) { const al = gn(a, 72) || gn(a, 74); out.push({ ...base, ly: layerOf(a, ly), col: colorOf(a, c), t: "T", p: P(al ? gn(a, 11, gn(a, 10)) : gn(a, 10), al ? gn(a, 21, gn(a, 20)) : gn(a, 20)), h: gn(a, 40, 1) * sc, s, r: gn(a, 50) + rot, al: gn(a, 72) }); } }
            break;
          }
          default: seen[e.t] = (seen[e.t] || 0) + 1;
        }
      } catch (err) {}
    }
  }
  const blocks = D.blocks;
  walk(D.model, null, null, null, 0);
  out.forEach(normP);
  return { ents: out, skipped: seen };
}

/* =============================== الهندسة =============================== */
/* بوليلاين آخر نقطة فيه = أول نقطة يعتبر مغلقاً (كثير من الرسومات تُغلق هكذا بدون علامة Closed) */
function normP(e) {
  if (!e || e.t !== "P" || e.cl || !e.p || e.p.length < 4) return e;
  const a = e.p[0], b = e.p[e.p.length - 1];
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3) { e.p = e.p.slice(0, -1); if (e.b) e.b = e.b.slice(0, e.p.length); if (e.zz) e.zz = e.zz.slice(0, e.p.length); e.cl = true; delete e._f; delete e._s; delete e._bb; }
  return e;
}
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function bulgeArc(a, b, bu) {           // مركز ونصف قطر وزوايا قوس الانحناء
  const th = 4 * Math.atan(bu), ch = dist(a, b), r = ch / (2 * Math.sin(Math.abs(th) / 2));
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, d = Math.sqrt(Math.max(0, r * r - ch * ch / 4));
  const ux = (b[0] - a[0]) / ch, uy = (b[1] - a[1]) / ch, sg = (bu > 0) === (Math.abs(th) < Math.PI) ? 1 : -1;
  const cx = mx - uy * d * sg, cy = my + ux * d * sg;
  return { cx, cy, r, a0: Math.atan2(a[1] - cy, a[0] - cx), a1: Math.atan2(b[1] - cy, b[0] - cx), ccw: bu > 0, th };
}
function segs(e) { // كل أضلاع البوليلاين [a, b, bulge]
  const n = e.p.length, out = [];
  for (let i = 0; i < n - 1 + (e.cl ? 1 : 0); i++) out.push([e.p[i], e.p[(i + 1) % n], (e.b && e.b[i]) || 0]);
  return out;
}
function flat(e) {          // تقريب العنصر بخطوط للالتقاط والقياس
  if (e._f) return e._f;
  let f = [];
  if (e.t === "L") f = [e.p];
  else if (e.t === "P") {
    const c = [e.p[0]];
    for (const [a, b, bu] of segs(e)) {
      if (!bu) { c.push(b); continue; }
      const A = bulgeArc(a, b, bu), n = Math.max(4, Math.ceil(Math.abs(A.th) / 0.15));
      for (let k = 1; k <= n; k++) { const t = A.a0 + A.th * k / n; c.push(k === n ? b : [A.cx + A.r * Math.cos(t), A.cy + A.r * Math.sin(t)]); }
    }
    f = [c];
  } else if (e.t === "C" || e.t === "A") {
    let a0 = e.t === "C" ? 0 : e.a0 * Math.PI / 180, a1 = e.t === "C" ? 2 * Math.PI : e.a1 * Math.PI / 180;
    if (a1 <= a0) a1 += 2 * Math.PI; const n = Math.max(8, Math.ceil((a1 - a0) / 0.1)), c = [];
    for (let k = 0; k <= n; k++) { const t = a0 + (a1 - a0) * k / n; c.push([e.c[0] + e.r * Math.cos(t), e.c[1] + e.r * Math.sin(t)]); }
    f = [c];
  }
  return (e._f = f);
}
function bbox(e) {
  if (e._bb) return e._bb;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = p => { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; };
  if (e.t === "PT" || e.t === "X") add(e.p);
  else if (e.t === "T") { add(e.p); add([e.p[0] + e.h * e.s.length * .6, e.p[1] + e.h]); }
  else flat(e).forEach(c => c.forEach(add));
  return (e._bb = [x0, y0, x1, y1]);
}
function snaps(e) {           // نقاط الالتقاط: نهايات، منتصفات، مراكز، نقاط
  if (e._s) return e._s; const s = [];
  if (e.t === "L") { s.push([...e.p[0], "e"], [...e.p[1], "e"], [(e.p[0][0] + e.p[1][0]) / 2, (e.p[0][1] + e.p[1][1]) / 2, "m"]); }
  else if (e.t === "P") { e.p.forEach(p => s.push([...p, "e"])); segs(e).forEach(([a, b, bu]) => { if (!bu) s.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, "m"]); else { const A = bulgeArc(a, b, bu), t = A.a0 + A.th / 2; s.push([A.cx + A.r * Math.cos(t), A.cy + A.r * Math.sin(t), "m"]); } }); }
  else if (e.t === "C") s.push([...e.c, "c"], [e.c[0] + e.r, e.c[1], "q"], [e.c[0] - e.r, e.c[1], "q"], [e.c[0], e.c[1] + e.r, "q"], [e.c[0], e.c[1] - e.r, "q"]);
  else if (e.t === "A") { const f = flat(e)[0]; s.push([...e.c, "c"], [...f[0], "e"], [...f[f.length - 1], "e"], [...f[f.length >> 1], "m"]); }
  else if (e.t === "PT") s.push([...e.p, "n"]);
  else if (e.t === "X" || e.t === "T") s.push([...e.p, "i"]);
  if (e.t === "P" && e.cl && e.p.length > 2) { let A = 0, cx = 0, cy = 0; const p = e.p, o = p[0];
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ax = a[0] - o[0], ay = a[1] - o[1], bx = b[0] - o[0], by = b[1] - o[1], c = ax * by - bx * ay; A += c; cx += (ax + bx) * c; cy += (ay + by) * c; }
    if (Math.abs(A) > 1e-12) s.push([o[0] + cx / (3 * A), o[1] + cy / (3 * A), "g"]); }
  return (e._s = s);
}
let eng = null;
async function dwg2dxf(u8) {
  if (!eng) { const { default: create } = await import("../dwg/lib/libredwg-web.js"); eng = await create({ locateFile: f => new URL("../dwg/lib/" + f, location.href).href }); }
  eng.FS.writeFile("/in.dwg", u8); let out = null;
  try { eng.dwg_write_dxf("/in.dwg", "/out.dxf"); out = eng.FS.readFile("/out.dxf"); } catch (e) { eng = null; }
  try { eng && eng.FS.unlink("/in.dwg"); eng && eng.FS.unlink("/out.dxf"); } catch (e) {}
  if (!out || !out.length) throw new Error("تعذّر قراءة ملف DWG هذا. احفظه من الأوتوكاد بصيغة DXF وافتحه.");
  return out;
}
function decode(u8) {
  let t = new TextDecoder("utf-8").decode(u8);
  if (t.includes("�")) { try { t = new TextDecoder("windows-1256").decode(u8); } catch (e) {} }
  return t;
}
