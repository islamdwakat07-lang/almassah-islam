// مقطع البيت: كل مرحلة من الـ 22 لها جزء يظهر بقدر إنجازها فوق خطوط المخطط
const S = '#e9dcc0', S2 = '#d8c79f', CON = '#aab5ae', stone = [];
for (let r = 0; r < 10; r++) for (let k = 0; k < 5; k++) { const y = 116 + r * 15.4, o = r % 2 ? -14 : 0, x = Math.max(332, 332 + k * 28 + o); stone.push([x, y, Math.min(26, 470 - x), (r * 3 + k) % 4 === 0]); }
const PARTS = [
  [1, <path d="M0 270H640V360H0Z" fill="#5b4630" />],
  [2, <g stroke="#e7c877" strokeWidth="1.5" fill="none"><path d="M190 62H470M190 56v12M470 56v12M520 108V270M514 108h12M514 270h12" /></g>],
  [3, <g><path d="M92 270V214" stroke="#d9b65c" strokeWidth="4" /><rect x="62" y="186" width="60" height="38" rx="3" fill="#f4ead0" /><path d="M70 197h44M70 205h44M70 213h26" stroke="#0b3d2e" strokeWidth="2.5" /></g>],
  [4, <path d="M158 270L176 318H484L502 270Z" fill="#332517" />],
  [5, <g fill={CON}>{[196, 262, 312, 372, 430].map((x) => <path key={x} d={`M${x} 300h34v12h-34zM${x + 12} 270h10v30h-10z`} />)}</g>],
  [6, <path d="M180 262H190V312H180ZM470 262H480V312H470ZM190 266H470V274H190Z" fill="#8b9a92" />],
  [7, <path d="M188 188H472V196H188ZM190 196H198V266H190ZM326 196H334V266H326ZM462 196H470V266H462Z" fill={CON} />],
  [8, <g><path d="M190 116H198V188H190Z" fill={S2} /><path d="M332 116H470V266H332Z" fill="#b8a679" />{stone.map(([x, y, w, d], i) => <rect key={i} x={x} y={y} width={w} height="13.6" fill={d ? S2 : S} />)}</g>],
  [9, <path d="M186 108H474V116H186ZM186 92H194V108H186ZM466 92H474V108H466ZM194 96H466V108H194Z" fill={CON} />],
  [13, <path d="M198 116H326V188H198ZM198 196H326V266H198Z" fill="#cfd6cf" />],
  [18, <path d="M198 116H326V188H198ZM198 196H326V266H198Z" fill="#f3ead6" />],
  [10, <path d="M206 124V182M206 150H250V124M206 204V258M206 226H250V204" stroke="#e2a51f" strokeWidth="2" fill="none" />],
  [11, <path d="M318 92V262M318 160H300M318 244H300" stroke="#3f9fd0" strokeWidth="3" fill="none" />],
  [12, <g><rect x="212" y="132" width="30" height="9" rx="2" fill="#fff" stroke="#7d8b84" /><rect x="212" y="212" width="30" height="9" rx="2" fill="#fff" stroke="#7d8b84" /></g>],
  [14, <path d="M194 95H466" stroke="#1d7a5a" strokeWidth="4" />],
  [17, <path d="M198 116H326V121H198ZM198 196H326V201H198Z" fill="#fff" />],
  [16, <path d="M198 183H326V188H198ZM198 261H326V266H198Z" fill="#a3522f" />],
  [15, <path d="M264 222H296V261H291V227H269V261H264ZM386 216H424V266H419V221H391V266H386Z" fill="#7a4a24" />],
  [20, <g><path d="M269 227H291V261H269ZM391 221H419V266H391Z" fill="#a5662f" /><circle cx="287" cy="245" r="1.8" fill="#f0d080" /><circle cx="414" cy="245" r="2" fill="#f0d080" /></g>],
  [19, <g>{[[348, 132], [424, 132], [346, 212], [434, 212]].map(([x, y]) => <g key={x}><rect x={x} y={y} width="28" height="36" fill="#274b57" /><path d={`M${x} ${y}h28L${x} ${y + 36}z`} fill="#7fb6c6" /><path d={`M${x + 14} ${y}v36`} stroke="#eef3f1" strokeWidth="2" /></g>)}</g>],
  [21, <g><path d="M226 92L262 92L262 68Z" fill="#1f4f78" /><rect x="256" y="58" width="30" height="13" rx="6" fill="#eef2f0" /><rect x="396" y="60" width="26" height="32" rx="4" fill="#f4f6f5" /><path d="M262 121V130M262 201V210" stroke="#7d8b84" /><circle cx="262" cy="133" r="5" fill="#ffd45e" /><circle cx="262" cy="213" r="5" fill="#ffd45e" /></g>],
  [22, <g><path d="M0 266H180V274H0ZM480 266H640V274H480Z" fill="#2f7d4f" /><path d="M556 268V212M30 268V226" stroke="#6b4a2a" strokeWidth="7" /><circle cx="556" cy="196" r="32" fill="#3f8f56" /><circle cx="546" cy="188" r="20" fill="#5aa86a" /><circle cx="30" cy="212" r="24" fill="#4f7f4a" /><path d="M590 242H640V268H590Z" fill={S2} /></g>],
];
export default function House({ stages }) {
  const by = Object.fromEntries(stages.map((s) => [s.id, s]));
  return (
    <svg className="house" viewBox="0 44 640 290" role="img" aria-label="رسم مقطع للبيت يكتمل مع تقدم المراحل">
      <g className="bp">{PARTS.map(([id, el]) => <g key={id}>{el}</g>)}</g>
      {PARTS.map(([id, el]) => <g key={id} style={{ opacity: by[id].active ? (by[id].progress > 0 ? 0.25 + 0.75 * by[id].progress : 0) : 0 }}>{el}</g>)}
    </svg>
  );
}
