import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase";
import { getSubRole } from "@/data/sub-roles";
import SkillProgressMap from "@/components/progress/SkillProgressMap";

type SkillCoverage = {
  skill: string;
  label: string;
  level: "Gap" | "Developing" | "Strong";
  totalWeight: number;
  completedWeight: number;
  coveragePct: number;
  status: "Gap" | "Developing" | "Strong"; // derived from coverage
};

export default async function ProgressPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const supabase = createServerClient();

  const { data: dbUser } = await supabase
    .from("users")
    .select("id")
    .eq("clerk_id", user.id)
    .single();

  if (!dbUser) redirect("/assess");

  const { data: roadmap } = await supabase
    .from("roadmaps")
    .select("id, sub_role, skill_gap_matrix, total_weeks, current_week, hours_per_week")
    .eq("user_id", dbUser.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (!roadmap) redirect("/assess");

  const subRoleMeta = getSubRole(roadmap.sub_role);
  if (!subRoleMeta) redirect("/dashboard");

  // Get all activities in this roadmap
  const { data: weeks } = await supabase
    .from("roadmap_weeks")
    .select(`
      id,
      week_number,
      activities (
        id,
        skill_tag,
        weight,
        activity_type
      )
    `)
    .eq("roadmap_id", roadmap.id)
    .order("week_number");

  // Get all completions
  const { data: completions } = await supabase
    .from("activity_completions")
    .select("activity_id")
    .eq("user_id", dbUser.id)
    .eq("roadmap_id", roadmap.id);

  const completedIds = new Set((completions ?? []).map((c) => c.activity_id));

  // Calculate skill coverage
  const skillGapMatrix = roadmap.skill_gap_matrix as Record<string, string>;

  // Aggregate weight per skill: total and completed
  const skillWeights: Record<string, { total: number; completed: number }> = {};

  for (const week of weeks ?? []) {
    for (const activity of (week.activities as Array<{ id: string; skill_tag: string; weight: number }>) ?? []) {
      const skill = activity.skill_tag;
      if (!skillWeights[skill]) skillWeights[skill] = { total: 0, completed: 0 };
      skillWeights[skill].total += activity.weight;
      if (completedIds.has(activity.id)) {
        skillWeights[skill].completed += activity.weight;
      }
    }
  }

  // Build skill coverage array aligned with sub-role requirements
  const skillCoverage: SkillCoverage[] = subRoleMeta.skills.map((skillReq) => {
    const weights = skillWeights[skillReq.skill] ?? { total: 0, completed: 0 };
    const coveragePct = weights.total > 0 ? Math.round((weights.completed / weights.total) * 100) : 0;
    const baseLevel = (skillGapMatrix[skillReq.skill] as "Gap" | "Developing" | "Strong") ?? "Gap";

    // Derive current status from coverage + base level
    let status: "Gap" | "Developing" | "Strong";
    if (coveragePct >= 70 || baseLevel === "Strong") {
      status = "Strong";
    } else if (coveragePct >= 30 || baseLevel === "Developing") {
      status = "Developing";
    } else {
      status = "Gap";
    }

    return {
      skill: skillReq.skill,
      label: skillReq.label,
      level: baseLevel,
      totalWeight: weights.total,
      completedWeight: weights.completed,
      coveragePct,
      status,
    };
  });

  // Imbalance detection: skills at 0% coverage after >20% roadmap completion
  const roadmapCompletionPct = ((roadmap.current_week - 1) / roadmap.total_weeks) * 100;
  const imbalancedSkills = roadmapCompletionPct > 20
    ? skillCoverage.filter((s) => s.coveragePct === 0 && s.level !== "Strong")
    : [];

  // Overall progress stats
  const totalActivities = Object.values(skillWeights).reduce((sum, w) => sum + w.total, 0);
  const completedActivities = Object.values(skillWeights).reduce((sum, w) => sum + w.completed, 0);
  const overallPct = totalActivities > 0 ? Math.round((completedActivities / totalActivities) * 100) : 0;

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <a href="/dashboard" className="text-sm text-gray-500 hover:text-gray-700 mb-1 inline-block">
              ← Back to this week
            </a>
            <h1 className="text-xl font-bold text-gray-900">Skill Progress Map</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {subRoleMeta.name} · Week {roadmap.current_week}/{roadmap.total_weeks}
            </p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold text-brand-600">{overallPct}%</p>
            <p className="text-xs text-gray-500">overall coverage</p>
          </div>
        </div>

        {/* Imbalance alert */}
        {imbalancedSkills.length > 0 && (
          <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <span className="text-amber-500 text-lg">⚠️</span>
              <div>
                <p className="text-sm font-semibold text-amber-800">Skill imbalance detected</p>
                <p className="text-sm text-amber-700 mt-0.5">
                  You haven&apos;t started{" "}
                  {imbalancedSkills.map((s) => s.label).join(", ")} yet.
                  This week&apos;s roadmap will prioritise these gaps.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Skill progress bars */}
        <SkillProgressMap skills={skillCoverage} />

        {/* Legend */}
        <div className="mt-6 flex items-center gap-6 justify-center">
          {[
            { label: "Gap (< 30%)", color: "bg-red-400" },
            { label: "Developing (30–70%)", color: "bg-amber-500" },
            { label: "Strong (> 70%)", color: "bg-emerald-500" },
          ].map(({ label, color }) => (
            <div key={label} className="flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${color} inline-block`} />
              <span className="text-xs text-gray-500">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
