// كل الحسابات هنا دوال نقية: لا تلمس الشاشة ولا التخزين
import { STAGES, PHASES } from '../data/stages.js';
import { geometry } from './geometry.js';
import { COST_ITEMS } from '../data/costItems.js';

/** يحوّل أي إدخال (أرقام عربية، فواصل، فراغ) إلى رقم غير سالب؛ والقيمة غير الصالحة = 0 */
export function num(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : 0;
  const s = String(v ?? '')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/٫/g, '.').replace(/[٬,\s]/g, '');
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
/** قسمة آمنة: المقام الصفري يعطي 0 */
export const div = (a, b) => (b > 0 && Number.isFinite(a) ? a / b : 0);
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);

export const priceKey = (def, level) => (typeof def.p === 'number' ? def.key : `${def.key}:${level}`);

/** الكمية المقترحة من القياسات: الأطنان لأقرب عُشر، وغيرها لأعلى رقم صحيح */
export function suggestQty(def, g) {
  if (typeof def.q === 'number') return def.q;
  const v = def.q(g);
  return def.unit === 'طن' ? Math.round(v * 10) / 10 : Math.ceil(v - 1e-9);
}
export const suggestPrice = (def, level, prices = {}) => prices[priceKey(def, level)] ?? (typeof def.p === 'number' ? def.p : def.p[level]);

/** قاعدة التطبيق كلها: الكمية × سعر الوحدة */
export const lineTotal = (qty, price) => Math.round(num(qty) * num(price));

/** كل بنود المشروع جاهزة للعرض، الجاهزة منها ثم ما أضافه المستخدم */
export function costLines(project, geo) {
  const { prices } = project;
  const ready = COST_ITEMS.map((def) => {
    const c = project.cost[def.key], sq = suggestQty(def, geo), sp = suggestPrice(def, project.level, prices);
    const qty = c.qty ?? sq, price = c.price ?? sp;
    return { id: def.key, def, sec: def.sec, st: def.st, name: def.name, unit: def.unit, tip: def.tip, on: c.on, qty, price, fromArea: typeof def.q === 'function',
      sq, sp, changed: qty !== sq || price !== sp, total: lineTotal(qty, price) };
  });
  return [...ready, ...project.extra.map((x) => ({ ...x, custom: true, total: lineTotal(x.qty, x.price) }))];
}

export function stageProgress(s) {
  if (s.status === 'done') return 1;
  return clamp01(div(s.items.filter((i) => i.done).length, s.items.length));
}

/** الحساب الكامل للمشروع، ومنه تقرأ كل الشاشات والتقرير */
export function summarize(project, today) {
  const geo = geometry(project), lines = costLines(project, geo);
  const total = (f) => sum(lines, (l) => (l.on && f(l) ? l.total : 0));
  const spentBy = {};
  for (const e of project.expenses) spentBy[e.stageId] = (spentBy[e.stageId] || 0) + num(e.amount);

  const stages = STAGES.map((def) => {
    const st = project.stages[def.id], own = lines.filter((l) => l.st === def.id);
    const active = own.some((l) => l.on), est = total((l) => l.st === def.id), spent = spentBy[def.id] || 0;
    return { ...def, ...st, active, est, spent, lines: own.filter((l) => l.on), progress: stageProgress(st),
      left: st.items.filter((i) => !i.done).length,
      late: active && st.status !== 'done' && !!st.due && st.due < today,
      over: active && spent > est };
  });
  const act = stages.filter((s) => s.active);
  const est = total(() => true), spent = sum(project.expenses, (e) => num(e.amount));
  const mean = (list) => clamp01(div(sum(list, (s) => s.progress), list.length));
  return {
    geo, area: geo.area, lines, stages, est, spent, left: est - spent, spentShare: div(spent, est), progress: mean(act),
    activeCount: act.length, doneCount: act.filter((s) => s.status === 'done').length, lateCount: act.filter((s) => s.late).length,
    current: act.find((s) => s.status === 'doing') || act.find((s) => s.status !== 'done') || null,
    phases: PHASES.map((p) => {
      const list = stages.filter((s) => s.ph === p.id), a = list.filter((s) => s.active), sp = sum(list, (s) => s.spent), e = total((l) => l.sec === p.id);
      return { ...p, active: a.length > 0 || e > 0, count: a.length, done: a.filter((s) => s.status === 'done').length, est: e, spent: sp, spentShare: div(sp, spent), progress: mean(a) };
    }),
  };
}

export const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');
export const fmtQty = (n) => num(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const pct = (x) => Math.round((x || 0) * 100) + '%';
export function todayStr(d = new Date()) {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
export const showDate = (s) => (/^\d{4}-\d\d-\d\d$/.test(s || '') ? s.split('-').reverse().join('/') : 'بلا تاريخ');
