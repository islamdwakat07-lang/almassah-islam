/* تصدير القطعة DXF (صيغة R12 تفتح بكل إصدارات أوتوكاد) بإحداثيات حقيقية (فلسطين 1923 كما في جيومولج، أو ITM) — يفتح بالأوتوكاد مباشرة على مكانها */
(function () {
  "use strict";
  /* كاتب R12 (يفتح بكل إصدارات أوتوكاد) */
  function R12() {
    const L = [], f = v => (+v).toFixed(3), add = (...a) => L.push(...a.map(String));
    return {
      head(layers) { add(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 0, "ENDSEC", 0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LAYER", 70, layers.length); layers.forEach(([n, c]) => add(0, "LAYER", 2, n, 70, 0, 62, c, 6, "CONTINUOUS")); add(0, "ENDTAB", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES"); },
      poly(pts, layer, closed, z) { add(0, "POLYLINE", 8, layer, 66, 1, 10, 0, 20, 0, 30, f(z || 0), 70, closed ? 1 : 0); pts.forEach(p => add(0, "VERTEX", 8, layer, 10, f(p[0]), 20, f(p[1]), 30, f(z || 0))); add(0, "SEQEND", 8, layer); },
      point(p, layer) { add(0, "POINT", 8, layer, 10, f(p[0]), 20, f(p[1]), 30, 0); },
      circle(p, r, layer) { add(0, "CIRCLE", 8, layer, 10, f(p[0]), 20, f(p[1]), 30, 0, 40, f(r)); },
      text(x, y, h, s, layer, rot, center) { add(0, "TEXT", 8, layer, 10, f(x), 20, f(y), 30, 0, 40, f(h), 1, s, 50, f(rot || 0)); if (center) add(72, 1, 73, 2, 11, f(x), 21, f(y), 31, 0); },
      end() { add(0, "ENDSEC", 0, "EOF"); return L.join("\r\n") + "\r\n"; }
    };
  }
  /* كاتب R2000 مع صورة جوية مربوطة بالإحداثيات (IMAGE + IMAGEDEF) — القالب محفوظ بـ r2000-image.dxf */
  function R2000(tpl, img) {
    const E = [], f = v => (+v).toFixed(4); let h = 0x200;
    const ent = (type, layer, sub, body) => { E.push(0, type, 5, (h++).toString(16).toUpperCase(), 330, 17, 100, "AcDbEntity", 8, layer, 100, sub, ...body); };
    return {
      head() {},
      poly(pts, layer, closed, z) { const b = [90, pts.length, 70, closed ? 1 : 0, 38, f(z || 0)]; pts.forEach(p => b.push(10, f(p[0]), 20, f(p[1]))); ent("LWPOLYLINE", layer, "AcDbPolyline", b); },
      point(p, layer) { ent("POINT", layer, "AcDbPoint", [10, f(p[0]), 20, f(p[1]), 30, 0]); },
      circle(p, r, layer) { ent("CIRCLE", layer, "AcDbCircle", [10, f(p[0]), 20, f(p[1]), 30, 0, 40, f(r)]); },
      text(x, y, hh, s, layer, rot, center) { const b = [10, f(x), 20, f(y), 30, 0, 40, f(hh), 1, s, 50, f(rot || 0)]; if (center) b.push(72, 1, 11, f(x), 21, f(y), 31, 0); b.push(100, "AcDbText"); if (center) b.push(73, 2); ent("TEXT", layer, "AcDbText", b); },
      end() {
        const lines = tpl.replace(/\r/g, "").split("\n"), out = [];
        // الصورة: نفس مقبض القالب (3B) لأن IMAGEDEF وREACTOR بيشيروا عليه
        const im = [0, "IMAGE", 5, "3B", 330, 17, 100, "AcDbEntity", 8, "AERIAL", 100, "AcDbRasterImage", 90, 0, 10, f(img.ins[0]), 20, f(img.ins[1]), 30, 0,
          11, img.u[0].toFixed(8), 21, img.u[1].toFixed(8), 31, 0, 12, img.v[0].toFixed(8), 22, img.v[1].toFixed(8), 32, 0, 13, img.w + ".0", 23, img.h + ".0",
          340, "3A", 70, 7, 280, 0, 281, 50, 282, 50, 283, 0, 360, "3C", 71, 1, 91, 2, 14, -0.5, 24, -0.5, 14, img.w - 0.5, 24, img.h - 0.5];
        let i = 0;
        while (i < lines.length) {
          const c = lines[i].trim(), v = lines[i + 1];
          if (c === "2" && v === "ENTITIES") { out.push(lines[i], v); i += 2; while (!(lines[i].trim() === "0" && lines[i + 1] === "ENDSEC")) i++; im.concat(E).forEach((x, k) => out.push(k % 2 ? String(x) : String(x).padStart(3))); continue; }
          if (c === "9" && v === "$HANDSEED") { out.push(lines[i], v, lines[i + 2], h.toString(16).toUpperCase()); i += 4; continue; }
          out.push(lines[i]); i++;
        }
        return out.map(x => x === "1111.0" ? img.w + ".0" : x === "2222.0" ? img.h + ".0" : x).join("\r\n").replace(/ZZIMGNAMEZZ\.jpg/g, img.file) + "\r\n";
      }
    };
  }
  const LAYERS = [["AERIAL", 7], ["PARCEL", 1], ["POINTS", 3], ["POINT_NO", 2], ["LENGTHS", 5], ["LABEL", 7], ["CONTOUR", 8], ["CONTOUR_MAJOR", 30], ["CONTOUR_TEXT", 30]];
  function dxf(P, sys, cont, W) {
    W = W || R12();
    const tr = sys === "itm" ? (p => proj4("EPSG:28191", "EPSG:2039", p)) : (p => p);
    const rings = P.geom.rings.map(r => corners(r).map(tr));
    const q = P.q || {}, A = P.attrs || {};
    const vil = q.vil || A.VILLAGE_A || A.CommunityName_Arabic || "", bn = q.bn != null ? q.bn : (A.BLOCK_NO != null ? A.BLOCK_NO : A.BlockNumber), plot = q.plot || A.Plot_NO || A.ParcelNumber || "";
    const area = P.geom.rings.reduce((t, r) => t + Math.abs(ringArea(r)), 0);
    const span = (() => { const all = rings.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); })();
    const th = Math.max(0.6, span / 45);   // ارتفاع النص حسب حجم القطعة
    W.head(LAYERS);
    let no = 0;
    rings.forEach(r => {
      W.poly(r, "PARCEL", true, 0);
      r.forEach((p, i) => {
        no++; W.point(p, "POINTS"); W.circle(p, th * 0.25, "POINTS");
        W.text(p[0] + th * 0.4, p[1] + th * 0.4, th * 0.9, String(no), "POINT_NO");
        const b = r[(i + 1) % r.length], d = Math.hypot(b[0] - p[0], b[1] - p[1]); if (d < 0.05) return;
        let ang = Math.atan2(b[1] - p[1], b[0] - p[0]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
        W.text((p[0] + b[0]) / 2, (p[1] + b[1]) / 2, th * 0.8, d.toFixed(2), "LENGTHS", ang, true);
      });
    });
    // الكنتور: كل خط بمنسوبه (Z)، والخط الرئيسي كل 5 م بطبقة مستقلة مع رقم المنسوب
    (cont || []).forEach(c => {
      const z = c.z, major = Math.abs(z / 5 - Math.round(z / 5)) < 1e-6, lay = major ? "CONTOUR_MAJOR" : "CONTOUR";
      c.paths.forEach(pt => {
        const qq = pt.map(tr); if (qq.length < 2) return;
        W.poly(qq, lay, false, z);
        if (major && qq.length > 3) { const i = Math.floor(qq.length / 2), a = qq[i - 1], b = qq[i]; let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
          W.text(b[0], b[1], th * 0.7, String(Math.round(z)), "CONTOUR_TEXT", ang, true); }
      });
    });
    const r0 = rings.slice().sort((a, b) => b.length - a.length)[0]; let cx = 0, cy = 0; r0.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= r0.length; cy /= r0.length;
    W.text(cx, cy + th * 1.4, th * 1.3, `${plot ? "P " + plot : ""}${bn != null ? "  B " + bn : ""}`.trim(), "LABEL", 0, true);
    W.text(cx, cy - th * 0.4, th * 1.1, area.toFixed(1) + " m2", "LABEL", 0, true);
    const name = [plot && "قطعة " + plot, bn != null && "حوض " + bn, vil].filter(Boolean).join(" - ") + (sys === "itm" ? " ITM" : " فلسطيني");
    return { text: W.end(), name: name.replace(/[\\/:*?"<>|]/g, "-") + ".dxf", base: name.replace(/[\\/:*?"<>|]/g, "-") };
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
  const CC = {};   // نفس القطعة: الكنتور بينجاب مرة وحدة للفلسطيني والـ ITM
  async function contours(P, step, margin) {
    const all = P.geom.rings.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
    const b = [Math.min(...xs) - margin, Math.min(...ys) - margin, Math.max(...xs) + margin, Math.max(...ys) + margin];
    const u = REST + "ContourLines_02/MapServer/" + (step === 5 ? 1 : 0) + "/query?" + new URLSearchParams({ geometry: b.join(","), geometryType: "esriGeometryEnvelope", inSR: 28191, spatialRel: "esriSpatialRelIntersects", outFields: "ELEVATION", returnGeometry: "true", outSR: 28191, f: "json",
      // خطوط الكنتور عند جيومولج طويلة جداً (كل خط آلاف النقاط)، فبنطلبها مضغوطة (دقة 10 سم) — الحجم بيصير ربع
      quantizationParameters: JSON.stringify({ mode: "view", originPosition: "upperLeft", tolerance: 0.1, extent: { xmin: b[0], ymin: b[1], xmax: b[2], ymax: b[3], spatialReference: { wkid: 28191 } } }) });
    const key = u; if (CC[key]) return CC[key];
    const offId = step === 5 ? "c5" : "c1";
    const offline = async () => {   // من النسخة المحفوظة على الهاتف
      if (!window.GeoOff || !(await GeoOff.has(offId))) return null;
      const fs = await GeoOff.query(offId, b, 4000) || [];
      return fs.map(f => ({ z: parseFloat(String(f.attributes.ELEVATION).replace(/[^\d.\-]/g, "")), paths: f.parts.flatMap(pt => clip(pt, b)) })).filter(c => isFinite(c.z) && c.paths.length);
    };
    if (typeof st !== "undefined" && st.off) { const r = await offline(); if (r) return r; throw new Error("الكنتور مش منزّل على الهاتف"); }
    let j;
    try {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 180000);   // جيومولج بياخد نص دقيقة تقريباً ليجهّز الكنتور
      j = await fetch(u, { signal: ac.signal }).then(r => r.json()).finally(() => clearTimeout(t));
      if (j.error) throw new Error(j.error.message || "خطأ من الخادم");
    } catch (e) { const r = await offline(); if (r) return r; throw e; }
    const T = j.transform, dq = T ? (pt => { let x = 0, y = 0; return pt.map((q, i) => { if (i) { x += q[0]; y += q[1]; } else { x = q[0]; y = q[1]; } return [T.translate[0] + x * T.scale[0], T.translate[1] - y * T.scale[1]]; }); }) : (pt => pt);
    return CC[key] = (j.features || []).map(f => ({ z: parseFloat(String(f.attributes.ELEVATION).replace(/[^\d.\-]/g, "")), paths: (f.geometry.paths || []).flatMap(pt => clip(dq(pt), b)) })).filter(c => isFinite(c.z) && c.paths.length);
  }
  window.exportDXF = async function (sys, btn) {
    const P0 = typeof curParcel !== "undefined" ? curParcel : null; if (!P0 || !P0.geom) return;
    const ck = document.getElementById("dxfCont"), step = ck && ck.checked ? +(document.getElementById("dxfStep") || {}).value || 1 : 0;
    let cont = null;
    if (step) { const old = btn ? btn.textContent : ""; if (btn) { btn.disabled = true; btn.textContent = "…جاري جلب الكنتور (حوالي دقيقة)"; }
      try { cont = await contours(P0, step, +(document.getElementById("dxfMar") || {}).value || 30); }
      catch (e) { alert("تعذّر جلب الكنتور من جيومولج (" + (e.message || e) + "). رح يتصدّر الملف بدون كنتور."); }
      finally { if (btn) { btn.disabled = false; btn.textContent = old; } } }
    const ai = document.getElementById("dxfImg");
    if (ai && ai.checked) return exportWithImage(P0, sys, cont, btn);
    const { text, name } = dxf(P0, sys, cont);
    const b64 = btoa(unescape(encodeURIComponent(text)));
    if (window.AndroidBridge && AndroidBridge.saveFile) AndroidBridge.saveFile(name, b64, "application/dxf");
    else { const a = document.createElement("a"); a.href = "data:application/dxf;base64," + b64; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  };
  /* DXF + صورة جوية مربوطة بالإحداثيات، بملف مضغوط واحد (فكّه بنفس المجلد وافتح الـ DXF) */
  async function exportWithImage(P0, sys, cont, btn) {
    const old = btn ? btn.textContent : ""; const busy = t => { if (btn) { btn.disabled = true; btn.textContent = t; } };
    try {
      busy("…جاري تجهيز الصورة الجوية");
      const all = P0.geom.rings.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
      const mar = +(document.getElementById("dxfMar") || {}).value || 30;
      const bb = [Math.min(...xs) - mar, Math.min(...ys) - mar, Math.max(...xs) + mar, Math.max(...ys) + mar];
      const base = (typeof BASES !== "undefined" ? BASES : []).find(b => b.id === (typeof st !== "undefined" ? st.base : "") && b.svc) || (typeof BASES !== "undefined" ? BASES.find(b => b.svc) : null);
      const cm = base ? +((base.name.match(/(\d+) سم/) || [])[1] || 15) : 15;
      let mpp = Math.max(cm / 100, 0.1); const bw = bb[2] - bb[0], bh = bb[3] - bb[1];
      if (Math.max(bw, bh) / mpp > 4000) mpp = Math.max(bw, bh) / 4000;
      const Wp = Math.round(bw / mpp), Hp = Math.round(bh / mpp);
      const ao = base ? { svc: base.svc, maxZ: base.maxZ, svcName: base.name, maxTiles: 400 } : { maxTiles: 400 };
      let r = await aerialImage(bb, Wp, Hp, 28191, ao);
      if (r) { const r2 = await aerialImage(bb, Wp, Hp, 28191, ao); if (r2 && r2.name === r.name) r = r2; }   // مرة ثانية: البلاطات الناجحة محفوظة، وبيعيد بس اللي فشلت
      if (!r) { alert("تعذّر جلب الصورة الجوية. رح يتصدّر الملف بدون صورة."); const d = dxf(P0, sys, cont); return save(d.name, new Blob([d.text], { type: "application/dxf" })); }
      busy("…جاري تجهيز الملف");
      const tpl = await fetch("r2000-image.dxf").then(x => x.text());
      const tr = sys === "itm" ? (p => proj4("EPSG:28191", "EPSG:2039", p)) : (p => p);
      const ll = tr([bb[0], bb[1]]), lr = tr([bb[2], bb[1]]), ul = tr([bb[0], bb[3]]);
      const d0 = dxf(P0, sys, cont), file = ("aerial_" + String((P0.q && P0.q.plot) || (P0.attrs || {}).Plot_NO || (P0.attrs || {}).ParcelNumber || "") + "_" + String((P0.q && P0.q.bn) || (P0.attrs || {}).BLOCK_NO || (P0.attrs || {}).BlockNumber || "") + "_" + sys).replace(/[^A-Za-z0-9_-]/g, "") + ".jpg";
      const img = { file, w: Wp, h: Hp, ins: ll, u: [(lr[0] - ll[0]) / Wp, (lr[1] - ll[1]) / Wp], v: [(ul[0] - ll[0]) / Hp, (ul[1] - ll[1]) / Hp] };
      const d = dxf(P0, sys, cont, R2000(tpl, img));
      const jpg = await new Promise(ok => r.img.toBlob(ok, "image/jpeg", .9));
      // ملف world للبرامج الجغرافية (QGIS / Global Mapper)
      const tl = tr([bb[0], bb[3]]), jgw = [img.u[0], img.u[1], -img.v[0], -img.v[1], tl[0] + img.u[0] / 2 - img.v[0] / 2, tl[1] + img.u[1] / 2 - img.v[1] / 2].map(v => v.toFixed(8)).join("\r\n") + "\r\n";
      const zip = new JSZip();
      zip.file(d.name, d.text); zip.file(file, jpg); zip.file(file.replace(/\.jpg$/, ".jgw"), jgw);
      zip.file("اقرأني.txt", "فك الضغط بمجلد واحد، وافتح ملف الـ DXF بالأوتوكاد: الصورة الجوية بتطلع بطبقة AERIAL تحت القطعة، على إحداثياتها الحقيقية (" + (sys === "itm" ? "ITM" : "فلسطين 1923") + ").\r\nالصورة: " + r.name + "\r\nإذا ما طلعت الصورة: اكتب بالأوتوكاد XREF وحدد مسار الصورة من جديد.\r\n");
      const blob = await zip.generateAsync({ type: "blob", compression: "STORE" });
      await save(d.base + " مع صورة جوية.zip", blob);
    } catch (e) { alert("تعذّر التصدير: " + (e.message || e)); }
    finally { if (btn) { btn.disabled = false; btn.textContent = old; } }
  }
  async function save(name, blob) {
    const A = window.AndroidBridge;
    if (A && A.saveBegin) {
      const b64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(",")[1] || ""); f.onerror = no; f.readAsDataURL(b); });
      if (!A.saveBegin(name, blob.type || "application/octet-stream")) throw new Error("تعذّر إنشاء الملف");
      const CH = 3 * 1048576; for (let o = 0; o < blob.size; o += CH) if (!A.saveChunk(await b64(blob.slice(o, o + CH)))) throw new Error("تعذّرت الكتابة");
      A.saveEnd(name); return;
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  window.__contours = contours; window.__dxfFull = (sys, cont) => dxf(curParcel, sys, cont).text; window.__dxfR2000 = (sys, cont, tpl, img) => dxf(curParcel, sys, cont, R2000(tpl, img));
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
