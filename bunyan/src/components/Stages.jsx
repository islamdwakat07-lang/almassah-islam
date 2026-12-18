import { useState } from 'react';
import { PHASES, STATUS } from '../data/stages.js';
import { showDate, fmtQty as fmt2 } from '../lib/calc.js';
import { useApp, Icon, Money, Meter, Seg, Sheet, Field } from './ui.jsx';
import ExpenseForm from './ExpenseForm.jsx';

const FILTERS = { all: 'الكل', plan: 'أوراق ورخصة', skel: 'العظم والحجر', mep: 'التمديدات', fin: 'التشطيب', doing: 'قيد التنفيذ', late: 'المتأخرة' };
const match = (s, f) => f === 'all' || s.ph === f || (f === 'doing' && s.active && s.status === 'doing') || (f === 'late' && s.late);

export function Roadmap() {
  const { sum, openStage, filter, setFilter } = useApp();
  const shown = sum.stages.filter((s) => match(s, filter));
  return (
    <div className="wrap page"><h1>خريطة المراحل</h1>
      <div className="chips" role="group" aria-label="تصفية المراحل">{Object.entries(FILTERS).map(([k, t]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{t} <span className="num">{sum.stages.filter((s) => match(s, k)).length}</span></button>)}</div>
      {!shown.length && <p className="empty card">{filter === 'late' ? 'لا مراحل متأخرة. حدّد تاريخ انتهاء مخططاً داخل كل مرحلة ليظهر التأخير هنا.' : 'لا مراحل قيد التنفيذ الآن.'}</p>}
      {PHASES.map((p) => { const list = shown.filter((s) => s.ph === p.id), ph = sum.phases.find((x) => x.id === p.id); if (!list.length) return null; return (
        <section key={p.id} className="phase"><header><h2>{p.name}</h2><span>{ph.active ? `${ph.done} من ${ph.count} مكتملة` : 'بنودها غير مفعّلة'}</span></header>
          <ol>{list.map((s) => <li key={s.id}><button className={`stage ${s.status}${s.active ? '' : ' off'}`} onClick={() => openStage(s.id)}>
            <span className="n">{s.status === 'done' ? <Icon n="check" /> : s.id}</span>
            <span className="t"><b>{s.id}. {s.name}</b><small><span className={'tag ' + (s.late ? 'late' : s.status)}>{s.late ? 'متأخرة' : STATUS[s.status]}</span>{s.items.length - s.left} من {s.items.length} بنود</small><Meter v={s.progress} label={'إنجاز ' + s.name} /></span>
            <span className="m"><Money v={s.spent} /><small className={s.over ? 'red' : ''}>{s.over ? 'تجاوز التقدير' : s.active ? <>من <Money v={s.est} /></> : 'غير محسوبة'}</small></span></button></li>)}</ol></section>); })}
    </div>
  );
}

export function StageSheet({ id, onClose }) {
  const { sum, project, patchStage, removeExpense, go } = useApp();
  const s = sum.stages[id - 1], [text, setText] = useState(''), [edit, setEdit] = useState(null);
  const ex = project.expenses.filter((e) => e.stageId === id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const allDone = s.items.length > 0 && s.left === 0;
  function toggle(it) {
    const items = s.items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)), any = items.some((x) => x.done);
    patchStage(id, { items, status: s.status === 'todo' && any ? 'doing' : s.status === 'done' && it.done ? 'doing' : s.status });
  }
  const add = (e) => { e.preventDefault(); if (!text.trim()) return; patchStage(id, { items: [...s.items, { id: 'c' + Date.now(), text: text.trim(), done: false, custom: true }] }); setText(''); };
  return (
    <Sheet side title={`${s.id}. ${s.name}`} sub={PHASES.find((p) => p.id === s.ph).name + (s.active ? '' : '، بنودها غير مفعّلة')} onClose={onClose}>
      <p className="warn"><Icon n="warn" /><span><b>ملاحظة هندسية</b>{s.warn}</span></p>
      <div className="field"><span>الحالة</span><Seg name="الحالة" value={s.status} options={STATUS} onChange={(status) => patchStage(id, { status })} /></div>
      {s.status === 'done' && s.left > 0 && <p className="err">المرحلة معتمدة كمكتملة وبقي فيها {s.left} من البنود دون تأشير.</p>}
      <h3>قائمة التحقق <small>{s.items.length - s.left} من {s.items.length}</small></h3><Meter v={s.items.length ? (s.items.length - s.left) / s.items.length : 0} label="بنود مكتملة" />
      <ul className="checks">{s.items.map((it) => <li key={it.id}><label><input type="checkbox" checked={it.done} onChange={() => toggle(it)} /><span>{it.text}</span></label><button className="icon" aria-label={`حذف البند: ${it.text}`} onClick={() => patchStage(id, { items: s.items.filter((x) => x.id !== it.id) }, 'حُذف البند')}><Icon n="trash" /></button></li>)}</ul>
      {allDone && s.status !== 'done' && <button className="btn solid full" onClick={() => patchStage(id, { status: 'done' }, 'اعتُمدت المرحلة كمكتملة')}><Icon n="check" />كل البنود جاهزة، اعتمد المرحلة كمكتملة</button>}
      <form className="add" onSubmit={add}><input id="st-item" aria-label="بند جديد" value={text} onChange={(e) => setText(e.target.value)} placeholder="أضف بنداً خاصاً بك" /><button className="btn ghost"><Icon n="plus" />إضافة</button></form>
      <h3>الموعد</h3>
      <Field label="الانتهاء المخطط"><input id="st-due" type="date" value={s.due} onChange={(e) => patchStage(id, { due: e.target.value })} /></Field>
      <h3>التكلفة التقديرية <Money v={s.est} /></h3>
      {s.lines.length ? <ul className="exps">{s.lines.map((l) => <li key={l.id}><span><b>{l.name}</b><small><bdi>{fmt2(l.qty)} {l.unit}</bdi> × <Money v={l.price} /></small></span><Money v={l.total} /></li>)}</ul> : <p className="empty">لا بنود مفعّلة لهذه المرحلة.</p>}
      <button className="link top-gap" onClick={() => { onClose(); go('cost', s.ph); }}>عدّل الكميات والأسعار</button>
      <h3 className={s.over ? 'red' : ''}>المصروفات الفعلية <Money v={s.spent} /></h3>
      {ex.length > 0 && <ul className="exps">{ex.map((e) => <li key={e.id}><span><b>{e.item}</b><small>{showDate(e.date)}{e.note && `، ${e.note}`}</small></span><Money v={e.amount} /><button className="icon" aria-label={`تعديل ${e.item}`} onClick={() => setEdit(e)}><Icon n="edit" /></button><button className="icon" aria-label={`حذف ${e.item}`} onClick={() => removeExpense(e.id)}><Icon n="trash" /></button></li>)}</ul>}
      <div className="box"><h4>{edit ? 'تعديل الدفعة' : 'دفعة جديدة لهذه المرحلة'}</h4><ExpenseForm key={edit?.id || 'new'} expense={edit} stageId={id} lockStage onDone={() => setEdit(null)} /></div>
    </Sheet>
  );
}
