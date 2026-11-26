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
- ✅ **Hujjat formatlash tekshiruvchisi (asosiy funksiya)**: talaba yuklagan `.docx` faylining **matn/mazmuni saqlanib**, domla shablonidagi **stil qoidalari** (shrift, o‘lcham, qator oralig‘i, sahifa chegaralari, abzats chekinishi, sarlavha stillari, sahifa raqamlash) qo‘llanadi. Natija — talabaning o‘z hujjati, to‘g‘rilangan holda (shablon emas!).
- ✅ **Partiyali tekshiruv (bulk)**: bir nechta talaba `.docx` fayllari yoki `.zip` arxiv yuklanib, har biriga shablon stillari qo‘llanadi; har bir fayl MOS/TO‘G‘RILANDI/XATO deb tasniflanadi va qo‘llanilgan tuzatishlar ro‘yxati ko‘rsatiladi. `.pdf` yuklansa — ogohlantirish, `.zip` ichidan `.docx` topib ishlanadi.
- ✅ **Forma rejimi (fallback)**: agar talaba fayl yuklamasa va faqat forma to‘ldirsa, shablondagi `{{placeholder}}`lar forma qiymatlari bilan to‘ldiriladi.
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

### A) Formatlash tekshiruvchisi (asosiy oqim)

1. `teacher@demo.uz` bilan kiring
2. **Shablonlar → Yangi shablon**: `demo/shablon_laboratoriya.docx` ni yuklang (yoki o‘z Word namunangizni — kerakli shrift, interval, chegaralar bilan)
3. **Partiyali tekshiruv** sahifasiga o‘ting, shablonni tanlang va `demo/talabalar.zip` ni (yoki alohida `.docx` fayllarni) yuklang
4. Natija jadvalida har bir talaba uchun qo‘llanilgan tuzatishlarni ko‘ring va **to‘g‘rilangan hujjatni yuklab oling** — bu talabaning o‘z matni, shablon stillarida

### B) Forma rejimi (fallback)

5. Chiqing, `student@demo.uz` bilan kiring
6. Topshiriqni oching, o‘z `.docx` faylingizni yuklang (yoki formani to‘ldiring)
7. Teacher’ga qayting: **Tekshirish** sahifasida to‘g‘rilangan hujjatni yuklab oling, baho va izoh qoldiring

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
      reformat.ts  - CORE: extract template style + apply it to the student's docx (content preserved)
      bulk.ts      - batch reformatting of many student files against one template
      docx.ts      - placeholder detect + render (mail-merge fallback)
      xlsx.ts      - placeholder render in cells (preserves formulas/formatting)
      generate.ts  - orchestrates per-submission output (reformat, else mail-merge)
prisma/
  schema.prisma    - DB schema
  seed.ts          - demo accounts
tests/
  ai-router.test.ts - fallback scenarios
  docx.test.ts      - render correctness
  reformat.test.ts  - template-style extraction + applying it to student content
```

## Formatlash tekshiruvchisi qanday ishlaydi

1. Domla `.docx` **shablon** (namuna) yuklaydi — unda to‘g‘ri shrift, o‘lcham, interval, chegaralar, sarlavha stillari belgilangan.
2. `reformat.ts` shablonning OOXML (`word/styles.xml`, `theme`, `word/document.xml` ichidagi `sectPr`) tuzilmasidan stil qoidalarini ajratib oladi.
3. Talaba `.docx` (yoki ichida `.docx` bo‘lgan `.zip`) yuklaydi.
4. Tizim talaba hujjatining **matni, sarlavhalari, ro‘yxatlari va jadvallarini saqlab**, unga shablon stillarini qo‘llaydi va yangi `.docx` yaratadi.
5. `.pdf` yuklansa: «PDF ni to‘g‘rilab bo‘lmaydi, iltimos .docx formatida yuklang» ogohlantirishi beriladi.

Demo fayllar: `npm run db:seed` yoki `npx tsx scripts/make-demo.ts` — `demo/shablon_laboratoriya.docx` (TNR 14pt, 1.5, 1.25sm, A4 2sm, sahifa raqami) va `demo/talabalar.zip` (Arial 11pt — qasddan xato formatlangan 5 ta talaba fayli).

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
