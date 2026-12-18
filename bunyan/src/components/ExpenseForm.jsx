import { useState } from 'react';
import { PHASES, STAGES } from '../data/stages.js';
import { num, todayStr } from '../lib/calc.js';
import { useApp, Field } from './ui.jsx';

export const StageOptions = () => PHASES.map((p) => <optgroup key={p.id} label={p.name}>{STAGES.filter((s) => s.ph === p.id).map((s) => <option key={s.id} value={s.id}>{s.id}. {s.name}</option>)}</optgroup>);

/** نموذج واحد للإضافة والتعديل؛ lockStage يخفي اختيار المرحلة داخل صفحة المرحلة */
export default function ExpenseForm({ expense, stageId, lockStage, onDone }) {
  const { saveExpense } = useApp();
  const [f, setF] = useState(() => ({ item: expense?.item || '', amount: expense ? String(expense.amount) : '', date: expense?.date || '', note: expense?.note || '', stageId: expense?.stageId || stageId }));
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit(e) {
    e.preventDefault();
    if (!f.item.trim()) return setErr('اكتب اسم البند، مثل: حديد أو أجرة عامل.');
    if (!num(f.amount)) return setErr('أدخل مبلغاً أكبر من صفر.');
    saveExpense({ ...expense, item: f.item.trim(), amount: num(f.amount), note: f.note.trim(), stageId: Number(f.stageId), date: f.date || (expense ? '' : todayStr()) });
    setErr(''); setF({ ...f, item: '', amount: '', note: '' }); onDone?.();
  }
  return (
    <form className="grid" onSubmit={submit} noValidate>
      <Field label="البند"><input id="ex-item" value={f.item} onChange={set('item')} placeholder="مثلاً: باطون السقف" /></Field>
      <Field label={"المبلغ (₪)"}><input id="ex-amount" inputMode="decimal" value={f.amount} onChange={set('amount')} placeholder="0" /></Field>
      {!lockStage && <Field label="المرحلة"><select id="ex-stage" value={f.stageId} onChange={set('stageId')}><StageOptions /></select></Field>}
      <Field label="التاريخ" hint={!expense && !f.date ? 'إن تركته فارغاً يُسجَّل بتاريخ اليوم' : ''}><input id="ex-date" type="date" value={f.date} onChange={set('date')} /></Field>
      <Field label="ملاحظة" wide={!lockStage}><input id="ex-note" value={f.note} onChange={set('note')} placeholder="اختياري: رقم الفاتورة أو اسم المورّد" /></Field>
      {err && <p className="err wide" role="alert">{err}</p>}
      <div className="row wide"><button className="btn gold">{expense ? 'حفظ التعديل' : 'تسجيل الدفعة'}</button>{expense && <button type="button" className="btn ghost" onClick={onDone}>إلغاء</button>}</div>
    </form>
  );
}
