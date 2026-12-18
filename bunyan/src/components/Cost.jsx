import { useState } from 'react';
import { PHASES, TYPES, FACADES, LEVELS } from '../data/stages.js';
import { UNITS } from '../data/costItems.js';
import { num, fmt, fmtQty } from '../lib/calc.js';
import { uid } from '../lib/store.js';
import { useApp, Icon, Money, NumInput } from './ui.jsx';

/** الشريط الثابت: الإجمالي ثم مجموع كل قسم، والضغط على القسم ينقلك إليه */
function TotalBar() {
  const { sum } = useApp();
  return (
    <section className="totals" aria-label="إجمالي التكلفة"><div className="wrap">
      <p className="sum"><span>إجمالي التكلفة التقديرية</span><strong aria-live="polite"><Money v={sum.est} /></strong></p>
      <ul>{sum.phases.map((p) => <li key={p.id}><button onClick={() => document.getElementById('sec-' + p.id).scrollIntoView()}><span>{p.name}</span><b><Money v={p.est} /></b></button></li>)}</ul>
    </div></section>
  );
}

function Line({ l, fresh }) {
  const { patchProject } = useApp();
  const id = 'ci-' + l.id, name = l.name || 'بند جديد';
  const set = (patch, msg) => patchProject((p) => Object.assign(l.custom ? p.extra.find((x) => x.id === l.id) : p.cost[l.id], patch), msg);
  return (
    <li className={'item' + (l.on ? '' : ' off')}>
      <label className="tick"><input id={id + '-on'} type="checkbox" checked={l.on} onChange={(e) => set({ on: e.target.checked })} aria-label={`احتساب ${name}`} /></label>
      <div className="nm">{l.custom ? <input id={id + '-n'} aria-label="اسم البند" placeholder="اكتب اسم البند" autoFocus={fresh} value={l.name} onChange={(e) => set({ name: e.target.value })} /> : <label htmlFor={id + '-on'}>{l.name}</label>}
        {!l.custom && (l.changed ? <button className="link" onClick={() => set({ qty: null, price: null }, 'عاد البند إلى المقترح')}><Icon n="back" />عدّلته، ارجع للمقترح</button> : <small>{l.fromArea ? 'مقترحة من القياسات' : ''}{l.tip && `${l.fromArea ? '، ' : ''}${l.tip}`}</small>)}</div>
      <label className="q"><span>الكمية</span><NumInput id={id + '-q'} value={l.qty} onChange={(qty) => set({ qty })} aria-label={`كمية ${name}`} /></label>
      <div className="u">{l.custom ? <select id={id + '-u'} aria-label="الوحدة" value={l.unit} onChange={(e) => set({ unit: e.target.value })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select> : l.unit}</div>
      <label className="p"><span>سعر الوحدة ₪</span><NumInput id={id + '-p'} value={l.price} onChange={(price) => set({ price })} aria-label={`سعر وحدة ${name} بالشيكل`} /></label>
      <div className="t">{l.on ? <Money v={l.total} /> : <small>غير محسوب</small>}</div>
      <div className="d">{l.custom && <button className="icon" aria-label={`حذف ${name}`} onClick={() => patchProject((p) => { p.extra = p.extra.filter((x) => x.id !== l.id); }, 'حُذف البند')}><Icon n="trash" /></button>}</div>
    </li>
  );
}

const FIELDS = [['perimeter', 'محيط البناء (متر)', 'مجموع أطوال الأضلاع الخارجية'], ['height', 'ارتفاع الطابق (متر)', ''], ['openings', 'الشبابيك والأبواب الخارجية (م²)', 'تُطرح من الواجهات'], ['spacing', 'المسافة بين الأعمدة (متر)', '']];

/** مسقط مستطيل مكافئ مع مواقع الأعمدة، للتوضيح فقط */
function ColumnPlan({ g }) {
  if (!g.columns || g.columns > 400) return null;
  const k = Math.min(250 / g.length, 130 / g.width), w = g.length * k, h = g.width * k, x0 = 160 - w / 2, y0 = 14, cw = 12, ch = 5;
  const at = (n, size) => Array.from({ length: n }, (_, i) => (size * i) / (n - 1));
  return <svg className="cplan" viewBox={`0 0 320 ${h + 46}`} role="img" aria-label={`مسقط تقريبي ${fmtQty(g.length)} في ${fmtQty(g.width)} متر وفيه ${g.columns} عموداً`}>
    <rect x={x0} y={y0} width={w} height={h} className="wall" />
    {at(g.nx, w).flatMap((x) => at(g.ny, h).map((y) => <rect key={x + '-' + y} x={x0 + x - cw / 2} y={y0 + y - ch / 2} width={cw} height={ch} className="col" />))}
    <text x="160" y={y0 + h + 24} textAnchor="middle" direction="ltr">{(+g.length.toFixed(1))} × {(+g.width.toFixed(1))} م</text></svg>;
}

function Measures({ manual, facts }) {
  const { project, sum, patchProject, setSheet } = useApp(), g = sum.geo;
  const set = (k, v) => patchProject((p) => { p[k] = v; });
  return (
    <section className="card"><h2>قياسات البناء</h2>
      <div className="meas"><div className="fields">
        <label className="field main" htmlFor="area"><span>مساحة البناء (م²)</span><NumInput id="area" value={project.area} onChange={(v) => set('area', v)} /></label>
        {FIELDS.map(([k, t, hint]) => <div key={k} className="field"><label htmlFor={'g-' + k}>{t}</label><NumInput id={'g-' + k} value={g[k]} onChange={(v) => set(k, v)} />
          {project[k] !== null && project[k] !== g.auto[k] ? <button className="link" onClick={() => set(k, null)}>ارجع للمقترح ({g.auto[k]})</button> : <small>{hint || 'مقترح، عدّله حسب المخطط'}</small>}</div>)}
      </div>
      <div className="result"><ColumnPlan g={g} /><dl>
        <div><dt>عدد الأعمدة التقريبي</dt><dd>{fmt(g.columns)}</dd></div><div><dt>صافي الواجهات</dt><dd>{fmt(g.facade)} م²</dd></div>
        <div><dt>طوب الجدران الخارجية</dt><dd>{fmt(g.blocksOut)} حبة</dd></div><div><dt>طوب القواطع الداخلية</dt><dd>{fmt(g.blocksIn)} حبة</dd></div></dl></div></div>
      {g.badPerimeter && <p className="err" role="alert">المحيط أقصر من الممكن لهذه المساحة. أقل محيط ممكن نحو {Math.ceil(g.minPerimeter)} متراً، فراجع الرقمين.</p>}
      {g.openings > g.gross && <p className="err" role="alert">مساحة الفتحات أكبر من مساحة الواجهات، فراجعها.</p>}
      <p className="facts2">{facts} <button className="link" onClick={() => setSheet({ k: 'project', p: project })}>تغيير</button>{manual > 0 && <> الكميات التي كتبتها بنفسك ({manual}) لا تتغير مع القياسات.</>}</p>
      <p className="note">الأسعار والكميات تقريبية لطابق واحد، وقابلة للتعديل. عدد الأعمدة لتقدير التكلفة فقط، والعدد والمقاسات للتنفيذ يحددها المهندس الإنشائي.</p>
    </section>
  );
}

export default function Cost() {
  const { project, sum, patchProject } = useApp();
  const [fresh, setFresh] = useState(null);
  const manual = sum.lines.filter((l) => l.fromArea && project.cost[l.id].qty !== null).length;
  const facts = [TYPES[project.type].name, project.type !== 'finishing' && FACADES[project.facade], project.type !== 'skeleton' && 'تشطيب ' + LEVELS[project.level]].filter(Boolean).join('، ');
  const add = (sec) => { const id = uid(); setFresh(id); patchProject((p) => { p.extra.push({ id, sec, name: '', unit: 'مبلغ مقطوع', qty: 1, price: 0, on: true }); }); };
  return (<>
    <TotalBar />
    <div className="wrap page cost">
      <Measures manual={manual} facts={facts} />
      {PHASES.map((sec) => { const list = sum.lines.filter((l) => l.sec === sec.id); return (
        <section key={sec.id} id={'sec-' + sec.id} className="card sec"><header><h2>{sec.name}</h2><b><Money v={sum.phases.find((p) => p.id === sec.id).est} /></b></header>
          <div className="cols" aria-hidden="true"><span /><span>البند</span><span>الكمية</span><span>الوحدة</span><span>سعر الوحدة ₪</span><span>التكلفة</span><span /></div>
          <ul>{list.map((l) => <Line key={l.id} l={l} fresh={fresh === l.id} />)}</ul>
          <button className="btn ghost addl" onClick={() => add(sec.id)}><Icon n="plus" />إضافة بند جديد</button></section>); })}
    </div>
  </>);
}
