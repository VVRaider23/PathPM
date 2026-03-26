/**
 * POST /api/digest/send
 *
 * Sends the weekly digest to all active users with roadmaps.
 * Called by a Supabase Edge Function cron every Monday at 9 AM IST.
 * Protected by CRON_SECRET header.
 */
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { sendWeeklyDigest } from "@/lib/email/weekly-digest";
import { getSubRole } from "@/data/sub-roles";

export async function POST(req: NextRequest) {
  // Verify cron secret
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServerClient();

  // Get all users with active roadmaps and digest preferences enabled
  const { data: activeRoadmaps, error } = await supabase
    .from("roadmaps")
    .select(`
      id,
      sub_role,
      current_week,
      total_weeks,
      hours_per_week,
      users!inner (
        id,
        name,
        email
      )
    `)
    .eq("status", "active");

  if (error || !activeRoadmaps) {
    return NextResponse.json({ error: "Failed to fetch roadmaps" }, { status: 500 });
  }

  const results = { sent: 0, failed: 0, skipped: 0 };

  for (const roadmap of activeRoadmaps) {
    const user = (roadmap.users as unknown as { id: string; name: string | null; email: string });

    try {
      // Get current week data
      const { data: weekData } = await supabase
        .from("roadmap_weeks")
        .select(`
          id,
          week_number,
          focus_skill,
          objectives,
          activities (
            id,
            title,
            activity_type,
            time_estimate,
            weight
          )
        `)
        .eq("roadmap_id", roadmap.id)
        .eq("week_number", roadmap.current_week)
        .single();

      if (!weekData) {
        results.skipped++;
        continue;
      }

      // Get completions for this week's activities
      const activityIds = (weekData.activities as Array<{ id: string }>).map((a) => a.id);
      const { data: completions } = await supabase
        .from("activity_completions")
        .select("activity_id")
        .eq("user_id", user.id)
        .in("activity_id", activityIds);

      const completedCount = completions?.length ?? 0;

      // Calculate overall progress
      const { data: allCompletions } = await supabase
        .from("activity_completions")
        .select("id")
        .eq("user_id", user.id)
        .eq("roadmap_id", roadmap.id);

      const { data: allActivities } = await supabase
        .from("activities")
        .select("id")
        .in(
          "week_id",
          (await supabase
            .from("roadmap_weeks")
            .select("id")
            .eq("roadmap_id", roadmap.id)).data?.map((w) => w.id) ?? []
        );

      const totalActivities = allActivities?.length ?? 1;
      const completedTotal = allCompletions?.length ?? 0;
      const overallProgressPct = Math.round((completedTotal / totalActivities) * 100);

      const subRoleMeta = getSubRole(roadmap.sub_role);

      await sendWeeklyDigest({
        userName: user.name ?? "there",
        email: user.email,
        subRoleName: subRoleMeta?.name ?? roadmap.sub_role,
        weekNumber: roadmap.current_week,
        totalWeeks: roadmap.total_weeks,
        focusSkill: weekData.focus_skill,
        objectives: weekData.objectives,
        activities: (weekData.activities as Array<{ id: string; title: string; activity_type: string; time_estimate: number; weight: number }>).map((a) => ({
          title: a.title,
          activityType: a.activity_type,
          timeEstimate: a.time_estimate,
        })),
        completedThisWeek: completedCount,
        totalThisWeek: activityIds.length,
        overallProgressPct,
      });

      results.sent++;
    } catch (e) {
      console.error(`Digest failed for user ${user.id}:`, e);
      results.failed++;
    }
  }

  return NextResponse.json({ ...results, total: activeRoadmaps.length });
}
