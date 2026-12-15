import { RecoverHealth } from "@/components/ProjectHealth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity, ArrowLeft, Clock, ExternalLink } from "lucide-react";
import { getActiveUser, getAllData } from "@/lib/repo";
import { predictProjectHealth } from "@/lib/ml-client";
import { CanonicalSkillBadge } from "@/components/SkillBadge";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const store = await getAllData();
  const project = store.projects.find((p) => p.id === id);
  if (!project) notFound();
  const viewer = await getActiveUser(false);
  const manager = viewer.role === "admin" || project.owner_id === viewer.id;
  if (!manager && project.approval_status !== "approved") notFound();

  const health = await predictProjectHealth({
    project_id: project.id,
    age_days: project.age_days,
    push_events_90d: project.push_events_90d,
    active_contributors_90d: project.active_contributors_90d,
    longest_gap_days_90d: project.longest_gap_days_90d,
    avg_issue_response_hours_90d: project.avg_issue_response_hours_90d,
  });

  const linkedOpenings = store.openings.filter(
    (o) =>
      o.project_id === project.id &&
      (manager || o.approval_status === "approved"),
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/projects"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Projects
      </Link>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-indigo-700">
            {project.category.replace("_", " ")}
            {project.compensation && " · " + project.compensation}
          </span>
          {project.repo_url && (
            <a
              href={project.repo_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-700"
            >
              Repository
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          {project.title}
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Owner:{" "}
          <span className="font-medium text-slate-700">
            {project.owner_name}
          </span>{" "}
          · Project Age: {project.age_days} days
        </p>
        <p className="mt-4 text-sm leading-relaxed text-slate-700">
          {project.description}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {project.skills.map((s) => (
            <CanonicalSkillBadge key={s} skillId={s} />
          ))}
        </div>
      </div>

      <div id="health" className="scroll-mt-28 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-indigo-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Project Health Score (First-90-Day Survival Model)
          </h2>
        </div>

        {health.retryable ? <RecoverHealth id={project.id} /> : !health.eligible ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            <Clock className="h-4 w-4 shrink-0 text-slate-500" />
            <span>{health.message}</span>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <div className="text-3xl font-bold tabular-nums text-slate-900">
                  {health.health_score}%
                </div>
                <div className="text-xs text-slate-500">
                  Estimated Survival Score ({health.status_label})
                </div>
              </div>
              <div>
                <div className="text-lg font-semibold tabular-nums text-slate-700">
                  {((health.abandonment_risk ?? 0) * 100).toFixed(1)}%
                </div>
                <div className="text-xs text-slate-500">
                  6-Month Abandonment Risk
                </div>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {health.reasons.map((r) => (
                <div
                  key={r.feature}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-slate-800">
                    <span>{r.detail}</span>
                    <span
                      className={
                        r.impact === "Supports survival"
                          ? "text-emerald-700"
                          : r.impact === "Increases risk"
                            ? "text-red-700"
                            : "text-slate-500"
                      }
                    >
                      {r.impact}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Openings in This Project ({linkedOpenings.length})
        </h2>
        {linkedOpenings.map((o) => (
          <Link
            key={o.id}
            href={`/openings/${o.id}`}
            className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-indigo-300"
          >
            <div className="flex items-center justify-between">
              <div className="font-semibold text-slate-900">{o.title}</div>
              {o.compensation && (
                <p className="text-sm text-emerald-800">{o.compensation}</p>
              )}
              <span className="text-xs font-medium text-indigo-700">
                View Opening &rarr;
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">{o.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
