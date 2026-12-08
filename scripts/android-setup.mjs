// يُنفَّذ بعد «npx cap add android»:
// صلاحية الكاميرا + استقبال المشاركة من SC Scanner + كود الاستقبال الأصلي + الأيقونات + شاشة البداية
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const res = path.join(root, 'android/app/src/main/res');
const manifestPath = path.join(root, 'android/app/src/main/AndroidManifest.xml');
const javaDir = path.join(root, 'android/app/src/main/java/com/jdco/uhad');
if (!fs.existsSync(manifestPath)) throw new Error('مجلد android غير موجود. نفّذ أولاً: npx cap add android');

// 1) الصلاحيات
let m = fs.readFileSync(manifestPath, 'utf8');
if (!m.includes('android.permission.CAMERA')) {
  const add = `\n    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />`;
  const tag = '<uses-permission android:name="android.permission.INTERNET" />';
  if (!m.includes(tag)) throw new Error('لم أجد سطر INTERNET في AndroidManifest.xml');
  m = m.replace(tag, tag + add);
  fs.writeFileSync(manifestPath, m);
}

// 2) استقبال المشاركة (صور و PDF) من SC Scanner وغيره
m = fs.readFileSync(manifestPath, 'utf8');
if (!m.includes('android.intent.action.SEND')) {
  const key = 'android:name=".MainActivity"';
  if (!m.includes(key)) throw new Error('لم أجد MainActivity في AndroidManifest.xml');
  if (!/android:launchMode=/.test(m)) m = m.replace(key, key + ' android:launchMode="singleTask"');
  const i = m.indexOf(key);
  const end = m.indexOf('</activity>', i);
  const filters = `    <intent-filter>
            <action android:name="android.intent.action.SEND" />
            <category android:name="android.intent.category.DEFAULT" />
            <data android:mimeType="image/*" />
        </intent-filter>
        <intent-filter>
            <action android:name="android.intent.action.SEND" />
            <category android:name="android.intent.category.DEFAULT" />
            <data android:mimeType="application/pdf" />
        </intent-filter>
        <intent-filter>
            <action android:name="android.intent.action.SEND_MULTIPLE" />
            <category android:name="android.intent.category.DEFAULT" />
            <data android:mimeType="image/*" />
            <data android:mimeType="application/pdf" />
        </intent-filter>
        `;
  m = m.slice(0, end) + filters + m.slice(end);
  fs.writeFileSync(manifestPath, m);
}

// 3) كود الاستقبال الأصلي (Java)
fs.mkdirSync(javaDir, { recursive: true });
for (const f of ['MainActivity.java', 'ShareReceiverPlugin.java']) {
  fs.copyFileSync(path.join(root, 'scripts/native', f), path.join(javaDir, f));
}

// 4) الأيقونات: نحذف الأيقونة التكيفية الافتراضية ونضع أيقونة التطبيق
fs.rmSync(path.join(res, 'mipmap-anydpi-v26'), { recursive: true, force: true });
const srcRes = path.join(root, 'assets/res');
for (const d of fs.readdirSync(srcRes)) {
  const from = path.join(srcRes, d);
  if (!fs.statSync(from).isDirectory()) continue;
  const to = path.join(res, d);
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from)) fs.copyFileSync(path.join(from, f), path.join(to, f));
}

// 5) شاشة البداية: لون الشركة بدل شعار Capacitor
const solid = path.join(srcRes, 'solid.png');
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === 'splash.png') fs.copyFileSync(solid, p);
  }
})(res);
console.log('تم إعداد مشروع أندرويد');
