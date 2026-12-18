// قياسات البناء: من المساحة والمحيط والارتفاع إلى الواجهات والطوب والأعمدة
import { num } from './calc.js';
export const COLUMN = { length: 0.6, width: 0.2 }; // مقطع العمود الشائع بالمتر
export const BLOCKS_PER_M2 = 13; // طوبة 40×20 سم مع نحو 5% هدر

/** القياس الذي لم يكتبه المستخدم (null) يُقترح من المساحة */
export function geometry(p) {
  const area = num(p.area), side = Math.sqrt(area);
  const auto = { perimeter: Math.round(4 * side), height: 3, openings: Math.round(area * 0.15), spacing: 4.5 };
  const g = { area, auto };
  for (const k in auto) g[k] = p[k] ?? auto[k];
  // أقصر محيط ممكن لأي شكل بهذه المساحة هو محيط الدائرة
  g.minPerimeter = 2 * Math.sqrt(Math.PI * area);
  g.badPerimeter = area > 0 && g.perimeter < g.minPerimeter - 0.5;
  // مستطيل مكافئ له نفس المساحة والمحيط؛ وإن كان المحيط أقصر من المربع نعتمد مربعاً
  const half = g.perimeter / 2, root = Math.sqrt(Math.max(0, (half * half) / 4 - area));
  g.width = g.perimeter > 4 * side ? half / 2 - root : side;
  g.length = g.width > 0 ? area / g.width : 0;
  const step = Math.max(2, g.spacing || auto.spacing), rows = (m) => Math.max(1, Math.ceil(m / step - 0.02)) + 1;
  g.nx = area > 0 ? rows(g.length) : 0; g.ny = area > 0 ? rows(g.width) : 0;
  g.columns = g.nx * g.ny;
  g.columnConc = g.columns * COLUMN.length * COLUMN.width * g.height; // م³
  g.gross = g.perimeter * g.height;
  g.facade = Math.max(0, g.gross - g.openings);       // صافي الواجهات
  g.inner = area * 0.3 * g.height;                    // القواطع الداخلية، تقدير من المساحة
  g.plaster = g.facade + 2 * g.inner + area;          // وجه داخلي للخارجي + وجها القواطع + السقف
  g.blocksOut = Math.ceil(g.facade * BLOCKS_PER_M2); g.blocksIn = Math.ceil(g.inner * BLOCKS_PER_M2);
  return g;
}
