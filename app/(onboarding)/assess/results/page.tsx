"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SUB_ROLES } from "@/data/sub-roles";
import type { RoleFitResult, SubRoleRecommendation } from "@/lib/claude";

const SKILL_COLORS = {
  Strong: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Developing: "bg-amber-100 text-amber-800 border-amber-200",
  Gap: "bg-red-100 text-red-700 border-red-200",
} as const;

const SKILL_DOTS = {
  Strong: "bg-emerald-500",
  Developing: "bg-amber-500",
  Gap: "bg-red-400",
} as const;

export default function ResultsPage() {
  const router = useRouter();
  const [result, setResult] = useState<(RoleFitResult & { assessmentId: string; userId: string }) | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem("roleFitResult");
    if (!raw) {
      router.push("/assess");
      return;
    }
    setResult(JSON.parse(raw) as RoleFitResult & { assessmentId: string; userId: string });
  }, [router]);

  if (!result) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-500 text-sm">Loading your results...</div>
      </div>
    );
  }

  const selected = result.recommendations[selectedIdx];
  const subRoleMeta = SUB_ROLES.find((r) => r.id === selected.subRole);

  async function handleConfirm() {
    if (!result || !selected) return;
    setSaving(true);

    // Save confirmed sub-role to DB
    await fetch(`/api/role-fit/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assessmentId: result.assessmentId,
        confirmedSubRole: selected.subRole,
        skillGapMatrix: selected.skillGap,
      }),
    });

    // Store for roadmap-setup page
    sessionStorage.setItem(
      "confirmedAssessment",
      JSON.stringify({
        assessmentId: result.assessmentId,
        subRole: selected.subRole,
        subRoleName: selected.subRoleName,
        skillGapMatrix: selected.skillGap,
      })
    );

    router.push("/roadmap-setup");
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-12">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-4 py-1.5 text-sm font-medium mb-4">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            Role-fit analysis complete
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Your PM sub-role recommendations</h1>
          <p className="mt-2 text-gray-500 text-sm">
            Based on your background, here are your top matches. Select one to build your roadmap.
          </p>
        </div>

        {/* Sub-role selector tabs */}
        <div className="flex gap-2 mb-6">
          {result.recommendations.map((rec, idx) => (
            <button
              key={rec.subRole}
              onClick={() => setSelectedIdx(idx)}
              className={`flex-1 py-3 px-4 rounded-xl border text-sm font-medium transition-all ${
                selectedIdx === idx
                  ? "border-brand-600 bg-brand-50 text-brand-700 shadow-sm"
                  : "border-gray-200 text-gray-600 hover:border-gray-300 bg-white"
              }`}
            >
              <div className="text-base font-semibold">#{idx + 1}</div>
              <div className="truncate">{rec.subRoleName}</div>
              <div
                className={`mt-1 text-xs font-medium ${
                  rec.fitScore >= 65 ? "text-emerald-600" : rec.fitScore >= 40 ? "text-amber-600" : "text-red-500"
                }`}
              >
                {rec.fitScore}% fit
              </div>
            </button>
          ))}
        </div>

        {/* Selected sub-role detail card */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 mb-6">
          {/* Score + role info */}
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{selected.subRoleName}</h2>
              {subRoleMeta && (
                <p className="text-sm text-gray-500 mt-0.5">{subRoleMeta.tagline}</p>
              )}
            </div>
            <FitScoreBadge score={selected.fitScore} />
          </div>

          {/* Reasoning */}
          <div className="bg-brand-50 border border-brand-100 rounded-xl p-4 mb-5">
            <p className="text-sm text-brand-800 leading-relaxed">{selected.reasoning}</p>
          </div>

          {/* Background advantage */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-5">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
              Your background advantage
            </p>
            <p className="text-sm text-gray-700">{selected.backgroundAdvantage}</p>
          </div>

          {/* Skill gap breakdown */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
              Skill gap breakdown
            </p>
            <div className="grid grid-cols-1 gap-2">
              {Object.entries(selected.skillGap).map(([skill, level]) => (
                <div key={skill} className="flex items-center justify-between py-1.5">
                  <span className="text-sm text-gray-700">
                    {skill.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                  </span>
                  <span
                    className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${SKILL_COLORS[level as keyof typeof SKILL_COLORS]}`}
                  >
                    <span
                      className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${SKILL_DOTS[level as keyof typeof SKILL_DOTS]}`}
                    />
                    {level}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sub-role comparison */}
        {subRoleMeta && (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 mb-6">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">
              About this role
            </p>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-gray-400 mb-1">Interview focus</p>
                <ul className="space-y-1">
                  {subRoleMeta.interviewFocus.map((f) => (
                    <li key={f} className="text-gray-700 flex items-center gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-brand-400 inline-block" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-1">Typical backgrounds</p>
                <ul className="space-y-1">
                  {subRoleMeta.typicalBackground.map((b) => (
                    <li key={b} className="text-gray-700 flex items-center gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-brand-400 inline-block" />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-1">Prep time (hours/week)</p>
                <p className="text-gray-700">
                  ~{subRoleMeta.prepTimeWeeks.intensive} weeks intensive ·{" "}
                  ~{subRoleMeta.prepTimeWeeks.light} weeks light
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-1">India job demand</p>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    subRoleMeta.indiaJobDemand === "High"
                      ? "bg-emerald-100 text-emerald-700"
                      : subRoleMeta.indiaJobDemand === "Growing"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {subRoleMeta.indiaJobDemand}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* CTA */}
        <div className="text-center">
          <button
            onClick={handleConfirm}
            disabled={saving}
            className="w-full py-3.5 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <Spinner />
                Building your roadmap...
              </>
            ) : (
              `Build my ${selected.subRoleName} roadmap →`
            )}
          </button>
          <button
            onClick={() => router.push("/assess")}
            className="mt-3 text-sm text-gray-500 hover:text-gray-700"
          >
            Retake assessment with different inputs
          </button>
        </div>
      </div>
    </div>
  );
}

function FitScoreBadge({ score }: { score: number }) {
  const color =
    score >= 65 ? "text-emerald-700 bg-emerald-50 border-emerald-200"
    : score >= 40 ? "text-amber-700 bg-amber-50 border-amber-200"
    : "text-red-600 bg-red-50 border-red-200";

  return (
    <div className={`flex flex-col items-center justify-center w-16 h-16 rounded-full border-2 ${color}`}>
      <span className="text-2xl font-bold leading-none">{score}</span>
      <span className="text-xs">fit</span>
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
