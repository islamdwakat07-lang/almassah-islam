import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { drawReport, toPdf } from '../lib/report.js';
import { hosted, IN_APP, saveFile } from '../lib/platform.js';
import { todayStr } from '../lib/calc.js';
import { useApp, Sheet } from './ui.jsx';

export default function ReportSheet({ onClose }) {
  const { project, sum, setToast } = useApp();
  const [pages, setPages] = useState(null);
  useEffect(() => { let on = true; drawReport(project, sum).then((p) => on && setPages(p)); return () => { on = false; }; }, [project, sum]);
  async function pdf() { const r = await saveFile(`bunyan-report-${todayStr()}.pdf`, toPdf(pages)); if (IN_APP) setToast({ text: 'حُفظ التقرير PDF في التنزيلات' }); if (r === 'unavailable') setToast({ text: 'الحفظ غير متاح في هذا العرض. افتح التطبيق من حسابك أو استخدم ملف HTML.' }); }
  return <Sheet title="تقرير المشروع" sub={project.name} onClose={onClose}>
    <div className="row"><button className="btn gold" disabled={!pages} onClick={pdf}>حفظ PDF</button>{!hosted && !IN_APP && <button className="btn ghost" disabled={!pages} onClick={() => window.print()}>طباعة</button>}</div>
    <div className="pages">{pages ? pages.map((p, i) => <img key={i} src={p} alt={`صفحة ${i + 1} من التقرير`} />) : <p>يجري تجهيز التقرير...</p>}</div>
    {pages && createPortal(<div id="print">{pages.map((p, i) => <img key={i} src={p} alt="" />)}</div>, document.body)}
  </Sheet>;
}
