/* نسخة محفوظة على الهاتف من طبقات جيومولج (بدون الصور الجوية)، تُنزَّل على مهل وعلى عدة أيام،
   وتُستعمل لما يسكّر جيومولج أو ما يكون في نت: القطع، الأحواض، الكنتور، المخططات الهيكلية، أ ب ج، أراضي الدولة…
   التخزين مضغوط: الإحداثيات كفروقات صحيحة (varint) بدقة 1 سم للقطع و10 سم للكنتور، ومفهرسة بمربعات 1 كم. */
(function () {
  "use strict";
  const REST = "https://orthophotos.geomolg.ps/adaptor/rest/services/";
  const CELL = 1000;
  // ترتيب التنزيل: الصغير أولاً، بعدين القطع، وآخر إشي الكنتور كل 1 م (أكبرها)
  const LAYERS = [
    { id: "blkR", svc: "Blocks_02", lid: 0, ar: "أحواض التسوية", name: "Blocks-Registered  | أحواض التسوية", f: ["GOV_A", "VILLAGE_A", "BLOCK_NO", "BLOCK_A", "SUB_BLOCK_NO", "SUB_BLOCK_A"], q: .01, page: 1000 },
    { id: "blkN", svc: "Blocks_02", lid: 1, ar: "الأحواض الطبيعية", name: "Blocks-Non-Registered  |  الاحواض الطبيعية", f: ["BlockNumber", "BlockName_Arabic", "CommunityName_Arabic"], q: .01, page: 1000 },
    { id: "abc", svc: "ABC_Areas_JurisdictionBorders_07", lid: 0, ar: "مناطق أ، ب، ج", name: "Jurisdiction Borders: Areas A, B, C | حدود الصلاحيات: مناطق أ، ب، ج-المعتمدة", f: ["LandClassificationValue_Arabic"], q: .1, page: 100 },
    { id: "com", svc: "Communities_06", lid: 1, ar: "أسماء البلدات", name: "Communities |  التجمعات الفلسطينية", f: ["CommunityName_Arabic", "GovernorateName_Arabic", "CommunityClassification_Arabic"], q: .1, page: 1000 },
    { id: "stR", svc: "StateLand_02", lid: 0, ar: "أراضي الدولة المسجلة", name: "Registered State Lands | اراضي الدولة المسجلة - غير دقيقة", f: ["ValueName_Arabic"], q: .1, page: 500 },
    { id: "stS", svc: "StateLand_02", lid: 1, ar: "أراضي الدولة المعلنة", name: "Surveyed State Lands | اراضي الدولة المعلنة - غير دقيقة", f: ["ValueName_Arabic"], q: .1, page: 500 },
    { id: "nat", svc: "NaturalReserves_old_03", lid: 0, ar: "المحميات الطبيعية", name: "Natural Reserves |  المحميات الطبيعي - قديم", f: ["SiteName_Arabic", "NaturalReserveValue_Arabic"], q: .1, page: 100 },
    { id: "agri", svc: "AgriculturalLandClassification_old_05", lid: 1, ar: "التصنيف الزراعي", name: "Agricultural Land Classification | تصنيف الاراضي حسب القيمة الزراعية", f: ["AgriculturalValue_Arabic"], q: .5, page: 4 },
    { id: "ump", svc: "UrbanMasterPlans_Approved_03", lid: 4, oid: "A1_1_UMPs_Approved_03.OBJECTID", ar: "المخططات الهيكلية", name: "Approved Urban Master Plans | المخططات الهيكلية المصدقة",
      f: ["A1_1_UMPs_Approved_03.LandUse_Arabic", "A1_1_UMPs_Approved_03.CommunityName_Arabic", "A1_1_UMPs_Approved_03.ApprovalYear", "A1_1_UMPs_Approved_03.ProjectNumber", "A1_1_UMPs_Approved_03.Status_Arabic", "Regulations_02.التصنيف", "Regulations_02.مساحة_قطعة_الارض_بالمتر_المربع", "Regulations_02.النسبه_المئويه_السطحية", "Regulations_02.النسبه_المئويه_الطابقيه"], q: .05, page: 500 },
    { id: "pla", svc: "Parcels_All_PLA", lid: 0, ar: "قطع الطابو", name: "Parcels -Registered- Source: PLA | قطع الاراضي -تسوية- المصدر: سلطة الاراضي", f: ["GOV_A", "VILLAGE_A", "BLOCK_A", "BLOCK_NO", "SUB_BLOCK_NO", "Plot_NO", "Final_Plot"], q: .01, page: 1000,
      key: a => keyOf(a.VILLAGE_A, a.BLOCK_NO, a.SUB_BLOCK_NO || 0, a.Plot_NO) },
    { id: "parR", svc: "ParcelsRegistered_11", lid: 0, ar: "قطع التسوية", name: "Parcels-Registered  | قطع اراضي التسوية", f: ["ParcelNumber", "BlockNumber", "QuarterNumber", "CommunityName_Arabic", "BlockName_Arabic", "GovernorateName_Arabic", "RegistrationType_Arabic"], q: .01, page: 1000,
      key: a => keyOf("", a.BlockNumber, 0, a.ParcelNumber) },
    { id: "c5", svc: "ContourLines_02", lid: 1, ar: "الكنتور كل 5 م", name: "Contours 5 meters | خطوط الكنتور كل 5 متر ارتفاع", f: ["ELEVATION"], q: .1, page: 1000 },
    { id: "c1", svc: "ContourLines_02", lid: 0, ar: "الكنتور كل 1 م", name: "Contours 1 meters  | خطوط الكنتور كل 1 متر ارتفاع", f: ["ELEVATION"], q: .1, page: 1000 }
  ];
  const BY = Object.fromEntries(LAYERS.map(l => [l.id, l]));
  const norm = s => String(s == null ? "" : s).trim().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ");
  const keyOf = (v, b, sb, p) => norm(v) + "|" + (+b || 0) + "|" + (+sb || 0) + "|" + String(p == null ? "" : p).trim();

  /* ---------- IndexedDB ---------- */
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((ok, no) => {
      const r = indexedDB.open("geo-offline", 1);
      r.onupgradeneeded = () => { const d = r.result; const f = d.createObjectStore("f", { keyPath: "k" }); f.createIndex("s", "s"); d.createObjectStore("c", { keyPath: "k" }); d.createObjectStore("j", { keyPath: "id" }); };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
    return dbp;
  }
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  async function tx(stores, mode, fn) { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(stores, mode); let out; Promise.resolve(fn(t)).then(v => out = v, no); t.oncomplete = () => ok(out); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); }

  /* ---------- ترميز الإحداثيات ---------- */
  function encode(parts, q) {
    const out = []; const put = v => { v = v < 0 ? (-v) * 2 - 1 : v * 2; while (v >= 128) { out.push((v % 128) | 128); v = Math.floor(v / 128); } out.push(v); };
    put(parts.length); let px = 0, py = 0;
    parts.forEach(p => { put(p.length); p.forEach(([x, y]) => { const X = Math.round(x / q), Y = Math.round(y / q); put(X - px); put(Y - py); px = X; py = Y; }); });
    return new Uint8Array(out);
  }
  function decode(b, q) {
    let i = 0; const get = () => { let v = 0, m = 1, c; do { c = b[i++]; v += (c & 127) * m; m *= 128; } while (c & 128); return v % 2 ? -(v + 1) / 2 : v / 2; };
    const n = get(), parts = []; let px = 0, py = 0;
    for (let k = 0; k < n; k++) { const m = get(), p = new Array(m); for (let j = 0; j < m; j++) { px += get(); py += get(); p[j] = [+(px * q).toFixed(3), +(py * q).toFixed(3)]; } parts.push(p); }
    return parts;
  }
  const partsOf = g => g ? (g.rings || g.paths || (g.x != null ? [[[g.x, g.y]]] : [])) : [];
  function bboxOf(parts) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; parts.forEach(p => p.forEach(([x, y]) => { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; })); return [a, b, c, d]; }
  function cellsOf(b) { const x0 = Math.floor(b[0] / CELL), y0 = Math.floor(b[1] / CELL), x1 = Math.floor(b[2] / CELL), y1 = Math.floor(b[3] / CELL); if ((x1 - x0 + 1) * (y1 - y0 + 1) > 64) return null; const out = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push(x + "|" + y); return out; }

  /* ---------- حفظ صفحة من العناصر ---------- */
  async function storePage(L, feats) {
    const oidF = L.oid || "OBJECTID", cells = {};
    const recs = [];
    feats.forEach(f => {
      const a = f.attributes || {}, o = a[oidF]; if (o == null) return;
      const parts = partsOf(f.geometry); if (!parts.length || !parts[0].length) return;
      const b = bboxOf(parts).map(v => Math.round(v * 10) / 10), cs = cellsOf(b);
      const r = { k: L.id + "|" + o, l: L.id, o, b, a: L.f.map(n => a[n] == null ? null : a[n]), g: encode(parts, L.q) };
      if (L.key) r.s = L.id + "#" + L.key(a);
      recs.push(r);
      (cs ? cs.map(c => L.id + "|" + c) : [L.id + "|big"]).forEach(k => (cells[k] = cells[k] || []).push(o));
    });
    await tx(["f", "c"], "readwrite", async t => {
      const F = t.objectStore("f"), C = t.objectStore("c");
      recs.forEach(r => F.put(r));
      await Promise.all(Object.entries(cells).map(async ([k, ids]) => { const old = await req(C.get(k)); C.put({ k, ids: old ? old.ids.concat(ids) : ids }); }));
    });
    return recs.length;
  }

  /* ---------- حالة التنزيل ---------- */
  const getJob = id => tx(["j"], "readonly", t => req(t.objectStore("j").get(id))).then(j => j || { id, last: -1, got: 0, total: null, done: false, bytes: 0 });
  const putJob = j => tx(["j"], "readwrite", t => { t.objectStore("j").put(j); });
  const jobs = () => Promise.all(LAYERS.map(l => getJob(l.id)));

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function getJSON(url) {
    let lastErr;
    for (let k = 0; k < 4; k++) {
      try {
        const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 90000);
        const r = await fetch(url, { signal: ac.signal }).finally(() => clearTimeout(tm));
        const txt = await r.text(), j = JSON.parse(txt);
        if (j.error) { if (/token/i.test(j.error.message || "") && window.geoToken) { await window.geoToken(true); throw new Error("token"); } throw new Error(j.error.message || "server"); }
        return { j, size: txt.length };
      } catch (e) { lastErr = e; await sleep(k === 0 ? 5000 : 20000 * k); }
    }
    throw lastErr;
  }
  const today = () => new Date().toISOString().slice(0, 10);
  function dayCount(add) { let c = {}; try { c = JSON.parse(localStorage.getItem("geo-off-day") || "{}"); } catch (e) {} if (c.d !== today()) c = { d: today(), n: 0 }; if (add) { c.n += add; try { localStorage.setItem("geo-off-day", JSON.stringify(c)); } catch (e) {} } return c.n; }

  let running = false, stopFlag = false;
  /* تنزيل على مهل: طلب واحد كل مرة، واستراحة بين الطلبات، وحد يومي */
  async function run(o) {
    if (running) return; running = true; stopFlag = false;
    const ids = o.layers || LAYERS.map(l => l.id), on = o.onProgress || (() => {});
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    try {
      for (const L of LAYERS) {
        if (!ids.includes(L.id)) continue;
        let j = await getJob(L.id); if (j.done) continue;
        if (j.total == null) { try { const { j: c } = await getJSON(REST + L.svc + "/MapServer/" + L.lid + "/query?where=1%3D1&returnCountOnly=true&f=json"); j.total = c.count; await putJob(j); } catch (e) {} }
        while (!j.done) {
          if (stopFlag) { on({ state: "paused" }); return; }
          if (o.dailyCap && dayCount() >= o.dailyCap) { on({ state: "cap" }); return; }
          on({ state: "run", layer: L.id, job: j });
          const oid = L.oid || "OBJECTID";
          const q = new URLSearchParams({ where: `${oid} > ${j.last}`, orderByFields: oid + " ASC", resultRecordCount: L.page, outFields: [oid].concat(L.f).join(","),
            returnGeometry: "true", outSR: 28191, geometryPrecision: L.q >= .1 ? 1 : 2, f: "json" });
          let res;
          try { res = await getJSON(REST + L.svc + "/MapServer/" + L.lid + "/query?" + q); }
          catch (e) { on({ state: "error", layer: L.id, msg: String(e.message || e) }); return; }
          dayCount(1);
          const feats = res.j.features || [];
          if (!feats.length) { j.done = true; j.upd = Date.now(); await putJob(j); break; }
          j.got += await storePage(L, feats);
          j.last = Math.max(...feats.map(f => +f.attributes[oid] || 0), j.last); j.bytes += res.size; j.upd = Date.now();
          if (!res.j.exceededTransferLimit && feats.length < L.page) j.done = true;
          await putJob(j); on({ state: "run", layer: L.id, job: j });
          await sleep(o.delay || 3000);
        }
      }
      on({ state: "done" });
    } finally { running = false; }
  }

  /* ---------- القراءة ---------- */
  async function query(id, bb, max) {
    const L = BY[id]; if (!L) return [];
    const x0 = Math.floor(bb[0] / CELL), y0 = Math.floor(bb[1] / CELL), x1 = Math.floor(bb[2] / CELL), y1 = Math.floor(bb[3] / CELL);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > (max || 900)) return null;
    const keys = [id + "|big"]; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) keys.push(id + "|" + x + "|" + y);
    return tx(["c", "f"], "readonly", async t => {
      const C = t.objectStore("c"), F = t.objectStore("f");
      const cs = await Promise.all(keys.map(k => req(C.get(k))));
      const oids = [...new Set(cs.filter(Boolean).flatMap(c => c.ids))];
      const rs = await Promise.all(oids.map(o => req(F.get(id + "|" + o))));
      return rs.filter(r => r && r.b[0] <= bb[2] && r.b[2] >= bb[0] && r.b[1] <= bb[3] && r.b[3] >= bb[1]).map(r => feat(L, r));
    });
  }
  function feat(L, r, noGeom) { const a = {}; L.f.forEach((n, i) => a[n] = r.a[i]); a[L.oid || "OBJECTID"] = r.o; return { attributes: a, parts: noGeom ? null : decode(r.g, L.q), bbox: r.b }; }
  async function byKey(id, v, b, sb, p) {
    const L = BY[id]; const rs = await tx(["f"], "readonly", t => req(t.objectStore("f").index("s").getAll(id + "#" + keyOf(v, b, sb, p))));
    return (rs || []).map(r => feat(L, r));
  }
  async function scan(id, test, noGeom) {   // للطبقات الصغيرة فقط (الأحواض…)
    const L = BY[id], out = [];
    await tx(["f"], "readonly", t => new Promise(ok => { const c = t.objectStore("f").openCursor(IDBKeyRange.bound(id + "|", id + "|\uffff")); c.onsuccess = () => { const cur = c.result; if (!cur) return ok(); const f = feat(L, cur.value, true); if (test(f.attributes)) { if (!noGeom) f.parts = decode(cur.value.g, L.q); out.push(f); } cur.continue(); }; }));
    return out;
  }
  function inRing(pt, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function segD(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
  async function at(id, x, y, tol) {
    const L = BY[id], fs = await query(id, [x - tol, y - tol, x + tol, y + tol]) || [];
    const line = /^c\d/.test(id), pt = id === "com";
    return fs.filter(f => {
      if (pt) return Math.hypot(f.parts[0][0][0] - x, f.parts[0][0][1] - y) <= tol;
      if (line) return f.parts.some(p => p.some((q, i) => i && segD([x, y], p[i - 1], q) <= tol));
      let c = false; f.parts.forEach(r => { if (inRing([x, y], r)) c = !c; }); return c;
    }).map(f => Object.assign(f, { layer: L }));
  }
  async function stats() { const js = await jobs(); let est = null; try { est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (e) {} return { jobs: js, usage: est && est.usage, quota: est && est.quota }; }
  async function has(id) { const j = await getJob(id); return j.got > 0; }
  async function reset(id) {
    await tx(["f", "c", "j"], "readwrite", t => { const r = IDBKeyRange.bound(id + "|", id + "|\uffff"); t.objectStore("f").delete(r); t.objectStore("c").delete(r); t.objectStore("j").delete(id); });
  }
  window.GeoOff = { LAYERS, BY, run, stop: () => { stopFlag = true; }, isRunning: () => running, query, at, byKey, scan, stats, has, reset, jobs, dayCount: () => dayCount(0), norm, keyOf };
})();
