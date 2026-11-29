/* تصدير القطعة DXF (صيغة R12 تفتح بكل إصدارات أوتوكاد) بإحداثيات حقيقية (فلسطين 1923 كما في جيومولج، أو ITM) — يفتح بالأوتوكاد مباشرة على مكانها */
(function () {
  "use strict";
  function dxf(P, sys) {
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
    [["PARCEL", 1], ["POINTS", 3], ["POINT_NO", 2], ["LENGTHS", 5], ["LABEL", 7]].forEach(([n, c]) => add(0, "LAYER", 2, n, 70, 0, 62, c, 6, "CONTINUOUS"));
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
    // التسمية في المركز
    const r0 = rings.slice().sort((a, b) => b.length - a.length)[0]; let cx = 0, cy = 0; r0.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= r0.length; cy /= r0.length;
    text(cx, cy + th * 1.4, th * 1.3, `${plot ? "P " + plot : ""}${bn != null ? "  B " + bn : ""}`.trim(), "LABEL", 0, true);
    text(cx, cy - th * 0.4, th * 1.1, area.toFixed(1) + " m2", "LABEL", 0, true);
    add(0, "ENDSEC", 0, "EOF");
    const name = [plot && "قطعة " + plot, bn != null && "حوض " + bn, vil].filter(Boolean).join(" - ") + (sys === "itm" ? " ITM" : " فلسطيني") + ".dxf";
    return { text: L.join("\r\n") + "\r\n", name: name.replace(/[\\/:*?"<>|]/g, "-") };
  }
  window.exportDXF = function (sys) {
    if (!window.curParcel && typeof curParcel === "undefined") return;
    const P = curParcel; if (!P || !P.geom) return;
    const { text, name } = dxf(P, sys);
    const b64 = btoa(unescape(encodeURIComponent(text)));
    if (window.AndroidBridge && AndroidBridge.saveFile) AndroidBridge.saveFile(name, b64, "application/dxf");
    else { const a = document.createElement("a"); a.href = "data:application/dxf;base64," + b64; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  };
  window.__dxfText = (sys) => dxf(curParcel, sys).text;
})();
