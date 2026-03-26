import { createServerClient } from "./supabase";
import { generateEmbedding, buildQueryText } from "./embeddings";
import type { SkillLevel } from "@/data/sub-roles";

export interface RetrievedResource {
  id: string;
  title: string;
  source: string;
  url: string;
  resource_type: string;
  skill_tags: string[];
  sub_role_tags: string[];
  estimated_time: number;
  quality_rating: number;
  description: string;
  similarity: number;
}

/**
 * Search the resource library by semantic similarity.
 * Optionally filtered by sub-role and skill tags.
 */
export async function searchResources(params: {
  skillTag: string;
  subRole: string;
  queryContext?: string;
  limit?: number;
}): Promise<RetrievedResource[]> {
  const { skillTag, subRole, queryContext, limit = 5 } = params;

  const queryText = buildQueryText({
    skill: skillTag,
    subRole,
    context: queryContext,
  });

  const embedding = await generateEmbedding(queryText);

  const supabase = createServerClient();

  // Use the match_resources SQL function defined in migration
  const { data, error } = await supabase.rpc("match_resources", {
    query_embedding: embedding,
    sub_role_filter: subRole,
    skill_filter: skillTag,
    match_count: limit,
  });

  if (error) {
    console.error("RAG search error:", error);
    return [];
  }

  return (data as RetrievedResource[]) ?? [];
}

/**
 * Assemble the full RAG context for roadmap generation.
 * Retrieves top resources for each skill gap and returns
 * a structured context block to inject into the Claude prompt.
 */
export async function assembleRoadmapContext(params: {
  skillGapMatrix: Record<string, SkillLevel>;
  subRole: string;
  hoursPerWeek: number;
}): Promise<{
  resourcesBySkill: Record<string, RetrievedResource[]>;
  contextBlock: string;
}> {
  const { skillGapMatrix, subRole, hoursPerWeek } = params;

  // Prioritise Gap and Developing skills (don't retrieve resources for Strong skills)
  const skillsToFetch = Object.entries(skillGapMatrix)
    .filter(([, level]) => level === "Gap" || level === "Developing")
    .map(([skill]) => skill);

  const resourcesBySkill: Record<string, RetrievedResource[]> = {};

  // Fetch resources for all skills in parallel
  const fetches = skillsToFetch.map(async (skill) => {
    const resources = await searchResources({
      skillTag: skill,
      subRole,
      limit: hoursPerWeek >= 15 ? 6 : 4, // More resources for intensive prep
    });
    resourcesBySkill[skill] = resources;
  });

  await Promise.all(fetches);

  // Build human-readable context block for Claude
  const lines: string[] = [
    `CURATED RESOURCES FOR ${subRole.toUpperCase().replace(/_/g, " ")} ROADMAP`,
    "These are the only resources available. Reference them by exact title and resource_id in your plan.",
    "",
  ];

  for (const [skill, resources] of Object.entries(resourcesBySkill)) {
    if (resources.length === 0) continue;
    lines.push(`### ${skill.replace(/_/g, " ").toUpperCase()}`);
    for (const r of resources) {
      lines.push(
        `- [${r.resource_type}] "${r.title}" (${r.source}) | ${r.estimated_time}min | id:${r.id}`
      );
      lines.push(`  ${r.description}`);
    }
    lines.push("");
  }

  return { resourcesBySkill, contextBlock: lines.join("\n") };
}

/**
 * Fetch resources by their IDs (for rendering roadmap weeks)
 */
export async function getResourcesByIds(ids: string[]): Promise<RetrievedResource[]> {
  if (ids.length === 0) return [];

  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("resources")
    .select("id, title, source, url, resource_type, skill_tags, sub_role_tags, estimated_time, quality_rating, description")
    .in("id", ids);

  if (error || !data) return [];
  return data.map((r) => ({ ...r, similarity: 1 }));
}
