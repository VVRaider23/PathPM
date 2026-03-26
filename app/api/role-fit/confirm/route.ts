import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { createServerClient } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { assessmentId, confirmedSubRole, skillGapMatrix } = await req.json();
  if (!assessmentId || !confirmedSubRole) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const supabase = createServerClient();

  const { error } = await supabase
    .from("role_fit_assessments")
    .update({ confirmed_sub_role: confirmedSubRole, skill_gap_matrix: skillGapMatrix })
    .eq("id", assessmentId);

  if (error) {
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
