// تقرير A4: يُرسم على Canvas (فتظهر العربية صحيحة دائماً) ثم يُغلّف في ملف PDF
import { TYPES, FACADES, LEVELS, STATUS, STAGE_BY_ID } from '../data/stages.js';
import { APP_NAME } from './platform.js';
import { fmt, fmtQty, pct, showDate, todayStr, num } from './calc.js';

const W = 1240, H = 1754, M = 80, R = W - M, B = H - 100;
const G = '#0b3d2e', GOLD = '#c9a24a', INK = '#14241d', SUB = '#55655d', LINE = '#d5ddd8', RED = '#a5281b';

export async function drawReport(project, sum, cur = '₪') {
  await Promise.all(['700 40px "Alexandria Variable"', '400 22px "IBM Plex Sans Arabic"', '600 22px "IBM Plex Sans Arabic"'].map((f) => document.fonts.load(f, 'بنيان 12'))).catch(() => {});
  const pages = []; let c, y;
  const ltr = (t) => `\u2066${t}\u2069`; // يثبت ترتيب النطاقات داخل النص العربي
  const money = (n) => `${n < 0 ? '−' : ''}${fmt(Math.abs(n))} ${cur}`;
  function text(t, x, yy, { s = 22, b = 400, col = INK, al = 'right', f = '"IBM Plex Sans Arabic"', max } = {}) {
    c.font = `${b} ${s}px ${f}, "IBM Plex Sans Arabic", sans-serif`; c.fillStyle = col; c.textAlign = al; t = String(t);
    if (max && c.measureText(t).width > max) { while (t.length > 1 && c.measureText(t + '…').width > max) t = t.slice(0, -1); t += '…'; }
    c.fillText(t, x, yy);
  }
  const rect = (x, yy, w, h, col) => { c.fillStyle = col; c.fillRect(x, yy, w, h); };
  function page() {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; c = cv.getContext('2d');
    rect(0, 0, W, H, '#fff'); c.direction = 'rtl'; c.textBaseline = 'alphabetic'; pages.push(cv);
    const first = pages.length === 1; rect(0, 0, W, first ? 190 : 70, G); rect(0, first ? 190 : 70, W, 6, GOLD);
    if (first) {
      text(APP_NAME, R, 82, { s: 46, b: 700, col: '#fff', f: '"Alexandria Variable"' });
      text(`تقرير ملخص: ${project.name}${project.city ? '، ' + project.city : ''}`, R, 140, { s: 26, col: '#f0dfb2', max: 800 });
      text(showDate(todayStr()), M, 140, { s: 24, col: '#fff', al: 'left' });
    } else text(`${APP_NAME} | ${project.name}`, R, 46, { s: 24, b: 600, col: '#fff', max: 900 });
    y = first ? 250 : 130;
  }
  const room = (h) => { if (y + h > B) { page(); return true; } return false; };
  const title = (t) => { room(130); text(t, R, y + 26, { s: 30, b: 700, f: '"Alexandria Variable"', col: G }); y += 56; };
  function table(cols, rows) {
    const head = () => { rect(M, y, W - 2 * M, 44, '#eaf1ed'); cols.forEach((k) => text(k.t, k.x, y + 30, { s: 20, b: 600, al: k.al })); y += 44; };
    head();
    for (const r of rows) {
      if (room(42)) head();
      cols.forEach((k, i) => text(r.v[i], k.x, y + 29, { s: 20, al: k.al, max: k.max, b: r.bold ? 600 : 400, col: r.red === i ? RED : r.dim ? '#8b9891' : INK }));
      y += 42; rect(M, y - 1, W - 2 * M, 1, LINE);
    }
    y += 36;
  }
  page();
  const facts = [`المساحة ${fmt(sum.area)} م²`, `المحيط ${fmtQty(sum.geo.perimeter)} م`, `الأعمدة نحو ${sum.geo.columns}`, TYPES[project.type].name, ...(project.type !== 'finishing' ? [FACADES[project.facade]] : []), ...(project.type !== 'skeleton' ? ['تشطيب ' + LEVELS[project.level]] : [])];
  text(facts.join('  |  '), R, y + 10, { s: 23, b: 600, max: W - 2 * M }); y += 50;
  const kp = [['نسبة الإنجاز', pct(sum.progress)], ['التكلفة التقديرية', money(sum.est)], ['المصروف الفعلي', money(sum.spent)], [sum.left < 0 ? 'زيادة عن التقدير' : 'المتبقي', money(Math.abs(sum.left))]];
  kp.forEach(([a, b], i) => { const x = R - (i % 2) * 550, yy = y + Math.floor(i / 2) * 120; rect(x - 530, yy, 530, 104, '#f3f7f5'); text(a, x - 24, yy + 38, { s: 21, col: SUB }); text(b, x - 24, yy + 80, { s: 32, b: 700, f: '"Alexandria Variable"', col: i === 3 && sum.left < 0 ? RED : G, max: 480 }); });
  y += 275;
  title('الأقسام الأربعة');
  table([{ t: 'القسم', x: R - 14, al: 'right', max: 380 }, { t: 'الإنجاز', x: 720, al: 'right' }, { t: 'التقدير', x: 560, al: 'right' }, { t: 'الفعلي', x: M + 14, al: 'left' }],
    sum.phases.filter((p) => p.active || p.spent > 0).map((p) => ({ v: [p.name, pct(p.progress), money(p.est), money(p.spent)], red: p.spent > p.est ? 3 : -1 })));
  title('بنود التكلفة');
  const on = sum.lines.filter((l) => l.on);
  table([{ t: 'البند', x: R - 14, al: 'right', max: 440 }, { t: 'الكمية', x: 690, al: 'right', max: 210 }, { t: 'سعر الوحدة', x: 460, al: 'right' }, { t: 'التكلفة', x: M + 14, al: 'left' }],
    [...sum.phases.filter((p) => p.est > 0).flatMap((p) => [{ bold: true, v: [p.name, '', '', money(p.est)] }, ...on.filter((l) => l.sec === p.id).map((l) => ({ v: [l.name || 'بند جديد', `${fmtQty(l.qty)} ${l.unit}`, `${fmtQty(l.price)} ${cur}`, money(l.total)] }))]), { bold: true, v: ['الإجمالي', '', '', money(sum.est)] }]);
  title('المراحل');
  table([{ t: 'المرحلة', x: R - 14, al: 'right', max: 470 }, { t: 'الحالة', x: 650, al: 'right' }, { t: 'البنود', x: 500, al: 'right' }, { t: 'التقدير', x: 400, al: 'right' }, { t: 'الفعلي', x: M + 14, al: 'left' }],
    sum.stages.filter((s) => s.active || s.spent > 0).map((s) => ({ v: [`${s.id}. ${s.name}`, s.active ? (s.late ? 'متأخرة' : STATUS[s.status]) : 'غير مفعّلة', ltr(`${s.items.length - s.left} / ${s.items.length}`), money(s.est), money(s.spent)], red: s.late ? 1 : s.over ? 4 : -1, dim: !s.active })));
  if (project.expenses.length) {
    title('دفتر المصروفات');
    const list = [...project.expenses].sort((a, b) => (a.date < b.date ? -1 : 1));
    table([{ t: 'التاريخ', x: R - 14, al: 'right' }, { t: 'البند', x: 980, al: 'right', max: 400 }, { t: 'المرحلة', x: 560, al: 'right', max: 270 }, { t: 'المبلغ', x: M + 14, al: 'left' }],
      [...list.map((e) => ({ v: [showDate(e.date), e.item + (e.note ? ` (${e.note})` : ''), STAGE_BY_ID[e.stageId].name, money(num(e.amount))] })), { bold: true, v: ['المجموع', '', '', money(sum.spent)] }]);
  }
  if (window.drawStamp) { room(260); window.drawStamp(c, M + 125, y + 120, 115); } // ختم التطبيق من madani/pdfkit.js
  pages.forEach((cv, i) => { c = cv.getContext('2d'); rect(M, H - 70, W - 2 * M, 1, LINE); text('التقدير هو مجموع الكمية × سعر الوحدة للبنود المفعّلة، ولا يغني عن جدول كميات من مهندس.', R, H - 36, { s: 18, col: SUB }); text(ltr(`${i + 1} / ${pages.length}`), M, H - 36, { s: 18, col: SUB, al: 'left' }); });
  return pages.map((p) => p.toDataURL('image/jpeg', 0.9));
}

/** يغلّف صور JPEG في ملف PDF بمقاس A4 دون أي مكتبة */
export function toPdf(urls) {
  const enc = new TextEncoder(), parts = [], off = []; let len = 0;
  const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, f) => { off[n] = len; put(`${n} 0 obj\n`); f(); put('\nendobj\n'); };
  put('%PDF-1.4\n');
  obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>'));
  obj(2, () => put(`<</Type/Pages/Count ${urls.length}/Kids[${urls.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
  urls.forEach((u, i) => {
    const n = 3 + i * 3, jpg = Uint8Array.from(atob(u.split(',')[1]), (ch) => ch.charCodeAt(0)), cs = 'q 595 0 0 842 0 0 cm /I Do Q';
    obj(n, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`));
    obj(n + 1, () => put(`<</Length ${cs.length}>>stream\n${cs}\nendstream`));
    obj(n + 2, () => { put(`<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`); put(jpg); put('\nendstream'); });
  });
  const x = len, n = 3 + urls.length * 3;
  put(`xref\n0 ${n}\n0000000000 65535 f \n${Array.from({ length: n - 1 }, (_, i) => String(off[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
