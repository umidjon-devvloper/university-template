# Smart Template — Universitet platformasi

Universitet professor-o‘qituvchilari o‘z Word/Excel shablonlarini yuklaydi, talabalar topshiriqlarni platformada to‘ldiradi yoki fayllarini yuklaydi, tizim esa domlaning shabloni asosida tayyor hujjat yaratadi. Domla hamma ishlarni bitta panelda ko‘radi, tekshiradi va baholaydi.

## Hozirda nima ishlayapti (MVP)

- ✅ Next.js 14 (App Router) + TypeScript + Tailwind
- ✅ Prisma + SQLite (production uchun Postgres’ga o‘tkazsa bo‘ladi)
- ✅ Auth: email/parol + JWT cookie, server tomonda role check
- ✅ Rollar: ADMIN, TEACHER, STUDENT (har bir rol uchun ajralgan dashboard)
- ✅ Teacher: DOCX/XLSX shablon yuklash, `{{placeholder}}` avtomatik aniqlash, maydonlarni tahrirlash, versiyalash
- ✅ Teacher: topshiriq yaratish — shablon maydonlari asosida avtomatik forma schema
- ✅ Student: topshiriq ro‘yxati, forma to‘ldirish, DOCX/XLSX/PDF yuklash
- ✅ **Hujjat generatsiyasi**: shablon ustida ishlab, placeholderlarni to‘ldiradi. Formatlashni (shriftlar, jadvallar, headerlar) saqlaydi.
- ✅ Teacher: review paneli — forma + yuklangan fayl + yaratilgan hujjat + baho/izoh
- ✅ **AI multi-provider**: Claude (Anthropic) + OpenAI. Avtomatik fallback: quota, rate limit, server xato va timeout bo‘yicha. Har bir so‘rov `AIUsage` jadvaliga yoziladi (provayder, model, token, duration, fallback sababi).
- ✅ Admin: AI provider holati + statistika + oxirgi so‘rovlar
- ✅ Fayllarni xavfsiz yetkazish: path traversal’dan himoya, server tomondagi egalik tekshiruvi
- ✅ Testlar: AI fallback (5 ta stsenariy) + DOCX engine (format saqlashi)

## Hali tugallanmagan / keyingi bosqich

- PDF’dan matn ajratish va OCR
- PPTX adapter
- Vizual placeholder tanlash (hozircha domla fayl ichida `{{key}}` yozishi kerak)
- Takrorlanuvchi jadval qatorlari
- Hujjatni platforma ichida ko‘rish (ONLYOFFICE)
- Background job queue (hozircha generatsiya API handler ichida sinxron bajariladi)
- E2E Playwright testlari
- Docker Compose
- Byudjet chegaralari uchun UI (schema tayyor)

## Ishga tushirish

### 1. Dependencies

```bash
npm install
```

### 2. Environment

`.env.example` ni `.env` ga nusxalab oling va kerakli qiymatlarni kiriting:

```bash
cp .env.example .env
```

Minimal `.env` (AI’siz ham ishlaydi):
```
DATABASE_URL="file:./dev.db"
JWT_SECRET="o‘zgartiring"
STORAGE_DIR="./storage"
```

AI uchun (ixtiyoriy — o‘zbekcha xatolik xabarlariga tushib qolmasligi uchun):
```
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
```

### 3. Database

```bash
npx prisma generate
npx prisma db push
npm run db:seed
```

Seed quyidagi demo akkauntlarni yaratadi (parol: `demo1234`):
- `admin@demo.uz` — administrator
- `teacher@demo.uz` — o‘qituvchi
- `student@demo.uz` — talaba

### 4. Ishga tushirish

```bash
npm run dev
```

[http://localhost:3000](http://localhost:3000) ni oching.

## Qanday sinab ko‘rish

1. `teacher@demo.uz` bilan kiring
2. **Shablonlar → Yangi shablon**: ichida `{{student_name}}` va `{{assignment_title}}` yozilgan Word fayl yuklang
3. Avtomatik aniqlangan maydonlarni ko‘rib chiqib saqlang
4. **Yangi topshiriq**: shablonni tanlang va saqlang
5. Chiqing, `student@demo.uz` bilan kiring
6. Topshiriqni oching, formani to‘ldirib yuboring
7. Teacher’ga qayting: **Tekshirish** sahifasida yaratilgan hujjatni yuklab oling, baho va izoh qoldiring

## Buyruqlar

```bash
npm run dev           # dev server
npm run build         # production build
npm run start         # production server
npm run typecheck     # TypeScript check
npm run test          # vitest unit tests
npm run db:seed       # demo ma'lumotlar
```

## Arxitektura

```
src/
  app/
    (public)       - login, register, home
    admin/         - admin panel (users, ai)
    teacher/       - templates, assignments, review
    student/       - assignments, submissions
    api/           - REST endpoints (auth, files, teacher, student)
  components/      - Shell layout
  lib/
    db.ts          - Prisma client singleton
    auth.ts        - JWT cookie session, role guards
    storage.ts     - safe file read/write (path traversal protected)
    ai/
      types.ts     - common AI interface
      anthropic.ts - Claude adapter
      openai.ts    - OpenAI adapter
      router.ts    - fallback orchestration + usage logging
      tasks.ts     - high-level AI tasks (template field mapping, ...)
    documents/
      docx.ts      - placeholder detect + render (preserves formatting)
      xlsx.ts      - placeholder render in cells (preserves formulas/formatting)
      generate.ts  - orchestrates generation on submission
prisma/
  schema.prisma    - DB schema
  seed.ts          - demo accounts
tests/
  ai-router.test.ts - fallback scenarios
  docx.test.ts      - render correctness
```

## Xavfsizlik

- Parollar bcrypt bilan hash qilinadi
- Session cookie: httpOnly, sameSite=lax, 7 kun
- Server tomonidagi role check (`requireRole`) har bir API’da
- Fayl yetkazishda ownership tekshiruvi + path traversal himoyasi
- Fayl hajmi va MIME turi tekshiruvi
- AI javobi JSON schema asosida validatsiya qilinadi, qiymatlar to‘qib chiqarilmasin deb system prompt’da aytilgan

## Production uchun

- `DATABASE_URL` ni Postgres ga o‘zgartiring (`provider = "postgresql"` prisma schema’da)
- `JWT_SECRET` ni uzun tasodifiy stringga almashtiring
- `STORAGE_DIR` ni S3/MinIO ga o‘tkazish uchun `src/lib/storage.ts` da ikkita funksiyani almashtirish kifoya
- Yuklanadigan hujjatlarni asinxron qayta ishlash uchun queue (BullMQ) qo‘shing
- Rate limiting (Upstash/Redis)
