"use client";
import { clientRequest } from "@/lib/client-request";

import { useEffect, useState } from "react";
import { ClipboardCheck, Send } from "lucide-react";

const SUS_QUESTIONS = [
  "I think that I would like to use this system frequently.",
  "I found the system unnecessarily complex.",
  "I thought the system was easy to use.",
  "I think that I would need the support of a technical person to be able to use this system.",
  "I found the various functions in this system were well integrated.",
  "I thought there was too much inconsistency in this system.",
  "I would imagine that most people would learn to use this system very quickly.",
  "I found the system very cumbersome to use.",
  "I felt very confident using the system.",
  "I needed to learn a lot of things before I could get going with this system.",
];

interface SusRow {
  id: string;
  participant_code: string;
  sus_score: number;
  comments: string;
  created_at: string;
}

export default function SusPage() {
  const [answers, setAnswers] = useState<number[]>(Array(10).fill(4));
  const [participantCode, setParticipantCode] = useState("");
  const [comments, setComments] = useState("");
  const [summary, setSummary] = useState<{
    meanScore: number;
    count: number;
    responses: SusRow[];
  }>({
    meanScore: 0,
    count: 0,
    responses: [],
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  async function load() {
    const res = await clientRequest("/api/sus");
    const data = await res.json();
    if (res.ok) setSummary(data);
    else setNotice(data.error);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    setSaving(true);
    const res = await clientRequest("/api/sus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        participant_code: participantCode,
        answers,
        comments,
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setNotice(data.error || "Unable to save feedback.");
      return;
    }
    if (res.ok) {
      setNotice(`Saved SUS response (Score: ${data.entry.sus_score}/100).`);
      setParticipantCode("");
      setComments("");
      load();
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
          <ClipboardCheck className="h-5 w-5 text-indigo-700" />
          Share feedback
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Collect standardized 10-item usability scores (target: 20+ student
          testers) and qualitative feedback on blocking tasks.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-3xl font-bold tabular-nums text-indigo-700">
            {summary.meanScore} / 100
          </div>
          <div className="text-xs text-slate-500">
            Mean SUS Score (68+ = above average usability)
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-3xl font-bold tabular-nums text-slate-900">
            {summary.count}
          </div>
          <div className="text-xs text-slate-500">
            Recorded Participants (incl. sample pilot entries)
          </div>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-lg border px-4 py-3 text-sm">
          {notice}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-medium text-slate-700">
              Anonymized Participant Code
            </label>
            <input
              value={participantCode}
              onChange={(e) => setParticipantCode(e.target.value)}
              placeholder="e.g. P-06"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div className="space-y-3">
          {SUS_QUESTIONS.map((q, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3"
            >
              <span className="max-w-xl text-xs font-medium text-slate-800">
                {idx + 1}. {q}
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((val) => (
                  <button
                    key={val}
                    aria-pressed={answers[idx] === val}
                    aria-label={"Question " + (idx + 1) + ", rating " + val}
                    type="button"
                    onClick={() => {
                      const next = [...answers];
                      next[idx] = val;
                      setAnswers(next);
                    }}
                    className={`h-7 w-7 rounded text-xs font-semibold ${
                      answers[idx] === val
                        ? "bg-indigo-700 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div>
          <label className="text-xs font-medium text-slate-700">
            Comments / Task Blockers
          </label>
          <textarea
            rows={2}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Which task felt unclear or slow?"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
        >
          <Send className="h-4 w-4" />
          Submit SUS Response
        </button>
      </form>
    </div>
  );
}
