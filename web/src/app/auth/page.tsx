"use client";
import { clientRequest } from "@/lib/client-request";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, UserPlus } from "lucide-react";

import type { UserProfile } from "@/lib/types";

export default function AuthPage() {
  const router = useRouter();
  const [supabaseReady, setSupabaseReady] = useState<boolean | null>(null);
  const [demoUsers, setDemoUsers] = useState<UserProfile[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    department: "Computer Science",
    graduation_year: 2027,
    role: "student",
    github_username: "",
    skillsText: "Python, TypeScript, React",
    availability_hours_per_week: 12,
    is_adult_confirmed: false,
    consent_given: false,
  });

  useEffect(() => {
    if (location.search.includes("oauth_failed"))
      setError("Sign in failed. Please retry or contact support.");
    clientRequest("/api/auth")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) {
          setError(d.error);
          return;
        }
        setSupabaseReady(Boolean(d.supabaseConfigured));
        setDemoUsers(d.demoUsers || []);
        setCurrentUser(d.currentUser || null);
      })
      .catch(() => setError("Sign in is temporarily unavailable."));
  }, []);

  async function handleOAuth(provider: "github" | "google") {
    setError("");
    const res = await clientRequest("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "oauth",
        provider,
        is_adult_confirmed: form.is_adult_confirmed,
        consent_given: form.consent_given,
      }),
    });
    const result = await res.json();
    if (result.url) window.location.assign(result.url);
    else setError(result.error || "Unable to sign in.");
  }

  async function loginDemo(userId: string) {
    const res = await clientRequest("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login_demo", userId }),
    });
    if (res.ok) {
      router.push("/profile");
      router.refresh();
    } else {
      setError((await res.json()).error || "Account switch failed.");
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const skills = form.skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await clientRequest("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "signup",
        ...form,
        skills,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Sign up failed.");
      return;
    }
    router.push("/profile");
    router.refresh();
  }

  if (supabaseReady === null)
    return <p role="status">{error || "Loading account…"}</p>;
  if (supabaseReady)
    return (
      <section className="mx-auto max-w-lg space-y-6">
        <h1>Your account</h1>
        {error && <p role="alert">{error}</p>}
        {currentUser ? (
          <>
            <p>Signed in as {currentUser.full_name}</p>
            <button
              className="bg-indigo-700 text-white rounded"
              onClick={async () => {
                const r = await clientRequest("/api/auth", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "logout" }),
                });
                if (r.ok) window.location.replace("/auth");
                else setError("Sign out failed. Try again.");
              }}
            >
              Sign out
            </button>
          </>
        ) : (
          <>
            <label className="block">
              <input
                type="checkbox"
                onChange={(e) =>
                  setForm({ ...form, is_adult_confirmed: e.target.checked })
                }
              />{" "}
              I confirm I am 18 or older.
            </label>
            <label className="block">
              <input
                type="checkbox"
                onChange={(e) =>
                  setForm({ ...form, consent_given: e.target.checked })
                }
              />{" "}
              I agree to profile matching and the use of my ratings for evaluation. When available, my name, skills and weekly hours may appear in team suggestions. Project owners can also see my department.
            </label>
            {(["github", "google"] as const).map((provider) => (
              <button
                key={provider}
                disabled={!form.is_adult_confirmed || !form.consent_given}
                className="block bg-indigo-700 text-white rounded disabled:opacity-50"
                onClick={() => handleOAuth(provider)}
              >
                Continue with {provider === "github" ? "GitHub" : "Google"}
              </button>
            ))}
          </>
        )}
      </section>
    );

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Your account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose a demo account or create a student profile.
        </p>
      </div>

      {currentUser && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Currently signed in as <strong>{currentUser.full_name}</strong> (
          {currentUser.email}, role:{" "}
          <span className="font-mono">{currentUser.role}</span>).
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Instant Demo Accounts
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Switch between Student, Project Owner, and Admin personas for
              walkthroughs and evaluation.
            </p>
            <div className="mt-3 space-y-2">
              {demoUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => loginDemo(u.id)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:border-indigo-300 hover:bg-indigo-50/40"
                >
                  <div>
                    <div className="font-medium text-slate-900">
                      {u.full_name}
                    </div>

                  </div>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {u.role}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSignup}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-indigo-700" />
            <h2 className="text-base font-semibold text-slate-900">
              New Student / Owner Sign-Up
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-slate-700">
                Full Name
              </label>
              <input
                required
                value={form.full_name}
                onChange={(e) =>
                  setForm({ ...form, full_name: e.target.value })
                }
                placeholder="e.g. Ananya Rao"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">
                University Email
              </label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="ananya@university.edu"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-slate-700">
                Department
              </label>
              <input
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="student">Student Collaborator</option>
                <option value="owner">Project / Research Owner</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700">
              Skills (comma-separated, aliases normalized automatically)
            </label>
            <input
              value={form.skillsText}
              onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
              placeholder="JS, Python, NLP, Postgres"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <div className="flex items-center gap-1.5 font-semibold text-slate-900">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-700" />
              Privacy &amp; Ethics Gate
            </div>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={form.is_adult_confirmed}
                onChange={(e) =>
                  setForm({ ...form, is_adult_confirmed: e.target.checked })
                }
                className="mt-0.5"
              />
              <span>
                I confirm that I am 18 years or older (adult
                student/researcher).
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={form.consent_given}
                onChange={(e) =>
                  setForm({ ...form, consent_given: e.target.checked })
                }
                className="mt-0.5"
              />
              <span>
                I consent to my profile skills and anonymized recommendation
                ratings being used for matching and platform evaluation.
              </span>
            </label>
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
          >
            Create Profile &amp; Sign In
          </button>
        </form>
      </div>
    </div>
  );
}
