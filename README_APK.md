# Voltra Standalone Android Apps (Annual & Trial APKs)

مشروعان منفصلان لتطبيق أندرويد مستقل تماماً عن Home Assistant، مبنيان بـ HTML/CSS/JS + **Capacitor**:

- **`annual/`** (`com.voltra.annual` — اسم التطبيق: **Voltra**):
  - تحكم مباشر في المشتركات والأجهزة (4 مخارج + عداد قدرة + `Voltra Dark` / `Voltra Light`).
  - شاشة **الاشتراكات السنوية (365 يوم)** مع زر **✓ تم الدفع** لتأكيد الدفع وتجديد السنة، وحالات (بانتظار الدفع / مدفوع ونشط / قريب الانتهاء / منتهي / ملغي).
  - *ملاحظة:* الاشتراكات في هذا التطبيق تُحفظ محلياً داخل الهاتف (`localStorage`) كبداية مستقلة — وللمزامنة بين عدة أجهزة أو فرض الحظر على مستوى السيرفر يلزم ربطها بسيرفر API خاص بك.
- **`trial/`** (`com.voltra.trial` — اسم التطبيق: **Voltra Trial**):
  - نفس التطبيق والألوان لكن **بدون** تبويب أو نظام اشتراكات.

> كلا التطبيقين يعملان مباشرة في **وضع العرض التجريبي (Demo Mode)** بدون سيرفر، ويمكن ربطهما بسيرفر `https://toi.ommeq.com` بإدخال `Access Token` صالح من تبويب **الإعدادات**.

---

## أسهل طريقة لاستخراج ملفي الـ APK (بدون تثبيت Android Studio)

1. ارفع محتوى مجلد `voltra_android` إلى مستودع جديد على **GitHub** (تأكد من وجود مجلد `.github/workflows/build-apk.yml` في الجذر).
2. افتح تبويب **Actions** في المستودع واضغط **Run workflow** (أو عند عمل Push إلى `main`).
3. بعد حوالي دقيقتين ستجد ملفين جاهزين للتحميل تحت **Artifacts**:
   - `voltra-annual-apk` (`app-debug.apk`)
   - `voltra-trial-apk` (`app-debug.apk`)

---

## أو البناء محلياً (إذا كان لديك Node.js + Java 17 + Android Studio)

للنسخة السنوية:
```powershell
cd voltra_android\annual
npm install
npx cap add android
npx cap sync android
npx cap open android
```
ثم من Android Studio اختر: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

وللنسخة التجريبية نفس الخطوات داخل `voltra_android\trial`.
