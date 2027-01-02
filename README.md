# AEKR Group
## التشغيل
استخدم Node.js 24. شغّل npm ci ثم npm run build ثم npm start وافتح http://127.0.0.1:5190. للتطوير شغّل npm run dev في نافذة ثانية على المنفذ 5187.
قاعدة group.sqlite في مجلد .aekr داخل مجلد مستخدم النظام. يبدأ المشروع بقاعدة فارغة دون أي حساب أو مركز. لا توجد ترقية تلقائية لأول مستخدم.
## تعيين المدير الأول
سجّل حسابك الحقيقي من الموقع. افتح حسابي لمعرفة الرقم والبريد، وتحقق من ملكية الحساب. من جهاز الخادم نفّذ الأمر التالي بعد استبدال القيم بين القوسين برقم الحساب وبريده دون الأقواس.

    npm run first-admin -- <رقم_الحساب> <البريد>

سجّل الدخول مرة أخرى. يعمل الأمر عند عدم وجود مدير فقط. أضف المراكز واتفاقاتها أولًا ثم الموظفين وحسابات المحاسبة والتنسيق. يراجع الدفعات حساب آخر غير المسجل لها. تحتفظ الطلبات بشروط المركز وقت الإرسال أو التحويل.
## المحتوى
راجع public/client/README.txt. لا يظهر شريط الشركاء أو قسم المؤسس قبل توفير محتواهما. ضع روابط الشركة الفعلية في social داخل public/client/info.json. الشعارات غير مرتبطة قبل إضافة عنوان HTTPS.
مصادر ملفات الشعارات المحفوظة في public/social
- https://commons.wikimedia.org/wiki/File:Facebook_Logo_2023.png
- https://commons.wikimedia.org/wiki/File:Instagram_logo_2022.svg
- https://commons.wikimedia.org/wiki/File:LinkedIn_icon.svg
- https://commons.wikimedia.org/wiki/File:YouTube_full-color_icon_(2017).svg
### تجارب العملاء
يضيف المدير التجارب من #testimonials: الاسم بالعربية والإنجليزية، والمجال، والتجربة باللغتين، وصورة حقيقية لصاحبها بعد موافقته. تُقص الصورة مربعة وتُضغط في المتصفح قبل الحفظ. يظهر القسم في الرئيسية فقط عند وجود تجربة مفعّلة، ويتبدّل كل 30 ثانية. يمكن إخفاء التجربة أو حذفها. عمود video جاهز في الجدول لعرض فيديو مستقبلًا مكان الصورة عند إضافة رابطه، لكن رفع الفيديو غير متاح بعد.

## الهاتف
شغّل npm run sync بعد تعديل الملفات (راجع «تطبيق AEKR Blood» أدناه). البناء المحلي يحتاج JDK 21 وAndroid SDK 36 وgradlew.bat assembleDebug من مجلد android. مشروع iOS يحتاج macOS وXcode وفريق توقيع. للتشغيل المستقل اضبط VITE_API_ORIGIN على أصل HTTPS للخادم دون شرطة نهائية قبل المزامنة والبناء.
## النشر
الخادم يستمع محليًا فقط. ضع خادم HTTPS أمامه واضبط WEB_ORIGIN على أصل الموقع. لا تنشر خادم التطوير أو مجلد المشروع. قبل استخدام بيانات حقيقية يلزم اعتماد سياسة الخصوصية والاحتفاظ بالبيانات واختبار الأمان والاستعادة وتوقيع التطبيقات. إدارة الدفع يدوية. لا يوجد تحقق من البريد أو استعادة كلمة المرور أو قيود عكسية بعد اعتماد التحصيل.

### Public blood coordination
The public form posts to /api/intake without an account. New orders have no bank until an administrator or coordinator routes them. Guest tracking uses a random receipt held in session storage. Contact data is stored in the local SQLite database. Keep the database and backups private. The browser receipt contains no contact details.

For automatic WhatsApp acknowledgements configure server-only WA_TOKEN, WA_PHONE_ID, WA_GRAPH_VERSION (version including v), WA_TEMPLATE (approved template with Arabic and English versions and one body variable for the AK reference). Restart the API after setting them. No medical details go into the message. When credentials are absent, consenting requests appear for manual follow-up. Accepted means API acceptance only. No delivery webhook is configured.

### Request workflow
Open #settings as administrator for bilingual settings. #products manages component options and preset quantities. #banks receives requests. #finance approves payments and closes settled cases. The new API accepts requests at /api/intake only. Update the client and server together. Restart node server.mjs after updating. Older requests keep their original processing path.

Request information and uploaded documents are stored in group.sqlite in the local user profile, outside dist. Only admin and coordinator can retrieve attachments through /api/document. Downloads are logged. Use synthetic data in this local build. File headers and sizes are checked, but these checks do not scan files for malware. Configure production-grade storage protection, retention, HTTPS, real access credentials and file scanning before processing real patient records. The mobile client needs a reachable HTTPS API via VITE_API_ORIGIN at build time for real devices.
 
### Cloudflare staging
The main branch deploys to staging.aekrgrop.net. In Cloudflare Workers Builds select Worker `aekr`, production branch `main`, repository root, build `npm run build` and deploy `npx wrangler@4.173.1 deploy --config wrangler.jsonc`. Disable non-production builds for this Worker. GitHub Actions verifies pushes. Only if replacing Workers Builds with GitHub Actions, set repository variable AEKR_GITHUB_DEPLOY=true and configure AEKR_STAGING_TOKEN as a GitHub staging environment secret with access to the AEKR account and aekrgrop.net only. Use Node 24. Build with npm ci and npm run build. Test locally with npx wrangler@4.173.1 dev --local. This preview uses an independent SQLite-backed Durable Object. Never enter patient data or production credentials. Access requires the private preview code. The repository only stores verifiers. The bootstrap administrator is created once on an empty store. Rotate its password through the account UI.

[دليل حسابات الاختبار وروابط لوحات التحكم](docs/TEST-ACCOUNTS.md)

## تطبيق AEKR Blood

- الواجهة في `mobile/` ومدخلها `app.html`، وتعمل على الموقع في `/app`.
- التصميم كله (مقاسات الخط والألوان والمسافات والاستدارة) في ملف واحد: `mobile/design.css`، ويطبَّق على أندرويد وآيفون معًا.
- كل العبارات وصفحة «عننا» وسياسة الخصوصية وسطر الحقوق ومكان الشعار الرسمي في `mobile/text.js`.
- التجربة على محاكي أندرويد: شغّل جهازًا من Device Manager في Android Studio واضبط `ANDROID_HOME` على مجلد Android SDK، ثم `npm run build` و`npm start` في نافذة، و`npm run emulator` في نافذة ثانية. الأمر يبني التطبيق ويثبّته ويفتحه على خادم جهازك.
- نسخة المتجر: `VITE_API_ORIGIN=https://<الخادم> npm run sync` ثم البناء من Android Studio أو Xcode.
- نسخة تجريبية على خادم المعاينة: `VITE_API_ORIGIN=https://staging.aekrgrop.net npm run sync` ثم البناء. تفتح على شاشات التطبيق مباشرة دون رمز المعاينة؛ الرمز للموقع ولوحة التحكم فقط.
