"use client";
import { clientRequest } from "@/lib/client-request";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Users } from "lucide-react";
import type { OpeningRecord } from "@/lib/types";

interface TeamMember {
  full_name: string;
  added_skills: string[];
  recommendation_score: number;
  availability_hours_per_week: number;
}

interface TeamResult {
  required_skills: string[];
  team: TeamMember[];
  skill_coverage: number;
  uncovered_skills: string[];
}

function TeamBuilderInner() {
  const searchParams = useSearchParams();
  const initialOpening = searchParams.get("openingId") || "";

  const [openings, setOpenings] = useState<OpeningRecord[]>([]);
  const [selectedOpeningId, setSelectedOpeningId] = useState("");
  const [teamSize, setTeamSize] = useState(3);
  const [result, setResult] = useState<TeamResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    clientRequest("/api/openings")
      .then((r) => r.json())
      .then((d) => {
        const list: OpeningRecord[] = (d.openings || []).filter(
          (o: OpeningRecord) =>
            o.status === "open" && o.approval_status === "approved",
        );
        setOpenings(list);
        const chosen = list.find((o) => o.id === initialOpening) ?? list[0];
        if (!chosen) {
          setError(d.error || "No active openings available.");
          return;
        }
        setTeamSize(chosen.team_size);
        setSelectedOpeningId(chosen.id);
      });
  }, [initialOpening]);

  const request = useRef(0);
  async function runFormation() {
    if (!selectedOpeningId) return;
    if (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > 20) {
      setError("Choose a team size between 1 and 20.");
      return;
    }
    const sequence = ++request.current;
    setLoading(true);
    setError("");
    setResult(null);
    const res = await clientRequest("/api/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        opening_id: selectedOpeningId,
        team_size: teamSize,
      }),
    });
    const data = await res.json();
    if (sequence !== request.current) return;
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Team formation failed.");
      return;
    }
    setResult(data);
  }

  useEffect(() => {
    if (selectedOpeningId) runFormation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOpeningId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
          <Users className="h-5 w-5 text-indigo-700" />
          Team builder
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose an opening and team size to find people with complementary skills.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="min-w-0 basis-full sm:flex-1 sm:min-w-[220px]">
          <label className="text-xs font-medium text-slate-700">
            Target Opening
          </label>
          <select
            value={selectedOpeningId}
            aria-label="Target opening"
            onChange={(e) => {
              setTeamSize(
                openings.find((o) => o.id === e.target.value)?.team_size ?? 3,
              );
              setSelectedOpeningId(e.target.value);
            }}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            {openings.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title} ({o.required_skills.length} skills)
              </option>
            ))}
          </select>
        </div>

        <div className="w-32">
          <label className="text-xs font-medium text-slate-700">
            Team Size
          </label>
          <input
            type="number"
            aria-label="Team size"
            disabled={loading}
            min={1}
            max={20}
            value={teamSize}
            onChange={(e) => {
              setResult(null);
              setTeamSize(Number(e.target.value));
            }}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>

        <button
          type="button"
          onClick={runFormation}
          disabled={loading || !selectedOpeningId}
          className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
        >
          {loading ? "Forming Team..." : "Suggest team"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-2xl font-bold tabular-nums text-emerald-700">
                {(result.skill_coverage * 100).toFixed(0)}%
              </div>
              <div className="text-xs text-slate-500">
                Required Skill Coverage
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-sm font-semibold text-slate-900">
                {result.uncovered_skills.length === 0
                  ? "All required skills covered!"
                  : `Missing: ${result.uncovered_skills.join(", ")}`}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Target skills: {result.required_skills.join(", ")}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="[overflow-wrap:anywhere] text-base font-semibold text-slate-900">
              {result.team.length ? "Suggested team" : "No available teammates found"}
            </h2>
            {result.team.map((member, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-700 text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <span className="[overflow-wrap:anywhere] text-base font-semibold text-slate-900">
                      {member.full_name}
                    </span>
                  </div>
                  <span className="whitespace-nowrap text-right text-xs font-medium tabular-nums text-slate-500">
                    <strong className="block text-lg text-indigo-700">
                    {(member.recommendation_score * 100).toFixed(1)}%</strong>
                    <span className="block">Overall match</span>
                    {member.availability_hours_per_week}h/wk
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {member.added_skills.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Added: {s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

        </div>
      )}
    </div>
  );
}

export default function TeamBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-500">
          Loading Team Builder...
        </div>
      }
    >
      <TeamBuilderInner />
    </Suspense>
  );
}
