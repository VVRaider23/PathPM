/**
 * Wipes all assessment, roadmap, and progress data for every user,
 * and resets onboarding_complete to false so the full flow can be retested.
 *
 * Usage:
 *   npx tsx scripts/reset-user.ts
 */

import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env.local") });

import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function main() {
  // List all users
  const { data: users, error: usersError } = await supabase.from("users").select("id, email");
  if (usersError) { console.error("Error fetching users:", usersError); process.exit(1); }
  if (!users || users.length === 0) { console.log("No users found."); return; }

  console.log(`\nFound ${users.length} user(s):`);
  users.forEach((u, i) => console.log(`  ${i + 1}. ${u.email} (${u.id})`));

  for (const user of users) {
    console.log(`\nResetting data for ${user.email}...`);

    // Delete roadmaps first (cascades to roadmap_weeks → activities → activity_completions)
    const { error: roadmapError } = await supabase
      .from("roadmaps")
      .delete()
      .eq("user_id", user.id);
    if (roadmapError) console.error("  Error deleting roadmaps:", roadmapError);
    else console.log("  ✓ Roadmaps, weeks, activities, completions deleted");

    // Then delete assessments
    const { error: assessError } = await supabase
      .from("role_fit_assessments")
      .delete()
      .eq("user_id", user.id);
    if (assessError) console.error("  Error deleting assessments:", assessError);
    else console.log("  ✓ Assessments deleted");

    // Reset onboarding flag
    const { error: updateError } = await supabase
      .from("users")
      .update({ onboarding_complete: false })
      .eq("id", user.id);
    if (updateError) console.error("  Error resetting onboarding:", updateError);
    else console.log("  ✓ onboarding_complete reset to false");
  }

  console.log("\n✅ Done. Sign out and back in at http://localhost:3000 to test the full flow.\n");
}

main().catch(console.error);
