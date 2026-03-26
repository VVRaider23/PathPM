import type { SkillLevel } from "./sub-roles";

export type BackgroundType =
  | "ux_designer"
  | "business_analyst"
  | "software_engineer"
  | "mba"
  | "data_analyst"
  | "consultant"
  | "operations"
  | "marketing";

// Maps a skill tag to a default level for each background type.
// "Strong" = background validates this skill clearly
// "Developing" = adjacent experience exists; needs reinforcement
// "Gap" = no signal; must be built from scratch
export type SkillProfile = Record<string, SkillLevel>;

export const ADJACENCY_PROFILES: Record<BackgroundType, SkillProfile> = {
  ux_designer: {
    product_sense: "Strong",
    user_research: "Strong",
    ux_design: "Strong",
    communication: "Developing",
    metrics_analytics: "Gap",
    experimentation: "Gap",
    prioritisation: "Developing",
    stakeholder_management: "Developing",
    system_design: "Gap",
    technical_depth: "Gap",
    ai_ml_literacy: "Gap",
    ai_ethics: "Gap",
  },
  business_analyst: {
    metrics_analytics: "Strong",
    stakeholder_management: "Strong",
    communication: "Strong",
    prioritisation: "Developing",
    product_sense: "Developing",
    experimentation: "Developing",
    user_research: "Gap",
    ux_design: "Gap",
    system_design: "Gap",
    technical_depth: "Gap",
    ai_ml_literacy: "Gap",
    ai_ethics: "Gap",
  },
  software_engineer: {
    system_design: "Strong",
    technical_depth: "Strong",
    metrics_analytics: "Developing",
    experimentation: "Developing",
    product_sense: "Developing",
    communication: "Developing",
    prioritisation: "Gap",
    user_research: "Gap",
    ux_design: "Gap",
    stakeholder_management: "Gap",
    ai_ml_literacy: "Developing",
    ai_ethics: "Gap",
  },
  mba: {
    stakeholder_management: "Strong",
    communication: "Strong",
    prioritisation: "Strong",
    product_sense: "Developing",
    metrics_analytics: "Developing",
    experimentation: "Gap",
    user_research: "Gap",
    ux_design: "Gap",
    system_design: "Gap",
    technical_depth: "Gap",
    ai_ml_literacy: "Gap",
    ai_ethics: "Gap",
  },
  data_analyst: {
    metrics_analytics: "Strong",
    experimentation: "Strong",
    communication: "Developing",
    product_sense: "Developing",
    prioritisation: "Developing",
    stakeholder_management: "Developing",
    user_research: "Gap",
    ux_design: "Gap",
    system_design: "Developing",
    technical_depth: "Developing",
    ai_ml_literacy: "Developing",
    ai_ethics: "Gap",
  },
  consultant: {
    stakeholder_management: "Strong",
    communication: "Strong",
    prioritisation: "Strong",
    product_sense: "Developing",
    metrics_analytics: "Developing",
    experimentation: "Gap",
    user_research: "Developing",
    ux_design: "Gap",
    system_design: "Gap",
    technical_depth: "Gap",
    ai_ml_literacy: "Gap",
    ai_ethics: "Gap",
  },
  operations: {
    prioritisation: "Strong",
    stakeholder_management: "Strong",
    communication: "Developing",
    product_sense: "Developing",
    metrics_analytics: "Developing",
    experimentation: "Gap",
    user_research: "Gap",
    ux_design: "Gap",
    system_design: "Gap",
    technical_depth: "Gap",
    ai_ml_literacy: "Gap",
    ai_ethics: "Gap",
  },
  marketing: {
    communication: "Strong",
    user_research: "Developing",
    metrics_analytics: "Developing",
    product_sense: "Developing",
    experimentation: "Developing",
    stakeholder_management: "Developing",
    prioritisation: "Gap",
    ux_design: "Gap",
    system_design: "Gap",
    technical_depth: "Gap",
    ai_ml_literacy: "Gap",
    ai_ethics: "Gap",
  },
};

export const BACKGROUND_LABELS: Record<BackgroundType, string> = {
  ux_designer: "UX Designer / Product Designer",
  business_analyst: "Business Analyst",
  software_engineer: "Software Engineer",
  mba: "MBA (Business School Graduate)",
  data_analyst: "Data Analyst / Data Scientist",
  consultant: "Management Consultant",
  operations: "Operations / Strategy",
  marketing: "Marketing / Growth",
};

export function getAdjacencyProfile(background: string): SkillProfile {
  const profile = ADJACENCY_PROFILES[background as BackgroundType];
  if (!profile) {
    // Default: everything is Gap
    return {
      metrics_analytics: "Gap",
      experimentation: "Gap",
      product_sense: "Gap",
      communication: "Gap",
      prioritisation: "Gap",
      stakeholder_management: "Gap",
      user_research: "Gap",
      ux_design: "Gap",
      system_design: "Gap",
      technical_depth: "Gap",
      ai_ml_literacy: "Gap",
      ai_ethics: "Gap",
    };
  }
  return { ...profile };
}

// Self-reported skills upgrade Gap → Developing, Developing stays Developing (not auto-Strong)
export function applySkillOverrides(
  baseProfile: SkillProfile,
  selfReportedSkills: string[]
): SkillProfile {
  const profile = { ...baseProfile };
  for (const skill of selfReportedSkills) {
    if (profile[skill] === "Gap") {
      profile[skill] = "Developing";
    }
    // Note: Developing stays Developing (self-report doesn't make it Strong)
  }
  return profile;
}

// Calculate sub-role fit score (0-100) based on skill profile vs. sub-role requirements
export function calculateFitScore(
  skillProfile: SkillProfile,
  subRoleSkills: Array<{ skill: string; weight: number }>
): number {
  const SCORE_MAP: Record<SkillLevel, number> = {
    Strong: 1.0,
    Developing: 0.5,
    Gap: 0.0,
  };

  let totalWeight = 0;
  let weightedScore = 0;

  for (const { skill, weight } of subRoleSkills) {
    const level = skillProfile[skill] ?? "Gap";
    weightedScore += SCORE_MAP[level] * weight;
    totalWeight += weight;
  }

  return totalWeight > 0 ? Math.round((weightedScore / totalWeight) * 100) : 0;
}
