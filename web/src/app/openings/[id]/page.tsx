"use client";
import { matchLabels, skillSummary } from "@/lib/match-labels";
import { clientRequest } from "@/lib/client-request";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { ArrowLeft, Check, Flag, Send, Sparkles, Users, X } from "lucide-react";
import type {
  MethodName,
  OpeningRecord,
  RecommendationItem,
  UserProfile,
} from "@/lib/types";

interface ApplicantRow {
  id: string;
  applicant_id: string;
  applicant_name: string;
  applicant_skills: string[];
  cover_note: string;
  status: string;
}

type RecommendedStudentItem = RecommendationItem & { student?: UserProfile };

export default function OpeningDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [owned, setOwned] = useState(false);
  const [rankingState, setRankingState] = useState("");
  const [reviewer, setReviewer] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [opening, setOpening] = useState<OpeningRecord | null>(null);
  const [coverNote, setCoverNote] = useState("");
  const [reportReason, setReportReason] = useState("");
  const [showReport, setShowReport] = useState(false);
  const [withdrawId, setWithdrawId] = useState("");
  const [applicants, setApplicants] = useState<ApplicantRow[]>([]);
  const [recStudents, setRecStudents] = useState<RecommendedStudentItem[]>([]);
  const [method, setMethod] = useState<MethodName>("hybrid");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadAll() {
    const [openRes, appRes] = await Promise.all([
      clientRequest("/api/openings"),
      clientRequest("/api/applications?openingId=" + encodeURIComponent(id)),
    ]);
    const openData = await openRes.json();
    const appData = await appRes.json();
    if (!openRes.ok || !appRes.ok) {
      setError(openData.error || appData.error || "Unable to load opening.");
      setLoaded(true);
      return;
    }
    const found =
      (openData.openings || []).find((o: OpeningRecord) => o.id === id) || null;
    setOpening(found);
    setReviewer(openData.canReview?.includes(id) || false);
    setOwned(found?.owner_id === appData.viewerId);
    setAlreadyApplied(
      appData.applications.some(
        (a: ApplicantRow) => a.applicant_id === appData.viewerId,
      ),
    );
    setApplicants(appData.applications);
    setLoaded(true);
  }
  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => {
    if (!reviewer) return;
    let active = true;
    setRecStudents([]);
    setRankingState("Loading recommendations…");
    clientRequest(
      "/api/recommend?mode=students&openingId=" +
        encodeURIComponent(id) +
        "&method=" +
        method +
        "&topK=6",
    )
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setRecStudents(d.items || []);
        setRankingState(
          d.error ||
            (!d.items?.length
              ? "No matching students yet."
              : d.simplified
                ? "Showing basic matches while detailed matching is offline."
                : ""),
        );
      });
    return () => {
      active = false;
    };
  }, [id, method, reviewer]);
  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    setError("");
    setBusy(true);
    const res = await clientRequest("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ opening_id: id, cover_note: coverNote }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBusy(false);
      setError(data.error || "Could not submit application.");
      return;
    }
    setCoverNote("");
    setNotice("Application submitted!");
    await loadAll();
    setBusy(false);
    router.refresh();
  }

  async function updateAppStatus(
    appId: string,
    status: "accepted" | "rejected" | "withdrawn",
  ) {
    setBusy(true);
    setError("");
    setNotice("");
    const res = await clientRequest("/api/applications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: appId, status }),
    });
    if (!res.ok) {
      setBusy(false);
      setError((await res.json()).error || "Review failed.");
      return;
    }
    setWithdrawId("");
    setNotice("Application " + status + ".");
    await loadAll();
    setBusy(false);
    router.refresh();
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const res = await clientRequest("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target_type: "opening",
        target_id: id,
        reason: reportReason,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      setError((await res.json()).error || "Report failed.");
      return;
    }
    if (res.ok) {
      setShowReport(false);
      setReportReason("");
      setNotice("Report submitted for admin review.");
    }
  }

  if (!opening) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        {error || (loaded ? "Opening unavailable." : "Loading opening...")}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/openings"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Openings
        </Link>
        <button
          type="button"
          onClick={() => setShowReport(!showReport)}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600"
        >
          <Flag className="h-3.5 w-3.5" />
          {showReport ? "Cancel report" : "Report Opening"}
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showReport && (
        <form
          onSubmit={submitReport}
          className="space-y-3 rounded-xl border border-red-200 bg-white p-4"
        >
          <div className="text-sm font-semibold text-slate-900">
            Report Issue with This Opening
          </div>
          <input
            required
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Describe spam, policy concern, or missing consent/details..."
            className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
          >
            Submit Report
          </button>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-indigo-700">
            {opening.opening_type.replace("_", " ")}
            {opening.compensation && " · " + opening.compensation}
          </span>
          <Link
            href={`/projects/${opening.project_id}`}
            className="text-xs font-medium text-indigo-700 hover:underline"
          >
            Project: {opening.project_title} &rarr;
          </Link>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          {opening.title}
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Owner: {opening.owner_name} · Team size: {opening.team_size} · Minimum{" "}
          {opening.min_hours_per_week} hrs/wk
        </p>
        <p className="mt-4 text-sm leading-relaxed text-slate-700">
          {opening.description}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {opening.required_skills.map((s) => (
            <span
              key={s}
              className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
            >
              {s}
            </span>
          ))}
        </div>

        {opening.status === "open" &&
          opening.approval_status === "approved" && (
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
              <Link
                href={`/team-builder?openingId=${opening.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Users className="h-3.5 w-3.5" />
                Suggest Optimal Team ({opening.team_size} members)
              </Link>
            </div>
          )}
      </div>

      <div className="space-y-6">
        {!owned &&
          !alreadyApplied &&
          (opening.status === "open" &&
          opening.approval_status === "approved" ? (
            <form
              onSubmit={handleApply}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <h2 className="text-base font-semibold text-slate-900">
                Apply to This Opening
              </h2>
              <textarea
                required
                aria-label="Application note"
                maxLength={5000}
                rows={4}
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                placeholder="Share relevant GitHub repos, coursework, or weekly availability..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
              >
                <Send className="h-4 w-4" />
                Submit Application
              </button>
            </form>
          ) : (
            <p>Applications are not open.</p>
          ))}

        {(reviewer || alreadyApplied) && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              {reviewer
                ? "Applications (" + applicants.length + ")"
                : "Your application"}
            </h2>
            {applicants.length === 0 ? (
              <p className="text-xs text-slate-500">
                No applications received yet.
              </p>
            ) : (
              <div className="space-y-3">
                {applicants.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {a.applicant_name}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-medium uppercase text-slate-700">
                        {a.status}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">{a.cover_note}</p>
                    {!reviewer &&
                      a.status === "pending" &&
                      (withdrawId === a.id ? (
                        <div className="mt-3 rounded-lg bg-slate-50 p-3">
                          <p role="status">
                            Withdraw this application? You cannot apply to this
                            opening again.
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="rounded-lg border px-3 py-2"
                              disabled={busy}
                              onClick={() => setWithdrawId("")}
                            >
                              Keep application
                            </button>
                            <button
                              type="button"
                              className="rounded-lg bg-red-600 px-3 py-2 text-white"
                              disabled={busy}
                              onClick={() => updateAppStatus(a.id, "withdrawn")}
                            >
                              Confirm withdrawal
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="mt-3 font-semibold underline"
                          disabled={busy}
                          onClick={() => setWithdrawId(a.id)}
                        >
                          Withdraw application
                        </button>
                      ))}
                    {reviewer && a.status === "pending" && (
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => updateAppStatus(a.id, "accepted")}
                          className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white"
                        >
                          <Check className="h-3 w-3" /> Accept
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => updateAppStatus(a.id, "rejected")}
                          className="inline-flex items-center gap-1 rounded bg-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          <X className="h-3 w-3" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {reviewer && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-700" />
              <h2 className="text-base font-semibold text-slate-900">
                Recommended Students for Project Owners
              </h2>
            </div>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as MethodName)}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium"
            >
              <option value="hybrid">{matchLabels.hybrid}</option>
              <option value="embeddings">{matchLabels.embeddings}</option>
              <option value="tfidf">{matchLabels.tfidf}</option>
              <option value="tag_overlap">{matchLabels.tag_overlap}</option>
            </select>
          </div>

          {rankingState && <p role="status">{rankingState}</p>}
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {recStudents.map((item) => (
              <div
                key={item.target_id}
                className="rounded-lg border border-slate-200 p-4"
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="[overflow-wrap:anywhere] font-semibold text-slate-900">
                    {item.student?.full_name || item.target_id}
                  </div>
                  <span className="whitespace-nowrap rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-indigo-700">
                    {(item.score * 100).toFixed(0)}% match
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {item.student?.department} ·{" "}
                  {item.student?.availability_hours_per_week} hrs/wk
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  {skillSummary(item)}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {item.matched_skills.map((s) => (
                    <span
                      key={s}
                      className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800"
                    >
                      {s}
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
