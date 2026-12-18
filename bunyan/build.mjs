// npm run build  ينتج dist/index.html: ملف واحد يعمل دون إنترنت
// npm run build:app  ينتج صفحة الأداة داخل «المهندس إسلام»: خطوط التطبيق وألوانه وشريطه
import { build } from 'esbuild';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const APP = process.argv.includes('--app');
const r = await build({ entryPoints: ['src/main.jsx'], bundle: true, write: false, outdir: 'dist', format: 'iife', jsx: 'automatic', target: 'es2022', charset: 'utf8', legalComments: 'none',
  minify: process.argv.includes('--min'), define: { 'process.env.NODE_ENV': '"production"', __APP__: String(APP) }, loader: { '.woff2': 'dataurl', '.woff': 'empty' } });
const get = (x) => r.outputFiles.find((f) => f.path.endsWith(x)).text;
let css = get('.css');
const js = get('.js').replace(/<\/script/gi, '<\\/script');
const out = APP ? '../app/src/main/assets/bunyan' : 'dist';
if (APP) css = css.replace(/@font-face\s*{[^}]*}/g, '').replace(/light-dark\(([^,()]+),\s*[^()]+\)/g, '$1') + readFileSync('src/app-theme.css', 'utf8');
mkdirSync(out, { recursive: true });
const page = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>بنيان فلسطين</title>
<meta name="claude:search" content="تطبيق عربي لإدارة بناء البيوت من التخطيط حتى التسليم: 22 مرحلة بقوائم تحقق وتحذيرات هندسية، حساب تكلفة البناء بطريقة الكمية × سعر الوحدة بالشيكل في أربعة أقسام، دفتر مصروفات، وتقرير PDF. بالأخضر الداكن والذهبي مع رسم بيت يكتمل مع التقدم. Construction project tracker and home building budget app in Arabic.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0b3d2e">
<style>${css}</style></head><body><div id="root"></div>
<script>${js}</script></body></html>`;
const appPage = `<!doctype html>
<!-- حاسبة بناء جديد | المهندس إسلام | © 2026 Islam Dweikat | ملف مولّد من مجلد bunyan، عدّل المصدر ثم npm run build:app -->
<html lang="ar" dir="rtl" data-tool="bunyan"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0c3b26"><title>حاسبة بناء جديد</title>
<link rel="stylesheet" href="../ifraz/fonts.css"><link rel="stylesheet" href="../theme.css">
<style>${css}</style><script src="../archive.js"></script><script src="../madani/pdfkit.js"></script></head><body><div id="root"></div>
<script>${js}</script></body></html>`;
writeFileSync(out + '/index.html', APP ? appPage : page);
console.log(out + '/index.html', Math.round((css.length + js.length) / 1024) + ' KB');
