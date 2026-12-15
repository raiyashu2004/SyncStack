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
    const params = new URLSearchParams();
    batch.forEach((id) => params.append("healthFor", id));
    async function load() {
      const entries: Record<string, Entry> = Object.fromEntries(
        batch.map((id) => [id, null]),
      );
      try {
        const res = await fetch("/api/projects?" + params, {
          signal: controller.signal,
        });
        if (res.ok) {
          const { projects } = (await res.json()) as { projects: Summary[] };
          for (const project of projects) entries[project.id] = project;
        }
      } catch {
        /* Keep listings usable when the health service is offline. */
      }
      if (!controller.signal.aborted)
        setScores((previous) => ({ ...previous, ...entries }));
    }
    void load();
    return () => controller.abort();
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
