/* GeoMOLG changes its access key from time to time. This fetches the current key from GeoMOLG's own
   public parcel-search site and keeps it for a few hours, so protected layers (2024/2025 photos,
   Land Authority parcels, agricultural value…) keep working. */
(function () {
  const KEY = "geomolg-token-v1", R = "https://geomolg.ps/Geocortex/Essentials/REST/sites/";
  // several public GeoMOLG sites publish the same key; small ones first, the big main site last
  const SOURCES = ["ParcelSearch", "test", "A5_mm", "qqqqqqqq", "A3"].map(s => R + s + "/map?f=json");
  const TEST = "https://orthophotos.geomolg.ps/adaptor/rest/services/Parcels_All_PLA/MapServer?f=json&token=";
  const cbs = {}; let seq = 0;
  function hook() {   // chain onto the page's own native-http callback (installed at call time, so page scripts may load later)
    if (window.onNativeHttp && window.onNativeHttp.__tk) return;
    const prev = window.onNativeHttp;
    const f = (id, status, text) => { if (cbs[id]) { const c = cbs[id]; delete cbs[id]; c({ status, text: String(text || "") }); } else if (prev) prev(id, status, text); };
    f.__tk = 1; window.onNativeHttp = f;
  }
  function get(url) {
    hook();
    if (window.AndroidBridge && AndroidBridge.httpGet) return new Promise((ok, no) => { const id = "tk" + (++seq); cbs[id] = r => r.status === -1 ? no(new Error(r.text)) : ok(r); try { AndroidBridge.httpGet(id, url, false); } catch (e) { delete cbs[id]; no(e); } });
    return fetch(url).then(async r => ({ status: r.status, text: await r.text() }));
  }
  const read = () => { try { const c = JSON.parse(localStorage.getItem(KEY) || "null"); if (c && c.t && !c.list) c.list = [{ t: c.t, at: c.at }]; return c; } catch (e) { return null; } };
  const write = (t, c) => { const list = [{ t, at: Date.now() }, ...((c && c.list) || []).filter(x => x.t !== t)].slice(0, 6); try { localStorage.setItem(KEY, JSON.stringify({ t, at: Date.now(), list })); } catch (e) {} };
  const pick = txt => { const m = String(txt).match(/orthophotos\.geomolg\.ps[^"]*?token=([A-Za-z0-9_\-.]+)/); return m ? m[1] : null; };
  async function valid(t) { try { const r = await get(TEST + encodeURIComponent(t)); return r.status === 200 && !/"error"/.test(r.text.slice(0, 200)); } catch (e) { return false; } }
  async function fresh(c) {
    for (const u of SOURCES) { try { const r = await get(u); const t = pick(r.text); if (t && await valid(t)) { write(t, c); return t; } } catch (e) {} }
    // GeoMOLG pages closed right now: an earlier key may still be accepted by the map servers
    for (const x of ((c && c.list) || [])) if (await valid(x.t)) { write(x.t, c); return x.t; }
    return null;
  }
  let pending = null;
  /* returns a working key; re-checked every few minutes */
  window.geoToken = function (force) {
    if (pending) return pending;
    pending = (async () => {
      const c = read();
      if (!force && c && c.t && Date.now() - c.at < 8 * 60e3) return c.t;
      if (!force && c && c.t && await valid(c.t)) { write(c.t, c); return c.t; }
      return (await fresh(c)) || (c && c.t) || "";
    })().finally(() => { setTimeout(() => { pending = null; }, 0); });
    return pending;
  };
  window.geoTokenNow = () => { const c = read(); return c && c.t || ""; };

  /* جيومولج صار يطلب المفتاح لكل الخدمات (الكنتور، الأحواض، الصور الجوية كلها…).
     هون بنضيف المفتاح الحالي تلقائياً لأي طلب لخوادم جيومولج: fetch وصور الخرائط والبلاطات،
     وبنبدّل أي مفتاح قديم مكتوب بالرابط بالمفتاح الجديد. */
  const GM = /^https:\/\/(orthophotos|sql)\.geomolg\.ps\/adaptor\/rest\/services\//i;
  function withTk(url, t) {
    if (typeof url !== "string" || !GM.test(url) || !t) return url;
    if (/[?&]token=/.test(url)) return url.replace(/([?&]token=)[^&#]*/, "$1" + encodeURIComponent(t));
    return url + (url.indexOf("?") >= 0 ? "&" : "?") + "token=" + encodeURIComponent(t);
  }
  window.geoWithToken = u => withTk(u, window.geoTokenNow());
  const of = window.fetch;
  if (of && !of.__gm) {
    const f = async function (input, init) {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      if (GM.test(url) && url.indexOf("/rest/services/Parcels_All_PLA/MapServer?f=json&token=") < 0) {
        let t = window.geoTokenNow(); if (!t) { try { t = await Promise.race([window.geoToken(), new Promise(r => setTimeout(() => r(""), 8000))]); } catch (e) {} }
        if (t) input = withTk(url, t);
      }
      return of.call(this, input, init);
    };
    f.__gm = 1; window.fetch = f;
  }
  try {
    const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    if (d && d.set && !d.set.__gm) {
      const set = function (v) { d.set.call(this, withTk(String(v), window.geoTokenNow())); }; set.__gm = 1;
      Object.defineProperty(HTMLImageElement.prototype, "src", { get: d.get, set, configurable: true, enumerable: d.enumerable });
    }
    const sa = Element.prototype.setAttribute;
    if (!sa.__gm) { const f2 = function (n, v) { if (this instanceof HTMLImageElement && String(n).toLowerCase() === "src") v = withTk(String(v), window.geoTokenNow()); return sa.call(this, n, v); }; f2.__gm = 1; Element.prototype.setAttribute = f2; }
  } catch (e) {}
  /* جهّز المفتاح من أول ما تفتح الصفحة، وجدّده كل كم دقيقة */
  try { window.geoToken(); setInterval(() => { try { window.geoToken(); } catch (e) {} }, 6 * 60e3); } catch (e) {}
})();
