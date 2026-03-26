import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase";
import { getSubRole } from "@/data/sub-roles";

export default async function CompletePage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const supabase = createServerClient();

  const { data: dbUser } = await supabase
    .from("users")
    .select("id, onboarding_complete")
    .eq("clerk_id", user.id)
    .single();

  if (!dbUser || !dbUser.onboarding_complete) redirect("/assess");

  const { data: roadmap } = await supabase
    .from("roadmaps")
    .select("id, sub_role, total_weeks")
    .eq("user_id", dbUser.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (!roadmap) redirect("/dashboard");

  const subRoleMeta = getSubRole(roadmap.sub_role);

  const steps = [
    {
      title: "Polish your resume",
      items: [
        "Lead with a PM-relevant summary — mention product impact, cross-functional experience, and your target role.",
        "Quantify everything: % improvement, revenue impact, users affected, time saved.",
        "Include product examples: features you shipped, decisions you made, frameworks you used.",
        "Keep it to one page. Remove anything older than 5 years unless it's highly relevant.",
      ],
    },
    {
      title: "Nail the PM interviews",
      items: [
        "Practice product sense questions: favourite product, design a product for X, how would you improve Y.",
        "Practice metrics questions: North Star metric, measuring success, diagnosing a drop.",
        "Practice execution: trade-off decisions, handling a failing launch, stakeholder conflicts.",
        "Use Exponent or IGotAnOffer for mock interviews — aim for 10+ mock sessions before applying.",
        "Prepare 5 STAR-format behavioral stories (conflict, failure, leadership, cross-functional, impact).",
      ],
    },
    {
      title: "Apply strategically",
      items: [
        "Target 5–10 companies at a time — quality over quantity.",
        "Use LinkedIn to find warm referrals before applying cold.",
        "Tailor your resume and cover letter to each job description.",
        "Apply to a mix: stretch roles, target roles, and safety roles.",
      ],
    },
    {
      title: "Build your presence",
      items: [
        "Update your LinkedIn headline to reflect your target PM role.",
        "Connect with PMs at your target companies and ask for informational calls.",
        "Write 1–2 LinkedIn posts about product topics you learned during prep — it signals genuine interest.",
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Congrats banner */}
        <div className="bg-gradient-to-br from-brand-600 to-brand-700 rounded-2xl p-6 text-white mb-8 text-center">
          <div className="text-4xl mb-2">🎉</div>
          <h1 className="text-2xl font-bold">Roadmap complete!</h1>
          <p className="text-brand-100 mt-1 text-sm">
            You&apos;ve finished your {roadmap.total_weeks}-week {subRoleMeta?.name ?? roadmap.sub_role} prep roadmap.
            You&apos;re ready to start applying.
          </p>
        </div>

        {/* Next steps */}
        <div className="space-y-5 mb-8">
          {steps.map((section, i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-200 p-5">
              <h2 className="text-sm font-semibold text-gray-900 mb-3">
                {i + 1}. {section.title}
              </h2>
              <ul className="space-y-2">
                {section.items.map((item, j) => (
                  <li key={j} className="flex items-start gap-2 text-sm text-gray-600">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-brand-400 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* CTAs */}
        <div className="space-y-3">
          <a
            href="/dashboard/analyze-resume"
            className="block w-full text-center bg-brand-600 hover:bg-brand-700 text-white font-semibold py-3 px-4 rounded-xl transition-colors"
          >
            Analyze my resume
          </a>
          <a
            href="/dashboard/roadmap"
            className="block w-full text-center bg-white hover:bg-gray-50 text-gray-700 font-medium py-3 px-4 rounded-xl border border-gray-200 transition-colors"
          >
            Review my roadmap again
          </a>
        </div>
      </div>
    </div>
  );
}
