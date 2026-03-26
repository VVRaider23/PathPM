"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { SkillLevel } from "@/data/sub-roles";

interface ConfirmedAssessment {
  assessmentId: string;
  subRole: string;
  subRoleName: string;
  skillGapMatrix: Record<string, SkillLevel>;
}

const HOURS_OPTIONS = [
  { value: 5, label: "5 hrs/week", detail: "Light pace · ~16 weeks" },
  { value: 10, label: "10 hrs/week", detail: "Steady pace · ~8 weeks" },
  { value: 15, label: "15 hrs/week", detail: "Intensive · ~6 weeks" },
  { value: 20, label: "20+ hrs/week", detail: "Full focus · ~4 weeks" },
];

const TIER_OPTIONS = [
  "FAANG / Top-tier MNC (Google, Meta, Amazon, etc.)",
  "Series B–D Startup (Zepto, CRED, Razorpay)",
  "Series A Startup",
  "Any PM role — I'm flexible",
];

export default function RoadmapSetupPage() {
  const router = useRouter();
  const [assessment, setAssessment] = useState<ConfirmedAssessment | null>(null);
  const [hoursPerWeek, setHoursPerWeek] = useState<number>(10);
  const [targetTier, setTargetTier] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const raw = sessionStorage.getItem("confirmedAssessment");
    if (!raw) {
      router.push("/assess");
      return;
    }
    setAssessment(JSON.parse(raw) as ConfirmedAssessment);
  }, [router]);

  if (!assessment) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-500 text-sm">Loading...</div>
      </div>
    );
  }

  const gapCount = Object.values(assessment.skillGapMatrix).filter((l) => l === "Gap").length;
  const devCount = Object.values(assessment.skillGapMatrix).filter((l) => l === "Developing").length;

  async function handleGenerate() {
    if (!assessment) return;
    setGenerating(true);
    setError("");

    try {
      const res = await fetch("/api/roadmap/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assessmentId: assessment.assessmentId,
          subRole: assessment.subRole,
          subRoleName: assessment.subRoleName,
          skillGapMatrix: assessment.skillGapMatrix,
          hoursPerWeek,
          targetTier,
        }),
      });

      if (!res.ok) {
        const { error: msg } = await res.json();
        throw new Error(msg ?? "Failed to generate roadmap");
      }

      sessionStorage.removeItem("roleFitResult");
      sessionStorage.removeItem("confirmedAssessment");
      router.push("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unexpected error");
      setGenerating(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-brand-50 text-brand-700 border border-brand-100 rounded-full px-4 py-1.5 text-sm font-medium mb-4">
            {assessment.subRoleName} · Confirmed
          </div>
          <h1 className="text-2xl font-bold text-gray-900">One last thing</h1>
          <p className="mt-2 text-gray-500 text-sm">
            Tell us how much time you can commit. Your roadmap adapts to your schedule.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 space-y-8">
          {/* Skill gap summary */}
          <div className="bg-gray-50 rounded-xl p-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Your skill gap summary
            </p>
            <div className="flex gap-4 text-sm">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-red-400 inline-block" />
                <span className="text-gray-700">{gapCount} Gap{gapCount !== 1 ? "s" : ""}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                <span className="text-gray-700">{devCount} Developing</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                <span className="text-gray-700">
                  {Object.values(assessment.skillGapMatrix).filter((l) => l === "Strong").length} Strong
                </span>
              </div>
            </div>
          </div>

          {/* Hours per week */}
          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-3">
              How many hours per week can you dedicate?
            </label>
            <div className="grid grid-cols-2 gap-3">
              {HOURS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setHoursPerWeek(opt.value)}
                  className={`py-4 px-4 rounded-xl border text-left transition-colors ${
                    hoursPerWeek === opt.value
                      ? "border-brand-600 bg-brand-50"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <p className={`text-sm font-semibold ${hoursPerWeek === opt.value ? "text-brand-700" : "text-gray-900"}`}>
                    {opt.label}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">{opt.detail}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Target tier */}
          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-3">
              Target company (optional)
            </label>
            <div className="space-y-2">
              {TIER_OPTIONS.map((tier) => (
                <label
                  key={tier}
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    targetTier === tier
                      ? "border-brand-600 bg-brand-50"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="tier"
                    value={tier}
                    checked={targetTier === tier}
                    onChange={() => setTargetTier(tier)}
                    className="text-brand-600"
                  />
                  <span className="text-sm text-gray-700">{tier}</span>
                </label>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
              {error}
            </p>
          )}

          <button
            onClick={handleGenerate}
            disabled={generating}
            className="w-full py-3.5 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {generating ? (
              <>
                <Spinner />
                <span>Building your personalised roadmap...</span>
              </>
            ) : (
              "Generate my roadmap →"
            )}
          </button>

          {generating && (
            <p className="text-center text-xs text-gray-400 -mt-4">
              Finding the best resources for your skill gaps...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
    </svg>
  );
}
