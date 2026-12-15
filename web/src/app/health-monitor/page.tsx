"use client";
import { clientRequest } from "@/lib/client-request";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import type { HealthPrediction } from "@/lib/types";

interface ModelRow {
  model_name: string;
  precision: number;
  recall: number;
  roc_auc: number;
  notes: string;
}

interface BenchmarkData {
  train_count: number;
  test_count: number;
  train_period: string;
  test_period: string;
  models: ModelRow[];
}

export default function HealthMonitorPage() {
  const [benchmark, setBenchmark] = useState<BenchmarkData | null>(null);
  const [error, setError] = useState("");
  const [sim, setSim] = useState({
    age_days: 120,
    push_events_90d: 28,
    active_contributors_90d: 3,
    longest_gap_days_90d: 12,
    avg_issue_response_hours_90d: 18,
  });
  const [scoring, setScoring] = useState(false);
  const [scoreError, setScoreError] = useState("");
  const [prediction, setPrediction] = useState<HealthPrediction | null>(null);

  useEffect(() => {
    clientRequest("/api/health-score")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setBenchmark(d);
      });
    runSimulation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runSimulation() {
    setScoring(true);
    setScoreError("");
    const res = await clientRequest("/api/health-score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project_id: "simulator", ...sim }),
    });
    const data = await res.json();
    setScoring(false);
    setPrediction(res.ok ? data : null);
    if (!res.ok) setScoreError(data.error || "Unable to score this project.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
          <Activity className="h-5 w-5 text-indigo-700" />
          Project health
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Predicts 6-month repository abandonment strictly from first-90-day
          activity. Projects younger than 90 days are withheld until enough
          history accrues.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      )}

      {benchmark && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 px-5 py-3">
            <div className="text-sm font-semibold text-slate-900">
              Simulated benchmark (Train: {benchmark.train_count} repos in{" "}
              {benchmark.train_period} → Test: {benchmark.test_count} repos in{" "}
              {benchmark.test_period})
            </div>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Model</th>
                <th className="px-5 py-3">Precision</th>
                <th className="px-5 py-3">Recall</th>
                <th className="px-5 py-3">ROC-AUC</th>
                <th className="px-5 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {benchmark.models.map((m) => (
                <tr key={m.model_name}>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {m.model_name}
                  </td>
                  <td className="px-5 py-3 tabular-nums">
                    {m.precision.toFixed(4)}
                  </td>
                  <td className="px-5 py-3 tabular-nums">
                    {m.recall.toFixed(4)}
                  </td>
                  <td className="px-5 py-3 tabular-nums font-semibold text-indigo-700">
                    {m.roc_auc.toFixed(4)}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">
                    {m.notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Interactive First-90-Day Health Simulator
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-700">
              Project Age (days)
              <input
                type="number"
                value={sim.age_days}
                onChange={(e) =>
                  setSim({ ...sim, age_days: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Push Events (first 90d)
              <input
                type="number"
                value={sim.push_events_90d}
                onChange={(e) =>
                  setSim({ ...sim, push_events_90d: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Active Contributors (first 90d)
              <input
                type="number"
                value={sim.active_contributors_90d}
                onChange={(e) =>
                  setSim({
                    ...sim,
                    active_contributors_90d: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Longest Inactivity Gap (days)
              <input
                type="number"
                value={sim.longest_gap_days_90d}
                onChange={(e) =>
                  setSim({
                    ...sim,
                    longest_gap_days_90d: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 sm:col-span-2">
              Avg Issue Response Time (hours)
              <input
                type="number"
                value={sim.avg_issue_response_hours_90d}
                onChange={(e) =>
                  setSim({
                    ...sim,
                    avg_issue_response_hours_90d: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={scoring}
            onClick={runSimulation}
            className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
          >
            {scoring ? "Calculating…" : "Score Project Health"}
          </button>
          {scoreError && <p role="alert">{scoreError}</p>}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Prediction &amp; Explanations
          </h2>
          {prediction && !prediction.eligible ? (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              {prediction.message}
            </div>
          ) : prediction ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-baseline gap-4">
                <span className="text-4xl font-bold tabular-nums text-slate-900">
                  {prediction.health_score}%
                </span>
                <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-xs font-semibold text-indigo-700">
                  {prediction.status_label}
                </span>
              </div>
              <div className="space-y-2">
                {prediction.reasons.map((r) => (
                  <div
                    key={r.feature}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="text-slate-700">{r.detail}</span>
                    <span
                      className={`font-semibold ${
                        r.impact === "Supports survival"
                          ? "text-emerald-700"
                          : r.impact === "Increases risk"
                            ? "text-red-700"
                            : "text-slate-500"
                      }`}
                    >
                      {r.impact}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
