# AR Map — مشاركة الموقع

## شنو يسوي
1. **يجيب موقعك الحالي** ويعرضه على الخريطة (نقطة زرقاء) ويتابعه وانت تتحرك.
2. تختار: **موقع مباشر** (يتحدث لحظياً) أو **موقعك الحالي فقط**، ومدة المشاركة (15 دقيقة / ساعة / 4 ساعات).
3. تضغط **شارك موقعي** ← تنفتح قائمة المشاركة (واتساب، تيليگرام…) ويه رابط مثل `https://دومينك/s/ID`.
4. الشخص الثاني يضغط الرابط:
   - **عنده التطبيق** ← ينفتح التطبيق مباشرة على شاشة موقعك (نقطة حمرة)، ويتحرك لحظياً إذا مباشر، ويبين المسافة بينكم وزر «خذني إله».
   - **ما عنده التطبيق** ← ينفتح نفس الشي بالمتصفح، ويه زر «افتح بتطبيق AR Map».

## الملفات المهمة
| الملف | شغلته |
|---|---|
| `src/lib/location.ts` | جلب الموقع ومتابعته + طلب الإذن |
| `src/lib/liveTracker.ts` | تتبع الموقع بالخلفية وإرساله للسيرفر طول المشاركة المباشرة |
| `src/lib/shares.ts` | إنشاء المشاركة، تحديث الموقع، الاستماع اللحظي، إرسال الرابط |
| `src/lib/useDeepLinks.ts` | لما ينضغط الرابط، يفتح التطبيق على شاشة الموقع |
| `src/pages/SharePage.tsx` | شاشة المرسل |
| `src/pages/ViewSharePage.tsx` | شاشة المستلم |
| `src/components/MapView.tsx` | الخريطة (MapLibre + OpenStreetMap) |
| `supabase/migrations/001_location_shares.sql` | الجدول والصلاحيات |
| `native-setup/` | إعدادات Android و iOS لفتح الروابط |

## خطوات التشغيل (على Windows، بـ VS Code)

### 1) Supabase
1. سوّ مشروع جديد على supabase.com.
2. **SQL Editor** ← الصق محتوى `supabase/migrations/001_location_shares.sql` وشغّله.
3. **Authentication ← Sign In / Providers** ← فعّل **Allow anonymous sign-ins**.
4. انسخ `.env.example` باسم `.env` وحط `URL` و `anon key` من **Project Settings ← API**.

### 2) تجربة بالمتصفح
```bash
npm install
npm run dev
```
افتح الرابط من الموبايل على نفس الشبكة. ملاحظة: المتصفح ما يعطي الموقع إلا على HTTPS أو localhost، فللتجربة على الموبايل ارفعه على Netlify (الملف `netlify.toml` جاهز).

### 3) تطبيق Android (Android Studio)
```bash
npm run build
npx cap add android
npx cap sync
npx cap open android
```
بعدين انسخ محتوى `native-setup/AndroidManifest-intent-filters.xml` داخل `MainActivity` بملف `AndroidManifest.xml`، وشغّل على جهازك.

**حتى الرابط العادي https يفتح التطبيق مباشرة (App Links):**
- حط دومينك بدل `armap.example.com` بملف الـ Manifest وبـ `.env`.
- خذ بصمة SHA-256 من **Play Console ← App integrity** (أو من keystore مالتك) وحطها بـ `public/.well-known/assetlinks.json`.
- ارفع الموقع على الدومين.

### 4) تطبيق iPhone
- يحتاج Mac أو خدمة بناء سحابية (Codemagic) لإنشاء ملف IPA، وبعدين تثبّته بـ Sideloadly ويه Apple ID مجاني.
- أضف محتوى `native-setup/iOS-Info.plist-additions.xml` لملف `Info.plist`.
- ويه Apple ID مجاني: الرابط الخاص `armap://s/ID` يشتغل. الرابط https يفتح التطبيق مباشرة بس ويه حساب مطوّر مدفوع (Universal Links).

## ملاحظات
- **التتبع بالخلفية** (`src/lib/liveTracker.ts`): المشاركة المباشرة تبقى تتحدث حتى لو صغّرت التطبيق أو قفلت الشاشة.
  - **Android:** يطلع إشعار ثابت «AR Map — موقعك يتشارك». لازم توافق على إذن الإشعارات (Android 13+) وإلا التتبع يوقف.
  - **iPhone:** يطلع شريط أزرق فوق الشاشة. أول مرة النظام يسألك عن الإذن، وبعدين يسألك إذا تسمح «دائماً».
  - **إذا سحبت التطبيق وسكّرته نهائياً** (من قائمة التطبيقات المفتوحة)، التتبع يوقف. من تفتحه مرة ثانية يرجع يكمل وحده إذا المدة بعدها ما خلصت.
  - يوقف تلقائياً من تخلص المدة، أو من تضغط «إيقاف المشاركة».
  - بـ Google Play: املي نموذج **Foreground service** بقسم App content واختار Location.
  - بالمتصفح (PWA) يبقى يشتغل بس والصفحة مفتوحة، لأن المتصفحات ما تسمح بالتتبع بالخلفية.
- خرائط OpenStreetMap مجانية بس للاستخدام الخفيف. لما تنشر للناس، استخدم مزود خرائط مثل MapTiler (عنده خطة مجانية).
- الرابط فيه UUID عشوائي ما ينخمن، والمشاركة تنتهي تلقائياً بانتهاء مدتها، وبس صاحبها يگدر يعدلها أو يوقفها (RLS).
