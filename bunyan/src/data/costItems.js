// بنود التكلفة الجاهزة: الكمية × سعر الوحدة
// q: دالة تقترح الكمية من قياسات البناء g في lib/geometry.js (أو رقم ثابت) | p: السعر بالشيكل، رقم واحد أو حسب مستوى التشطيب
// الأسعار تقريبية للبداية فقط، والمستخدم يعدّلها
export const UNITS = ['م²', 'كوب', 'طن', 'نقطة', 'حبة', 'متر طولي', 'مبلغ مقطوع'];
const L = 'مبلغ مقطوع';
const lv = (eco, mid, lux) => ({ eco, mid, lux });

export const COST_ITEMS = [
  { key: 'survey', sec: 'plan', st: 1, name: 'المساحة وتثبيت الحدود', unit: L, q: 1, p: 1500 },
  { key: 'soil', sec: 'plan', st: 1, name: 'فحص التربة', unit: L, q: 1, p: 2500 },
  { key: 'plans', sec: 'plan', st: 2, name: 'المخططات الهندسية', unit: 'م²', q: (g) => g.area, p: 25 },
  { key: 'permit', sec: 'plan', st: 3, name: 'رخصة البلدية', unit: 'م²', q: (g) => g.area, p: 50 },
  { key: 'superv', sec: 'plan', st: 3, name: 'إشراف المهندس', unit: L, q: 1, p: 4000 },
  { key: 'temp', sec: 'plan', st: 3, name: 'ماء وكهرباء للورشة', unit: L, q: 1, p: 2000 },

  { key: 'dig', sec: 'skel', st: 4, name: 'الجرف / الحفريات', unit: 'كوب', q: (g) => g.area * 1.5, p: 12, tip: 'على عمق متر ونصف' },
  { key: 'f_conc', sec: 'skel', st: 5, name: 'باطون الأساسات', unit: 'كوب', q: (g) => g.area * 0.25, p: 320 },
  { key: 'f_steel', sec: 'skel', st: 5, name: 'حديد الأساسات', unit: 'طن', q: (g) => g.area * 0.0225, p: 2900 },
  { key: 'f_work', sec: 'skel', st: 5, name: 'أجرة عمل الأساسات', unit: 'م²', q: (g) => g.area, p: 70 },
  { key: 'backfill', sec: 'skel', st: 6, name: 'عزل الأساسات والردم والدحل', unit: 'م²', q: (g) => g.area, p: 45 },
  { key: 'c_conc', sec: 'skel', st: 7, was: 's_conc', name: 'باطون الأعمدة', unit: 'كوب', q: (g) => g.columnConc, p: 320, tip: 'عمود 60×20 سم' },
  { key: 'c_steel', sec: 'skel', st: 7, was: 's_steel', name: 'حديد الأعمدة', unit: 'طن', q: (g) => g.columnConc * 0.15, p: 2900 },
  { key: 's_conc', sec: 'skel', st: 7, name: 'باطون السقف والجسور', unit: 'كوب', q: (g) => g.area * 0.23, p: 320 },
  { key: 's_steel', sec: 'skel', st: 7, name: 'حديد السقف والجسور', unit: 'طن', q: (g) => g.area * 0.0175, p: 2900 },
  { key: 's_work', sec: 'skel', st: 7, name: 'أجرة البنّاء (طوبار وصب)', unit: 'م²', q: (g) => g.area, p: 200 },
  { key: 'block_ext', sec: 'skel', st: 8, was: 'block', name: 'طوب الجدران الخارجية مع البناء', unit: 'م²', q: (g) => g.facade, p: 70, tip: 'من المحيط والارتفاع' },
  { key: 'block', sec: 'skel', st: 8, name: 'طوب القواطع الداخلية مع البناء', unit: 'م²', q: (g) => g.inner, p: 70 },
  { key: 'stone', sec: 'skel', st: 8, fac: 'stone', name: 'الحجر مع أجرة الحجّار', unit: 'م²', q: (g) => g.facade, p: 60, tip: 'صافي الواجهات بعد طرح الفتحات' },
  { key: 'stone_in', sec: 'skel', st: 8, fac: 'stone', name: 'باطون وعزل خلف الحجر', unit: 'م²', q: (g) => g.facade, p: 60 },
  { key: 'ext_paint', sec: 'skel', st: 8, fac: 'block', name: 'قصارة ودهان خارجي بدل الحجر', unit: 'م²', q: (g) => g.facade, p: 45, tip: 'فعّله إن لم تستخدم الحجر' },
  { key: 'parapet', sec: 'skel', st: 9, name: 'دروة السطح', unit: 'متر طولي', q: (g) => g.perimeter, p: 120 },

  { key: 'el_pt', sec: 'mep', st: 10, name: 'تمديد نقاط الكهرباء', unit: 'نقطة', q: (g) => g.area * 0.45, p: 70 },
  { key: 'el_box', sec: 'mep', st: 10, name: 'لوحة الكهرباء والتأريض', unit: L, q: 1, p: 2500 },
  { key: 'wa_pt', sec: 'mep', st: 11, name: 'تمديد نقاط الماء والمجاري', unit: 'نقطة', q: (g) => g.area * 0.12, p: 180 },
  { key: 'tanks', sec: 'mep', st: 11, name: 'خزانات الماء والمضخة', unit: L, q: 1, p: 3500 },
  { key: 'ac_pt', sec: 'mep', st: 12, name: 'تأسيس المكيفات', unit: 'نقطة', q: (g) => g.area / 36, p: 450 },
  { key: 'net_pt', sec: 'mep', st: 12, name: 'إنترنت وكاميرات', unit: 'نقطة', q: (g) => g.area / 18, p: 90 },

  { key: 'plaster', sec: 'fin', st: 13, name: 'القصارة', unit: 'م²', q: (g) => g.plaster, p: 25, tip: 'الجدران من الداخل والسقف' },
  { key: 'roof_iso', sec: 'fin', st: 14, name: 'عزل السطح والحمامات', unit: 'م²', q: (g) => g.area * 1.15, p: 30 },
  { key: 'frames', sec: 'fin', st: 15, name: 'حلوق الأبواب', unit: 'حبة', q: (g) => g.area / 22.5, p: 200 },
  { key: 'tiles', sec: 'fin', st: 16, name: 'بلاط الأرضيات مع التركيب', unit: 'م²', q: (g) => g.area * 1.1, p: lv(70, 110, 200), tip: 'مع 10% هدر' },
  { key: 'ceramic', sec: 'fin', st: 16, name: 'سيراميك الحمامات والمطبخ', unit: 'م²', q: (g) => g.area * 0.4, p: lv(80, 110, 190) },
  { key: 'gypsum', sec: 'fin', st: 17, name: 'الجبس والأسقف المعلقة', unit: 'م²', q: (g) => g.area * 0.5, p: lv(60, 75, 110) },
  { key: 'paint', sec: 'fin', st: 18, name: 'الدهان', unit: 'م²', q: (g) => g.plaster, p: lv(12, 16, 25) },
  { key: 'alum', sec: 'fin', st: 19, name: 'الألمنيوم والشبابيك', unit: 'م²', q: (g) => g.openings, p: lv(450, 650, 1000) },
  { key: 'doors', sec: 'fin', st: 20, name: 'الأبواب الداخلية', unit: 'حبة', q: (g) => g.area / 22.5, p: lv(800, 1200, 2200) },
  { key: 'main_door', sec: 'fin', st: 20, name: 'الباب الرئيسي', unit: 'حبة', q: 1, p: lv(1800, 3000, 6000) },
  { key: 'kitchen', sec: 'fin', st: 20, name: 'المطبخ', unit: L, q: 1, p: lv(9000, 15000, 35000) },
  { key: 'bath', sec: 'fin', st: 20, name: 'أطقم الحمامات', unit: 'حبة', q: (g) => g.area / 60, p: lv(1800, 3000, 7000) },
  { key: 'lights', sec: 'fin', st: 21, name: 'المفاتيح والإنارة', unit: 'نقطة', q: (g) => g.area * 0.45, p: lv(20, 35, 70) },
  { key: 'solar', sec: 'fin', st: 21, name: 'السخان الشمسي', unit: 'حبة', q: 1, p: 2500 },
  { key: 'boiler', sec: 'fin', st: 21, off: true, name: 'تدفئة سولار', unit: L, q: 1, p: 12000, tip: 'اختياري' },
  { key: 'yard', sec: 'fin', st: 22, name: 'السور والساحات والتنظيف', unit: L, q: 1, p: lv(8000, 15000, 35000) },
];
