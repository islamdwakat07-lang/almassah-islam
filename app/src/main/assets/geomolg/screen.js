/* طباعة ما يظهر على شاشة GEO إسلام الآن كـ PDF (بدون اختيار قطعة):
   الصورة الجوية لنفس المستطيل + الطبقات المفعّلة + القطعة المحددة وأطوالها إن وجدت + سهم الشمال ومقياس الرسم والإحداثيات */
(function () {
  "use strict";
  const ldBlob = (u, ms = 25000) => new Promise(ok => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    fetch(u, { signal: ac.signal }).then(r => r.ok ? r.blob() : null).then(b => { clearTimeout(t); if (!b || !/^image\//.test(b.type)) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = URL.createObjectURL(b); }).catch(() => { clearTimeout(t); ok(null); }); });
  function niceStep(v) { const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }
  async function printScreen(btn) {
    const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = "…";
    try {
      const sz = map.getSize(), K = 2, W = sz.x * K, H = sz.y * K;
      const a = toXY(map.containerPointToLatLng([0, sz.y])), b = toXY(map.containerPointToLatLng([sz.x, 0]));
      const bbox = [a[0], a[1], b[0], b[1]], mpp = (b[0] - a[0]) / W;
      const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
      g.fillStyle = "#e9e4d6"; g.fillRect(0, 0, W, H);
      // 1) الصورة الجوية
      const base = (typeof BASES !== "undefined" ? BASES : []).find(x => x.id === st.base) || {};
      if (base.id !== "none" && window.aerialImage) {
        const r = await aerialImage(bbox, W, H, 28191, { year: base.esri ? "2022" : base.id }).catch(() => null);
        if (r && r.img) g.drawImage(r.img, 0, 0, W, H);
      }
      // 2) الطبقات المفعّلة (نفس طلب الخادم بحجم الطباعة)
      for (const svcName of Object.keys(services || {})) {
        const s = services[svcName]; if (!s.added || !s.layer.ids.length) continue; const sv = s.layer.svc;
        const u = (sv.base || REST) + sv.svc + "/MapServer/export?bbox=" + bbox.join(",") + "&bboxSR=28191&imageSR=28191&size=" + W + "," + H +
          "&dpi=192&format=png32&transparent=true&layers=show:" + s.layer.ids.join(",") + "&f=image" + (sv.tk ? "&token=" + TK : "");
        const im = await ldBlob(u); if (im) g.drawImage(im, 0, 0, W, H);
      }
      // 3) القطعة المحددة وأطوالها والدبابيس
      const P = ll => { const p = map.latLngToContainerPoint(ll); return [p.x * K, p.y * K]; };
      map.eachLayer(l => {
        if (l instanceof L.Polygon && l.getLatLngs) {
          const o = l.options; g.beginPath();
          (Array.isArray(l.getLatLngs()[0]) ? l.getLatLngs() : [l.getLatLngs()]).forEach(r => (Array.isArray(r[0]) ? r : [r]).forEach(rr => rr.forEach((q, i) => { const [x, y] = P(q); i ? g.lineTo(x, y) : g.moveTo(x, y); })));
          g.closePath(); if (o.fill !== false && o.fillOpacity) { g.globalAlpha = o.fillOpacity; g.fillStyle = o.fillColor || o.color; g.fill(); g.globalAlpha = 1; }
          g.lineWidth = (o.weight || 3) * K; g.strokeStyle = o.color || "#e11d1d"; g.lineJoin = "round"; g.stroke();
        } else if (l instanceof L.CircleMarker) {
          const [x, y] = P(l.getLatLng()), o = l.options; g.beginPath(); g.arc(x, y, (o.radius || 5) * K, 0, 7); g.fillStyle = o.fillColor || "#e11d1d"; g.fill(); g.lineWidth = (o.weight || 1) * K; g.strokeStyle = o.color || "#fff"; g.stroke();
        } else if (l instanceof L.Marker && l._icon && l._icon.textContent.trim() && l._icon.style.visibility !== "hidden") {
          const [x, y] = P(l.getLatLng()), t = l._icon.textContent.trim(), fs = 12 * K; g.font = `700 ${fs}px "IBM Plex Sans Arabic",Tahoma,sans-serif`;
          const w = g.measureText(t).width + 8 * K; g.fillStyle = "rgba(255,255,255,.92)"; g.fillRect(x - w / 2, y - fs * .75, w, fs * 1.5); g.fillStyle = "#b91c1c"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y);
        }
      });
      // 4) سهم الشمال + مقياس + إحداثيات الزوايا
      const u = Math.min(W, H) / 100;
      g.save(); g.translate(W - 9 * u, 11 * u); g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.arc(0, 0, 7 * u, 0, 7); g.fill();
      g.fillStyle = "#b91c1c"; g.beginPath(); g.moveTo(0, -5.5 * u); g.lineTo(2.6 * u, 2.5 * u); g.lineTo(0, 1 * u); g.lineTo(-2.6 * u, 2.5 * u); g.closePath(); g.fill();
      g.fillStyle = "#111"; g.font = `700 ${3.2 * u}px Tahoma`; g.textAlign = "center"; g.fillText("N", 0, 5.8 * u); g.restore();
      const len = niceStep(W * mpp * 0.22), px = len / mpp, x0 = 4 * u, y0 = H - 5 * u;
      g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(x0 - u, y0 - 5 * u, px + 2 * u + 10 * u, 7.5 * u);
      g.fillStyle = "#111"; g.fillRect(x0, y0 - u, px, u * .9); g.fillRect(x0, y0 - 2.2 * u, u * .5, 2.2 * u); g.fillRect(x0 + px - u * .5, y0 - 2.2 * u, u * .5, 2.2 * u);
      g.font = `700 ${2.6 * u}px Tahoma`; g.textAlign = "left"; g.fillText((len >= 1000 ? len / 1000 + " km" : len + " m"), x0, y0 - 2.6 * u);
      // 5) PDF
      const land = W > H, pw = land ? 297 : 210, ph = land ? 210 : 297, m = 10, top = 16, bot = 12;
      const aw = pw - 2 * m, ah = ph - top - bot, s = Math.min(aw / W, ah / H), iw = W * s, ih = H * s, ix = (pw - iw) / 2, iy = top;
      const doc = new jspdf.jsPDF({ unit: "mm", format: "a4", orientation: land ? "l" : "p", compress: true });
      doc.addImage(c.toDataURL("image/jpeg", 0.9), "JPEG", ix, iy, iw, ih, undefined, "FAST");
      doc.setDrawColor(12, 59, 38); doc.setLineWidth(0.6); doc.rect(ix, iy, iw, ih);
      // العناوين كصورة (لدعم العربي)
      const hd = document.createElement("canvas"); hd.width = 2400; hd.height = 140; const h = hd.getContext("2d");
      h.fillStyle = "#0c3b26"; h.font = '700 64px "IBM Plex Sans Arabic",Tahoma,sans-serif'; h.textAlign = "right"; h.direction = "rtl"; h.fillText("GEO إسلام — مخطط الموقع", 2390, 70);
      const cx = (bbox[0] + bbox[2]) / 2, cy = (bbox[1] + bbox[3]) / 2, itm = proj4("EPSG:28191", "EPSG:2039", [cx, cy]);
      h.font = '500 40px "IBM Plex Sans Arabic",Tahoma,sans-serif'; h.fillStyle = "#333"; h.textAlign = "left"; h.direction = "ltr";
      h.fillText(`Center  PG: ${cx.toFixed(0)} / ${cy.toFixed(0)}    ITM: ${itm[0].toFixed(0)} / ${itm[1].toFixed(0)}`, 10, 120);
      doc.addImage(hd.toDataURL("image/png"), "PNG", m, 3, pw - 2 * m, (pw - 2 * m) * 140 / 2400);
      const scaleDen = Math.round((W * mpp) / (iw / 1000)); const ft = document.createElement("canvas"); ft.width = 2400; ft.height = 70; const fg = ft.getContext("2d");
      fg.fillStyle = "#555"; fg.font = '500 36px "IBM Plex Sans Arabic",Tahoma,sans-serif'; fg.textAlign = "right"; fg.direction = "rtl";
      fg.fillText(`مقياس تقريبي 1:${scaleDen.toLocaleString("en-US")} · ${new Date().toLocaleDateString("en-GB")} · المصدر: جيومولج · المهندس إسلام دويكات`, 2390, 50);
      doc.addImage(ft.toDataURL("image/png"), "PNG", m, ph - bot + 2, pw - 2 * m, (pw - 2 * m) * 70 / 2400);
      const name = `GEO إسلام - مخطط الشاشة ${new Date().toISOString().slice(0, 10)}.pdf`;
      if (window.AndroidBridge && AndroidBridge.saveFile) AndroidBridge.saveFile(name, doc.output("datauristring").split(",")[1], "application/pdf");
      else doc.save(name);
    } catch (e) { alert("تعذّرت الطباعة: " + (e.message || e)); }
    finally { btn.disabled = false; btn.innerHTML = old; }
  }
  const Ctl = L.Control.extend({ options: { position: "topleft" }, onAdd() {
    const box = L.DomUtil.create("div", "leaflet-bar leaflet-control"), b = L.DomUtil.create("button", "locBtn", box);
    b.type = "button"; b.title = "طباعة الشاشة PDF"; b.setAttribute("aria-label", "طباعة الشاشة PDF"); b.style.fontSize = "17px"; b.innerHTML = "🖨";
    b.addEventListener("click", () => printScreen(b)); L.DomEvent.disableClickPropagation(box); return box; } });
  new Ctl().addTo(map);
  window.printScreenPDF = () => printScreen(document.querySelector('[aria-label="طباعة الشاشة PDF"]'));
})();
