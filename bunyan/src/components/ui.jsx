import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { num } from '../lib/calc.js';
export const App = createContext(null);
export const useApp = () => useContext(App);

const P = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6', map: 'M4 6h10M4 12h16M4 18h7M18 4v4M15 16v4', book: 'M5 4h14v16H5zM9 4v16M12 9h4M12 13h4', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  calc: 'M6 3h12v18H6zM9 7h6M9 12h.5M12 12h.5M15 12h.5M9 16h.5M12 16h.5M15 16h.5', back: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', warn: 'M12 4l9 16H3zM12 10v4M12 17v.5', edit: 'M4 20h4L19 9l-4-4L4 16z', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6', check: 'M5 12l5 5 9-11',
};
export const Icon = ({ n }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
export const Money = ({ v }) => { const a = Math.round(Math.abs(v || 0)); return <bdi className="num" dir="ltr">{v < 0 && a ? '−' : ''}{a.toLocaleString('en-US')}&nbsp;₪</bdi>; };
/** حقل رقم يقبل الأرقام العربية ولا يقفز المؤشر أثناء الكتابة */
export function NumInput({ value, onChange, ...p }) { const [t, setT] = useState(null); return <input inputMode="decimal" autoComplete="off" {...p} value={t ?? String(value)} onFocus={(e) => e.target.select()} onChange={(e) => { setT(e.target.value); onChange(num(e.target.value)); }} onBlur={() => setT(null)} />; }
export const Field = ({ label, hint, children, wide }) => <label className={'field' + (wide ? ' wide' : '')}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
export const Meter = ({ v, label }) => <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}><i style={{ width: `${v * 100}%` }} /></div>;
export const Seg = ({ name, value, options, onChange }) => <div className="seg" role="radiogroup" aria-label={name}>{Object.entries(options).map(([k, t]) => <label key={k} className={value === k ? 'on' : ''}><input type="radio" name={name} checked={value === k} onChange={() => onChange(k)} />{t}</label>)}</div>;

export function Toast() {
  const { toast, undo, setToast } = useApp();
  if (!toast) return null;
  return <div className="toast" role="status"><span>{toast.text}</span>{toast.prev && <button onClick={undo}>تراجع</button>}<button aria-label="إغلاق التنبيه" onClick={() => setToast(null)}><Icon n="x" /></button></div>;
}
export function Sheet({ title, sub, onClose, children, side }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); document.documentElement.classList.add('locked'); return () => document.documentElement.classList.remove('locked'); }, []);
  return (
    <dialog ref={ref} className={side ? 'side' : ''} aria-label={title} onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }} onClick={(e) => side && e.target === ref.current && onClose()}>
      <div className="sheet"><header><div><h2 tabIndex={-1} autoFocus>{title}</h2>{sub && <p>{sub}</p>}</div><button className="icon" onClick={onClose} aria-label="إغلاق"><Icon n="x" /></button></header><div className="body">{children}</div><Toast /></div>
    </dialog>
  );
}
