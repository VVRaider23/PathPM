import OpenAI from "openai";

// text-embedding-3-small: 1536 dimensions, cheap, fast
const EMBEDDING_MODEL = "text-embedding-3-small";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const response = await getOpenAI().embeddings.create({
    model: EMBEDDING_MODEL,
    input: text.slice(0, 8000), // max token safety
  });
  return response.data[0].embedding;
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const batchSize = 50;
  const results: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const response = await getOpenAI().embeddings.create({
      model: EMBEDDING_MODEL,
      input: batch.map((t) => t.slice(0, 8000)),
    });
    results.push(...response.data.map((d) => d.embedding));

    // Small delay between batches to respect rate limits
    if (i + batchSize < texts.length) {
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  return results;
}

// Build the text to embed for a resource: combines title + description + skill tags
export function buildResourceEmbedText(resource: {
  title: string;
  description: string;
  skill_tags: string[];
  sub_role_tags: string[];
}): string {
  return [
    resource.title,
    resource.description,
    `Skills: ${resource.skill_tags.join(", ")}`,
    `PM roles: ${resource.sub_role_tags.join(", ")}`,
  ].join("\n");
}

// Build the query text for RAG retrieval: skill + sub-role + context
export function buildQueryText(params: {
  skill: string;
  subRole: string;
  context?: string;
}): string {
  const parts = [
    `Learning resource for ${params.subRole.replace(/_/g, " ")} PM`,
    `Skill: ${params.skill.replace(/_/g, " ")}`,
  ];
  if (params.context) parts.push(params.context);
  return parts.join(". ");
}
