# Railway Deploy — Yoʻriqnoma

## 1. Railway loyihasida Postgres qoʻshing

Railway dashboard → Loyihangiz → **New** → **Database** → **Add PostgreSQL**

Postgres servis `DATABASE_URL` ni avtomatik eksport qiladi.

## 2. Environment Variables (Service → Variables)

Universitet platforma servisida quyidagilarni sozlang:

```
DATABASE_URL=${{Postgres.DATABASE_URL}}   # Postgres servisga reference
JWT_SECRET=<uzun tasodifiy string>
STORAGE_DIR=/data/storage                 # volume mount path
AI_PRIMARY_PROVIDER=anthropic
AI_FALLBACK_ENABLED=true
AI_PROVIDER_ORDER=anthropic,openai
AI_MAX_RETRIES=2
AI_REQUEST_TIMEOUT_MS=60000
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-opus-4-7
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

> **Muhim:** `DATABASE_URL` qiymatini `${{Postgres.DATABASE_URL}}` deb yozing — Railway avtomatik ulanishni sozlaydi.

## 3. Volume qoʻshing (yuklangan fayllar uchun)

Service → **Settings** → **Volumes** → **New Volume**:
- Mount path: `/data`
- Size: 5-10 GB (talabalar fayllari uchun)

Bu `STORAGE_DIR=/data/storage` bilan mos keladi — server qayta ishga tushganda fayllar yoʻqolmaydi.

## 4. Deploy

Push qilishning oʻzi yetarli. Railway avtomatik qayta build qiladi:

```bash
git add .
git commit -m "deploy fix"
git push
```

## 5. Birinchi deploydan keyin

Logs’da `✓ Ready` koʻrinsa, URL ochiladi (`university-template-production.up.railway.app` yoki shunga oʻxshash). Lekin **demo akkauntlari hali yoʻq** — ularni yaratish uchun service shell:

```bash
railway run npm run db:seed
```

Yoki Railway dashboard’da **Deploy** → **Shell** → `npm run db:seed`.

## Lokalda rivojlantirish

Postgres schema’ga oʻtkanimiz uchun lokalda ikkita yoʻl:

**A. Docker Postgres (tavsiya):**
```bash
docker run -d --name ut-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=ut -p 5432:5432 postgres:16
# .env ichida:
DATABASE_URL="postgresql://postgres:dev@localhost:5432/ut"
```

**B. SQLite ga qaytarish (faqat lokal uchun):**
`prisma/schema.prisma` ichidagi `provider = "postgresql"` ni `"sqlite"` ga oʻzgartiring va `.env` ichida `DATABASE_URL="file:./dev.db"` qiling. Deploy qilishdan oldin qaytaring.
