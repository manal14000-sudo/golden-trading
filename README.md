# التداول الذهبي — المرحلة الأولى

هذه أول نسخة **حقيقية قابلة للنشر** وليست Prototype.

## يعمل الآن
- Next.js + TypeScript
- Supabase Auth بالبريد وكلمة المرور
- جلسات SSR عبر cookies
- صلاحية متدربة `student`
- صلاحية مدربة `trainer`
- تحويل تلقائي للوحة الصحيحة
- قاعدة بيانات أولية: profiles / subscriptions / trades / alerts
- Row Level Security
- واجهة عربية RTL وهوية أسود وذهبي

## 1. أنشئي مشروع Supabase
أنشئي مشروعًا جديدًا، ثم افتحي SQL Editor وشغّلي الملف:
`supabase/schema.sql`

## 2. متغيرات البيئة
انسخي `.env.example` إلى `.env.local` وضعي:
```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
```

## 3. التشغيل
```
npm install
npm run dev
```
ثم افتحي `http://localhost:3000`

## 4. حساب المدربة
من Supabase: Authentication → Users → Add user.
بعد إنشاء حسابك شغّلي:
```sql
update public.profiles
set role='trainer', full_name='منال'
where id=(select id from auth.users where email='YOUR_EMAIL');
```

## 5. حساب متدربة
أنشئي مستخدمة ثانية. دورها الافتراضي `student`.

## 6. النشر
ارفعي المشروع إلى Vercel، وأضيفي نفس متغيرات البيئة هناك.

## المرحلة الثانية
إدارة الصفقات، الأهداف، وقف الخسارة، رفع صورة الشارت، مركز التنبيهات، وربط Telegram.
