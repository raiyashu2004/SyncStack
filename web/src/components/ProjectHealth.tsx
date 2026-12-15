"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Activity, ChevronDown, ArrowUpRight } from "lucide-react";
import type { HealthPrediction, ProjectRecord } from "@/lib/types";

type Summary = Pick<ProjectRecord, "id" | "age_days"> & {
  health: HealthPrediction;
};
type Entry = Summary | null | undefined;

// Request only missing scores, once per project even when several roles share it.
export function useProjectHealth(ids: string[]) {
  const [scores, setScores] = useState<Record<string, Entry>>({});
  const pending = JSON.stringify(
    [...new Set(ids)]
      .filter((id) => !Object.hasOwn(scores, id))
      .sort()
      .slice(0, 24),
  );
  useEffect(() => {
    const batch: string[] = JSON.parse(pending);
    if (!batch.length) return;
    const controller = new AbortController();
    let timer: number | undefined;
    const delays = [10000, 25000];
    async function load(ids: string[], attempt: number) {
      const params = new URLSearchParams();
      ids.forEach((id) => params.append("healthFor", id));
      const entries: Record<string, Entry> = Object.fromEntries(
        ids.map((id) => [id, null]),
      );
      let retry: string[] = [];
      try {
        const res = await fetch("/api/projects?" + params, {
          signal: controller.signal,
        });
        if (res.ok) {
          const { projects } = (await res.json()) as { projects: Summary[] };
          for (const project of projects) {
            entries[project.id] = project;
            if (project.health.retryable) retry.push(project.id);
          }
        } else if (res.status >= 500) retry = ids;
      } catch {
        retry = ids;
      }
      if (controller.signal.aborted) return;
      if (retry.length && attempt < delays.length) {
        for (const id of retry) delete entries[id];
        timer = window.setTimeout(() => void load(retry, attempt + 1), delays[attempt]);
      }
      Object.assign(completed, entries);
      if (timer === undefined || !retry.length || attempt >= delays.length)
        setScores((previous) => ({ ...previous, ...completed }));
    }
    const completed: Record<string, Entry> = {};
    void load(batch, 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [pending]);
  return scores;
}

function describe(project: Entry) {
  const prediction = project?.health;
  const score = prediction?.eligible ? prediction.health_score : null;
  if (typeof score === "number" && Number.isFinite(score)) {
    return {
      text: score + "%",
      label: prediction?.status_label,
      tone: score >= 70 ? "healthy" : score >= 45 ? "watch" : "risk",
      score,
    };
  }
  const text =
    project === undefined
      ? "Checking…"
      : project && project.age_days < 90
        ? project.age_days + "/90 days"
        : prediction?.message?.includes("incomplete")
          ? "Missing data"
          : "Unavailable";
  return { text, tone: "pending", score: null, label: null };
}
export function HealthBadge({ project }: { project: Entry }) {
  const { text, tone } = describe(project);
  return (
    <span className={"health-tag " + tone}>
      <Activity size={14} />
      Health {text}
    </span>
  );
}
export function RecoverHealth({ id }: { id: string }) {
  const scores = useProjectHealth([id]);
  return <HealthPanel project={scores[id]} />;
}

export function HealthPanel({ project }: { project: Entry }) {
  const { text, tone, score, label } = describe(project);
  return (
    <div className={"health-panel " + tone}>
      <div>
        <Activity size={15} />
        <b>Project health</b>
        <span>
          {label && label + " · "}
          {text}
        </span>
      </div>
      {score !== null ? (
        <>
          <div className="health-track">
            <i style={{ width: score + "%" }} />
          </div>
          <p>
            {project?.health.reasons
              .slice(0, 2)
              .map((r) => r.detail)
              .join(" · ")}
          </p>
        </>
      ) : (
        <p>
          {project === undefined
            ? "Checking repository activity…"
            : project && project.age_days < 90
              ? "Scoring starts after 90 days of repository history."
              : text === "Missing data"
                ? "First 90 days of repository activity incomplete."
                : "Score unavailable. Try again later."}
        </p>
      )}
    </div>
  );
}
export function HealthDetails({
  project,
  projectId,
}: {
  project: Entry;
  projectId: string;
}) {
  return (
    <details className="health-details">
      <summary>
        <HealthBadge project={project} />
        <ChevronDown size={14} />
      </summary>
      <HealthPanel project={project} />
      <Link href={"/projects/" + projectId + "#health"}>
        View project and health factors <ArrowUpRight size={14} />
      </Link>
    </details>
  );
}
