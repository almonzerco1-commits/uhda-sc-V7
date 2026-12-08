// يجهّز مجلد www: يعدّل نسخة من web/index.html لتعمل داخل تطبيق أندرويد (حفظ الملفات + المشاركة)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const web = path.join(root, 'web'), out = path.join(root, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
function rep(oldStr, newStr, name) {
  const n = html.split(oldStr).length - 1;
  if (n !== 1) throw new Error(`تعذّر تعديل «${name}»: وُجد ${n} موضعاً (المتوقع 1). لعل index.html تغيّر عن النسخة المدعومة.`);
  html = html.replace(oldStr, () => newStr);
}

// 1) دالة التنزيل الوحيدة في التطبيق: تُحفظ في ذاكرة مؤقتة ثم تُفتح نافذة المشاركة/الحفظ
rep(
  "function dl(name,blob){const a=document.createElement('a');",
  `const IS_NATIVE=()=>!!(window.NativeIO&&NativeIO.Capacitor.isNativePlatform());
function blobB64(b){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>no(r.error);r.readAsDataURL(b)})}
async function nativeShare(items){const N=window.NativeIO,uris=[];
  for(const it of items){const w=await N.Filesystem.writeFile({path:it.name,data:await blobB64(it.blob),directory:N.Directory.Cache});uris.push(w.uri)}
  await N.Share.share(uris.length===1?{title:items[0].name,url:uris[0],dialogTitle:'حفظ أو مشاركة الملف'}:{title:'ملفات التصدير',files:uris,dialogTitle:'حفظ أو مشاركة الملفات'})}
const shareErr=e=>{const m=String(e&&e.message||e);if(!/cancel/i.test(m))alert('تعذّر حفظ الملف: '+m)};
function dl(name,blob){if(IS_NATIVE()){nativeShare([{name,blob}]).catch(shareErr);return}const a=document.createElement('a');`,
  'dl'
);
// 2) زر «مشاركة» يظهر دائماً داخل التطبيق
rep(
  "const can=!!(navigator.canShare&&navigator.canShare({files:fo}));",
  "const can=IS_NATIVE()||!!(navigator.canShare&&navigator.canShare({files:fo}));",
  'can'
);
rep(
  "async function shareAll(){try{await navigator.share(",
  "async function shareAll(){try{if(IS_NATIVE()){await nativeShare(_fl);return}await navigator.share(",
  'shareAll'
);
// 3) لا حاجة لـ Service Worker داخل التطبيق (الملفات محلية)، وحذفه يمنع بقاء نسخة قديمة في الكاش
rep(
  "try{navigator.serviceWorker&&navigator.serviceWorker.register('sw.js')}catch(e){}",
  "",
  'sw'
);
// 4) تحميل جسر الإضافات الأصلية قبل سكربت التطبيق
html = html.replace('<script>', () => '<script src="native.js"></script>\n<script>');

fs.writeFileSync(path.join(out, 'index.html'), html);
for (const f of ['manifest.webmanifest', 'icon-192.png', 'icon-512.png']) fs.copyFileSync(path.join(web, f), path.join(out, f));

// حزمة الإضافات الأصلية (تحتاج npm install أولاً)
if (!process.argv.includes('--skip-bundle')) {
  const esbuild = await import('esbuild');
  await esbuild.build({
    entryPoints: [path.join(root, 'scripts/native-entry.js')],
    bundle: true, format: 'iife', minify: true, outfile: path.join(out, 'native.js'), logLevel: 'info'
  });
}
console.log('تم تجهيز www');
