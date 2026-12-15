"use client";
import { matchLabels, skillSummary } from "@/lib/match-labels";
import { clientRequest } from "@/lib/client-request";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type {
  MethodName,
  OpeningRecord,
  RecommendationItem,
  UserProfile,
} from "@/lib/types";
import { HealthDetails, useProjectHealth } from "@/components/ProjectHealth";
import { SkillBadge } from "@/components/SkillBadge";

type EnrichedRec = RecommendationItem & { opening?: OpeningRecord };

const METHODS: { id: MethodName; label: string }[] = [
  { id: "hybrid", label: "Best overall" },
  { id: "embeddings", label: "Similar interests" },
  { id: "tfidf", label: "Keywords" },
  { id: "tag_overlap", label: "Shared skills" },
];

export default function RecommendationsPage() {
  const [method, setMethod] = useState<MethodName>("hybrid");
  const [student, setStudent] = useState<UserProfile | null>(null);
  const [simplified, setSimplified] = useState(false);
  const [items, setItems] = useState<EnrichedRec[]>([]);
  const health = useProjectHealth(
    items.flatMap((i) => (i.opening ? [i.opening.project_id] : [])),
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    clientRequest(`/api/recommend?mode=openings&method=${method}&topK=12`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setError(d.error || "");
        setStudent(d.student || null);
        setSimplified(Boolean(d.simplified));
        setItems(d.items || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [method]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
            <Sparkles className="h-5 w-5 text-indigo-700" />
            My matches
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Personalized for{" "}
            <strong>{student?.full_name || "current student"}</strong> · Choose
            how to rank your openings.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {METHODS.map((m) => (
          <button
            key={m.id}
            aria-pressed={method === m.id}
            type="button"
            onClick={() => setMethod(m.id)}
            className={`rounded-xl border p-3 text-left transition ${
              method === m.id
                ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">
                {m.label}
              </span>
            </div>
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert">{error}</p>
      ) : loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Finding your matches…
        </div>
      ) : (
        <div className="space-y-4">
          {!items.length && <p>No open roles to recommend yet.</p>}
          {simplified && !!items.length && (
            <p role="status">
              Showing a basic match based on skills, availability and activity
              while detailed matching is offline.
            </p>
          )}
          {items.map((item, idx) => {
            const o = item.opening;
            if (!o) return null;
            return (
              <div
                key={item.target_id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="[overflow-wrap:anywhere]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold tabular-nums text-slate-400">
                        #{idx + 1}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                        {o.opening_type.replace("_", " ")}
                        {o.compensation && " · " + o.compensation}
                      </span>
                      <span className="text-xs text-slate-500">
                        {o.project_title}
                      </span>
                    </div>
                    <Link
                      href={`/openings/${o.id}`}
                      className="mt-1 block text-lg font-semibold text-slate-900 hover:text-indigo-700"
                    >
                      {o.title}
                    </Link>
                  </div>

                  <div className="whitespace-nowrap text-right">
                    <div className="text-xl font-bold tabular-nums text-indigo-700">
                      {(item.score * 100).toFixed(1)}%
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {simplified && method !== "tag_overlap"
                        ? "Basic match"
                        : matchLabels[method]}
                    </div>
                  </div>
                </div>

                <div className="activity-row">
                  <HealthDetails
                    project={health[o.project_id]}
                    projectId={o.project_id}
                  />
                </div>
                <p className="mt-2 rounded-lg bg-indigo-50/60 px-3 py-2 text-xs font-medium text-indigo-950">
                  {skillSummary(item)}{" "}
                  {student &&
                    (!student.is_available
                      ? "You’ve paused new team suggestions."
                      : student.availability_hours_per_week >=
                          o.min_hours_per_week
                        ? `Fits your weekly availability. Minimum commitment is ${o.min_hours_per_week} hrs/week.`
                        : `Needs ${o.min_hours_per_week} hours a week. You have ${student.availability_hours_per_week} available.`)}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.matched_skills.map((s) => (
                    <SkillBadge
                      key={`m-${s}`}
                      skill={`✓ ${s}`}
                      variant="matched"
                    />
                  ))}
                  {item.missing_skills.map((s) => (
                    <SkillBadge
                      key={`x-${s}`}
                      skill={`Missing: ${s}`}
                      variant="missing"
                    />
                  ))}
                </div>

                {!simplified && (
                  <details className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <summary className="cursor-pointer font-medium text-indigo-700">
                      Match details
                    </summary>
                    <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                      {Object.entries({
                        ...matchLabels,
                        availability: "Weekly availability",
                        activity: "Activity",
                      }).map(([key, label]) => (
                        <div key={key} className="flex justify-between gap-2">
                          <dt>{label}</dt>
                          <dd className="font-semibold tabular-nums">
                            {Math.round(
                              item.breakdown[
                                key as keyof typeof item.breakdown
                              ] * 100,
                            )}
                            %
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
