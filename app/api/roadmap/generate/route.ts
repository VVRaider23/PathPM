import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { generateRoadmap } from "@/lib/claude";
import { assembleRoadmapContext } from "@/lib/rag";
import { createServerClient } from "@/lib/supabase";
import type { SkillLevel } from "@/data/sub-roles";

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json() as {
    assessmentId: string;
    subRole: string;
    subRoleName: string;
    skillGapMatrix: Record<string, SkillLevel>;
    hoursPerWeek: number;
    targetTier: string;
  };

  const { assessmentId, subRole, subRoleName, skillGapMatrix, hoursPerWeek, targetTier } = body;

  if (!assessmentId || !subRole || !skillGapMatrix) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const supabase = createServerClient();

  // Fetch user record
  const { data: dbUser } = await supabase
    .from("users")
    .select("id")
    .eq("clerk_id", user.id)
    .single();

  if (!dbUser) return NextResponse.json({ error: "User not found" }, { status: 404 });

  // ── STEP 1: RAG — retrieve relevant resources per skill gap ──────────────────
  const { contextBlock } = await assembleRoadmapContext({
    skillGapMatrix,
    subRole,
    hoursPerWeek,
  });

  // ── STEP 2: Claude — generate personalised week-by-week roadmap ──────────────
  const roadmapData = await generateRoadmap({
    subRole,
    subRoleName,
    skillGapMatrix,
    hoursPerWeek,
    targetTier,
    resourcesContext: contextBlock,
  });

  // ── STEP 2.5: Deduplicate resource IDs across weeks (safety net) ─────────────
  const seenResourceIds = new Set<string>();
  for (const week of roadmapData.weeks) {
    for (const activity of week.activities) {
      if (activity.resourceId) {
        if (seenResourceIds.has(activity.resourceId)) {
          activity.resourceId = null; // strip duplicate — treat as open practice
        } else {
          seenResourceIds.add(activity.resourceId);
        }
      }
    }
  }

  // ── STEP 3: Persist roadmap to database ──────────────────────────────────────
  const { data: roadmap, error: roadmapError } = await supabase
    .from("roadmaps")
    .insert({
      user_id: dbUser.id,
      assessment_id: assessmentId,
      sub_role: subRole,
      skill_gap_matrix: skillGapMatrix,
      hours_per_week: hoursPerWeek,
      target_tier: targetTier || null,
      total_weeks: roadmapData.totalWeeks,
      current_week: 1,
      status: "active",
    })
    .select("id")
    .single();

  if (roadmapError || !roadmap) {
    console.error("Roadmap insert error:", roadmapError);
    return NextResponse.json({ error: "Failed to save roadmap" }, { status: 500 });
  }

  // Insert weeks and activities
  for (const week of roadmapData.weeks) {
    const { data: weekRow, error: weekError } = await supabase
      .from("roadmap_weeks")
      .insert({
        roadmap_id: roadmap.id,
        week_number: week.weekNumber,
        focus_skill: week.focusSkill,
        objectives: week.objectives,
      })
      .select("id")
      .single();

    if (weekError || !weekRow) {
      console.error("Week insert error:", weekError);
      continue;
    }

    // Insert activities for this week
    if (week.activities.length > 0) {
      const activitiesPayload = week.activities.map((activity) => ({
        week_id: weekRow.id,
        title: activity.title,
        resource_id: activity.resourceId || null,
        skill_tag: activity.skillTag,
        time_estimate: activity.timeEstimate,
        weight: activity.weight,
        activity_type: activity.activityType,
        sort_order: activity.sortOrder,
      }));

      const { error: actError } = await supabase.from("activities").insert(activitiesPayload);
      if (actError) console.error("Activities insert error:", actError);
    }
  }

  // Mark user onboarding as complete
  await supabase
    .from("users")
    .update({ onboarding_complete: true })
    .eq("id", dbUser.id);

  return NextResponse.json({ roadmapId: roadmap.id });
}
