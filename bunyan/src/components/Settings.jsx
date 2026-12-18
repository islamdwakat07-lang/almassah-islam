import { useRef } from 'react';
import { COST_ITEMS } from '../data/costItems.js';
import { todayStr, priceKey } from '../lib/calc.js';
import { cleanDb } from '../lib/store.js';
import { IN_APP, APP_NAME, copyText, saveFile } from '../lib/platform.js';
import { useApp } from './ui.jsx';

export default function Settings() {
  const { db, update, project, sum, setToast, addExample, setSheet, patchProject } = useApp();
  const file = useRef(null);
  const json = () => JSON.stringify(db, null, 2);
  async function exp() {
    const r = await saveFile(`bunyan-backup-${todayStr()}.json`, new Blob([json()], { type: 'application/json' }));
    if (r === 'unavailable') setToast({ text: 'الحفظ كملف غير متاح هنا. استخدم زر نسخ البيانات.' });
  }
  const copy = () => copyText(json()).then(() => setToast({ text: 'نُسخت البيانات' }), () => setToast({ text: 'تعذّر النسخ في هذا المتصفح' }));
  async function imp(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const d = cleanDb(JSON.parse(await f.text())); if (!d) throw 0; update(() => d, `اكتمل الاستيراد بدل البيانات السابقة (عدد المشاريع: ${d.projects.length})`); }
    catch { setToast({ text: `الملف ليس نسخة صالحة من ${APP_NAME}، ولم تتغير بياناتك.` }); }
  }
  const savePrices = () => update((d) => { for (const l of sum.lines) if (!l.custom) d.prices[priceKey(l.def, project.level)] = l.price; }, 'حُفظت أسعارك للمشاريع الجديدة');
  const mine = COST_ITEMS.some((c) => Object.keys(db.prices).some((k) => k.split(':')[0] === c.key));
  return (
    <div className="wrap page"><h1>الإعدادات</h1>
      <section className="card"><h2>أسعاري</h2><p className="lead">بعد أن تضبط أسعار الوحدات في شاشة التكلفة، احفظها هنا ليبدأ بها كل مشروع جديد. {mine ? 'لديك الآن أسعار محفوظة.' : 'يستخدم التطبيق الآن أسعاراً مبدئية تقريبية.'}</p>
        <div className="row"><button className="btn solid" onClick={savePrices}>حفظ أسعار «{project.name}» كأسعاري</button>{mine && <button className="btn ghost" onClick={() => update((d) => { d.prices = {}; }, 'عادت الأسعار المبدئية')}>العودة للأسعار المبدئية</button>}</div></section>
      <section className="card"><h2>بداية جديدة لهذا المشروع</h2><p className="lead">يعيد كل كميات البنود الجاهزة وأسعارها إلى المقترح، ولا يمس البنود التي أضفتها ولا المصروفات ولا قوائم التحقق.</p>
        <button className="btn ghost" onClick={() => patchProject((p) => { for (const k in p.cost) { p.cost[k].qty = null; p.cost[k].price = null; } }, 'عادت الكميات والأسعار المقترحة')}>إعادة الكميات والأسعار المقترحة</button></section>
      <section className="card"><h2>البيانات والنسخ الاحتياطي</h2><p className="lead">{IN_APP ? 'مشاريعك محفوظة على هذا الجهاز وفي الأرشيف، وتدخل في النسخة الاحتياطية الشاملة.' : 'بياناتك محفوظة في هذا المتصفح على هذا الجهاز فقط. صدّر نسخة كل فترة، واستوردها على أي جهاز آخر.'}</p>
        <div className="row"><button className="btn solid" onClick={exp}>تصدير JSON</button><button className="btn ghost" onClick={() => file.current.click()}>استيراد JSON</button><button className="btn ghost" onClick={copy}>نسخ البيانات</button><button className="btn ghost" onClick={() => setSheet({ k: 'report' })}>تقرير PDF</button><button className="btn ghost" onClick={addExample}>إضافة مشروع توضيحي</button></div>
        <input ref={file} id="imp" type="file" accept=".json,application/json" hidden onChange={imp} /></section>
    </div>
  );
}
