"use client";
import { clientRequest } from "@/lib/client-request";

import { useEffect, useState } from "react";
import { Check, Github, Loader2, Plus, Save, X } from "lucide-react";
import { normalizeSkill } from "@/lib/taxonomy";
import type { SkillDefinition, UserProfile } from "@/lib/types";

export default function ProfilePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [taxonomy, setTaxonomy] = useState<SkillDefinition[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [githubInput, setGithubInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (new URLSearchParams(location.search).get("skills") === "pending")
      setError(
        "Your account was created, but skills could not be imported. Add them below and save.",
      );
    clientRequest("/api/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) {
          setError(d.error);
          return;
        }
        setUser(d.user);
        setTaxonomy(d.taxonomy || []);
        setGithubInput(d.user?.github_username || "");
      });
  }, []);

  function skillName(idOrRaw: string): string {
    const found = taxonomy.find((t) => t.id === idOrRaw);
    return found ? found.name : idOrRaw;
  }

  function addSkill(raw: string) {
    if (!user || !raw.trim()) return;
    const id = normalizeSkill(raw);
    if (!taxonomy.some((t) => t.id === id)) {
      setError("Choose a skill from the suggestions.");
      return;
    }
    if (user.skills.includes(id)) {
      setError("That skill is already on your profile.");
      return;
    }
    setError("");
    const next = [...user.skills, id];
    setUser({ ...user, skills: next });
    setSkillInput("");
  }

  function removeSkill(target: string) {
    if (!user) return;
    setUser({ ...user, skills: user.skills.filter((s) => s !== target) });
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setMessage("");
    setError("");
    const res = await clientRequest("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(user),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "Failed to save profile.");
      return;
    }
    setUser(data.user);
    setMessage(
      "Profile saved and skills normalized against canonical taxonomy.",
    );
  }

  async function importGitHub() {
    if (!githubInput.trim()) return;
    setImporting(true);
    setMessage("");
    setError("");
    const res = await clientRequest("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ github_username: githubInput.trim() }),
    });
    const data = await res.json();
    setImporting(false);
    if (!res.ok) {
      setError(data.error || "GitHub import failed.");
      return;
    }
    setUser(data.user);
    setMessage(
      `Imported ${data.importedReposCount} public repo(s) from @${githubInput.trim()} and detected ${data.detectedSkills.length} canonical skill(s).`,
    );
  }

  if (!user) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        {error || "Loading profile..."}
      </div>
    );
  }

  const suggestions = taxonomy
    .filter(
      (t) =>
        skillInput.trim() &&
        !user.skills.includes(t.id) &&
        (t.name.toLowerCase().includes(skillInput.toLowerCase()) ||
          t.aliases.some((a) =>
            a.toLowerCase().includes(skillInput.toLowerCase()),
          )),
    )
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          My profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Add your skills and import languages from your public GitHub
          repositories.
        </p>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <Check className="h-4 w-4" />
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Github className="h-4 w-4" />
              Import Public GitHub Repositories
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Fetches public repositories, languages, and topics directly from
              the GitHub REST API.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              value={githubInput}
              onChange={(e) => setGithubInput(e.target.value)}
              placeholder="GitHub username (e.g. torvalds)"
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={importGitHub}
              disabled={importing || !githubInput.trim() || saving}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Github className="h-3.5 w-3.5" />
              )}
              Import Repos
            </button>
          </div>
        </div>

        {user.github_repo_summaries.length > 0 && (
          <div className="mt-4 space-y-1.5 rounded-lg bg-slate-50 p-3">
            <div className="text-xs font-semibold text-slate-700">
              Imported Repositories (
              {user.github_languages.join(", ") || "Multi-language"})
            </div>
            <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">
              {user.github_repo_summaries.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <form
        onSubmit={saveProfile}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-medium text-slate-700">
              Full Name
            </label>
            <input
              value={user.full_name}
              onChange={(e) => setUser({ ...user, full_name: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700">
              Department
            </label>
            <input
              value={user.department}
              onChange={(e) => setUser({ ...user, department: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-slate-700">
            Bio &amp; Research/Project Interests
          </label>
          <textarea
            rows={3}
            value={user.bio}
            onChange={(e) => setUser({ ...user, bio: e.target.value })}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="text-xs font-medium text-slate-700">
              Availability (hours/week)
            </label>
            <input
              type="number"
              min={0}
              max={80}
              value={user.availability_hours_per_week}
              onChange={(e) =>
                setUser({
                  ...user,
                  availability_hours_per_week: Number(e.target.value),
                })
              }
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700">
              Past Activity Score (0–1)
            </label>
            <input
              disabled
              value={user.past_activity_score}
              className="mt-1 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm tabular-nums text-slate-500"
            />
          </div>
          <div className="flex items-end pb-1.5">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={user.is_available}
                onChange={(e) =>
                  setUser({ ...user, is_available: e.target.checked })
                }
              />
              Show me in team suggestions and owner searches
            </label>
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-slate-700">
            Standardized Skills
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {user.skills.map((sid) => (
              <span
                key={sid}
                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800"
              >
                {skillName(sid)}
                <button
                  type="button"
                  onClick={() => removeSkill(sid)}
                  aria-label={`Remove ${sid}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <input
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill(skillInput);
                }
              }}
              placeholder="Add skill or alias (e.g. JS, Postgres, text classification)"
              className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              disabled={!skillInput.trim()}
              onClick={() => addSkill(skillInput)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>

          {suggestions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => addSkill(s.id)}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700 hover:border-indigo-300"
                >
                  + {s.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={saving || importing}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </form>
    </div>
  );
}
