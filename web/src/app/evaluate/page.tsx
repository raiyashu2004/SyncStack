"use client";
import { matchLabels } from "@/lib/match-labels";
import { clientRequest } from "@/lib/client-request";

import { useEffect, useState } from "react";
import { Award, CheckCircle2, RefreshCw } from "lucide-react";
import type { MethodName } from "@/lib/types";

interface BlindItem {
  opening_id: string;
  title: string;
  opening_type: string;
  description: string;
  required_skills: string[];
  source_methods: MethodName[];
  shown_rank: number;
}

interface BenchmarkMetric {
  method: MethodName;
  precision_at_k: number;
  ndcg_at_k: number;
  num_eval_users: number;
  num_ratings: number;
}

interface BenchmarkReport {
  k: number;
  tuned_weights: {
    w_emb: number;
    w_skill: number;
    w_avail: number;
    w_act: number;
  };
  tuning_user_count: number;
  test_user_count: number;
  totalStoredRatings: number;
  metrics: BenchmarkMetric[];
}

export default function EvaluatePage() {
  const [tab, setTab] = useState<"blind" | "metrics">("metrics");
  const [blindItems, setBlindItems] = useState<BlindItem[]>([]);
  const [savedMap, setSavedMap] = useState<Record<string, number>>({});
  const [report, setReport] = useState<BenchmarkReport | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadBenchmark() {
    setLoading(true);
    setError("");
    const res = await clientRequest("/api/evaluate?action=benchmark");
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Unable to compute evaluation metrics.");
      return;
    }
    setReport(data);
  }

  async function loadBlindMix() {
    setLoading(true);
    setError("");
    const res = await clientRequest("/api/evaluate?action=blind-mix");
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Unable to load blind mix.");
      return;
    }
    setSavedMap(
      Object.fromEntries(
        (data.existingRatings || []).map(
          (r: { target_opening_id: string; relevance_score: number }) => [
            r.target_opening_id,
            r.relevance_score,
          ],
        ),
      ),
    );
    setBlindItems(data.items || []);
  }

  useEffect(() => {
    if (tab === "metrics") loadBenchmark();
    else loadBlindMix();
  }, [tab]);

  async function submitRating(item: BlindItem, relevance: 0 | 1 | 2) {
    setError("");
    const res = await clientRequest("/api/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target_opening_id: item.opening_id,
        source_methods: item.source_methods,
        shown_rank: item.shown_rank,
        relevance_score: relevance,
      }),
    });
    if (!res.ok) {
      setError((await res.json()).error || "Could not save rating.");
      return;
    }
    if (res.ok) {
      setSavedMap((prev) => ({ ...prev, [item.opening_id]: relevance }));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
            <Award className="h-5 w-5 text-indigo-700" />
            Evaluate matches
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Blind 0/1/2 relevance rating without revealing method names, plus
            held-out Precision@5 and NDCG@5 comparison.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("metrics")}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === "metrics"
                ? "bg-indigo-700 text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            Precision@5 &amp; NDCG@5 Table
          </button>
          <button
            type="button"
            onClick={() => setTab("blind")}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === "blind"
                ? "bg-indigo-700 text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            Blind Rating Session (0 / 1 / 2)
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      )}

      {tab === "metrics" && (
        <div className="space-y-6">
          {loading && (
            <div className="py-10 text-center text-sm text-slate-500">
              Evaluating all 4 methods...
            </div>
          )}
          {report && (
            <>
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xl font-bold tabular-nums text-slate-900">
                    {report.totalStoredRatings}
                  </div>
                  <div className="text-xs text-slate-500">
                    Total Stored Ratings
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xl font-bold tabular-nums text-slate-900">
                    {report.tuning_user_count}
                  </div>
                  <div className="text-xs text-slate-500">
                    Weight-Tuning Users
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xl font-bold tabular-nums text-slate-900">
                    {report.test_user_count}
                  </div>
                  <div className="text-xs text-slate-500">
                    Held-Out Test Users
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-mono text-slate-800">
                    emb={report.tuned_weights.w_emb}, skill=
                    {report.tuned_weights.w_skill}, avail=
                    {report.tuned_weights.w_avail}, act=
                    {report.tuned_weights.w_act}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Tuned Hybrid Weights
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    4-Method Comparison on Identical Held-Out Ratings (k ={" "}
                    {report.k})
                  </h2>
                  <button
                    type="button"
                    onClick={loadBenchmark}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Recompute
                  </button>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Method</th>
                      <th className="px-5 py-3">Precision@{report.k}</th>
                      <th className="px-5 py-3">NDCG@{report.k}</th>
                      <th className="px-5 py-3">Test Users</th>
                      <th className="px-5 py-3">Ratings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {report.metrics.map((m) => (
                      <tr
                        key={m.method}
                        className={
                          m.method === "hybrid"
                            ? "bg-indigo-50/40 font-medium"
                            : ""
                        }
                      >
                        <td className="px-5 py-3 text-slate-900">
                          {matchLabels[m.method]}
                        </td>
                        <td className="px-5 py-3 tabular-nums text-slate-800">
                          {m.precision_at_k.toFixed(4)}
                        </td>
                        <td className="px-5 py-3 tabular-nums text-indigo-700 font-semibold">
                          {m.ndcg_at_k.toFixed(4)}
                        </td>
                        <td className="px-5 py-3 tabular-nums text-slate-600">
                          {m.num_eval_users}
                        </td>
                        <td className="px-5 py-3 tabular-nums text-slate-600">
                          {m.num_ratings}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {tab === "blind" && (
        <div className="space-y-4">
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs text-indigo-900">
            <strong>Blind Protocol:</strong> Openings below are a shuffled mix
            from all four matching methods. Method names are hidden until evaluation. Rate each 0 (Not
            relevant), 1 (Somewhat relevant), or 2 (Highly relevant).
          </div>

          {blindItems.map((item) => {
            const chosen = savedMap[item.opening_id];
            return (
              <div
                key={item.opening_id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-2xl">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                      #{item.shown_rank} · {item.opening_type.replace("_", " ")}
                    </span>
                    <h3 className="mt-2 text-base font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {item.required_skills.map((s) => (
                        <span
                          key={s}
                          className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="flex gap-1.5">
                      {([0, 1, 2] as const).map((score) => (
                        <button
                          key={score}
                          type="button"
                          onClick={() => submitRating(item, score)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                            chosen === score
                              ? "border-indigo-700 bg-indigo-700 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {score} ·{" "}
                          {score === 0
                            ? "Not fit"
                            : score === 1
                              ? "Partial"
                              : "Great fit"}
                        </button>
                      ))}
                    </div>
                    {chosen !== undefined && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Saved rating (
                        {chosen})
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
