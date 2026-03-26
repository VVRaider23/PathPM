/**
 * One-time script to embed all curated resources and upsert them into Supabase.
 *
 * Usage:
 *   npm run embed:resources
 *
 * Requires OPENAI_API_KEY and SUPABASE_SERVICE_ROLE_KEY env vars.
 * Run this after setting up the database schema.
 */

import { config } from "dotenv";
import { resolve } from "path";
// Load .env.local from project root (Next.js convention)
config({ path: resolve(process.cwd(), ".env.local") });

import { createClient } from "@supabase/supabase-js";
import OpenAI from "openai";
import { RESOURCES } from "../data/resources";

// Validate required env vars before doing anything
const requiredVars = ["OPENAI_API_KEY", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
for (const v of requiredVars) {
  if (!process.env[v]) {
    console.error(`Missing required env var: ${v}`);
    console.error("Make sure .env.local exists in the pathpm/ directory.");
    process.exit(1);
  }
}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function buildEmbedText(resource: (typeof RESOURCES)[0]): string {
  return [
    resource.title,
    resource.description,
    `Skills: ${resource.skill_tags.join(", ")}`,
    `PM roles: ${resource.sub_role_tags.join(", ")}`,
    `Type: ${resource.resource_type}`,
    `Source: ${resource.source}`,
  ].join("\n");
}

async function embedBatch(texts: string[]): Promise<number[][]> {
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: texts,
  });
  return response.data.map((d) => d.embedding);
}

async function main() {
  console.log(`Embedding ${RESOURCES.length} resources...`);

  const BATCH_SIZE = 20;
  let processed = 0;

  for (let i = 0; i < RESOURCES.length; i += BATCH_SIZE) {
    const batch = RESOURCES.slice(i, i + BATCH_SIZE);
    const texts = batch.map(buildEmbedText);

    const embeddings = await embedBatch(texts);

    const rows = batch.map((resource, j) => ({
      title: resource.title,
      source: resource.source,
      url: resource.url,
      resource_type: resource.resource_type,
      skill_tags: resource.skill_tags,
      sub_role_tags: resource.sub_role_tags,
      estimated_time: resource.estimated_time,
      quality_rating: resource.quality_rating,
      description: resource.description,
      embedding: embeddings[j],
    }));

    const { error } = await supabase
      .from("resources")
      .upsert(rows, { onConflict: "title" });

    if (error) {
      console.error(`Batch ${i / BATCH_SIZE + 1} error:`, error.message);
    } else {
      processed += batch.length;
      console.log(`✓ ${processed}/${RESOURCES.length} resources embedded`);
    }

    // Rate limit pause between batches
    if (i + BATCH_SIZE < RESOURCES.length) {
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  // Create the IVFFlat index for fast vector search
  const { error: indexError } = await supabase.rpc("create_resources_index" as never);
  if (indexError) {
    console.log("Index creation note:", indexError.message);
    console.log("Run manually in Supabase SQL editor:");
    console.log("  CREATE INDEX ON resources USING ivfflat (embedding vector_cosine_ops) WITH (lists = 50);");
  }

  console.log("\n✅ Done! All resources embedded and stored.");
  console.log("Verify with: SELECT COUNT(*) FROM resources WHERE embedding IS NOT NULL;");
}

main().catch(console.error);
