"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { BACKGROUND_LABELS } from "@/data/role-adjacency";
import { SUB_ROLES } from "@/data/sub-roles";

const TOTAL_STEPS = 6;

const CORE_SKILLS_OPTIONS = [
  { value: "metrics_analytics", label: "Data Analysis / SQL" },
  { value: "experimentation", label: "A/B Testing / Experimentation" },
  { value: "product_sense", label: "Product Thinking" },
  { value: "user_research", label: "User Research" },
  { value: "ux_design", label: "UX / Design" },
  { value: "system_design", label: "System Design / Architecture" },
  { value: "technical_depth", label: "Technical / Engineering" },
  { value: "stakeholder_management", label: "Stakeholder Management" },
  { value: "prioritisation", label: "Prioritisation / Roadmapping" },
  { value: "communication", label: "Communication / Presentations" },
  { value: "ai_ml_literacy", label: "AI / Machine Learning" },
];

const COMPANY_TYPES = [
  "Early-stage startup (< 50 people)",
  "Growth-stage startup (50–500 people)",
  "Mid-size company (500–5000 people)",
  "Large enterprise / MNC (5000+ people)",
  "Consulting / Agency",
  "Government / Public sector",
];

const EDUCATION_OPTIONS = [
  "Engineering degree (B.Tech / B.E.)",
  "MBA (Top-tier B-school)",
  "MBA (Other)",
  "Design degree (B.Des / M.Des)",
  "Science / Math degree",
  "Arts / Commerce degree",
  "Other",
  "Prefer not to say",
];

const TIER_OPTIONS = [
  "FAANG / Top-tier MNC (Google, Meta, Amazon, etc.)",
  "Series B–D Startup (Zepto, CRED, Razorpay)",
  "Series A Startup",
  "Any PM role — I'm flexible",
];

interface FormData {
  currentRole: string;
  companyType: string;
  yearsExperience: number;
  coreSkills: string[];
  education: string;
  preferences: string[];
  targetTier: string;
}

const INITIAL_FORM: FormData = {
  currentRole: "",
  companyType: "",
  yearsExperience: 0,
  coreSkills: [],
  education: "",
  preferences: [],
  targetTier: "",
};

export default function AssessPage() {
  const router = useRouter();
  const { isLoaded } = useAuth();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const progress = (step / TOTAL_STEPS) * 100;

  function toggleSkill(skill: string) {
    setForm((prev) => ({
      ...prev,
      coreSkills: prev.coreSkills.includes(skill)
        ? prev.coreSkills.filter((s) => s !== skill)
        : [...prev.coreSkills, skill],
    }));
  }

  function togglePreference(pref: string) {
    setForm((prev) => ({
      ...prev,
      preferences: prev.preferences.includes(pref)
        ? prev.preferences.filter((p) => p !== pref)
        : [...prev.preferences, pref],
    }));
  }

  function canProceed(): boolean {
    if (step === 1) return !!form.currentRole && !!form.companyType;
    if (step === 2) return form.yearsExperience > 0;
    if (step === 3) return form.coreSkills.length >= 1;
    return true; // Steps 4–6 are optional
  }

  async function handleSubmit() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/role-fit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const { error: msg } = await res.json();
        throw new Error(msg ?? "Something went wrong");
      }

      const data = await res.json();
      // Store result in sessionStorage for results page
      sessionStorage.setItem("roleFitResult", JSON.stringify(data));
      router.push("/assess/results");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unexpected error. Please try again.");
      setLoading(false);
    }
  }

  // Wait for Clerk session to be ready before rendering the form
  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500 text-sm">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="mb-8 text-center">
          <span className="text-brand-600 font-semibold text-sm tracking-wide uppercase">
            Role-Fit Assessment
          </span>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">
            Let&apos;s find your PM fit
          </h1>
          <p className="mt-1 text-gray-500 text-sm">
            Step {step} of {TOTAL_STEPS} · About {TOTAL_STEPS - step + 1} min left
          </p>
        </div>

        {/* Progress bar */}
        <div className="mb-8 h-1.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-brand-500 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Step card */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8">
          {step === 1 && (
            <StepCurrentRole
              form={form}
              setForm={setForm}
            />
          )}
          {step === 2 && (
            <StepExperience form={form} setForm={setForm} />
          )}
          {step === 3 && (
            <StepSkills form={form} toggleSkill={toggleSkill} />
          )}
          {step === 4 && (
            <StepEducation form={form} setForm={setForm} />
          )}
          {step === 5 && (
            <StepPreferences form={form} togglePreference={togglePreference} />
          )}
          {step === 6 && (
            <StepTargetTier form={form} setForm={setForm} />
          )}

          {error && (
            <p className="mt-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
              {error}
            </p>
          )}

          <div className="mt-8 flex justify-between items-center">
            {step > 1 ? (
              <button
                onClick={() => setStep((s) => s - 1)}
                className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
              >
                ← Back
              </button>
            ) : (
              <span />
            )}

            {step < TOTAL_STEPS ? (
              <button
                onClick={() => setStep((s) => s + 1)}
                disabled={!canProceed()}
                className="px-6 py-2.5 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Continue →
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="px-8 py-2.5 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 disabled:opacity-60 transition-colors flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <Spinner />
                    Analysing your profile...
                  </>
                ) : (
                  "Get my PM fit →"
                )}
              </button>
            )}
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-gray-400">
          Your data is private and only used to personalise your roadmap.
        </p>
      </div>
    </div>
  );
}

// ── STEP COMPONENTS ────────────────────────────────────────────────────────────

function StepCurrentRole({
  form,
  setForm,
}: {
  form: FormData;
  setForm: React.Dispatch<React.SetStateAction<FormData>>;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-900 mb-1">What&apos;s your current role?</h2>
      <p className="text-sm text-gray-500 mb-6">
        This is the primary signal for which PM sub-role fits your background.
      </p>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Current role type
          </label>
          <select
            value={form.currentRole}
            onChange={(e) => setForm((f) => ({ ...f, currentRole: e.target.value }))}
            className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
          >
            <option value="">Select your role...</option>
            {Object.entries(BACKGROUND_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Type of company you work at
          </label>
          <select
            value={form.companyType}
            onChange={(e) => setForm((f) => ({ ...f, companyType: e.target.value }))}
            className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
          >
            <option value="">Select company type...</option>
            {COMPANY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

function StepExperience({
  form,
  setForm,
}: {
  form: FormData;
  setForm: React.Dispatch<React.SetStateAction<FormData>>;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-900 mb-1">
        How many years of work experience do you have?
      </h2>
      <p className="text-sm text-gray-500 mb-6">
        Total professional experience — not just your current role.
      </p>
      <div className="grid grid-cols-4 gap-3">
        {[1, 2, 3, 4, 5, 6, 7, "8+"].map((v) => (
          <button
            key={v}
            onClick={() =>
              setForm((f) => ({ ...f, yearsExperience: v === "8+" ? 8 : Number(v) }))
            }
            className={`py-3 rounded-lg border text-sm font-medium transition-colors ${
              form.yearsExperience === (v === "8+" ? 8 : Number(v))
                ? "border-brand-600 bg-brand-50 text-brand-700"
                : "border-gray-200 text-gray-700 hover:border-gray-300"
            }`}
          >
            {v} {v === 1 ? "yr" : "yrs"}
          </button>
        ))}
      </div>
    </div>
  );
}

function StepSkills({
  form,
  toggleSkill,
}: {
  form: FormData;
  toggleSkill: (skill: string) => void;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-900 mb-1">
        Which skills do you already have?
      </h2>
      <p className="text-sm text-gray-500 mb-6">
        Select the skills you use regularly at work. Be honest — this prevents misaligned
        recommendations.
      </p>
      <div className="flex flex-wrap gap-2">
        {CORE_SKILLS_OPTIONS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => toggleSkill(value)}
            className={`px-3 py-1.5 rounded-full border text-sm transition-colors ${
              form.coreSkills.includes(value)
                ? "border-brand-600 bg-brand-50 text-brand-700"
                : "border-gray-200 text-gray-600 hover:border-gray-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {form.coreSkills.length > 0 && (
        <p className="mt-3 text-xs text-gray-500">
          {form.coreSkills.length} skill{form.coreSkills.length > 1 ? "s" : ""} selected
        </p>
      )}
    </div>
  );
}

function StepEducation({
  form,
  setForm,
}: {
  form: FormData;
  setForm: React.Dispatch<React.SetStateAction<FormData>>;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-900 mb-1">
        What&apos;s your educational background?
      </h2>
      <p className="text-sm text-gray-500 mb-6">
        Optional — used as a secondary signal. Won&apos;t override your work experience.
      </p>
      <div className="space-y-2">
        {EDUCATION_OPTIONS.map((edu) => (
          <label
            key={edu}
            className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
              form.education === edu
                ? "border-brand-600 bg-brand-50"
                : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <input
              type="radio"
              name="education"
              value={edu}
              checked={form.education === edu}
              onChange={() => setForm((f) => ({ ...f, education: edu }))}
              className="text-brand-600"
            />
            <span className="text-sm text-gray-700">{edu}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function StepPreferences({
  form,
  togglePreference,
}: {
  form: FormData;
  togglePreference: (pref: string) => void;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-900 mb-1">
        Do you have a PM sub-role in mind?
      </h2>
      <p className="text-sm text-gray-500 mb-6">
        Optional. If you do, we&apos;ll validate your preference against your background. Select
        multiple if unsure.
      </p>
      <div className="space-y-2">
        {SUB_ROLES.map((role) => (
          <label
            key={role.id}
            className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
              form.preferences.includes(role.id)
                ? "border-brand-600 bg-brand-50"
                : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <input
              type="checkbox"
              value={role.id}
              checked={form.preferences.includes(role.id)}
              onChange={() => togglePreference(role.id)}
              className="mt-0.5 text-brand-600"
            />
            <div>
              <p className="text-sm font-medium text-gray-800">{role.name}</p>
              <p className="text-xs text-gray-500">{role.tagline}</p>
            </div>
          </label>
        ))}
        <label
          className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
            form.preferences.length === 0
              ? "border-brand-600 bg-brand-50"
              : "border-gray-200 hover:border-gray-300"
          }`}
        >
          <input
            type="radio"
            checked={form.preferences.length === 0}
            onChange={() =>
              togglePreference(form.preferences[0] ?? "")
            }
            className="text-brand-600"
          />
          <span className="text-sm text-gray-700">No preference — show me the best fit</span>
        </label>
      </div>
    </div>
  );
}

function StepTargetTier({
  form,
  setForm,
}: {
  form: FormData;
  setForm: React.Dispatch<React.SetStateAction<FormData>>;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-900 mb-1">
        What type of company are you targeting?
      </h2>
      <p className="text-sm text-gray-500 mb-6">
        Optional — used to calibrate preparation depth and resource selection.
      </p>
      <div className="space-y-2">
        {TIER_OPTIONS.map((tier) => (
          <label
            key={tier}
            className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
              form.targetTier === tier
                ? "border-brand-600 bg-brand-50"
                : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <input
              type="radio"
              name="targetTier"
              value={tier}
              checked={form.targetTier === tier}
              onChange={() => setForm((f) => ({ ...f, targetTier: tier }))}
              className="text-brand-600"
            />
            <span className="text-sm text-gray-700">{tier}</span>
          </label>
        ))}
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
