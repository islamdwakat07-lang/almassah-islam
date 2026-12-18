import { useState } from 'react';
import { TYPES, FACADES, LEVELS, CITIES } from '../data/stages.js';
import { num } from '../lib/calc.js';
import { useApp, Field, Seg } from './ui.jsx';

const names = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, v.name]));
export default function ProjectForm({ project, onDone }) {
  const { db, saveProject, removeProject } = useApp();
  const [f, setF] = useState(() => project ? { ...project, area: String(project.area || '') } : { name: '', city: '', area: '180', type: 'turnkey', facade: 'stone', level: 'mid' });
  const [err, setErr] = useState('');
  const set = (k) => (v) => setF({ ...f, [k]: v?.target ? v.target.value : v });
  const m = num(f.area), preset = project && (f.type !== project.type || f.facade !== project.facade);
  const submit = (e) => { e.preventDefault(); if (!f.name.trim()) return setErr('اكتب اسماً للمشروع.'); if (!m) return setErr('أدخل المساحة بالمتر المربع.'); saveProject({ ...f, name: f.name.trim(), city: f.city.trim(), area: m }); onDone(); };
  return (
    <form className="grid" onSubmit={submit} noValidate>
      <Field label="اسم المشروع"><input id="pr-name" value={f.name} onChange={set('name')} placeholder="مثلاً: بيت العائلة" /></Field>
      <Field label="الموقع"><input id="pr-city" list="cities" value={f.city} onChange={set('city')} placeholder="نابلس، رام الله، الخليل..." /><datalist id="cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist></Field>
      <Field label="المساحة (م²)" hint="مساحة الطابق الذي ستبنيه"><input id="pr-area" inputMode="decimal" value={f.area} onChange={set('area')} /></Field>
      <div className="field wide"><span>نوع البناء</span><Seg name="نوع البناء" value={f.type} options={names} onChange={set('type')} /></div>
      {f.type !== 'finishing' && <div className="field wide"><span>نوع الواجهة</span><Seg name="نوع الواجهة" value={f.facade} options={FACADES} onChange={set('facade')} /></div>}
      {f.type !== 'skeleton' && <div className="field wide"><span>مستوى التشطيب</span><Seg name="مستوى التشطيب" value={f.level} options={LEVELS} onChange={set('level')} /></div>}
      <p className="lead wide">{preset ? 'تغيير نوع البناء أو الواجهة سيعيد تفعيل البنود المناسبة وإلغاء غيرها. الكميات والأسعار التي عدّلتها تبقى كما هي.' : 'هذه الاختيارات تحدد البنود المفعّلة والأسعار المبدئية، ويمكنك تعديل كل بند لاحقاً.'}</p>
      {err && <p className="err wide" role="alert">{err}</p>}
      <div className="row wide"><button className="btn gold">{project ? 'حفظ التعديلات' : 'إنشاء المشروع'}</button>{project && db.projects.length > 1 && <button type="button" className="btn ghost danger" onClick={() => { removeProject(project.id); onDone(); }}>حذف المشروع</button>}</div>
    </form>
  );
}
