# UniTrade — Marketplace update

## التشغيل من VS Code (Windows PowerShell)

1. فك ضغط ZIP، وافتح فولدر `UniTrade` في VS Code. استخدم Node.js 24 LTS أو إصدار متوافق مع إصدارات المكتبات الموجودة.
2. افتح Terminal للـ Backend:

```powershell
cd backend
npm ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

3. افتح `backend/.env` وضع رابط MongoDB Atlas الخاص بك في `MONGO_URI` (اختار اسم قاعدة البيانات `unitrade` في الرابط)، وضع ناتج آخر أمر في `JWT_SECRET`. اترك `PORT=5000` و`FRONTEND_ORIGIN=http://localhost:5173`. لا ترفع هذا الملف إلى GitHub. لو عندك حسابات قديمة استخدم قاعدة البيانات الأصلية بدل إنشاء قاعدة أخرى. الـ ZIP لا يتضمن محتوى قاعدة البيانات ولا بيانات الدخول.
4. من Atlas: تأكد من Database User وNetwork Access لجهازك. لازم MongoDB يدعم Transactions: Atlas أو local replica set؛ الـ standalone local MongoDB لن ينفذ عمليات الشراء/الصور المعتمدة على المعاملات. الـ Categories تتجهز تلقائياً عند تشغيل السيرفر.

```powershell
npm run dev
```

5. افتح Terminal ثاني من فولدر المشروع الأساسي:

```powershell
cd frontend
npm ci
npm run dev
```

افتح `http://localhost:5173` (Vite)، وليس صفحة backend في وضع التطوير. Vite proxy يرسل `/api` إلى port 5000. لو npm ci فشل بسبب optional native dependencies، شغّل `npm install --include=optional` على جهازك. لا تنقل node_modules بين Windows وLinux. للـ production build: `npm run build` داخل frontend، ثم `npm start` داخل backend. استخدم HTTPS مع NODE_ENV=production عشان JWT cookie الآمنة.

## المميزات

- الحسابات الأصلية Register/Login/Profile وJWT في HttpOnly cookie، وForgot Password الموجود في الملف الأصلي محفوظ كما هو (اختياري بإعدادات البريد). زر Back في المتصفح يظل يعمل Logout زي السلوك الأصلي؛ استخدم روابط الموقع للتنقل أثناء الاختبار.
- الطالب نفسه Buyer وSeller حسب العملية. مفيش حاجة لحسابين مختلفين في الاستخدام اليومي؛ للاختبار استخدم حسابين. Moderator له صلاحية منفصلة من قاعدة البيانات فقط.
- المنتجات: إنشاء، تعديل جزئي، حذف منطقي، وصف، سعر EGP، تصنيف، حالة، كمية وصور. لا يمكن تعديل أو حذف منتج شخص آخر.
- الصور: من 1 إلى 5 ملفات JPG/PNG/WebP، كل ملف حتى 2 MB قبل الضغط. الـ Backend يفك Base64 ويتحقق من الصورة ويعيد ترميزها WebP باستخدام Sharp الموجودة بالفعل. كل صورة محفوظة كـ Buffer في `productimages`، والـ Product يحتفظ بروابط API. ليست مسارات محلية، ولا يلزم Cloudinary/Multer لهذا الحل. الملفات القديمة تبقى لكي تظل صور الطلبات السابقة متاحة؛ يلزم سياسة تنظيف لاحقاً إذا زاد حجم قاعدة البيانات.
- بحث بالعنوان والوصف، Category، نطاق السعر، ترتيب بالسعر/التاريخ/التقييم، pagination، عرض البائع وتقييمه، Favorites.
- السلة: إضافة، تعديل كمية، حذف، الإجمالي من أسعار قاعدة البيانات. Checkout يفصل طلباً لكل بائع. الأسعار والعناوين والصور والكميات محفوظة كـ snapshot وقت إنشاء الطلب.
- الطلبات: Pending -> Accepted/Rejected (البائع) أو Cancelled (المشتري). Accepted -> Completed (المشتري بعد التبادل) أو Cancelled (أي طرف). المخزون يُخصم عند Accepted ويرجع عند إلغاء طلب Accepted، داخل MongoDB transaction. الطلب Pending لا يحجز كمية. لا دفع إلكتروني، التواصل بالبريد يظهر بعد الموافقة. لا يستطيع طرف ثالث تعديل الطلب أو قراءة بياناته.
- التقييم: بعد Completed فقط، من 1 إلى 5 نجوم صحيحة، تعليق اختياري، تقييم واحد للمنتج لكل طالب؛ يمكن تعديله أو حذفه. المتوسط والعدد يعاد حسابهما. تقييم منفصل للبائع. المنتج المحذوف لا يظهر في السوق، وبالتالي لا يُقبل تقييم منتج محذوف جديد؛ بيانات الطلب تبقى.
- الإبلاغ عن منتج، المشرف يفحص البلاغ ويقبل البلاغ ويحذف المنتج من العرض أو يرفض البلاغ ويبقيه. ليس هناك موافقة مسبقة على كل إعلان جديد (الصور تحدد مراجعة البلاغات). الـ moderator role لا يمكن اختياره أثناء التسجيل.

## ترقية حساب Moderator (على قاعدة بيانات اختبار)

بعد إنشاء الحساب بشكل عادي، افتح Atlas -> Browse Collections -> students وحدد الحساب الصحيح بالبريد، وعدّل حقل `role` إلى `moderator`. أو في mongosh متصل بقاعدة البيانات الصحيحة:

```js
db.students.updateOne({ email: "moderator@example.com" }, { $set: { role: "moderator" } })
```

استبدل البريد ببريد حساب المشرف الحقيقي. سجّل الخروج والدخول مجدداً حتى تظهر وصلة Moderation في القائمة.

## API contract

كل المسارات تبدأ بـ `/api`. المصادقة عبر cookie الأصلية، وليس token في LocalStorage. JSON body للطلبات التي تحتوي على بيانات.

| Method | Path | Function |
|---|---|---|
| GET | /categories | التصنيفات |
| POST | /products | إنشاء منتج (title, description, price, category, condition, amount, images: data URLs) |
| GET | /products | البحث والفلاتر (`search`, `category`, `minPrice`, `maxPrice`, `sort`, `page`) |
| GET | /products/mine | منتجاتي |
| GET | /products/:id | التفاصيل |
| PATCH | /products/:id | تعديل حقول اختيارية، `keepImages` للروابط الموجودة و`images` للصور الجديدة |
| DELETE | /products/:id | حذف منطقي |
| GET | /products/images/:imageId | الصورة من MongoDB |
| GET | /products/:id/ratings/eligibility | هل يستطيع التقييم؟ |
| POST/PATCH/DELETE | /products/:id/ratings | إضافة/تعديل/حذف تقييم الطالب نفسه |
| GET | /cart | عرض السلة |
| POST | /cart/items | إضافة `{productId, quantity}` |
| PATCH/DELETE | /cart/items/:productId | تعديل `{quantity}` أو حذف |
| POST | /purchases/checkout | إرسال طلبات الشراء من السلة |
| GET | /purchases/my?role=buyer | طلبات الشراء (`role=seller` للمبيعات) |
| PATCH | /purchases/:id/status | تحديث `{status}` |
| GET | /sellers/:id | بيانات البائع العامة وتقييماته |
| GET | /sellers/:id/ratings/eligibility | صلاحية تقييم البائع |
| POST/PATCH/DELETE | /sellers/:id/ratings | تقييم البائع |
| GET | /favorites | المفضلة |
| POST/DELETE | /favorites/:id | إضافة/حذف منتج |
| POST | /products/:id/reports | الإبلاغ `{reason}` |
| GET | /moderation/reports | البلاغات المعلقة (مشرف فقط) |
| PATCH | /moderation/reports/:id | `{status: "dismissed" أو "removed"}` |

اعتمدت مسارات API من جدول الصورة (`PATCH`, `/purchases/checkout`, `/cart/items`) بدل الأسماء المتعارضة في مخطط الرحلة. `category` يخزن slug، و`seller` هو ObjectId للطالب كما في الكود الذي أرسلته. لم أغيّر `seller` إلى `sellerId` داخل Product حتى يظل متوافقاً مع الـ Schema المكتوبة.

## الاختبارات

نفّذت `node --test tests/market.test.js` داخل backend: نجحت 7 اختبارات. شملت validation وrating statistics وcart quantity وrole/index. كل ملفات JavaScript في Backend مرت بفحص `node --check`، وفحص Babel نجح لملفات JS/JSX في Frontend مع التحقق من مسارات imports المحلية.

تعذر تنفيذ `vite build` أو تشغيل Backend الكامل في بيئة العمل Linux لأن الأرشيف الأصلي يحتوي على native binaries لـ Windows فقط (`rolldown`, `sharp`)، والاتصال بسجل npm غير متاح. لا يوجد اتصال بقاعدة MongoDB Atlas الخاصة بك هنا. لذلك لم تُختبر الواجهات في متصفح أو طلبات HTTP الفعلية. هذا ليس إعلاناً أن التشغيل end-to-end ناجح.

على جهازك:

```powershell
# داخل backend
npm test
# داخل frontend
npm run build
```

اختبار تكامل اختياري بعد تشغيل الـ Backend على **قاعدة بيانات اختبار منفصلة** فقط (يُنشئ حسابين ومنتجات وطلبات ولا يحذف سجلات الاختبار كلها):

```powershell
# Terminal جديد داخل backend
$env:RUN_MARKET_SMOKE="1"
npm run test:smoke
Remove-Item Env:RUN_MARKET_SMOKE
```

الاختبار البرمجي يشمل التسجيل، تسجيل الدخول، رفع صورتين، الصلاحيات، السلة والكمية، المفضلة، Checkout، قبول وإكمال الطلب، ثبات السعر، التقييم ومنع التكرار، بلاغ، رفض دخول المشرف لغير المشرف، حذف المنتج. لم يتم تشغيل هذا الاختبار في البيئة الحالية.

### تجربة يدوية للعرض أمام الدكتور

1. Seller: سجّل حساباً، أضف منتجاً بكمية 2 وصورتين. افتح My listings ثم عدّل المنتج. جرّب Search بالعنوان والتصنيف والسعر.
2. Buyer: سجّل بحساب آخر في نافذة خاصة، افتح المنتج وأضفه للسلة. جرّب كمية أكبر من 2، يجب رفضها. جرّب تقييمه قبل الشراء، يجب رفضه.
3. Buyer: اذهب إلى Checkout وأرسل طلباً. Seller: في Sales اقبل الطلب. تأكد أن المخزون نقص وأن المنتجات النافدة لا تُعرض في البحث. جرّب إلغاء طلب مقبول وتأكد من رجوع الكمية.
4. Buyer: في Purchases اضغط Confirm exchange completed بعد التبادل الفعلي. افتح المنتج وأضف تقييماً. عدّل ثم احذف وتأكد من المتوسط والعدد. جرّب Rate seller.
5. Moderator: افتح بلاغاً من طالب آخر، ارفضه أو احذف الإعلان. جرّب التأكد من بقاء بيانات الطلب القديم حتى بعد حذف المنتج أو تغيير سعره.
6. افتح MongoDB Atlas -> Collections وتأكد من ظهور `products`, `productimages`, `categories`, `carts`, `purchaserequests`, `sellerratings`, `reports`, `favorites`, `students`. واختبر الهاتف من DevTools.

راجع `CHANGES.md` لقائمة كل الملفات المضافة والمعدلة.
