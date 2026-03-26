import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { createServerClient } from "@/lib/supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

// Checks if every activity in the roadmap's current week is complete.
// If so, advances current_week by 1. Returns true if advanced.
async function maybeAdvanceWeek(
  supabase: SupabaseClient,
  userId: string,
  roadmapId: string
): Promise<boolean> {
  // Get roadmap's current week number and total weeks
  const { data: roadmap } = await supabase
    .from("roadmaps")
    .select("current_week, total_weeks")
    .eq("id", roadmapId)
    .single();

  if (!roadmap || roadmap.current_week >= roadmap.total_weeks) return false;

  // Get the week row for current_week
  const { data: week } = await supabase
    .from("roadmap_weeks")
    .select("id")
    .eq("roadmap_id", roadmapId)
    .eq("week_number", roadmap.current_week)
    .single();

  if (!week) return false;

  // Count total activities in this week
  const { count: totalCount } = await supabase
    .from("activities")
    .select("id", { count: "exact", head: true })
    .eq("week_id", week.id);

  if (!totalCount || totalCount === 0) return false;

  // Count completed activities for this week
  const { data: weekActivities } = await supabase
    .from("activities")
    .select("id")
    .eq("week_id", week.id);

  const activityIds = (weekActivities ?? []).map((a) => a.id);

  const { count: completedCount } = await supabase
    .from("activity_completions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("roadmap_id", roadmapId)
    .in("activity_id", activityIds);

  if (completedCount !== totalCount) return false;

  // All done — advance to next week
  const { error } = await supabase
    .from("roadmaps")
    .update({ current_week: roadmap.current_week + 1 })
    .eq("id", roadmapId);

  return !error;
}

type Params = Promise<{ id: string }>;

export async function POST(req: NextRequest, { params }: { params: Params }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: activityId } = await params;
  const { roadmapId } = await req.json() as { roadmapId: string };

  if (!roadmapId) return NextResponse.json({ error: "Missing roadmapId" }, { status: 400 });

  const supabase = createServerClient();

  const { data: dbUser } = await supabase
    .from("users")
    .select("id")
    .eq("clerk_id", user.id)
    .single();

  if (!dbUser) return NextResponse.json({ error: "User not found" }, { status: 404 });

  // Upsert completion record
  const { error } = await supabase
    .from("activity_completions")
    .upsert(
      { activity_id: activityId, user_id: dbUser.id, roadmap_id: roadmapId },
      { onConflict: "activity_id,user_id" }
    );

  if (error) {
    console.error("Completion error:", error);
    return NextResponse.json({ error: "Failed to mark complete" }, { status: 500 });
  }

  // Check if all activities in the current week are now complete → advance week
  const weekAdvanced = await maybeAdvanceWeek(supabase, dbUser.id, roadmapId);

  return NextResponse.json({ ok: true, weekAdvanced });
}

export async function DELETE(req: NextRequest, { params }: { params: Params }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: activityId } = await params;

  const supabase = createServerClient();

  const { data: dbUser } = await supabase
    .from("users")
    .select("id")
    .eq("clerk_id", user.id)
    .single();

  if (!dbUser) return NextResponse.json({ error: "User not found" }, { status: 404 });

  await supabase
    .from("activity_completions")
    .delete()
    .eq("activity_id", activityId)
    .eq("user_id", dbUser.id);

  return NextResponse.json({ ok: true });
}
