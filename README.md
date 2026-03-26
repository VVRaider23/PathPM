# PathPM — AI-Powered PM Career Navigation Platform

## What is PathPM?
PathPM solves three validated failure modes for aspiring PMs in India:
- **Navigation Chaos** — No sequenced preparation roadmap
- **Clarity Crisis** — No sub-role alignment (consumer vs growth vs technical PM)
- **Readiness Blindspot** — No signal for when to apply

## MVP Features
1. **Role-Fit Engine** — 6-field assessment → Claude → Top 3 PM sub-roles + skill-gap analysis
2. **RAG-Powered Roadmap Generator** — Vector search over curated resource library → Claude generates personalised week-by-week plan
3. **Skill Progress Map** — Color-coded skill bars with imbalance detection
4. **This Week View** — Default dashboard with progressive disclosure
5. **Weekly Digest** — Monday email with plan summary and nudge

## Tech Stack
- Next.js 15 App Router + TypeScript
- Supabase (PostgreSQL + pgvector for RAG)
- Claude claude-sonnet-4-6 (role-fit reasoning + roadmap generation)
- OpenAI text-embedding-3-small (resource embeddings)
- Clerk (Google OAuth + email auth)
- Resend (weekly digest emails)
- Tailwind CSS

## Setup

### 1. Prerequisites
- Node.js 18+
- Supabase project (free tier works)
- Clerk account
- Anthropic API key
- OpenAI API key (for embeddings)
- Resend account

### 2. Environment variables
Copy `.env.local.example` to `.env.local` and fill in all values:
```bash
cp .env.local.example .env.local
```

### 3. Database setup
Run the migration in your Supabase SQL editor:
```sql
-- Copy contents of supabase/migrations/001_schema.sql and run it
```

### 4. Install dependencies
```bash
npm install
```

### 5. Embed resources (one-time)
This indexes the curated PM resource library into pgvector for RAG retrieval:
```bash
npm run embed:resources
```

After running, create the IVFFlat index in Supabase SQL editor:
```sql
CREATE INDEX ON resources USING ivfflat (embedding vector_cosine_ops) WITH (lists = 50);
```

### 6. Run dev server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## User Flow
1. `/signup` → Sign up with Google OAuth
2. `/assess` → 6-step Role-Fit Assessment (~4 min)
3. `/assess/results` → View top 3 PM sub-roles with fit scores + skill gaps
4. `/roadmap-setup` → Set hours/week + target tier
5. `/dashboard` → This Week view — activities with direct resource links
6. `/dashboard/progress` → Skill Progress Map

## RAG Architecture
The Personalised Roadmap Generator uses RAG to ground Claude's resource recommendations:

1. **Seed** — `data/resources.ts` contains ~150 curated PM learning resources
2. **Embed** — `scripts/embed-resources.ts` generates embeddings via OpenAI and stores them in Supabase pgvector
3. **Retrieve** — When generating a roadmap, `lib/rag.ts` runs vector similarity search per skill gap
4. **Generate** — Claude receives retrieved resources as context and builds the week-by-week plan referencing actual resource IDs

This prevents hallucinated URLs — Claude can only reference resources that exist in the database.

## Weekly Digest
The `/api/digest/send` endpoint sends Monday digest emails via Resend.
Trigger it with a Supabase Edge Function cron:
```sql
-- In Supabase: Enable pg_cron extension, then:
SELECT cron.schedule('weekly-digest', '0 3 * * 1', -- 9 AM IST = 3:30 AM UTC
  $$
  SELECT net.http_post(
    url := 'https://your-domain.com/api/digest/send',
    headers := '{"Authorization": "Bearer YOUR_CRON_SECRET"}'::jsonb
  )
  $$
);
```
