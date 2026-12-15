"use client";
import { clientRequest } from "@/lib/client-request";

import { HealthBadge, useProjectHealth } from "@/components/ProjectHealth";
import { PayField } from "@/components/PayField";
import { getSkillDisplayName } from "@/lib/taxonomy";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Clock, Plus, Search, Users } from "lucide-react";
import type { OpeningRecord, ProjectRecord } from "@/lib/types";

export default function OpeningsPage() {
  const [openings, setOpenings] = useState<OpeningRecord[]>([]);
  const health = useProjectHealth(openings.map((o) => o.project_id));
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [type, setType] = useState("all");
  const [skill, setSkill] = useState("");
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    project_id: "",
    title: "",
    description: "",
    opening_type: "project",
    compensation: "",
    requiredSkillsText: "Python, NLP, PyTorch",
    team_size: 3,
    min_hours_per_week: 8,
  });

  const request = useRef(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  async function load() {
    const id = ++request.current;
    setLoading(true);
    setFailed(false);
    try {
      const params = new URLSearchParams();
      if (type !== "all") params.set("type", type);
      if (skill.trim()) params.set("skill", skill.trim());
      if (q.trim()) params.set("q", q.trim());
      const res = await clientRequest(`/api/openings?${params.toString()}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (id === request.current) setOpenings(data.openings || []);
    } catch {
      if (id === request.current) setFailed(true);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  useEffect(() => {
    clientRequest("/api/projects?mine=true")
      .then((r) => r.json())
      .then((d) => {
        d.projects = (d.projects || []).filter(
          (p: ProjectRecord) => p.approval_status === "approved",
        );
        setProjects(d.projects);
        if (d.projects?.[0]) {
          setForm((prev) => ({
            ...prev,
            project_id: d.projects[0].id,
            opening_type: d.projects[0].category,
            compensation: d.projects[0].compensation ?? "",
          }));
        }
      });
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    const required_skills = form.requiredSkillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setCreating(true);
    const res = await clientRequest("/api/openings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, required_skills }),
    });
    setCreating(false);
    if (res.ok) {
      setShowCreate(false);
      setNotice(
        "Opening created! Pending admin approval (visible immediately to you).",
      );
      load();
    } else {
      setNotice((await res.json()).error || "Unable to post opening.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Openings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search and filter student project roles, research paper
            co-authorships, and paid projects.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
        >
          <Plus className="h-4 w-4" />
          {showCreate ? "Cancel" : "Post Opening"}
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Post a Collaboration Opening
          </h2>
          {!projects.length && (
            <p>
              You need an approved project first.{" "}
              <Link className="underline" href="/projects?create=1">
                Create a project
              </Link>
            </p>
          )}
          {!!projects.length && (
            <>
              {" "}
              <div className="grid gap-4 sm:grid-cols-2">
                <select
                  value={form.project_id}
                  onChange={(e) => {
                    const project = projects.find(
                      (p) => p.id === e.target.value,
                    );
                    if (project)
                      setForm({
                        ...form,
                        project_id: project.id,
                        opening_type: project.category,
                        compensation: project.compensation ?? "",
                      });
                  }}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <select
                  disabled={projects.some(
                    (p) =>
                      p.id === form.project_id && p.category === "paid_project",
                  )}
                  value={form.opening_type}
                  onChange={(e) =>
                    setForm({ ...form, opening_type: e.target.value })
                  }
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="project">Project Role</option>
                  <option value="research_paper">
                    Research Paper Co-Author
                  </option>
                  <option value="paid_project">Paid project</option>
                </select>
              </div>
              <input
                required
                placeholder="Role Title (e.g. NLP Co-Author — Text Classification Study)"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {form.opening_type === "paid_project" && (
                <PayField
                  value={form.compensation}
                  onChange={(compensation) =>
                    setForm({ ...form, compensation })
                  }
                />
              )}
              <textarea
                required
                rows={3}
                placeholder="Describe responsibilities, deliverables, and expected background..."
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid gap-4 sm:grid-cols-3">
                <input
                  placeholder="Required skills (comma-separated)"
                  value={form.requiredSkillsText}
                  onChange={(e) =>
                    setForm({ ...form, requiredSkillsText: e.target.value })
                  }
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm sm:col-span-1"
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={form.team_size}
                  onChange={(e) =>
                    setForm({ ...form, team_size: Number(e.target.value) })
                  }
                  placeholder="Team size"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={2}
                  max={40}
                  value={form.min_hours_per_week}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      min_hours_per_week: Number(e.target.value),
                    })
                  }
                  placeholder="Min hrs/week"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
              >
                Submit Opening
              </button>
            </>
          )}
        </form>
      )}

      <div className="opening-filters gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            id="search"
            aria-label="Search openings"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search openings, keywords, or topics..."
            className="w-full rounded-md border border-slate-300 py-1.5 pl-9 pr-3 text-sm"
          />
        </div>
        <input
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load()}
          aria-label="Filter by skill"
          placeholder="Filter by skill"
          className="w-48 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        />
        <select
          aria-label="Opening type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="all">All Types</option>
          <option value="project">Project</option>
          <option value="research_paper">Research Paper</option>
          <option value="paid_project">Paid project</option>
        </select>
        <button
          type="button"
          onClick={load}
          className="rounded-md bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          Search
        </button>
      </div>

      <div className="directory">
        {loading ? (
          <p role="status">Loading openings…</p>
        ) : failed ? (
          <p role="alert">
            Couldn’t load openings.{" "}
            <button className="underline" onClick={load}>
              Try again
            </button>
          </p>
        ) : (
          !openings.length && <p role="status">No openings to display.</p>
        )}
        {!loading &&
          !failed &&
          openings.map((o) => (
            <Link
              key={o.id}
              href={`/openings/${o.id}`}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`uppercase ${o.opening_type}`}>
                    {o.opening_type.replace("_", " ")}
                    {o.compensation && " · " + o.compensation}
                  </span>
                  <span className="text-xs text-slate-500">
                    by {o.owner_name}
                  </span>
                </div>
                <h2 className="mt-2.5 text-base font-semibold text-slate-900">
                  {o.title}
                </h2>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {o.project_title}
                </p>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {o.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-1">
                  {o.required_skills.map((s) => (
                    <span
                      key={s}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                    >
                      {getSkillDisplayName(s)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Users className="h-3.5 w-3.5" />
                  Team of {o.team_size}
                </span>
                <HealthBadge project={health[o.project_id]} />
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  {o.min_hours_per_week} hrs/wk min
                </span>
              </div>
            </Link>
          ))}
      </div>
    </div>
  );
}
