export type SkillLevel = "Strong" | "Developing" | "Gap";

export interface SkillRequirement {
  skill: string;
  label: string;
  weight: number; // 10–30, sums to 100 per sub-role
  description: string;
}

export interface SubRole {
  id: string;
  name: string;
  description: string;
  tagline: string;
  interviewFocus: string[];
  typicalBackground: string[];
  indiaJobDemand: "High" | "Medium" | "Growing";
  prepTimeWeeks: { light: number; intensive: number };
  skills: SkillRequirement[];
}

export const SUB_ROLES: SubRole[] = [
  {
    id: "growth_pm",
    name: "Growth PM",
    description:
      "Drives user acquisition, activation, retention, and revenue through data-driven product experiments.",
    tagline: "Data + Experiments + Funnels",
    interviewFocus: ["Metrics deep-dives", "A/B test design", "Funnel analysis", "Prioritisation"],
    typicalBackground: ["Business Analyst", "Data Analyst", "Marketing", "Consultant"],
    indiaJobDemand: "High",
    prepTimeWeeks: { light: 16, intensive: 8 },
    skills: [
      { skill: "metrics_analytics", label: "Metrics & Analytics", weight: 30, description: "Define, track and analyse product metrics. North Star, DAU, retention cohorts, funnel metrics." },
      { skill: "experimentation", label: "Experimentation & A/B Testing", weight: 25, description: "Design statistically valid A/B tests. Understand sample size, confidence intervals, p-values." },
      { skill: "product_sense", label: "Product Sense", weight: 20, description: "Identify user problems, prioritise solutions, evaluate tradeoffs." },
      { skill: "prioritisation", label: "Prioritisation & Roadmapping", weight: 15, description: "Use frameworks (RICE, ICE) to prioritise. Communicate roadmap tradeoffs." },
      { skill: "communication", label: "Stakeholder Communication", weight: 10, description: "Present findings clearly. Align cross-functional teams. Write crisp product specs." },
    ],
  },
  {
    id: "consumer_pm",
    name: "Consumer PM",
    description:
      "Builds products for end-users, focusing on UX quality, engagement, and delight at scale.",
    tagline: "User Empathy + UX + Engagement",
    interviewFocus: ["Product critique", "User research", "Design sense", "Engagement loops"],
    typicalBackground: ["UX Designer", "UX Researcher", "Product Designer", "Marketing"],
    indiaJobDemand: "High",
    prepTimeWeeks: { light: 14, intensive: 7 },
    skills: [
      { skill: "product_sense", label: "Product Sense", weight: 30, description: "Deep understanding of user needs, pain points, and mental models." },
      { skill: "user_research", label: "User Research", weight: 25, description: "Design and run qualitative research. Synthesise insights into product decisions." },
      { skill: "ux_design", label: "UX & Design Thinking", weight: 20, description: "Wireframe, prototype, evaluate designs. Partner effectively with designers." },
      { skill: "metrics_analytics", label: "Metrics & Analytics", weight: 15, description: "Engagement metrics, retention loops, North Star alignment." },
      { skill: "communication", label: "Storytelling & Communication", weight: 10, description: "User stories, design briefs, cross-functional alignment." },
    ],
  },
  {
    id: "technical_pm",
    name: "Technical PM",
    description:
      "Works on complex technical systems — APIs, infrastructure, developer tools — requiring deep engineering collaboration.",
    tagline: "Systems Thinking + Engineering Depth",
    interviewFocus: ["System design", "Technical tradeoffs", "API design", "Scalability"],
    typicalBackground: ["Software Engineer", "Backend Engineer", "DevOps", "Solutions Architect"],
    indiaJobDemand: "High",
    prepTimeWeeks: { light: 16, intensive: 8 },
    skills: [
      { skill: "system_design", label: "System Design", weight: 30, description: "Design scalable systems. Understand databases, APIs, microservices, caching, queues." },
      { skill: "technical_depth", label: "Technical Depth", weight: 25, description: "Read and reason about code. Understand engineering tradeoffs. Unblock technical decisions." },
      { skill: "product_sense", label: "Product Sense (Technical)", weight: 20, description: "Frame developer/API use cases. Understand technical user personas." },
      { skill: "prioritisation", label: "Prioritisation", weight: 15, description: "Balance tech debt vs. features. Work with engineering on sequencing." },
      { skill: "communication", label: "Technical Communication", weight: 10, description: "Write technical PRDs. Bridge eng ↔ business. Present architecture decisions." },
    ],
  },
  {
    id: "platform_pm",
    name: "Platform PM",
    description:
      "Builds internal platforms and shared infrastructure that multiplies output for other product teams.",
    tagline: "Leverage + Internal Users + Systems",
    interviewFocus: ["Platform thinking", "Internal user research", "API design", "Build vs. buy"],
    typicalBackground: ["Software Engineer", "Solutions Engineer", "Technical BA", "Consultant"],
    indiaJobDemand: "Growing",
    prepTimeWeeks: { light: 16, intensive: 8 },
    skills: [
      { skill: "system_design", label: "Platform Architecture", weight: 28, description: "Design reusable platform capabilities. API-first thinking. Shared service design." },
      { skill: "technical_depth", label: "Technical Depth", weight: 22, description: "Understand infra, APIs, data pipelines. Reason about scalability and reliability." },
      { skill: "stakeholder_management", label: "Stakeholder Management", weight: 22, description: "Align multiple internal teams with conflicting priorities. Act as internal B2B PM." },
      { skill: "prioritisation", label: "Prioritisation", weight: 18, description: "Evaluate internal leverage vs. effort. Build vs. buy vs. partner decisions." },
      { skill: "product_sense", label: "Product Sense (Internal)", weight: 10, description: "Understand developer experience and internal user pain points." },
    ],
  },
  {
    id: "ai_pm",
    name: "AI PM",
    description:
      "Builds AI/ML-powered products — understands model capabilities, limitations, and how to integrate AI responsibly.",
    tagline: "AI Literacy + Product Thinking + Ethics",
    interviewFocus: ["AI product critique", "Model evaluation", "AI ethics", "Use case design"],
    typicalBackground: ["Software Engineer", "Data Scientist", "ML Engineer", "Researcher"],
    indiaJobDemand: "Growing",
    prepTimeWeeks: { light: 14, intensive: 7 },
    skills: [
      { skill: "ai_ml_literacy", label: "AI/ML Literacy", weight: 30, description: "Understand model types, training data, evaluation metrics, limitations, hallucinations." },
      { skill: "product_sense", label: "AI Product Sense", weight: 25, description: "Identify where AI adds genuine value vs. hype. Design human-AI interaction flows." },
      { skill: "metrics_analytics", label: "Metrics & Evaluation", weight: 20, description: "Define AI-specific metrics: precision, recall, accuracy, latency, user satisfaction." },
      { skill: "ai_ethics", label: "AI Ethics & Responsible AI", weight: 15, description: "Bias detection, fairness, transparency, regulatory considerations." },
      { skill: "communication", label: "Communication", weight: 10, description: "Communicate AI capabilities and limitations to non-technical stakeholders." },
    ],
  },
];

export function getSubRole(id: string): SubRole | undefined {
  return SUB_ROLES.find((r) => r.id === id);
}

export function getSkillLabel(subRoleId: string, skillId: string): string {
  const role = getSubRole(subRoleId);
  if (!role) return skillId;
  return role.skills.find((s) => s.skill === skillId)?.label ?? skillId;
}
