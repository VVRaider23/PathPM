"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Activity {
  id: string;
  title: string;
  resource_id: string | null;
  skill_tag: string;
  time_estimate: number;
  weight: number;
  activity_type: string;
  sort_order: number;
  resource?: {
    title: string;
    source: string;
    url: string;
    resource_type: string;
    description: string;
  } | null;
  completed: boolean;
}

interface Props {
  activities: Activity[];
  roadmapId: string;
  userId: string;
}

const TYPE_ICONS: Record<string, string> = {
  read: "📖",
  watch: "▶️",
  exercise: "✏️",
  practice: "🎯",
};

const TYPE_COLORS: Record<string, string> = {
  read: "bg-blue-50 text-blue-700 border-blue-200",
  watch: "bg-purple-50 text-purple-700 border-purple-200",
  exercise: "bg-orange-50 text-orange-700 border-orange-200",
  practice: "bg-green-50 text-green-700 border-green-200",
};

const WEIGHT_LABEL: Record<number, string> = {
  1: "Light",
  2: "Medium",
  3: "Deep work",
};

export default function ThisWeekView({ activities, roadmapId, userId }: Props) {
  const router = useRouter();
  const [completedIds, setCompletedIds] = useState<Set<string>>(
    new Set(activities.filter((a) => a.completed).map((a) => a.id))
  );
  const [toggling, setToggling] = useState<string | null>(null);

  async function toggleComplete(activityId: string) {
    if (toggling) return;
    setToggling(activityId);

    const isCompleted = completedIds.has(activityId);

    // Optimistic update
    setCompletedIds((prev) => {
      const next = new Set(prev);
      if (isCompleted) next.delete(activityId);
      else next.add(activityId);
      return next;
    });

    try {
      const res = await fetch(`/api/activities/${activityId}/complete`, {
        method: isCompleted ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roadmapId }),
      });

      if (!res.ok) {
        // Revert on error
        setCompletedIds((prev) => {
          const next = new Set(prev);
          if (isCompleted) next.add(activityId);
          else next.delete(activityId);
          return next;
        });
      } else if (!isCompleted) {
        // If the server advanced the week, refresh the page to show new week
        const data = await res.json() as { weekAdvanced?: boolean };
        if (data.weekAdvanced) {
          router.refresh();
        }
      }
    } finally {
      setToggling(null);
    }
  }

  return (
    <div className="space-y-3">
      {activities.map((activity) => {
        const isDone = completedIds.has(activity.id);
        const isToggling = toggling === activity.id;

        return (
          <div
            key={activity.id}
            className={`bg-white rounded-xl border transition-all ${
              isDone ? "border-emerald-200 bg-emerald-50/30" : "border-gray-200"
            }`}
          >
            <div className="p-4">
              <div className="flex items-start gap-3">
                {/* Checkbox */}
                <button
                  onClick={() => toggleComplete(activity.id)}
                  disabled={isToggling}
                  className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                    isDone
                      ? "border-emerald-500 bg-emerald-500"
                      : "border-gray-300 hover:border-brand-400"
                  } ${isToggling ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  {isDone && (
                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  {/* Title */}
                  <p className={`text-sm font-medium leading-snug ${isDone ? "text-gray-400 line-through" : "text-gray-900"}`}>
                    {activity.title}
                  </p>

                  {/* Badges */}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${TYPE_COLORS[activity.activity_type] ?? "bg-gray-100 text-gray-600"}`}>
                      {TYPE_ICONS[activity.activity_type]} {activity.activity_type}
                    </span>
                    <span className="text-xs text-gray-500">
                      {activity.time_estimate} min
                    </span>
                    <span className="text-xs text-gray-400">
                      {WEIGHT_LABEL[activity.weight] ?? ""}
                    </span>
                    <span className="text-xs text-gray-400 capitalize">
                      {activity.skill_tag.replace(/_/g, " ")}
                    </span>
                  </div>

                  {/* Resource details — only for non-exercise activities */}
                  {activity.resource && activity.activity_type !== "exercise" && activity.activity_type !== "practice" && (
                    <div className="mt-3 bg-gray-50 rounded-lg p-3 border border-gray-100">
                      <p className="text-xs text-gray-500 mb-1">{activity.resource.source}</p>
                      <p className="text-xs text-gray-600 leading-relaxed line-clamp-2">
                        {activity.resource.description}
                      </p>
                      {activity.resource.url && (
                        <a
                          href={activity.resource.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs text-brand-600 hover:text-brand-700 font-medium"
                        >
                          Open resource
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                        </a>
                      )}
                    </div>
                  )}

                  {/* Exercise / practice prompt — always shown for exercise and practice types */}
                  {(activity.activity_type === "exercise" || activity.activity_type === "practice") && (
                    <div className="mt-3 bg-orange-50 rounded-lg p-3 border border-orange-100">
                      <p className="text-xs text-orange-700 font-medium">Problem statement</p>
                      {activity.resource?.description ? (
                        <p className="text-xs text-orange-800 mt-1 leading-relaxed">
                          {activity.resource.description}
                        </p>
                      ) : (
                        <p className="text-xs text-orange-600 mt-1 leading-relaxed">
                          Write your response in a doc or Notion page. Focus on structure and reasoning over length.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {activities.length === 0 && (
        <div className="text-center py-12 text-gray-400 text-sm">
          No activities found for this week. Check back soon.
        </div>
      )}
    </div>
  );
}
