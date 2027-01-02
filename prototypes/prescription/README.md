# نموذج قراءة الروشتة

تجربة منفصلة، مش متوصلة بالتطبيق ولا بالسيرفر. بتقرا صورة طلب الطبيب وتقترح بيانات الطلب، والعميل يأكدها والمنسق يراجعها.

- `read.mjs`: القراءة وقواعد الأمان. أي قيمة مش مؤكدة تفضل فاضية. اختباراتها في `tests/prescription.test.mjs`.
- `cases.mjs`: 16 ورقة وهمية وإجاباتها الصحيحة. `make.cjs` و`photo.py` بيرسموها ويصوّروها.
- `measure.mjs`: بيقيس الدقة. محتاج `GEMINI_API_KEY` في البيئة، وما يتكتبش في Git.

```bash
npm i --prefix /tmp/fonts @fontsource/aref-ruqaa @fontsource/reenie-beanie @fontsource/homemade-apple @fontsource/cairo
node make.cjs /tmp/fonts/node_modules/@fontsource /tmp/papers && python3 photo.py /tmp/papers
node measure.mjs /tmp/papers gemini-3.5-flash-lite 12 3
```

نتيجة 2 يناير 2027 مع `gemini-3.5-flash-lite` في 48 تجربة: 132 قيمة من 153 اتملت صح، و21 اتسابت فاضية، ومفيش قيمة غلط في النوع والفصيلة والعدد. الأوراق متولّدة بالكمبيوتر، فده مش قياس لخط الأطباء الحقيقي.

ممنوع استخدام صور مرضى حقيقية هنا. قبل أي تشغيل فعلي لازم مراجعة قانونية لشروط مزود الخدمة، لأن شروط Gemini API (نسخة أكتوبر 2025) بتمنع الاستخدام في الممارسة الطبية، وبتطلب عدم إرسال بيانات شخصية أو حساسة على الباقة المجانية.
