import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { runRoleFitAssessment, type AssessmentInputs } from "@/lib/claude";
import { createServerClient } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const inputs: AssessmentInputs = await req.json();

    if (!inputs.currentRole || !inputs.yearsExperience) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const supabase = createServerClient();

    // Ensure user record exists
    const { data: dbUser, error: userError } = await supabase
      .from("users")
      .upsert(
        { clerk_id: user.id, email: user.emailAddresses[0].emailAddress, name: user.fullName },
        { onConflict: "clerk_id" }
      )
      .select("id")
      .single();

    if (userError || !dbUser) {
      console.error("User upsert error:", userError);
      return NextResponse.json({ error: "User record error" }, { status: 500 });
    }

    // Run Claude role-fit assessment
    const result = await runRoleFitAssessment(inputs);

    // Persist assessment
    const { data: assessment, error: assessmentError } = await supabase
      .from("role_fit_assessments")
      .insert({
        user_id: dbUser.id,
        inputs: inputs as unknown as Record<string, unknown>,
        results: result as unknown as Record<string, unknown>,
      })
      .select("id")
      .single();

    if (assessmentError || !assessment) {
      console.error("Assessment save error:", assessmentError);
      return NextResponse.json({ error: "Failed to save assessment" }, { status: 500 });
    }

    return NextResponse.json({
      assessmentId: assessment.id,
      userId: dbUser.id,
      ...result,
    });

  } catch (err) {
    console.error("Role-fit API error:", err);
    const message = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
