import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase";
import { getSubRole } from "@/data/sub-roles";

interface Activity {
  id: string;
  title: string;
  resource_id: string | null;
  skill_tag: string;
  time_estimate: number;
  activity_type: string;
  sort_order: number;
}

interface Week {
  id: string;
  week_number: number;
  focus_skill: string;
  objectives: string[];
  activities: Activity[];
}

export default async function FullRoadmapPage() {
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
    .select("id, sub_role, total_weeks, current_week, hours_per_week")
    .eq("user_id", dbUser.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (!roadmap) redirect("/assess");

  const { data: weeks } = await supabase
    .from("roadmap_weeks")
    .select(`
      id,
      week_number,
      focus_skill,
      objectives,
      activities (
        id,
        title,
        resource_id,
        skill_tag,
        time_estimate,
        activity_type,
        sort_order
      )
    `)
    .eq("roadmap_id", roadmap.id)
    .order("week_number");

  const { data: completions } = await supabase
    .from("activity_completions")
    .select("activity_id")
    .eq("user_id", dbUser.id)
    .eq("roadmap_id", roadmap.id);

  const completedIds = new Set((completions ?? []).map((c) => c.activity_id));
  const subRoleMeta = getSubRole(roadmap.sub_role);

  const TYPE_ICON: Record<string, string> = {
    read: "📖",
    watch: "▶️",
    exercise: "✏️",
    practice: "🎯",
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <a href="/dashboard" className="text-sm text-gray-500 hover:text-gray-700 mb-1 inline-block">
            ← Back to this week
          </a>
          <h1 className="text-xl font-bold text-gray-900">
            Full {roadmap.total_weeks}-week roadmap
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {subRoleMeta?.name} · {roadmap.hours_per_week} hrs/week
          </p>
        </div>

        <div className="space-y-4">
          {(weeks ?? []).map((week) => {
            const acts = (week.activities as Activity[]).sort((a, b) => a.sort_order - b.sort_order);
            const completedCount = acts.filter((a) => completedIds.has(a.id)).length;
            const isCurrentWeek = week.week_number === roadmap.current_week;
            const isPastWeek = week.week_number < roadmap.current_week;

            return (
              <div
                key={week.id}
                className={`bg-white rounded-xl border transition-all ${
                  isCurrentWeek
                    ? "border-brand-300 shadow-sm ring-1 ring-brand-100"
                    : isPastWeek
                    ? "border-gray-100 opacity-70"
                    : "border-gray-200"
                }`}
              >
                {/* Week header */}
                <div className="p-4 border-b border-gray-100 flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          isCurrentWeek
                            ? "bg-brand-100 text-brand-700"
                            : isPastWeek
                            ? "bg-gray-100 text-gray-500"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        Week {week.week_number}
                        {isCurrentWeek ? " · Current" : ""}
                      </span>
                      <span className="text-xs text-gray-500 capitalize">
                        {week.focus_skill.replace(/_/g, " ")}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs text-gray-400">
                    {completedCount}/{acts.length}
                  </span>
                </div>

                {/* Activities list (collapsed for future weeks) */}
                {(isCurrentWeek || isPastWeek) && (
                  <div className="divide-y divide-gray-50">
                    {acts.map((activity) => (
                      <div
                        key={activity.id}
                        className={`px-4 py-3 flex items-center gap-3 ${
                          completedIds.has(activity.id) ? "opacity-50" : ""
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                            completedIds.has(activity.id)
                              ? "border-emerald-500 bg-emerald-500"
                              : "border-gray-300"
                          }`}
                        >
                          {completedIds.has(activity.id) && (
                            <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm ${completedIds.has(activity.id) ? "line-through text-gray-400" : "text-gray-700"}`}>
                            {TYPE_ICON[activity.activity_type] ?? "·"} {activity.title}
                          </p>
                        </div>
                        <span className="text-xs text-gray-400 flex-shrink-0">
                          {activity.time_estimate}m
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Future weeks: show objectives only */}
                {!isCurrentWeek && !isPastWeek && (
                  <div className="px-4 py-3">
                    <ul className="space-y-1">
                      {(week.objectives as string[] ?? []).slice(0, 2).map((obj: string, i: number) => (
                        <li key={i} className="text-xs text-gray-500 flex items-center gap-1.5">
                          <span className="w-1 h-1 rounded-full bg-gray-400 inline-block" />
                          {obj}
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs text-gray-400 mt-2">{acts.length} activities</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
