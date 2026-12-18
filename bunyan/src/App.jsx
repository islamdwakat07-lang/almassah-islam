import { useEffect, useMemo, useRef, useState } from 'react';
import { summarize, todayStr } from './lib/calc.js';
import { load, save, cleanDb, newProject, exampleProject, applyPreset, uid } from './lib/store.js';
import { IN_APP, APP_NAME } from './lib/platform.js';
import { App as Ctx, Icon, Sheet, Toast } from './components/ui.jsx';
import Cost from './components/Cost.jsx';
import Dashboard from './components/Dashboard.jsx';
import { Roadmap, StageSheet } from './components/Stages.jsx';
import Ledger from './components/Ledger.jsx';
import Settings from './components/Settings.jsx';
import ExpenseForm from './components/ExpenseForm.jsx';
import ProjectForm from './components/ProjectForm.jsx';
import ReportSheet from './components/ReportSheet.jsx';

const TABS = [['cost', 'التكلفة', 'calc'], ['home', 'المتابعة', 'home'], ['stages', 'المراحل', 'map'], ['ledger', 'المصروفات', 'book'], ['settings', 'الإعدادات', 'gear']];
const tabFromHash = () => { const h = location.hash.slice(1).replace('prefs', 'settings'); return TABS.some((t) => t[0] === h) ? h : 'cost'; };

/** شريط الأدوات الموحد في «المهندس إسلام» (أنماطه في theme.css) */
const AppBar = () => <><div className="am-bar"><span className="am-title"><img src="../img/t-bunyan.png" alt="" /><b>{APP_NAME}</b></span><a className="am-home" href="../home.html"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 2.5 11h2.7v9.5h5.3v-6h3v6h5.3V11h2.7z" /></svg>الرئيسية</a></div><div className="am-spacer" aria-hidden="true" /></>;

export default function App({ boot = {} }) {
  const [db, setDb] = useState(() => cleanDb(boot.db) || load());
  const [tab, setTab] = useState(tabFromHash);
  const [filter, setFilter] = useState('all');
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null);
  const [saved, setSaved] = useState(true);
  const ref = useRef(db); ref.current = db;

  useEffect(() => { window.claude?.hot?.snapshot?.(() => ({ db: ref.current })); const h = () => setTab(tabFromHash()); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 7000); return () => clearTimeout(t); }, [toast]);

  /** كل تعديل يمر من هنا: نسخة جديدة من البيانات، ورسالة مع تراجع عند اللزوم */
  function update(fn, msg) { const prev = ref.current, next = JSON.parse(JSON.stringify(prev)), out = fn(next) || next; ref.current = out; setDb(out); setToast(msg ? { text: msg, prev } : null); }
  const patchProject = (fn, msg) => update((d) => { fn(d.projects.find((p) => p.id === d.activeId)); }, msg);
  const go = (t, sec) => { setTab(t); setToast(null); setTimeout(() => (sec ? document.getElementById('sec-' + sec)?.scrollIntoView() : scrollTo(0, 0)), 60); try { history.replaceState(null, '', '#' + (t === 'settings' ? 'prefs' : t)); } catch { /* غير مسموح في بعض الإطارات */ } };

  const project = db.projects.find((p) => p.id === db.activeId);
  const today = todayStr();
  const sum = useMemo(() => summarize(project, today), [project, today]);
  const open = (s) => { setToast(null); setSheet(s); };
  useEffect(() => { setSaved(save(db, sum.est)); }, [db, sum.est]);
  useEffect(() => { window.__back = () => { if (!sheet) return 0; setSheet(null); return 1; }; }, [sheet]); // زر الرجوع في أندرويد
  const ctx = {
    db, project, sum, toast, setToast, filter, setFilter, setSheet: open, update, patchProject, go,
    undo: () => { if (toast?.prev) { ref.current = toast.prev; setDb(toast.prev); setToast(null); } },
    openStage: (id) => open({ k: 'stage', id }),
    patchStage: (id, patch, msg) => patchProject((p) => { Object.assign(p.stages[id], patch); }, msg),
    saveExpense: (e) => patchProject((p) => { const i = p.expenses.findIndex((x) => x.id === e.id); if (i >= 0) p.expenses[i] = { ...p.expenses[i], ...e }; else { p.expenses.push({ attachments: [], ...e, id: uid() }); if (p.stages[e.stageId].status === 'todo') p.stages[e.stageId].status = 'doing'; } }, e.id ? 'حُفظ التعديل' : 'سُجّلت الدفعة'),
    removeExpense: (id) => patchProject((p) => { p.expenses = p.expenses.filter((x) => x.id !== id); }, 'حُذفت الدفعة'),
    saveProject: (p) => { update((d) => { if (p.id) { const t = d.projects.find((x) => x.id === p.id), redo = t.type !== p.type || t.facade !== p.facade; for (const k of ['name', 'city', 'area', 'type', 'facade', 'level']) t[k] = p[k]; if (redo) applyPreset(t); } else { const n = newProject({ ...p, prices: d.prices }); d.projects.push(n); d.activeId = n.id; } }, p.id ? 'حُفظت بيانات المشروع' : 'أُنشئ المشروع'); if (!p.id) setTab('cost'); },
    removeProject: (id) => update((d) => { d.projects = d.projects.filter((p) => p.id !== id); d.activeId = d.projects[0].id; }, 'حُذف المشروع'),
    addExample: () => { update((d) => { const p = exampleProject(); d.projects.push(p); d.activeId = p.id; }, 'أُضيف مشروع توضيحي، وكل أرقامه مثال'); setTab('home'); scrollTo(0, 0); },
  };
  const close = () => setSheet(null);
  const Screen = { cost: Cost, home: Dashboard, stages: Roadmap, ledger: Ledger, settings: Settings }[tab];
  return (
    <Ctx.Provider value={ctx}>
      {IN_APP && <AppBar />}
      <header className="top"><div className="wrap">
        <div className="brand"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 36V20L20 6l16 14v16h-9V26a7 7 0 0 0-14 0v10z" /></svg><b>{APP_NAME}</b></div>
        <nav aria-label="الشاشات">{TABS.map(([k, t, i]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><Icon n={i} /><span>{t}</span></button>)}</nav>
        <div className="proj"><select id="proj" aria-label="المشروع" value={db.activeId} onChange={(e) => { const v = e.target.value; if (v === '+') open({ k: 'project' }); else update((d) => { d.activeId = v; }); }}>{db.projects.map((p) => <option key={p.id} value={p.id}>{p.name}{p.city && `، ${p.city}`}</option>)}<option value="+">+ مشروع جديد</option></select>
          <button className="icon" aria-label="تقرير PDF وطباعة" onClick={() => open({ k: 'report' })}><Icon n="file" /></button></div>
      </div></header>
      {!saved && <p className="nosave" role="alert">هذا المتصفح لا يسمح بحفظ البيانات. صدّر نسخة JSON من الإعدادات قبل الإغلاق.</p>}
      <main><Screen key={project.id + tab} /></main>
      {sheet?.k === 'stage' && <StageSheet key={sheet.id} id={sheet.id} onClose={close} />}
      {sheet?.k === 'expense' && <Sheet title={sheet.e ? 'تعديل الدفعة' : 'دفعة جديدة'} onClose={close}><ExpenseForm expense={sheet.e} stageId={sum.current?.id || 22} onDone={close} /></Sheet>}
      {sheet?.k === 'project' && <Sheet title={sheet.p ? 'بيانات المشروع' : 'مشروع جديد'} onClose={close}><ProjectForm project={sheet.p} onDone={close} /></Sheet>}
      {sheet?.k === 'report' && <ReportSheet onClose={close} />}
      {!sheet && <Toast />}
    </Ctx.Provider>
  );
}
