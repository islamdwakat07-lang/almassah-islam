// شكل البيانات، التخزين المحلي، والتحقق من الملفات المستوردة
import { STAGES, STAGE_BY_ID, TYPES, FACADES, LEVELS, STATUS, PHASES } from '../data/stages.js';
import { COST_ITEMS, UNITS } from '../data/costItems.js';
import { num, todayStr } from './calc.js';
import { IN_APP } from './platform.js';

const KEY = 'bunyan-palestine-v1';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const str = (v, d = '', n = 400) => (typeof v === 'string' ? v.slice(0, n) : d);
const pick = (v, map, d) => (Object.hasOwn(map, v) ? v : d);
const isDate = (v) => (/^\d{4}-\d\d-\d\d$/.test(v || '') ? v : '');

/** قيمة null تعني: استخدم المقترح من المساحة أو السعر المبدئي */
const numOrNull = (v) => (v === null || v === undefined || v === '' ? null : num(v));
export const defaultOn = (def, p) => !def.off && TYPES[p.type].phases.includes(def.sec) && (!def.fac || def.fac === p.facade);
/** يضبط البنود المفعّلة حسب نوع البناء والواجهة */
export function applyPreset(p) { for (const def of COST_ITEMS) p.cost[def.key].on = defaultOn(def, p); }
const defaultStage = (s) => ({ status: 'todo', due: '', items: s.items.map((t, i) => ({ id: `d${i}`, text: t, done: false })) });

export function newProject(p = {}) {
  return cleanProject({ name: 'منزلي', city: 'نابلس', area: 180, type: 'turnkey', facade: 'stone', level: 'mid', ...p });
}
function cleanPrices(x) {
  const out = {};
  if (x && typeof x === 'object') for (const k of Object.keys(x)) if (COST_ITEMS.some((c) => c.key === k.split(':')[0])) out[k] = num(x[k]);
  return out;
}
/** يعيد بناء المشروع بقيم سليمة مهما كان مصدره */
function cleanProject(p) {
  const base = { type: pick(p.type, TYPES, 'turnkey'), facade: pick(p.facade, FACADES, 'stone') };
  return {
    ...base, id: str(p.id) || uid(), name: str(p.name, '', 80) || 'مشروع بلا اسم', city: str(p.city, '', 60), area: num(p.area),
    perimeter: numOrNull(p.perimeter), height: numOrNull(p.height), openings: numOrNull(p.openings), spacing: numOrNull(p.spacing),
    example: p.example === true, level: pick(p.level, LEVELS, 'mid'),
    prices: cleanPrices(p.prices), // أسعار البداية لهذا المشروع، فلا يتغير إن تغيرت «أسعاري»
    cost: Object.fromEntries(COST_ITEMS.map((def) => {
      const c = p.cost?.[def.key];
      // بند انفصل عن بند قديم: إن كان المستخدم كتب كمية القديم بيده فهي تشمله، فلا نحسبه مرتين
      if (!c && def.was && p.cost?.[def.was] && (p.cost[def.was].on === false || numOrNull(p.cost[def.was].qty) !== null)) return [def.key, { on: false, qty: null, price: null }];
      return [def.key, { on: typeof c?.on === 'boolean' ? c.on : defaultOn(def, base), qty: numOrNull(c?.qty), price: numOrNull(c?.price) }];
    })),
    extra: (Array.isArray(p.extra) ? p.extra : []).filter((x) => x && PHASES.some((s) => s.id === x.sec))
      .map((x) => ({ id: str(x.id) || uid(), sec: x.sec, name: str(x.name, '', 80), unit: UNITS.includes(x.unit) ? x.unit : 'مبلغ مقطوع', qty: num(x.qty), price: num(x.price), on: x.on !== false })),
    stages: Object.fromEntries(STAGES.map((def) => {
      const s = p.stages?.[def.id];
      if (!s || typeof s !== 'object') return [def.id, defaultStage(def)];
      return [def.id, {
        status: pick(s.status, STATUS, 'todo'), due: isDate(s.due),
        items: (Array.isArray(s.items) ? s.items : []).filter((i) => i && str(i.text).trim())
          .map((i) => ({ id: str(i.id) || uid(), text: str(i.text), done: i.done === true, custom: i.custom === true })),
      }];
    })),
    expenses: (Array.isArray(p.expenses) ? p.expenses : []).filter((e) => e && STAGE_BY_ID[e.stageId] && num(e.amount) > 0)
      .map((e) => ({ id: str(e.id) || uid(), stageId: Number(e.stageId), item: str(e.item) || 'دفعة', amount: num(e.amount), date: isDate(e.date), note: str(e.note),
        attachments: Array.isArray(e.attachments) ? e.attachments : [] })), // محجوز لصور الفواتير لاحقاً
  };
}
export function cleanDb(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.projects) || !d.projects.length) return null;
  const projects = d.projects.filter((p) => p && typeof p === 'object').map(cleanProject);
  if (!projects.length) return null;
  return { v: 2, projects, prices: cleanPrices(d.prices), activeId: projects.some((p) => p.id === d.activeId) ? d.activeId : projects[0].id };
}
export function freshDb() { const p = newProject(); return { v: 2, projects: [p], activeId: p.id, prices: {} }; }
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
/** هل كتب المستخدم شيئاً في المشروع؟ المشروع الافتراضي الفارغ لا يدخل الأرشيف */
const touched = (p) => !p.example && (p.expenses.length > 0 || p.extra.length > 0 || p.name !== 'منزلي' || p.area !== 180
  || ['perimeter', 'height', 'openings', 'spacing'].some((k) => p[k] !== null)
  || COST_ITEMS.some((d) => { const c = p.cost[d.key]; return c.qty !== null || c.price !== null || c.on !== defaultOn(d, p); })
  || STAGES.some((d) => p.stages[d.id].status !== 'todo' || p.stages[d.id].due));

/* داخل «المهندس إسلام» يحفظ الأرشيف مفتاحاً واحداً لكل أداة، ويعيده كما هو عند الفتح.
   لذلك: APP_ONE فيه المشروع المفتوح فقط (وهو ما يؤرشف)، وKEY فيه كل المشاريع.
   عند الفتح، إن اختلف APP_ONE عن نسخته في KEY فهو عمل مُستعاد من الأرشيف فنعيده وحده دون المساس بغيره. */
export const APP_ONE = 'bunyan-v1';
export function mergeArchived(all, one) {
  const db = cleanDb(all);
  if (!one?.project) {
    if (!db) return freshDb();
    if (one === undefined) return db;
    const rest = db.projects.filter((p) => p.id !== db.activeId); // حُذف العمل المفتوح من صفحة الأرشيف
    if (rest.length) return { ...db, projects: rest, activeId: rest[0].id };
    return { ...freshDb(), prices: db.prices };
  }
  const p = cleanProject(one.project);
  if (!db) return { v: 2, projects: [p], prices: {}, activeId: p.id };
  const i = db.projects.findIndex((x) => x.id === p.id), projects = [...db.projects];
  if (i < 0) projects.push(p); else projects[i] = p;
  return { ...db, projects, activeId: p.id };
}
export function load() { return IN_APP ? mergeArchived(read(KEY), read(APP_ONE)) : cleanDb(read(KEY)) || freshDb(); }
export function save(db, est) {
  try {
    if (IN_APP) { const project = db.projects.find((p) => p.id === db.activeId); localStorage.setItem(APP_ONE, JSON.stringify({ project, est, touched: touched(project) })); }
    localStorage.setItem(KEY, JSON.stringify(db)); return true;
  } catch { return false; }
}

/** مشروع توضيحي معبّأ، كل أرقامه مثال */
export function exampleProject() {
  const p = newProject({ name: 'مثال توضيحي', city: 'نابلس', example: true });
  const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return todayStr(d); };
  for (let i = 1; i <= 6; i++) { p.stages[i].status = 'done'; p.stages[i].items.forEach((x) => { x.done = true; }); }
  p.stages[7].status = 'doing'; p.stages[7].items.slice(0, 4).forEach((x) => { x.done = true; }); p.stages[7].due = ago(3);
  p.expenses = [[1, 'رفع مساحي وفحص تربة', 3800, 150], [2, 'مخططات هندسية', 4500, 130], [3, 'رسوم رخصة', 9000, 110], [4, 'جرف وترحيل', 4100, 85], [5, 'حديد الأساسات', 12400, 70], [5, 'باطون الأساسات', 14800, 64], [6, 'عزل وردم ودحل', 7600, 45], [7, 'دفعة أولى للبنّاء', 15000, 18], [7, 'حديد الأعمدة والسقف', 13050, 9]]
    .map(([stageId, item, amount, d]) => ({ id: uid(), stageId, item, amount, date: ago(d), note: '', attachments: [] }));
  return p;
}
