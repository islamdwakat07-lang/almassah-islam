/* تصدير القطعة DXF (صيغة R12 تفتح بكل إصدارات أوتوكاد) بإحداثيات حقيقية (فلسطين 1923 كما في جيومولج، أو ITM) — يفتح بالأوتوكاد مباشرة على مكانها */
(function () {
  "use strict";
  function dxf(P, sys, cont) {
    const tr = sys === "itm" ? (p => proj4("EPSG:28191", "EPSG:2039", p)) : (p => p);
    const rings = P.geom.rings.map(r => corners(r).map(tr));
    const q = P.q || {}, A = P.attrs || {};
    const vil = q.vil || A.VILLAGE_A || A.CommunityName_Arabic || "", bn = q.bn != null ? q.bn : (A.BLOCK_NO != null ? A.BLOCK_NO : A.BlockNumber), plot = q.plot || A.Plot_NO || A.ParcelNumber || "";
    const area = P.geom.rings.reduce((t, r) => t + Math.abs(ringArea(r)), 0);
    const L = [], f = v => (+v).toFixed(3), add = (...a) => L.push(...a.map(String));
    const span = (() => { const all = rings.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); })();
    const th = Math.max(0.6, span / 45);   // ارتفاع النص حسب حجم القطعة
    // الرأس + الطبقات
    add(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 0, "ENDSEC");
    add(0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LAYER", 70, 5);
    [["PARCEL", 1], ["POINTS", 3], ["POINT_NO", 2], ["LENGTHS", 5], ["LABEL", 7], ["CONTOUR", 8], ["CONTOUR_MAJOR", 30], ["CONTOUR_TEXT", 30]].forEach(([n, c]) => add(0, "LAYER", 2, n, 70, 0, 62, c, 6, "CONTINUOUS"));
    add(0, "ENDTAB", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES");
    const text = (x, y, h, s, layer, rot, center) => { add(0, "TEXT", 8, layer, 10, f(x), 20, f(y), 30, 0, 40, f(h), 1, s, 50, f(rot || 0)); if (center) add(72, 1, 73, 2, 11, f(x), 21, f(y), 31, 0); };
    let no = 0;
    rings.forEach(r => {
      add(0, "POLYLINE", 8, "PARCEL", 66, 1, 10, 0, 20, 0, 30, 0, 70, 1);
      r.forEach(p => add(0, "VERTEX", 8, "PARCEL", 10, f(p[0]), 20, f(p[1]), 30, 0));
      add(0, "SEQEND", 8, "PARCEL");
      r.forEach((p, i) => {
        no++; add(0, "POINT", 8, "POINTS", 10, f(p[0]), 20, f(p[1]), 30, 0);
        add(0, "CIRCLE", 8, "POINTS", 10, f(p[0]), 20, f(p[1]), 30, 0, 40, f(th * 0.25));
        text(p[0] + th * 0.4, p[1] + th * 0.4, th * 0.9, String(no), "POINT_NO");
        const b = r[(i + 1) % r.length], d = Math.hypot(b[0] - p[0], b[1] - p[1]); if (d < 0.05) return;
        let ang = Math.atan2(b[1] - p[1], b[0] - p[0]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
        text((p[0] + b[0]) / 2, (p[1] + b[1]) / 2, th * 0.8, d.toFixed(2), "LENGTHS", ang, true);
      });
    });
    // الكنتور: كل خط POLYLINE بمنسوبه (Z)، والخط الرئيسي كل 5 م بطبقة مستقلة مع رقم المنسوب
    (cont || []).forEach(c => {
      const z = c.z, major = Math.abs(z / 5 - Math.round(z / 5)) < 1e-6, lay = major ? "CONTOUR_MAJOR" : "CONTOUR";
      c.paths.forEach(pt => {
        const q = pt.map(tr); if (q.length < 2) return;
        add(0, "POLYLINE", 8, lay, 66, 1, 10, 0, 20, 0, 30, f(z), 70, 0);
        q.forEach(p => add(0, "VERTEX", 8, lay, 10, f(p[0]), 20, f(p[1]), 30, f(z)));
        add(0, "SEQEND", 8, lay);
        if (major && q.length > 3) { const i = Math.floor(q.length / 2), a = q[i - 1], b = q[i]; let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
          text(b[0], b[1], th * 0.7, String(Math.round(z)), "CONTOUR_TEXT", ang, true); }
      });
    });
    // التسمية في المركز
    const r0 = rings.slice().sort((a, b) => b.length - a.length)[0]; let cx = 0, cy = 0; r0.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= r0.length; cy /= r0.length;
    text(cx, cy + th * 1.4, th * 1.3, `${plot ? "P " + plot : ""}${bn != null ? "  B " + bn : ""}`.trim(), "LABEL", 0, true);
    text(cx, cy - th * 0.4, th * 1.1, area.toFixed(1) + " m2", "LABEL", 0, true);
    add(0, "ENDSEC", 0, "EOF");
    const name = [plot && "قطعة " + plot, bn != null && "حوض " + bn, vil].filter(Boolean).join(" - ") + (sys === "itm" ? " ITM" : " فلسطيني") + ".dxf";
    return { text: L.join("\r\n") + "\r\n", name: name.replace(/[\\/:*?"<>|]/g, "-") };
  }
  /* قص خط بمستطيل: يرجع أجزاء الخط الواقعة داخله */
  function clip(path, b) {
    const ins = p => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3], out = []; let cur = [];
    const cut = (p, q) => { let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1];
      for (const [pp, qq] of [[-dx, p[0] - b[0]], [dx, b[2] - p[0]], [-dy, p[1] - b[1]], [dy, b[3] - p[1]]]) { if (pp === 0) { if (qq < 0) return null; continue; } const r = qq / pp; if (pp < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; } }
      return [[p[0] + t0 * dx, p[1] + t0 * dy], [p[0] + t1 * dx, p[1] + t1 * dy]]; };
    for (let i = 0; i + 1 < path.length; i++) {
      const p = path[i], q = path[i + 1], sg = cut(p, q); if (!sg) { if (cur.length > 1) out.push(cur); cur = []; continue; }
      if (!cur.length) cur.push(sg[0]); cur.push(sg[1]); if (!ins(q)) { if (cur.length > 1) out.push(cur); cur = []; }
    }
    if (cur.length > 1) out.push(cur); return out;
  }
  async function contours(P, step, margin) {
    const all = P.geom.rings.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
    const b = [Math.min(...xs) - margin, Math.min(...ys) - margin, Math.max(...xs) + margin, Math.max(...ys) + margin];
    const u = REST + "ContourLines_02/MapServer/" + (step === 5 ? 1 : 0) + "/query?" + new URLSearchParams({ geometry: b.join(","), geometryType: "esriGeometryEnvelope", inSR: 28191, spatialRel: "esriSpatialRelIntersects", outFields: "ELEVATION", returnGeometry: "true", outSR: 28191, f: "json" });
    const offId = step === 5 ? "c5" : "c1";
    const offline = async () => {   // من النسخة المحفوظة على الهاتف
      if (!window.GeoOff || !(await GeoOff.has(offId))) return null;
      const fs = await GeoOff.query(offId, b, 4000) || [];
      return fs.map(f => ({ z: parseFloat(String(f.attributes.ELEVATION).replace(/[^\d.\-]/g, "")), paths: f.parts.flatMap(pt => clip(pt, b)) })).filter(c => isFinite(c.z) && c.paths.length);
    };
    if (typeof st !== "undefined" && st.off) { const r = await offline(); if (r) return r; throw new Error("الكنتور مش منزّل على الهاتف"); }
    let j;
    try {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 40000);
      j = await fetch(u, { signal: ac.signal }).then(r => r.json()).finally(() => clearTimeout(t));
      if (j.error) throw new Error(j.error.message || "خطأ من الخادم");
    } catch (e) { const r = await offline(); if (r) return r; throw e; }
    return (j.features || []).map(f => ({ z: parseFloat(String(f.attributes.ELEVATION).replace(/[^\d.\-]/g, "")), paths: (f.geometry.paths || []).flatMap(pt => clip(pt, b)) })).filter(c => isFinite(c.z) && c.paths.length);
  }
  window.exportDXF = async function (sys, btn) {
    const P0 = typeof curParcel !== "undefined" ? curParcel : null; if (!P0 || !P0.geom) return;
    const ck = document.getElementById("dxfCont"), step = ck && ck.checked ? +(document.getElementById("dxfStep") || {}).value || 1 : 0;
    let cont = null;
    if (step) { const old = btn ? btn.textContent : ""; if (btn) { btn.disabled = true; btn.textContent = "…جاري جلب الكنتور"; }
      try { cont = await contours(P0, step, +(document.getElementById("dxfMar") || {}).value || 30); }
      catch (e) { alert("تعذّر جلب الكنتور من جيومولج (" + (e.message || e) + "). رح يتصدّر الملف بدون كنتور."); }
      finally { if (btn) { btn.disabled = false; btn.textContent = old; } } }
    const { text, name } = dxf(P0, sys, cont);
    const b64 = btoa(unescape(encodeURIComponent(text)));
    if (window.AndroidBridge && AndroidBridge.saveFile) AndroidBridge.saveFile(name, b64, "application/dxf");
    else { const a = document.createElement("a"); a.href = "data:application/dxf;base64," + b64; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  };
  window.__contours = contours; window.__dxfFull = (sys, cont) => dxf(curParcel, sys, cont).text;
  window.__old_exportDXF = function (sys) {
    if (!window.curParcel && typeof curParcel === "undefined") return;
    const P = curParcel; if (!P || !P.geom) return;
    const { text, name } = dxf(P, sys);
    const b64 = btoa(unescape(encodeURIComponent(text)));
    if (window.AndroidBridge && AndroidBridge.saveFile) AndroidBridge.saveFile(name, b64, "application/dxf");
    else { const a = document.createElement("a"); a.href = "data:application/dxf;base64," + b64; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  };
  window.__dxfText = (sys) => dxf(curParcel, sys).text;
})();
