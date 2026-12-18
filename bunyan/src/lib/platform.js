// حفظ الملفات: من المتصفح مباشرة، أو عبر claude.ai عندما تكون الصفحة منشورة هناك
/* global __APP__ */
// __APP__ = صحيح عند البناء داخل تطبيق «المهندس إسلام» (npm run build:app)
export const IN_APP = typeof __APP__ !== 'undefined' && __APP__;
export const APP_NAME = IN_APP ? 'حاسبة بناء جديد' : 'بنيان فلسطين';
const bridge = IN_APP ? globalThis.AndroidBridge : null; // نفس الجسر في أندرويد وويندوز

export const hosted = typeof window !== 'undefined' && !!window.claude?.use;
const ready = hosted ? window.claude.use('downloads').catch(() => null) : null;

/** يعيد 'saved' أو 'declined' أو 'unavailable' */
export async function saveFile(filename, blob) {
  if (bridge?.saveFile) {
    const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
    bridge.saveFile(filename, b64, blob.type); return 'saved';
  }
  if (hosted) {
    const d = await Promise.race([ready, new Promise((r) => setTimeout(() => r(null), 8000))]);
    if (!d) return 'unavailable';
    try { await d.save({ filename, data: blob }); return 'saved'; } catch { return 'declined'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  return 'saved';
}

export async function copyText(t) { if (bridge?.copy) bridge.copy(t); else await navigator.clipboard.writeText(t); }
