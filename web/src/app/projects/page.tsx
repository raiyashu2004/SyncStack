"use client";
import { clientRequest } from "@/lib/client-request";

import { useSearchParams } from "next/navigation";
import { PayField } from "@/components/PayField";
import { getSkillDisplayName } from "@/lib/taxonomy";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { HealthPanel, useProjectHealth } from "@/components/ProjectHealth";
import { ArrowUpRight, Users, Plus } from "lucide-react";
import type { ProjectRecord } from "@/lib/types";

type EnrichedProject = ProjectRecord & {
  openCount: number;
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<EnrichedProject[]>([]);
  const health = useProjectHealth(projects.map((p) => p.id));
  const [category, setCategory] = useState("all");
  const params = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(params.get("create") === "1");
  useEffect(() => {
    if (params.get("create") === "1") setShowCreate(true);
  }, [params]);
  useEffect(() => {
    if (showCreate) document.getElementById("project-title")?.focus();
  }, [showCreate]);
  const [form, setForm] = useState({
    title: "",
    summary: "",
    description: "",
    category: "project",
    compensation: "",
    repo_url: "",
    skillsText: "Python, Next.js, PostgreSQL",
  });
  const [notice, setNotice] = useState("");

  const request = useRef(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  async function load(cat: string) {
    const current = ++request.current;
    setLoading(true);
    setFailed(false);
    try {
      const res = await clientRequest(`/api/projects?directory=1&category=${cat}`);
      const data = await res.json();
      if (!res.ok) throw new Error();
      if (current === request.current) setProjects(data.projects || []);
    } catch {
      if (current === request.current) setFailed(true);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }

  useEffect(() => {
    load(category);
  }, [category]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    const skills = form.skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setCreating(true);
    const res = await clientRequest("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, skills }),
    });
    setCreating(false);
    if (res.ok) {
      if (params.get("create")) window.history.replaceState(null, "", "/projects");
      setShowCreate(false);
      setForm({
        title: "",
        summary: "",
        description: "",
        category: "project",
        compensation: "",
        repo_url: "",
        skillsText: "",
      });
      setNotice(
        "Project submitted! Pending admin approval (visible immediately to you as owner).",
      );
      load(category);
    } else {
      setNotice((await res.json()).error || "Unable to submit project.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Meet the teams behind student projects and research.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showCreate && params.get("create"))
              window.history.replaceState(null, "", "/projects");
            setShowCreate(!showCreate);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
        >
          <Plus className="h-4 w-4" />
          {showCreate ? "Cancel" : "New project"}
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
            Publish a Project or Research Initiative
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              id="project-title"
              aria-label="Project title"
              placeholder="Project Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="project">Engineering Project</option>
              <option value="research_paper">Research Paper</option>
              <option value="paid_project">Paid project</option>
            </select>
          </div>
          <input
            placeholder="GitHub Repo URL (optional)"
            value={form.repo_url}
            onChange={(e) => setForm({ ...form, repo_url: e.target.value })}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          {form.category === "paid_project" && (
            <PayField
              value={form.compensation}
              onChange={(compensation) => setForm({ ...form, compensation })}
            />
          )}
          <textarea
            required
            rows={3}
            placeholder="Describe goals, methodology, and deliverables..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Skills (comma-separated, e.g. Python, NLP, React)"
            value={form.skillsText}
            onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={creating}
            className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
          >
            Submit for Approval
          </button>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { key: "all", label: "All Categories" },
          { key: "project", label: "Projects" },
          { key: "research_paper", label: "Research Papers" },
          { key: "paid_project", label: "Paid projects" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={category === tab.key}
            onClick={() => setCategory(tab.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              category === tab.key
                ? "bg-indigo-700 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p role="status">Loading projects…</p>
      ) : failed ? (
        <p role="alert">
          Couldn’t load projects.{" "}
          <button className="accent" onClick={() => load(category)}>
            Try again
          </button>
        </p>
      ) : !projects.length ? (
        <p role="status">No projects in this category yet.</p>
      ) : (
        <div className="directory projects">
          {projects.map((p) => (
            <Link
              key={p.id}
              href={"/projects/" + p.id}
              className="project-tile sheet"
            >
              <div className="spread">
                <span className={"uppercase " + p.category}>
                  {p.category.replace("_", " ")}
                </span>
                {p.approval_status !== "approved" ? (
                  <span className="tag gap-skill">{p.approval_status}</span>
                ) : (
                  <span className="project-count">
                    <Users size={14} />
                    {p.openCount} {p.openCount === 1 ? "opening" : "openings"}
                  </span>
                )}
              </div>
              <div>
                <h2>{p.title}</h2>
                <div className="project-lead">
                  <span className="face">
                    {p.owner_name
                      .split(" ")
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join("")}
                  </span>
                  {p.owner_name}
                  {p.compensation && <b>{p.compensation}</b>}
                </div>
              </div>
              <p className="line-clamp-3">{p.summary}</p>
              <div className="chips">
                {p.skills.slice(0, 4).map((s) => (
                  <span key={s} className="tag">
                    {getSkillDisplayName(s)}
                  </span>
                ))}
                {p.skills.length > 4 && (
                  <span className="tag">+{p.skills.length - 4}</span>
                )}
              </div>
              <HealthPanel project={health[p.id]} />
              <footer className="spread divider">
                <span>{p.age_days} days old</span>
                <b>
                  View project <ArrowUpRight size={16} />
                </b>
              </footer>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
