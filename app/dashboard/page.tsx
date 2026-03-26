import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase";
import { getSubRole } from "@/data/sub-roles";
import ThisWeekView from "@/components/roadmap/ThisWeekView";

interface Activity {
  id: string;
  title: string;
  resource_id: string | null;
  skill_tag: string;
  time_estimate: number;
  weight: number;
  activity_type: string;
  sort_order: number;
  resource?: {
    title: string;
    source: string;
    url: string;
    resource_type: string;
    description: string;
  } | null;
  completed: boolean;
}

interface WeekData {
  id: string;
  week_number: number;
  focus_skill: string;
  objectives: string[];
  activities: Activity[];
}

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const supabase = createServerClient();

  // Get user record
  const { data: dbUser } = await supabase
    .from("users")
    .select("id, onboarding_complete")
    .eq("clerk_id", user.id)
    .single();

  if (!dbUser || !dbUser.onboarding_complete) redirect("/assess");

  // Get active roadmap
  const { data: roadmap } = await supabase
    .from("roadmaps")
    .select("id, sub_role, hours_per_week, total_weeks, current_week, skill_gap_matrix")
    .eq("user_id", dbUser.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (!roadmap) redirect("/assess");

  const subRoleMeta = getSubRole(roadmap.sub_role);

  // Get current week data with activities and resources
  const { data: currentWeek } = await supabase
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
        weight,
        activity_type,
        sort_order
      )
    `)
    .eq("roadmap_id", roadmap.id)
    .eq("week_number", roadmap.current_week)
    .single();

  if (!currentWeek) {
    return (
      <div className="p-8 text-center text-gray-500">
        Your roadmap is being set up. Please refresh in a moment.
      </div>
    );
  }

  // Fetch resource details for activities that have resource_ids
  const activities = (currentWeek.activities as Activity[]).sort((a, b) => a.sort_order - b.sort_order);
  const resourceIds = activities.filter((a) => a.resource_id).map((a) => a.resource_id as string);

  let resourceMap: Record<string, Activity["resource"]> = {};
  if (resourceIds.length > 0) {
    const { data: resources } = await supabase
      .from("resources")
      .select("id, title, source, url, resource_type, description")
      .in("id", resourceIds);

    if (resources) {
      resourceMap = Object.fromEntries(resources.map((r) => [r.id, r]));
    }
  }

  // Get completions for current week activities
  const { data: completions } = await supabase
    .from("activity_completions")
    .select("activity_id")
    .eq("user_id", dbUser.id)
    .eq("roadmap_id", roadmap.id)
    .in("activity_id", activities.map((a) => a.id));

  const completedIds = new Set((completions ?? []).map((c) => c.activity_id));

  const enrichedActivities: Activity[] = activities.map((a) => ({
    ...a,
    resource: a.resource_id ? resourceMap[a.resource_id] ?? null : null,
    completed: completedIds.has(a.id),
  }));

  // Redirect to completion page when the final week is fully done
  const isLastWeek = roadmap.current_week === roadmap.total_weeks;
  const allActivitiesDone = enrichedActivities.length > 0 && enrichedActivities.every((a) => a.completed);
  if (isLastWeek && allActivitiesDone) redirect("/dashboard/complete");

  const weekData: WeekData = {
    ...currentWeek,
    activities: enrichedActivities,
  };

  // Calculate skill progress for the progress bar summary
  const skillGapMatrix = roadmap.skill_gap_matrix as Record<string, string>;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Week header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">
                Week {roadmap.current_week} of {roadmap.total_weeks} ·{" "}
                <span className="font-medium text-brand-600">
                  {subRoleMeta?.name ?? roadmap.sub_role}
                </span>
              </p>
              <h1 className="text-xl font-bold text-gray-900 mt-0.5">
                This week: {weekData.focus_skill.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
              </h1>
            </div>
            <a
              href="/dashboard/progress"
              className="text-sm text-brand-600 hover:text-brand-700 font-medium"
            >
              View progress →
            </a>
          </div>

          {/* Objectives */}
          <ul className="mt-3 space-y-1">
            {weekData.objectives.map((obj, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-brand-400 flex-shrink-0" />
                {obj}
              </li>
            ))}
          </ul>
        </div>

        {/* Progress summary bar */}
        <WeekProgressBar
          completed={enrichedActivities.filter((a) => a.completed).length}
          total={enrichedActivities.length}
          weekNumber={roadmap.current_week}
          totalWeeks={roadmap.total_weeks}
        />

        {/* Activities */}
        <ThisWeekView
          activities={enrichedActivities}
          roadmapId={roadmap.id}
          userId={dbUser.id}
        />

        {/* Navigation to full roadmap */}
        <div className="mt-6 text-center">
          <a
            href="/dashboard/roadmap"
            className="text-sm text-gray-500 hover:text-gray-700 underline"
          >
            View full {roadmap.total_weeks}-week roadmap
          </a>
        </div>
      </div>
    </div>
  );
}

function WeekProgressBar({
  completed,
  total,
  weekNumber,
  totalWeeks,
}: {
  completed: number;
  total: number;
  weekNumber: number;
  totalWeeks: number;
}) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const overallPct = Math.round(((weekNumber - 1) / totalWeeks) * 100);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-medium text-gray-500">
          This week: {completed}/{total} activities
        </span>
        <span className="text-xs text-gray-400">
          Overall: Week {weekNumber}/{totalWeeks}
        </span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-brand-500 rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      {pct === 100 && (
        weekNumber === totalWeeks ? (
          <p className="mt-2 text-xs text-emerald-600 font-medium">
            Roadmap complete! <a href="/dashboard/complete" className="underline">See your next steps →</a>
          </p>
        ) : (
          <p className="mt-2 text-xs text-emerald-600 font-medium">
            Week {weekNumber} complete! Ready for Week {weekNumber + 1}.
          </p>
        )
      )}
    </div>
  );
}
