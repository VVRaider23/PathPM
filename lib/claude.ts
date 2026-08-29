import Anthropic from "@anthropic-ai/sdk";
import type { SkillLevel } from "@/data/sub-roles";
import { SUB_ROLES } from "@/data/sub-roles";
import { ADJACENCY_PROFILES, BACKGROUND_LABELS } from "@/data/role-adjacency";

const MODEL = "claude-sonnet-4-6";

function getClient() {
  // Identity-linked API keys reject every request unless the caller names the
  // workspace it is acting in. Standard keys must not receive the header at all,
  // so only attach it when the env var is actually set.
  const workspaceId = process.env.ANTHROPIC_WORKSPACE_ID;

  return new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    ...(workspaceId
      ? { defaultHeaders: { "anthropic-workspace-id": workspaceId } }
      : {}),
  });
}

// ── TYPES ─────────────────────────────────────────────────────────────────────

export interface AssessmentInputs {
  currentRole: string;
  companyType: string;
  yearsExperience: number;
  coreSkills: string[];
  education: string;
  preferences: string[];
  targetTier: string;
}

export interface SubRoleRecommendation {
  subRole: string;
  subRoleName: string;
  fitScore: number;
  reasoning: string;
  skillGap: Record<string, SkillLevel>;
  backgroundAdvantage: string;
}

export interface RoleFitResult {
  recommendations: SubRoleRecommendation[];
  topSubRole: string;
  topSkillGapMatrix: Record<string, SkillLevel>;
}

export interface RoadmapActivity {
  title: string;
  resourceId: string | null;
  skillTag: string;
  timeEstimate: number;
  weight: number;
  activityType: "read" | "watch" | "practice" | "exercise";
  sortOrder: number;
}

export interface RoadmapWeek {
  weekNumber: number;
  focusSkill: string;
  objectives: string[];
  activities: RoadmapActivity[];
}

export interface GeneratedRoadmap {
  totalWeeks: number;
  weeks: RoadmapWeek[];
}

// ── ROLE-FIT ENGINE ────────────────────────────────────────────────────────────

export async function runRoleFitAssessment(
  inputs: AssessmentInputs
): Promise<RoleFitResult> {
  // Build sub-role requirement matrices as context
  const subRoleContext = SUB_ROLES.map((role) => ({
    id: role.id,
    name: role.name,
    skills: role.skills.map((s) => ({ skill: s.skill, label: s.label, weight: s.weight })),
    typicalBackground: role.typicalBackground,
    description: role.description,
  }));

  // Get adjacency profile for the current role
  const backgroundKey = inputs.currentRole.toLowerCase().replace(/\s+/g, "_");
  const adjacencyProfile = ADJACENCY_PROFILES[backgroundKey as keyof typeof ADJACENCY_PROFILES];
  const backgroundLabel = BACKGROUND_LABELS[backgroundKey as keyof typeof BACKGROUND_LABELS] ?? inputs.currentRole;

  const prompt = `You are an expert PM career advisor assessing which PM sub-role best fits a candidate.

CANDIDATE PROFILE:
- Current role: ${backgroundLabel} at a ${inputs.companyType}
- Years of experience: ${inputs.yearsExperience}
- Self-reported core skills: ${inputs.coreSkills.join(", ")}
- Education: ${inputs.education || "Not specified"}
- PM sub-role preferences: ${inputs.preferences.length > 0 ? inputs.preferences.join(", ") : "No preference"}
- Target company tier: ${inputs.targetTier || "Not specified"}

BACKGROUND ADJACENCY PROFILE (baseline skill levels from role analysis):
${JSON.stringify(adjacencyProfile ?? {}, null, 2)}

SELF-REPORTED SKILL OVERRIDES:
The candidate has self-reported these skills: ${inputs.coreSkills.join(", ")}
For any skill listed here that has a "Gap" baseline, upgrade it to "Developing".
For "Developing" skills, keep as "Developing" (self-report doesn't make something "Strong").

AVAILABLE PM SUB-ROLES:
${JSON.stringify(subRoleContext, null, 2)}

TASK:
1. Calculate a fit score (0-100) for each sub-role by comparing the candidate's skill profile against each sub-role's skill requirement matrix.
   - Strong = 100% contribution to weighted score
   - Developing = 50% contribution
   - Gap = 0% contribution
2. Rank sub-roles by fit score
3. For the top 3 sub-roles, generate:
   - A 2-3 sentence reasoning explaining WHY this sub-role fits this candidate's specific background
   - The full skill gap analysis (Strong/Developing/Gap) for each required skill
   - A "background advantage" sentence highlighting what from their current role directly transfers
4. If the candidate has a preference, validate it — if it's in top 5, include it even if not top 3

RESPOND ONLY WITH VALID JSON matching this exact schema:
{
  "recommendations": [
    {
      "subRole": "growth_pm",
      "subRoleName": "Growth PM",
      "fitScore": 72,
      "reasoning": "Your Business Analyst background at a consulting firm gives you strong metrics fluency and stakeholder communication — exactly what Growth PM roles demand. The gap is experimentation design, which you can build in 6-8 weeks.",
      "skillGap": {
        "metrics_analytics": "Strong",
        "experimentation": "Developing",
        "product_sense": "Developing",
        "prioritisation": "Developing",
        "communication": "Strong"
      },
      "backgroundAdvantage": "Your 3 years of BA work means you already think in metrics and KPIs — Growth PMs at Series B companies need exactly this as their baseline."
    }
  ]
}`;

  const message = await getClient().messages.create({
    model: MODEL,
    max_tokens: 4096,
    messages: [{ role: "user", content: prompt }],
  });

  const text = message.content[0].type === "text" ? message.content[0].text : "";
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Claude returned invalid JSON for role-fit assessment");

  const result = JSON.parse(jsonMatch[0]) as { recommendations: SubRoleRecommendation[] };
  const top = result.recommendations[0];

  return {
    recommendations: result.recommendations.slice(0, 3),
    topSubRole: top.subRole,
    topSkillGapMatrix: top.skillGap,
  };
}

// ── ROADMAP GENERATOR (RAG-POWERED) ──────────────────────────────────────────

export async function generateRoadmap(params: {
  subRole: string;
  subRoleName: string;
  skillGapMatrix: Record<string, SkillLevel>;
  hoursPerWeek: number;
  targetTier: string;
  resourcesContext: string;
}): Promise<GeneratedRoadmap> {
  const { subRole, subRoleName, skillGapMatrix, hoursPerWeek, targetTier, resourcesContext } = params;

  // Determine total weeks based on hours/week
  const totalWeeks = Math.round(160 / hoursPerWeek); // ~160 total prep hours
  const weeksPerSkill = Math.max(1, Math.floor(totalWeeks / Object.keys(skillGapMatrix).length));

  // Gaps first, then Developing, then light review of Strong
  const orderedSkills = [
    ...Object.entries(skillGapMatrix).filter(([, l]) => l === "Gap").map(([s]) => s),
    ...Object.entries(skillGapMatrix).filter(([, l]) => l === "Developing").map(([s]) => s),
  ];

  const prompt = `You are a PM career preparation expert building a personalised week-by-week roadmap.

TARGET ROLE: ${subRoleName}
SKILL GAP MATRIX: ${JSON.stringify(skillGapMatrix, null, 2)}
HOURS PER WEEK: ${hoursPerWeek}
TARGET COMPANY TIER: ${targetTier || "Mid-size startup / MNC"}
TOTAL WEEKS: ${totalWeeks}

SKILL PRIORITY ORDER (Gap skills first, then Developing):
${orderedSkills.map((s, i) => `${i + 1}. ${s.replace(/_/g, " ")}`).join("\n")}

${resourcesContext}

INSTRUCTIONS:
1. Create exactly ${totalWeeks} weeks of preparation activities.
2. Each week should have 2-3 activities totalling approximately ${hoursPerWeek} hours (${hoursPerWeek * 60} minutes).
3. Sequence skills: start with Gap skills, then Developing, with periodic review of earlier skills.
4. Each activity must reference a resource by its exact ID (from the "id:" field above). Exercises (resource_type=exercise) have null resourceId.
5. Activity weights: exercise=3, book_chapter=3, article=2, video=1
6. Activity types: "read" for articles/book chapters, "watch" for videos, "exercise" for exercises
7. UNIQUENESS RULE: Each resource ID must appear AT MOST ONCE across the entire roadmap. Never assign the same resourceId to more than one activity in any week or across weeks. If you run out of resources for a skill, use null resourceId (open practice).
8. For ${targetTier === "FAANG / Top-tier MNC" ? "FAANG tier: emphasise depth, system design, and product sense" : "startup tier: emphasise execution, metrics, and cross-functional work"}.
9. Each week needs 2-3 clear learning objectives as strings.

RESPOND ONLY WITH VALID JSON:
{
  "totalWeeks": ${totalWeeks},
  "weeks": [
    {
      "weekNumber": 1,
      "focusSkill": "metrics_analytics",
      "objectives": ["Understand North Star metric framework", "Learn to define input vs. output metrics"],
      "activities": [
        {
          "title": "Read: Metrics for Product Managers — The Complete Guide",
          "resourceId": "<actual-uuid-from-above>",
          "skillTag": "metrics_analytics",
          "timeEstimate": 25,
          "weight": 2,
          "activityType": "read",
          "sortOrder": 1
        },
        {
          "title": "Watch: How to Analyse Product Data Like a PM",
          "resourceId": "<actual-uuid-from-above>",
          "skillTag": "metrics_analytics",
          "timeEstimate": 18,
          "weight": 1,
          "activityType": "watch",
          "sortOrder": 2
        }
      ]
    }
  ]
}`;

  const message = await getClient().messages.create({
    model: MODEL,
    max_tokens: 8192,
    messages: [{ role: "user", content: prompt }],
  });

  const text = message.content[0].type === "text" ? message.content[0].text : "";
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Claude returned invalid JSON for roadmap generation");

  return JSON.parse(jsonMatch[0]) as GeneratedRoadmap;
}

// ── BACKGROUND ADVANTAGE (used in report rendering) ───────────────────────────

export function getSubRoleName(subRoleId: string): string {
  return SUB_ROLES.find((r) => r.id === subRoleId)?.name ?? subRoleId;
}
