"use client";

interface SkillCoverage {
  skill: string;
  label: string;
  level: "Gap" | "Developing" | "Strong";
  totalWeight: number;
  completedWeight: number;
  coveragePct: number;
  status: "Gap" | "Developing" | "Strong";
}

interface Props {
  skills: SkillCoverage[];
}

const BAR_COLORS: Record<string, string> = {
  Strong: "bg-emerald-500",
  Developing: "bg-amber-500",
  Gap: "bg-red-400",
};

const STATUS_BADGE: Record<string, string> = {
  Strong: "bg-emerald-100 text-emerald-700 border-emerald-200",
  Developing: "bg-amber-100 text-amber-700 border-amber-200",
  Gap: "bg-red-100 text-red-600 border-red-200",
};

const DOT_COLOR: Record<string, string> = {
  Strong: "bg-emerald-500",
  Developing: "bg-amber-500",
  Gap: "bg-red-400",
};

export default function SkillProgressMap({ skills }: Props) {
  // Sort: Gap first, then Developing, then Strong
  const sortOrder = { Gap: 0, Developing: 1, Strong: 2 };
  const sorted = [...skills].sort((a, b) => sortOrder[a.status] - sortOrder[b.status]);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-5">
      {sorted.map((skill) => (
        <div key={skill.skill}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full flex-shrink-0 ${DOT_COLOR[skill.status]}`}
              />
              <span className="text-sm font-medium text-gray-800">{skill.label}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">{skill.coveragePct}%</span>
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full border ${STATUS_BADGE[skill.status]}`}
              >
                {skill.status}
              </span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ${BAR_COLORS[skill.status]}`}
              style={{ width: `${skill.coveragePct}%` }}
            />
          </div>

          {/* Activity count */}
          {skill.totalWeight > 0 && (
            <p className="mt-1 text-xs text-gray-400">
              {skill.completedWeight}/{skill.totalWeight} weighted activities completed
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
