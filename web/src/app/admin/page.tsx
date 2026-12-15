"use client";
import { clientRequest } from "@/lib/client-request";

import { useEffect, useState } from "react";
import { Check, ShieldCheck, X } from "lucide-react";
import type { OpeningRecord, ProjectRecord, ReportRecord } from "@/lib/types";

interface AdminPayload {
  mlStatus: { online: boolean; embedding_backend?: string };
  dbMode?: string;
  supabaseConfigured?: boolean;
  stats: Record<string, number>;
  pendingProjects: ProjectRecord[];
  pendingOpenings: OpeningRecord[];
  reports: ReportRecord[];
}

export default function AdminPage() {
  const [data, setData] = useState<AdminPayload | null>(null);

  const [notice, setNotice] = useState("");
  async function load() {
    const res = await clientRequest("/api/admin");
    if (!res.ok) {
      setNotice("Administrator sign-in required.");
      return;
    }
    setData(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  async function moderate(
    kind: "project" | "opening" | "report",
    id: string,
    status: string,
  ) {
    setNotice("");
    const res = await clientRequest("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, status }),
    });
    if (!res.ok) {
      setNotice((await res.json()).error || "Could not update status.");
      return;
    }
    await load();
  }

  if (notice && !data) return <p role="alert">{notice}</p>;
  if (!data) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Loading admin console...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {notice && <p role="alert">{notice}</p>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
            <ShieldCheck className="h-5 w-5 text-indigo-700" />
            Moderation
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review pending projects and openings, resolve user reports, and
            monitor platform and ML service health.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-medium">
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-700">
            Storage:{" "}
            {data.dbMode === "supabase-postgres"
              ? "Supabase PostgreSQL"
              : "Local Demo Store"}
          </span>
          <span
            className={`rounded-full border px-3 py-1 ${
              data.mlStatus.online
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            ML:{" "}
            {data.mlStatus.online ? data.mlStatus.embedding_backend : "Offline"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
        {Object.entries(data.stats).map(([key, val]) => (
          <div
            key={key}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="text-xl font-bold tabular-nums text-slate-900">
              {val}
            </div>
            <div className="text-[11px] uppercase text-slate-500">{key}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Pending Projects ({data.pendingProjects.length})
          </h2>
          {data.pendingProjects.length === 0 ? (
            <p className="text-xs text-slate-500">All projects reviewed.</p>
          ) : (
            data.pendingProjects.map((p) => (
              <div
                key={p.id}
                className="rounded-lg border border-slate-200 p-3 text-xs"
              >
                <div className="font-semibold text-slate-900">{p.title}</div>
                {p.compensation && (
                  <p className="text-sm text-emerald-800">{p.compensation}</p>
                )}
                <p className="mt-1 text-slate-600">{p.summary}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => moderate("project", p.id, "approved")}
                    className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                  >
                    <Check className="h-3 w-3" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => moderate("project", p.id, "rejected")}
                    className="inline-flex items-center gap-1 rounded bg-red-600 px-2.5 py-1 font-semibold text-white"
                  >
                    <X className="h-3 w-3" /> Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Pending Openings ({data.pendingOpenings.length})
          </h2>
          {data.pendingOpenings.length === 0 ? (
            <p className="text-xs text-slate-500">All openings reviewed.</p>
          ) : (
            data.pendingOpenings.map((o) => (
              <div
                key={o.id}
                className="rounded-lg border border-slate-200 p-3 text-xs"
              >
                <div className="font-semibold text-slate-900">{o.title}</div>
                {o.compensation && (
                  <p className="text-sm text-emerald-800">{o.compensation}</p>
                )}
                <p className="mt-1 text-slate-600">{o.description}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => moderate("opening", o.id, "approved")}
                    className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                  >
                    <Check className="h-3 w-3" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => moderate("opening", o.id, "rejected")}
                    className="inline-flex items-center gap-1 rounded bg-red-600 px-2.5 py-1 font-semibold text-white"
                  >
                    <X className="h-3 w-3" /> Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Moderation Reports ({data.reports.length})
        </h2>
        {data.reports.map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-xs"
          >
            <div>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold uppercase">
                {r.target_type}
              </span>{" "}
              <span className="font-mono text-slate-600">{r.target_id}</span>
              <p className="mt-1 text-slate-700">{r.reason}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                {r.status}
              </span>
              {r.status === "open" && (
                <>
                  <button
                    type="button"
                    onClick={() => moderate("report", r.id, "resolved")}
                    className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => moderate("report", r.id, "dismissed")}
                    className="rounded bg-slate-200 px-2.5 py-1 font-semibold text-slate-700"
                  >
                    Dismiss
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
