/* مجسم ثلاثي الأبعاد لحاسبة الجرف: سطح الأرض قبل الجرف وبعده، وجوانب القطعة كمقطع بطبقاتها
   (صخر، تربة سطحية، طمم بالأزرق، والتراب المحفور بالأحمر الشفاف). يُبنى من نتيجة الحساب نفسها (zB, zA, mask). */
(function () {
  "use strict";
  let ui = null, R3 = null, last = null, R3L = null;
  const st = { mode: "before", ex: 1, real: true };
  try { Object.assign(st, JSON.parse(localStorage.getItem("jarf-3d") || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem("jarf-3d", JSON.stringify(st)); } catch (e) {} };

  function css() {
    const s = document.createElement("style");
    s.textContent = `
#v3d{position:fixed;inset:0;z-index:9999;background:radial-gradient(120% 90% at 50% 20%,#2b4a3a 0%,#11241b 60%,#0a1711 100%);display:flex;flex-direction:column;font-family:inherit;direction:rtl;touch-action:none}
#v3d .top{display:flex;align-items:center;gap:6px;padding:calc(8px + env(safe-area-inset-top,0px)) 10px 8px;background:rgba(6,30,20,.85);border-bottom:2px solid #c99a2e;flex-wrap:wrap}
#v3d .top b{color:#f3dc93;font-size:16px;margin-inline-end:auto}
#v3d button{font:700 13.5px inherit;font-family:inherit;border:1.5px solid rgba(243,220,147,.55);background:rgba(255,255,255,.06);color:#f3dc93;border-radius:10px;padding:6px 10px;cursor:pointer}
#v3d button.on{background:linear-gradient(180deg,#fff1b8,#e6c35f);color:#3a2606;border-color:transparent}
#v3d .cv{flex:1;position:relative;min-height:0}
#v3d canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#v3d .leg{display:flex;flex-wrap:wrap;gap:6px 12px;justify-content:center;padding:8px 10px calc(10px + env(safe-area-inset-bottom,0px));background:rgba(6,30,20,.85);color:#e8efe1;font-size:12.5px}
#v3d .leg i{display:inline-block;width:14px;height:10px;border-radius:3px;margin-inline-end:4px;vertical-align:middle}
#v3d .hint{position:absolute;bottom:8px;left:0;right:0;text-align:center;color:rgba(255,255,255,.7);font-size:12px;pointer-events:none}
#v3d .row2{display:flex;gap:6px;align-items:center;width:100%}
#v3d .row2 span{color:#e8efe1;font-size:12.5px}
#v3d.light .cv{background:radial-gradient(120% 90% at 50% 30%,#ffffff 0%,#eeeeec 55%,#d9d9d5 100%)}
#v3d.light .hint{color:rgba(0,0,0,.45)}`;
    document.head.appendChild(s);
  }

  /* ---------- خامات واقعية مولّدة (عشب، تراب، طبقات التربة والصخر) ---------- */
  const TX = {};
  function rnd(seed) { let x = seed >>> 0 || 1; return () => ((x ^= x << 13, x ^= x >>> 17, x ^= x << 5) >>> 0) / 4294967296; }
  function canvasTex(key, draw, S) {
    if (TX[key]) return TX[key];
    const T = window.THREE, c = document.createElement("canvas"); c.width = c.height = S || 512; draw(c.getContext("2d"), c.width, rnd(key.length * 7919 + 13));
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return TX[key] = t;
  }
  /* عشب طبيعي: درجات زيتونية وصفراء، بقع تراب، وحصى صغيرة مظللة */
  const grassTex = () => canvasTex("grass2", (g, S, R) => {
    g.fillStyle = "#56702f"; g.fillRect(0, 0, S, S);
    const blob = (x, y, r, c, a) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); } };
    const tones = ["104,132,52", "70,98,38", "132,146,70", "88,110,44", "150,150,84", "58,82,34"];
    for (let i = 0; i < 420; i++) blob(R() * S, R() * S, 20 + R() * 110, tones[Math.floor(R() * tones.length)], 0.18 + R() * 0.24);
    // بقع تراب مكشوف
    for (let i = 0; i < 34; i++) { const x = R() * S, y = R() * S, n = 6 + Math.floor(R() * 10);
      for (let k = 0; k < n; k++) blob(x + (R() - .5) * 90, y + (R() - .5) * 60, 10 + R() * 34, R() < .5 ? "128,104,72" : "110,88,60", 0.35 + R() * 0.3); }
    // أوراق العشب
    for (let i = 0; i < 120000; i++) { const x = R() * S, y = R() * S, l = 3 + R() * 9, a = -Math.PI / 2 + (R() - .5) * 1.6, k = R();
      g.strokeStyle = k < .3 ? `rgba(${78 + R() * 40},${112 + R() * 40},${36 + R() * 24},.85)` : k < .6 ? `rgba(${46 + R() * 26},${74 + R() * 30},${28 + R() * 16},.85)` : k < .85 ? `rgba(${120 + R() * 40},${138 + R() * 36},${62 + R() * 26},.8)` : `rgba(${150 + R() * 40},${140 + R() * 30},${80 + R() * 30},.7)`;
      g.lineWidth = .7 + R() * 1.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + (R() - .5) * 2, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    // حصى صغيرة متناثرة (مع ظل وإضاءة)
    for (let i = 0; i < 260; i++) { const x = R() * S, y = R() * S, r = 1.5 + Math.pow(R(), 2) * 7, v = 105 + R() * 65, rot = R() * 3;
      g.fillStyle = "rgba(20,15,8,.35)"; g.beginPath(); g.ellipse(x + r * .35, y + r * .45, r * 1.25, r * .8, rot, 0, 7); g.fill();
      g.fillStyle = `rgb(${v},${v - 6},${v - 16})`; g.beginPath(); g.ellipse(x, y, r * 1.2, r * .78, rot, 0, 7); g.fill();
      g.fillStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.ellipse(x - r * .3, y - r * .25, r * .5, r * .3, rot, 0, 7); g.fill(); }
  }, 1024);
  const dirtTex = () => canvasTex("dirt", (g, S, R) => {
    g.fillStyle = "#8a6a46"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) { const x = R() * S, y = R() * S, v = R(); g.fillStyle = `rgba(${90 + v * 90},${65 + v * 70},${40 + v * 50},${.35 + R() * .4})`; g.fillRect(x, y, 1 + R() * 3, 1 + R() * 3); }
    for (let i = 0; i < 160; i++) { const x = R() * S, y = R() * S, r = 1.5 + R() * 5, v = 130 + R() * 90; g.fillStyle = `rgb(${v},${v - 10},${v - 25})`; g.beginPath(); g.ellipse(x, y, r * 1.4, r, R() * 3, 0, 7); g.fill(); }
  });
  const topsoilTex = () => canvasTex("topsoil", (g, S, R) => {
    g.fillStyle = "#3e2a1a"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 12000; i++) { const v = R(); g.fillStyle = `rgba(${40 + v * 60},${26 + v * 40},${14 + v * 25},.7)`; g.fillRect(R() * S, R() * S, 1 + R() * 3, 1 + R() * 2); }
    g.strokeStyle = "rgba(170,140,100,.35)"; for (let i = 0; i < 90; i++) { let x = R() * S, y = R() * S * .6; g.lineWidth = .6 + R(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - .5) * 14; y += 4 + R() * 9; g.lineTo(x, y); } g.stroke(); }
  });
  const rockTex = () => canvasTex("rock", (g, S, R) => {
    g.fillStyle = "#6b5440"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) { const v = R(); g.fillStyle = `rgba(${80 + v * 70},${62 + v * 55},${45 + v * 40},.55)`; g.fillRect(R() * S, R() * S, 1 + R() * 4, 1 + R() * 3); }
    for (let i = 0; i < 230; i++) { const x = R() * S, y = R() * S, r = 3 + R() * 16, v = 95 + R() * 90;
      g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(x + 2, y + 2, r * 1.3, r * .8, R() * 3, 0, 7); g.fill();
      g.fillStyle = `rgb(${v},${v - 8},${v - 18})`; g.beginPath(); const n = 7; for (let k = 0; k < n; k++) { const a = k / n * 6.283, rr = r * (.7 + R() * .5); g[k ? "lineTo" : "moveTo"](x + Math.cos(a) * rr * 1.3, y + Math.sin(a) * rr * .8); } g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.ellipse(x - r * .3, y - r * .25, r * .5, r * .25, 0, 0, 7); g.fill(); }
  });
  const shadowTex = () => canvasTex("shadow", (g, S) => { const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, "rgba(0,0,0,.42)"); gr.addColorStop(.55, "rgba(0,0,0,.18)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, S, S); }, 256);

  /* ---------- بناء الأشكال ---------- */
  const lerp = (a, b, t) => a + (b - a) * t;
  function hyp(t) {   // لون الارتفاع: أخضر منخفض → زيتي → ترابي → بني فاتح
    const S = [[0, [74, 122, 62]], [0.35, [128, 146, 74]], [0.65, [176, 150, 98]], [1, [204, 186, 152]]];
    for (let k = 1; k < S.length; k++) if (t <= S[k][0]) { const [a, ca] = S[k - 1], [b, cb] = S[k], u = (t - a) / (b - a || 1); return ca.map((v, i) => lerp(v, cb[i], u) / 255); }
    return S[3][1].map(v => v / 255);
  }
  function build(r) {
    const T = window.THREE, E = st.ex;
    const K = Math.max(1, Math.ceil(Math.max(r.nx, r.ny) / 170)), cs = r.cs;
    const NX = Math.floor((r.nx - 1) / K) + 1, NY = Math.floor((r.ny - 1) / K) + 1;
    const B = new Float32Array(NX * NY).fill(NaN), A = new Float32Array(NX * NY).fill(NaN);
    let zmin = Infinity, zmax = -Infinity;
    for (let b = 0; b < NY; b++) for (let a = 0; a < NX; a++) {
      const i = a * K, j = b * K, idx = j * r.nx + i;
      if (!r.mask[idx]) continue; const zb = r.zB[idx], za = r.zA[idx]; if (zb !== zb || za !== za) continue;
      B[b * NX + a] = zb; A[b * NX + a] = za; zmin = Math.min(zmin, zb, za); zmax = Math.max(zmax, zb, za);
    }
    if (!isFinite(zmin)) return null;
    const span = Math.max(r.w, r.h), cx = r.w / 2, cy = r.h / 2;
    const base = zmin - Math.max(1.5, (zmax - zmin) * 0.6, span * 0.04);
    const P = (a, b, z) => [(a * K + 0.5) * cs - cx, (z) * E, -((b * K + 0.5) * cs - cy)];
    const ok = (a, b) => a >= 0 && b >= 0 && a < NX && b < NY && B[b * NX + a] === B[b * NX + a];
    const quadIn = (a, b) => ok(a, b) && ok(a + 1, b) && ok(a, b + 1) && ok(a + 1, b + 1);
    const G = new T.Group();
    const mat = (o) => new T.MeshLambertMaterial(Object.assign({ vertexColors: true, side: T.DoubleSide }, o || {}));

    // سطح (قبل أو بعد)
    const TS = 6;   // متر لكل تكرار للخامة
    function surface(Z, colorOf, matOpt, pick, tex) {
      const pos = [], col = [], uv = [];
      const v = (a, b) => { const z = Z[b * NX + a]; pos.push(...P(a, b, z)); col.push(...colorOf(a, b, z)); uv.push((a * K + .5) * cs / TS, (b * K + .5) * cs / TS); };
      for (let b = 0; b < NY - 1; b++) for (let a = 0; a < NX - 1; a++) {
        if (!quadIn(a, b) || (pick && !pick(a, b))) continue;
        v(a, b); v(a + 1, b); v(a + 1, b + 1); v(a, b); v(a + 1, b + 1); v(a, b + 1);
      }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      if (tex) return new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: .95, metalness: 0, side: T.DoubleSide }));
      return new T.Mesh(g, mat(matOpt));
    }
    const rng = Math.max(0.01, zmax - zmin), maxAbs = Math.max(r.maxCut, r.maxFill, 0.01);
    const colB = (a, b, z) => hyp((z - zmin) / rng);
    const colA = (a, b, z) => { const d = z - B[b * NX + a], t = Math.min(1, Math.abs(d) / maxAbs);
      if (Math.abs(d) < 0.02) return [0.78, 0.77, 0.72];
      return d < 0 ? [lerp(0.86, 0.76, t), lerp(0.74, 0.27, t), lerp(0.66, 0.16, t)] : [lerp(0.7, 0.15, t), lerp(0.8, 0.47, t), lerp(0.9, 0.71, t)]; };

    // الجوانب: مقطع بطبقات على حدود المنطقة
    const walls = { rock: [[], []], soil: [[], []], fill: [[], []], cut: [[], []], nat: [[], []] };
    function band(key, p, q, z0p, z1p, z0q, z1q, c0, c1) {
      const W = walls[key], A1 = P(p[0], p[1], z0p), A2 = P(p[0], p[1], z1p), B1 = P(q[0], q[1], z0q), B2 = P(q[0], q[1], z1q);
      W[0].push(...A1, ...B1, ...B2, ...A1, ...B2, ...A2);
      const cc = st.real ? [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]] : [c0, c0, c1, c0, c1, c1]; cc.forEach(c => W[1].push(...c));
      const u = t => ((p[0] + (q[0] - p[0]) * t) * K * cs + (p[1] + (q[1] - p[1]) * t) * K * cs) / 3.5, w = z => -z / 3.5;
      (W[2] = W[2] || []).push(u(0), w(z0p), u(1), w(z0q), u(1), w(z1q), u(0), w(z0p), u(1), w(z1q), u(0), w(z1p));
    }
    const SOIL = st.real ? Math.max(0.35, Math.min(1.2, (zmax - zmin) * 0.12 + 0.3)) : 0.5;
    function edge(p, q, after) {
      const bp = B[p[1] * NX + p[0]], bq = B[q[1] * NX + q[0]], ap = A[p[1] * NX + p[0]], aq = A[q[1] * NX + q[0]];
      const np = after ? Math.min(bp, ap) : bp, nq = after ? Math.min(bq, aq) : bq;   // الأرض الطبيعية الباقية
      const sp = Math.max(base, np - SOIL), sq = Math.max(base, nq - SOIL);
      band("rock", p, q, base, sp, base, sq, [0.55, 0.5, 0.44], [0.66, 0.6, 0.5]);
      band("soil", p, q, sp, np, sq, nq, [0.45, 0.32, 0.2], [0.36, 0.26, 0.16]);
      if (after) {
        band("fill", p, q, bp, Math.max(bp, ap), bq, Math.max(bq, aq), [0.2, 0.47, 0.72], [0.3, 0.58, 0.82]);
        band("cut", p, q, ap, Math.max(ap, bp), aq, Math.max(aq, bq), [0.85, 0.3, 0.2], [0.95, 0.45, 0.3]);
      }
    }
    function wallsFor(after) {
      for (const k in walls) walls[k] = [[], []];
      for (let b = 0; b < NY - 1; b++) for (let a = 0; a < NX - 1; a++) {
        if (!quadIn(a, b)) continue;
        if (!quadIn(a, b - 1)) edge([a, b], [a + 1, b], after);
        if (!quadIn(a, b + 1)) edge([a, b + 1], [a + 1, b + 1], after);
        if (!quadIn(a - 1, b)) edge([a, b], [a, b + 1], after);
        if (!quadIn(a + 1, b)) edge([a + 1, b], [a + 1, b + 1], after);
      }
      const out = new T.Group();
      for (const k in walls) { const [pos, col, uv] = walls[k]; if (!pos.length) continue;
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); if (uv) g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
        if (st.real && (k === "rock" || k === "soil" || k === "fill")) { const tx = k === "rock" ? rockTex() : k === "soil" ? topsoilTex() : dirtTex();
          out.add(new T.Mesh(g, new T.MeshStandardMaterial({ map: tx, roughness: 1, metalness: 0, side: T.DoubleSide, color: k === "fill" ? 0xd8c6a6 : 0xffffff }))); continue; }
        if (st.real && k === "cut") continue;
        out.add(new T.Mesh(g, mat(k === "cut" ? { transparent: true, opacity: 0.45, depthWrite: false } : {}))); }
      return out;
    }
    // القاعدة السفلية
    function bottom() {
      const pos = [];
      for (let b = 0; b < NY - 1; b++) for (let a = 0; a < NX - 1; a++) { if (!quadIn(a, b)) continue;
        const p = (x, y) => P(x, y, base); pos.push(...p(a, b), ...p(a + 1, b + 1), ...p(a + 1, b), ...p(a, b), ...p(a, b + 1), ...p(a + 1, b + 1)); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      return new T.Mesh(g, new T.MeshLambertMaterial({ color: st.real ? 0x3a2f26 : 0x4a4038, side: T.DoubleSide }));
    }
    /* حجارة مجسّمة صغيرة متناثرة على السطح */
    function stones(Z) {
      const cells = []; for (let b = 0; b < NY - 1; b++) for (let a = 0; a < NX - 1; a++) if (quadIn(a, b)) cells.push([a, b]);
      const R = rnd(NX * 31 + NY * 17), cl = Array.from({ length: 24 }, () => cells[Math.floor(R() * cells.length)]), area = cells.length * (K * cs) ** 2, size = Math.max(0.07, span / 320);
      const n = Math.min(1400, Math.round(area / (size * size * 260)));
      const geo = new T.IcosahedronGeometry(1, 0), mt = new T.MeshStandardMaterial({ roughness: 0.92, metalness: 0, flatShading: true });
      const im = new T.InstancedMesh(geo, mt, n), o = new T.Object3D(), col = new T.Color();
      for (let i = 0; i < n; i++) {
        let [a, b] = R() < 0.55 ? cl[Math.floor(R() * cl.length)] : cells[Math.floor(R() * cells.length)]; if (R() < 0.55) { const a2 = a + Math.round((R() - .5) * 8), b2 = b + Math.round((R() - .5) * 8); if (quadIn(a2, b2)) { a = a2; b = b2; } } const fx = R(), fy = R();
        const z = (Z[b * NX + a] * (1 - fx) + Z[b * NX + a + 1] * fx) * (1 - fy) + (Z[(b + 1) * NX + a] * (1 - fx) + Z[(b + 1) * NX + a + 1] * fx) * fy;
        const sz = size * (0.4 + Math.pow(R(), 3) * 2.2);
        o.position.set((a * K + 0.5 + fx * K) * cs - cx, z * E + sz * 0.15, -((b * K + 0.5 + fy * K) * cs - cy));
        o.rotation.set(R() * 3, R() * 6.3, R() * 3); o.scale.set(sz * (0.8 + R() * .6), sz * (0.35 + R() * .3), sz * (0.7 + R() * .5)); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
        const v = 0.36 + R() * 0.28; col.setRGB(v * 1.02, v * 0.95, v * 0.84); im.setColorAt(i, col);
      }
      return im;
    }
    const m = st.mode;
    if (st.real && m !== "both") {
      // تلوين خفيف حسب الميل: المنحدرات الشديدة أبهت وأميل للتراب
      const slope = (Z, a, b) => { const z = Z[b * NX + a], zx = ok(a + 1, b) ? Z[b * NX + a + 1] : ok(a - 1, b) ? Z[b * NX + a - 1] : z, zy = ok(a, b + 1) ? Z[(b + 1) * NX + a] : ok(a, b - 1) ? Z[(b - 1) * NX + a] : z; return Math.hypot(zx - z, zy - z) / (K * cs); };
      const tint = Z => (a, b) => { const s2 = Math.min(1, slope(Z, a, b) / 1.2), n = 0.88 + 0.08 * Math.sin(a * 0.19 + b * 0.27) * Math.cos(a * 0.11 - b * 0.07) + 0.06 * Math.sin(a * 0.053 - b * 0.081); return [n * (1 - s2 * .1) + s2 * .15, n * (1 - s2 * .22), n * (1 - s2 * .3)]; };
      if (m === "before") { G.add(surface(B, tint(B), null, null, grassTex())); G.add(stones(B)); }
      else { const ch = (a, b) => { let d = 0; for (const [x, y] of [[a, b], [a + 1, b], [a, b + 1], [a + 1, b + 1]]) d = Math.max(d, Math.abs(A[y * NX + x] - B[y * NX + x])); return d > 0.03; };
        G.add(surface(A, tint(A), null, (a, b) => !ch(a, b), grassTex())); G.add(surface(A, tint(A), null, ch, dirtTex())); }
      G.add(wallsFor(m === "after"));
      const sh = new T.Mesh(new T.PlaneGeometry(span * 1.9, span * 1.9), new T.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.set(span * 0.05, (base - Math.max(1, span * .06)) * E, span * 0.05); G.add(sh);
    }
    else if (m === "before") { G.add(surface(B, colB)); G.add(wallsFor(false)); }
    else if (m === "after") { G.add(surface(A, colA)); G.add(wallsFor(true)); }
    else { G.add(surface(A, colA)); G.add(wallsFor(true)); G.add(surface(B, colB, { transparent: true, opacity: 0.42, depthWrite: false })); }
    G.add(bottom());
    // سهم الشمال
    const nh = Math.max(2, span * 0.08), arrow = new T.Mesh(new T.ConeGeometry(nh * 0.25, nh, 16), new T.MeshLambertMaterial({ color: 0xe53935 }));
    arrow.rotation.x = -Math.PI / 2; arrow.position.set(-cx - nh, (zmax + 0.5) * E, -(r.h - cy) - nh * 0.2); G.add(arrow);
    return { G, span, zc: ((zmin + zmax) / 2) * E, zr: (zmax - base) * E };
  }

  /* ---------- المشهد والتحكم باللمس ---------- */
  function scene() {
    const T = window.THREE, cv = ui.querySelector("canvas"), box = ui.querySelector(".cv");
    const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true, alpha: true });
    ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, 0.1, 100000);
    const hemi = new T.HemisphereLight(0xfff6e0, 0x34402c, 0.55); sc.add(hemi);
    const sun = new T.DirectionalLight(0xffffff, 0.55); sun.position.set(-1, 2, 1.2); sc.add(sun);
    R3L = { hemi, sun };
    const O = { th: -0.6, ph: 0.95, d: 100, tx: 0, ty: 0, tz: 0 };
    R3 = { T, ren, sc, cam, O, grp: null, box };
    const place = () => { const { th, ph, d, tx, ty, tz } = O; cam.position.set(tx + d * Math.sin(ph) * Math.sin(th), ty + d * Math.cos(ph), tz + d * Math.sin(ph) * Math.cos(th)); cam.lookAt(tx, ty, tz); };
    R3.draw = () => { const w = box.clientWidth, h = box.clientHeight; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); place(); ren.render(sc, cam); };
    // لمس: إصبع = تدوير، إصبعين = تكبير وتحريك
    const pts = new Map(); let p0 = null;
    cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); p0 = null; });
    cv.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { O.th -= (e.clientX - prev[0]) * 0.008; O.ph = Math.max(0.12, Math.min(1.5, O.ph - (e.clientY - prev[1]) * 0.006)); }
      else if (pts.size === 2) { const [a, b] = [...pts.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (p0) { O.d = Math.max(2, Math.min(50000, O.d * p0.dist / dist)); const k = O.d / 600, dx = mid[0] - p0.mid[0], dy = mid[1] - p0.mid[1];
          const c = Math.cos(O.th), s = Math.sin(O.th);   // يمين الشاشة (c,0,-s) · للأمام (-s,0,-c)
          O.tx += (-dx * c + dy * s) * k; O.tz += (dx * s + dy * c) * k; }
        p0 = { dist, mid }; }
      R3.draw();
    });
    const up = e => { pts.delete(e.pointerId); p0 = null; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", e => { e.preventDefault(); O.d = Math.max(2, O.d * (e.deltaY > 0 ? 1.12 : 0.89)); R3.draw(); }, { passive: false });
    window.addEventListener("resize", () => ui && !ui.hidden && R3.draw());
  }
  function rebuild(reset) {
    if (R3.grp) { R3.sc.remove(R3.grp); R3.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    ui.classList.toggle("light", !!st.real && st.mode !== "both");
    if (R3L) { const rl = st.real && st.mode !== "both"; R3L.hemi.intensity = rl ? 0.62 : 0.55; R3L.hemi.groundColor.set(rl ? 0x8a7a66 : 0x34402c); R3L.sun.intensity = rl ? 0.78 : 0.55; R3L.sun.position.set(rl ? -1.2 : -1, 2.2, rl ? 0.8 : 1.2); }
    const b = build(last); if (!b) return;
    R3.grp = b.G; R3.sc.add(b.G);
    if (reset) Object.assign(R3.O, { th: -0.75, ph: 0.98, d: b.span * 2.1 + b.zr * 2, tx: 0, ty: b.zc - b.zr * 0.45, tz: 0 });
    else R3.O.ty = b.zc;
    ui.querySelectorAll("[data-m]").forEach(x => x.classList.toggle("on", x.dataset.m === st.mode));
    ui.querySelectorAll("[data-e]").forEach(x => x.classList.toggle("on", +x.dataset.e === st.ex));
    ui.querySelector("#v3real").classList.toggle("on", !!st.real);
    ui.querySelector(".leg").innerHTML = st.real && st.mode !== "both" ? ('<span><i style="background:#5a8636"></i>سطح الأرض</span>' + (st.mode === "after" ? '<span><i style="background:#8a6a46"></i>مكان الحفر والطمم</span><span><i style="background:#d8c6a6"></i>طمم (على الجوانب)</span>' : "") + '<span><i style="background:#3e2a1a"></i>تربة سطحية</span><span><i style="background:#6b5440"></i>تربة وصخر</span>' + (st.ex > 1 ? `<span>الارتفاعات مكبّرة ×${st.ex}</span>` : "")) : (st.mode === "before" ? "" : '<span><i style="background:#c94a35"></i>حفر (التراب اللي بينشال)</span><span><i style="background:#3d82bd"></i>طمم</span>') +
      '<span><i style="background:linear-gradient(90deg,#4a7a3e,#ccba98)"></i>سطح الأرض قبل</span><span><i style="background:#5c4028"></i>تربة سطحية</span><span><i style="background:#988a74"></i>صخر / أساس</span>' +
      (st.ex > 1 ? `<span>الارتفاعات مكبّرة ×${st.ex}</span>` : "");
    R3.draw();
  }
  function open(r) {
    if (!window.THREE) { alert("مكتبة الرسم ثلاثي الأبعاد لم تُحمَّل"); return; }
    last = r;
    if (!ui) {
      css(); ui = document.createElement("div"); ui.id = "v3d";
      ui.innerHTML = `<div class="top"><b>🧊 مجسم الجرف</b>
        <button data-m="before">قبل الجرف</button><button data-m="after">بعد الجرف</button><button data-m="both">الاثنين</button>
        <button id="v3real">🌿 واقعي</button><button id="v3shot">📷</button><button id="v3x">✕</button>
        <div class="row2"><span>تكبير الارتفاعات:</span><button data-e="1">×1</button><button data-e="2">×2</button><button data-e="3">×3</button><button data-e="5">×5</button><button id="v3r">↺ الوضع الأصلي</button></div></div>
        <div class="cv"><canvas></canvas><div class="hint">إصبع واحد: لفّ المجسم · إصبعين: كبّر وحرّك</div></div><div class="leg"></div>`;
      document.body.appendChild(ui); scene();
      ui.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { st.mode = b.dataset.m; save(); rebuild(false); });
      ui.querySelectorAll("[data-e]").forEach(b => b.onclick = () => { st.ex = +b.dataset.e; save(); rebuild(false); });
      ui.querySelector("#v3r").onclick = () => rebuild(true);
      ui.querySelector("#v3real").onclick = () => { st.real = !st.real; save(); rebuild(false); };
      ui.querySelector("#v3x").onclick = close;
      ui.querySelector("#v3shot").onclick = shot;
    }
    ui.hidden = false; document.body.style.overflow = "hidden";
    prevBack = window.__back; window.__back = () => { close(); return 1; };
    requestAnimationFrame(() => rebuild(true));
  }
  let prevBack = null;
  function close() { if (!ui) return; ui.hidden = true; document.body.style.overflow = ""; window.__back = prevBack; }
  function shot() {
    R3.draw(); const url = R3.ren.domElement.toDataURL("image/png"), name = "مجسم الجرف.png";
    if (window.AndroidBridge && AndroidBridge.saveFile) { try { AndroidBridge.saveFile(name, url.split(",")[1], "image/png"); return; } catch (e) {} }
    const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  }
  window.Jarf3D = { open, close };
})();
