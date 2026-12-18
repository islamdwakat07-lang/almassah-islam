import { useState } from 'react';
import { PHASES, STAGE_BY_ID } from '../data/stages.js';
import { num, showDate } from '../lib/calc.js';
import { useApp, Icon, Money } from './ui.jsx';
import { StageOptions } from './ExpenseForm.jsx';

const norm = (s) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652]/g, '');
export default function Ledger() {
  const { project, setSheet, removeExpense } = useApp();
  const [q, setQ] = useState(''), [f, setF] = useState('all'), [sort, setSort] = useState('new');
  const list = project.expenses.filter((e) => { const s = STAGE_BY_ID[e.stageId]; return (f === 'all' || f === s.ph || f === String(e.stageId)) && norm(`${e.item} ${e.note} ${s.name} ${e.amount}`).includes(norm(q.trim())); })
    .sort((a, b) => (sort === 'big' ? b.amount - a.amount : (sort === 'new' ? -1 : 1) * (a.date || '').localeCompare(b.date || '')));
  return (
    <div className="wrap page"><div className="head"><h1>دفتر المصروفات</h1><button className="btn gold" onClick={() => setSheet({ k: 'expense' })}><Icon n="plus" />دفعة جديدة</button></div>
      <div className="filters"><input id="lg-q" type="search" aria-label="بحث" placeholder="ابحث بالبند أو الملاحظة أو المبلغ" value={q} onChange={(e) => setQ(e.target.value)} />
        <select id="lg-stage" aria-label="المرحلة" value={f} onChange={(e) => setF(e.target.value)}><option value="all">كل المراحل</option><optgroup label="مرحلة كبرى كاملة">{PHASES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup><StageOptions /></select>
        <select id="lg-sort" aria-label="الترتيب" value={sort} onChange={(e) => setSort(e.target.value)}><option value="new">الأحدث أولاً</option><option value="old">الأقدم أولاً</option><option value="big">الأكبر مبلغاً</option></select></div>
      {list.length ? <div className="card tbl"><p className="total"><span>{list.length === project.expenses.length ? 'مجموع كل الدفعات' : 'مجموع النتائج'} ({list.length})</span><b><Money v={list.reduce((t, e) => t + num(e.amount), 0)} /></b></p>
        <table><thead><tr><th>التاريخ</th><th>البند</th><th>المرحلة</th><th>المبلغ</th><th><span className="sr">إجراءات</span></th></tr></thead>
          <tbody>{list.map((e) => <tr key={e.id}><td className="d num">{showDate(e.date)}</td><td className="i"><b>{e.item}</b>{e.note && <small>{e.note}</small>}</td><td className="s">{e.stageId}. {STAGE_BY_ID[e.stageId].name}</td><td className="a"><Money v={e.amount} /></td><td className="x"><button className="icon" aria-label={`تعديل ${e.item}`} onClick={() => setSheet({ k: 'expense', e })}><Icon n="edit" /></button><button className="icon" aria-label={`حذف ${e.item}`} onClick={() => removeExpense(e.id)}><Icon n="trash" /></button></td></tr>)}</tbody></table></div>
        : <p className="card empty">{project.expenses.length ? 'لا نتائج مطابقة. جرّب كلمة أخرى أو اختر كل المراحل.' : 'الدفتر فارغ. سجّل أول دفعة وستُحسب مباشرة في اللوحة والمرحلة.'}</p>}
    </div>
  );
}
