import { TYPES, FACADES, LEVELS, STATUS } from '../data/stages.js';
import { pct, div, fmt } from '../lib/calc.js';
import { useApp, Icon, Money, Meter } from './ui.jsx';
import House from './House.jsx';

function PhaseChart() {
  const { sum, addExample } = useApp();
  const rows = sum.phases.filter((p) => p.active || p.spent > 0);
  const top = Math.max(...rows.map((p) => Math.max(p.est, p.spent)), 0);
  const w = (v) => `${div(v, top) * 100}%`;
  return (
    <section className="card"><h2>توزيع الصرف على الأقسام الأربعة</h2>
      <p className="legend"><span><i className="k1" />المصروف الفعلي</span><span><i className="k2" />التكلفة التقديرية</span></p>
      <ul className="bars">{rows.map((p) => <li key={p.id}>
        <div className="bar-h"><b>{p.name}</b><span><Money v={p.spent} />{sum.spent > 0 && <small> {pct(p.spentShare)} من الصرف</small>}</span></div>
        <div className="track"><i className="band" style={{ width: w(p.est) }} /><i className={'fill' + (p.spent > p.est ? ' over' : '')} style={{ width: w(p.spent) }} /></div>
        <small>التقدير <Money v={p.est} />{p.spent > p.est && <em> تجاوز بمقدار <Money v={p.spent - p.est} /></em>}</small>
      </li>)}</ul>
      {!sum.spent && <p className="empty">لم تُسجَّل دفعات بعد. سجّل أول دفعة، أو <button className="link" onClick={addExample}>افتح مشروعاً توضيحياً معبّأ</button> لترى شكل اللوحة.</p>}
    </section>
  );
}

export default function Dashboard() {
  const { project, sum, openStage, setSheet, go } = useApp();
  const c = sum.current;
  const facts = [`${fmt(sum.area)} م²`, TYPES[project.type].name, project.type !== 'finishing' && FACADES[project.facade], project.type !== 'skeleton' && 'تشطيب ' + LEVELS[project.level]].filter(Boolean);
  return (<>
    <section className="hero"><div className="wrap">
      <div className="hero-t"><p>نسبة الإنجاز الكلية</p><strong className="big">{pct(sum.progress)}</strong><Meter v={sum.progress} label="نسبة الإنجاز الكلية" />
        <p>المراحل المكتملة: {sum.doneCount} من {sum.activeCount}{sum.lateCount > 0 && <>، <b className="late">والمتأخرة: {sum.lateCount}</b></>}</p>
        <ul className="facts">{facts.map((x) => <li key={x}>{x}</li>)}</ul>
        <div className="row"><button className="btn gold" onClick={() => setSheet({ k: 'expense' })}><Icon n="plus" />دفعة جديدة</button><button className="btn line" onClick={() => setSheet({ k: 'project', p: project })}><Icon n="edit" />بيانات المشروع</button></div></div>
      <House stages={sum.stages} />
    </div></section>
    <div className="wrap page dash">
      <section className="card now"><h2>{c ? 'المرحلة الحالية' : 'اكتملت كل المراحل'}</h2>
        {c ? <><button className="now-b" onClick={() => openStage(c.id)}><span className="n">{c.id}</span><span><b>{c.name}</b><small>{STATUS[c.status]}، أُنجز {c.items.length - c.left} من {c.items.length} بنود</small></span></button>
          <p className="warn"><Icon n="warn" /><span><b>قبل أن تكمل</b>{c.warn}</span></p><button className="btn solid" onClick={() => openStage(c.id)}>فتح قائمة التحقق</button></>
          : <p>مبروك. راجع قائمة النواقص واطبع التقرير النهائي من زر التقرير في الأعلى.</p>}
      </section>
      <section className="card money"><h2>الميزانية</h2>
        <dl><div><dt>التكلفة التقديرية</dt><dd><Money v={sum.est} /></dd></div><div><dt>المصروف الفعلي</dt><dd><Money v={sum.spent} /></dd></div>
          <div className={sum.left < 0 ? 'neg' : ''}><dt>{sum.left < 0 ? 'زيادة عن التقدير' : 'المتبقي'}</dt><dd><Money v={Math.abs(sum.left)} /></dd></div></dl>
        <button className="btn ghost top-gap" onClick={() => go('cost')}><Icon n="calc" />تعديل الكميات والأسعار</button>
      </section>
      <PhaseChart />
    </div>
  </>);
}
