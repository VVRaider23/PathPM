-- Enable pgvector extension for RAG
CREATE EXTENSION IF NOT EXISTS vector;

-- Users table (synced from Clerk webhooks)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id TEXT UNIQUE NOT NULL,
  name TEXT,
  email TEXT UNIQUE NOT NULL,
  onboarding_complete BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Role-fit assessment inputs and results
CREATE TABLE IF NOT EXISTS role_fit_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  -- Raw form inputs
  inputs JSONB NOT NULL,
  -- AI-generated results: top 3 recommendations with scores, skill gaps
  results JSONB NOT NULL,
  -- The sub-role the user confirmed (may differ from top recommendation)
  confirmed_sub_role TEXT,
  -- The full skill gap matrix for the confirmed sub-role
  skill_gap_matrix JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Personalised roadmaps
CREATE TABLE IF NOT EXISTS roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  assessment_id UUID REFERENCES role_fit_assessments(id) NOT NULL,
  sub_role TEXT NOT NULL,
  skill_gap_matrix JSONB NOT NULL,
  hours_per_week INTEGER NOT NULL DEFAULT 10,
  target_tier TEXT,
  total_weeks INTEGER NOT NULL,
  current_week INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active', -- active | completed | paused
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Weekly plan items
CREATE TABLE IF NOT EXISTS roadmap_weeks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  roadmap_id UUID REFERENCES roadmaps(id) ON DELETE CASCADE NOT NULL,
  week_number INTEGER NOT NULL,
  focus_skill TEXT NOT NULL,
  objectives TEXT[] NOT NULL DEFAULT '{}',
  UNIQUE(roadmap_id, week_number)
);

-- Individual activities within a week
CREATE TABLE IF NOT EXISTS activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  week_id UUID REFERENCES roadmap_weeks(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  resource_id UUID, -- nullable: practice exercises have no resource
  skill_tag TEXT NOT NULL,
  time_estimate INTEGER NOT NULL, -- in minutes
  weight INTEGER NOT NULL DEFAULT 1, -- 1=light, 2=medium, 3=heavy (for progress calc)
  activity_type TEXT NOT NULL DEFAULT 'read', -- read | watch | practice | exercise
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Activity completion tracking
CREATE TABLE IF NOT EXISTS activity_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  roadmap_id UUID REFERENCES roadmaps(id) ON DELETE CASCADE NOT NULL,
  completed_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(activity_id, user_id)
);

-- Curated PM resource library (the RAG knowledge base)
CREATE TABLE IF NOT EXISTS resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  source TEXT NOT NULL,        -- e.g. "Lenny's Newsletter", "Exponent", "YouTube"
  url TEXT NOT NULL,
  resource_type TEXT NOT NULL, -- article | video | book_chapter | exercise
  skill_tags TEXT[] NOT NULL DEFAULT '{}',
  sub_role_tags TEXT[] NOT NULL DEFAULT '{}',
  estimated_time INTEGER NOT NULL, -- in minutes
  quality_rating INTEGER NOT NULL DEFAULT 4 CHECK (quality_rating BETWEEN 1 AND 5),
  description TEXT NOT NULL,
  -- pgvector column for semantic search (OpenAI text-embedding-3-small = 1536 dims)
  embedding vector(1536),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(title)
);

-- IVFFlat index for fast approximate nearest-neighbor search
-- Run AFTER embeddings are populated: CREATE INDEX ON resources USING ivfflat (embedding vector_cosine_ops) WITH (lists = 50);

-- Weekly digest preferences
CREATE TABLE IF NOT EXISTS digest_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email_enabled BOOLEAN DEFAULT TRUE,
  push_enabled BOOLEAN DEFAULT TRUE,
  timezone TEXT DEFAULT 'Asia/Kolkata',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS Policies
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_fit_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE roadmaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE roadmap_weeks ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE digest_preferences ENABLE ROW LEVEL SECURITY;

-- Resources are readable by all authenticated users
CREATE POLICY "resources_read_all" ON resources FOR SELECT USING (true);

-- Users can only read/write their own data
CREATE POLICY "users_own_data" ON users FOR ALL USING (clerk_id = current_setting('request.jwt.claims', true)::jsonb->>'sub');
CREATE POLICY "assessments_own_data" ON role_fit_assessments FOR ALL USING (
  user_id IN (SELECT id FROM users WHERE clerk_id = current_setting('request.jwt.claims', true)::jsonb->>'sub')
);
CREATE POLICY "roadmaps_own_data" ON roadmaps FOR ALL USING (
  user_id IN (SELECT id FROM users WHERE clerk_id = current_setting('request.jwt.claims', true)::jsonb->>'sub')
);
CREATE POLICY "roadmap_weeks_own_data" ON roadmap_weeks FOR ALL USING (
  roadmap_id IN (SELECT id FROM roadmaps WHERE user_id IN (SELECT id FROM users WHERE clerk_id = current_setting('request.jwt.claims', true)::jsonb->>'sub'))
);
CREATE POLICY "activities_own_data" ON activities FOR ALL USING (
  week_id IN (SELECT id FROM roadmap_weeks WHERE roadmap_id IN (SELECT id FROM roadmaps WHERE user_id IN (SELECT id FROM users WHERE clerk_id = current_setting('request.jwt.claims', true)::jsonb->>'sub')))
);
CREATE POLICY "completions_own_data" ON activity_completions FOR ALL USING (
  user_id IN (SELECT id FROM users WHERE clerk_id = current_setting('request.jwt.claims', true)::jsonb->>'sub')
);
CREATE POLICY "digest_prefs_own_data" ON digest_preferences FOR ALL USING (
  user_id IN (SELECT id FROM users WHERE clerk_id = current_setting('request.jwt.claims', true)::jsonb->>'sub')
);

-- Function to match resources by embedding similarity (used for RAG)
CREATE OR REPLACE FUNCTION match_resources(
  query_embedding vector(1536),
  sub_role_filter TEXT,
  skill_filter TEXT,
  match_count INT DEFAULT 5
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  source TEXT,
  url TEXT,
  resource_type TEXT,
  skill_tags TEXT[],
  sub_role_tags TEXT[],
  estimated_time INTEGER,
  quality_rating INTEGER,
  description TEXT,
  similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.id, r.title, r.source, r.url, r.resource_type,
    r.skill_tags, r.sub_role_tags, r.estimated_time,
    r.quality_rating, r.description,
    1 - (r.embedding <=> query_embedding) AS similarity
  FROM resources r
  WHERE
    (sub_role_filter IS NULL OR r.sub_role_tags @> ARRAY[sub_role_filter])
    AND (skill_filter IS NULL OR r.skill_tags @> ARRAY[skill_filter])
    AND r.embedding IS NOT NULL
  ORDER BY r.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
