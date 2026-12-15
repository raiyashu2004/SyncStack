"use client";
import { clientRequest } from "@/lib/client-request";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";

import type { UserProfile } from "@/lib/types";

function GitHubIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
      <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.52.1.72-.22.72-.5v-1.78c-2.92.63-3.54-1.41-3.54-1.41-.48-1.21-1.17-1.53-1.17-1.53-.95-.65.07-.64.07-.64 1.05.08 1.61 1.08 1.61 1.08.94 1.6 2.46 1.14 3.06.87.09-.68.37-1.14.67-1.4-2.33-.27-4.78-1.17-4.78-5.19 0-1.15.41-2.08 1.08-2.82-.11-.27-.47-1.33.1-2.78 0 0 .88-.28 2.89 1.08a10 10 0 0 1 5.26 0c2.01-1.36 2.89-1.08 2.89-1.08.57 1.45.21 2.51.1 2.78.67.74 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.72.97.72 1.96v2.9c0 .28.19.61.73.5A10.51 10.51 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52Z"
      />
    </svg>
  );
}

function getInitials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0])
      .join("")
      .toUpperCase() || "SS"
  );
}

export default function AuthPage() {
  const router = useRouter();
  const [supabaseReady, setSupabaseReady] = useState<boolean | null>(null);
  const [demoUsers, setDemoUsers] = useState<UserProfile[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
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
    if (location.search.includes("oauth_failed")) {
      setError("Sign in failed. Please retry or use email sign in.");
    }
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

  const consentAccepted = form.is_adult_confirmed && form.consent_given;

  async function handleOAuth(provider: "github" | "google") {
    setError("");
    setNotice("");
    if (!consentAccepted) {
      setError("Please confirm the two privacy and age checkboxes below first.");
      return;
    }
    setBusy(true);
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
    setBusy(false);
    if (result.url) window.location.assign(result.url);
    else setError(result.error || "Unable to start OAuth sign in.");
  }

  async function handleEmailSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    const res = await clientRequest("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "login_email",
        email: loginForm.email,
        password: loginForm.password,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Invalid email or password.");
      return;
    }
    window.location.assign("/");
  }

  async function handleEmailSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!consentAccepted) {
      setError("Please confirm you are 18+ and accept matching consent.");
      return;
    }
    const skills = form.skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setBusy(true);
    const res = await clientRequest("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "signup_email",
        email: form.email,
        password: form.password,
        full_name: form.full_name,
        department: form.department,
        role: form.role,
        availability_hours_per_week: form.availability_hours_per_week,
        skills,
        is_adult_confirmed: form.is_adult_confirmed,
        consent_given: form.consent_given,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Could not create account.");
      return;
    }
    if (data.needsConfirmation) {
      setNotice(
        `Check ${form.email} for your verification link to finish signing in.`,
      );
      setMode("signin");
      setLoginForm({ email: form.email, password: "" });
      return;
    }
    window.location.assign("/profile");
  }

  async function loginDemo(userId: string) {
    setError("");
    setBusy(true);
    const res = await clientRequest("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login_demo", userId }),
    });
    setBusy(false);
    if (res.ok) {
      router.push("/profile");
      router.refresh();
    } else {
      setError((await res.json()).error || "Account switch failed.");
    }
  }

  async function handleDemoSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const skills = form.skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setBusy(true);
    const res = await clientRequest("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "signup",
        full_name: form.full_name,
        email: form.email,
        department: form.department,
        role: form.role,
        skills,
        availability_hours_per_week: form.availability_hours_per_week,
        is_adult_confirmed: form.is_adult_confirmed,
        consent_given: form.consent_given,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Sign up failed.");
      return;
    }
    router.push("/profile");
    router.refresh();
  }

  async function handleLogout() {
    setError("");
    setBusy(true);
    const r = await clientRequest("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setBusy(false);
    if (r.ok) window.location.replace("/auth");
    else setError("Sign out failed. Try again.");
  }

  const consentPanel = (
    <div className="why space-y-2.5 text-xs text-slate-700">
      <div className="flex items-center gap-1.5 font-semibold text-slate-900">
        <ShieldCheck className="h-4 w-4 text-indigo-700" />
        Privacy &amp; Research Consent
      </div>
      <label className="flex cursor-pointer items-start gap-2.5">
        <input
          type="checkbox"
          checked={form.is_adult_confirmed}
          onChange={(e) =>
            setForm({ ...form, is_adult_confirmed: e.target.checked })
          }
          className="mt-0.5 h-4 w-4 rounded border-slate-300"
        />
        <span>
          I confirm that I am 18 years or older (student or researcher).
        </span>
      </label>
      <label className="flex cursor-pointer items-start gap-2.5">
        <input
          type="checkbox"
          checked={form.consent_given}
          onChange={(e) =>
            setForm({ ...form, consent_given: e.target.checked })
          }
          className="mt-0.5 h-4 w-4 rounded border-slate-300"
        />
        <span>
          I agree to skill-based project matching and anonymized recommendation
          evaluation. When available, my name, skills, department, and weekly
          hours may appear in team suggestions.
        </span>
      </label>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl py-4">
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left editorial showcase matching SyncStack design language */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#111c2d] text-slate-100 shadow-xs">
            <div className="space-y-4 p-6">
              <span className="inline-flex items-center gap-1.5 rounded bg-[#1d2b44] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#c3c0ff]">
                <Sparkles className="h-3.5 w-3.5" />
                Skill-Aware Collaboration
              </span>
              <h1 className="text-2xl font-bold leading-tight tracking-tight text-white">
                Find the right project, research paper, or build team.
              </h1>
              <p className="text-sm leading-relaxed text-slate-300">
                SyncStack pairs canonical skill normalization with semantic
                embeddings so students and research leads match transparently by
                skills, availability, and project activity.
              </p>

              {/* Mini sample match card matching SyncStack .listing + .tag aesthetics */}
              <div className="rounded-xl border border-slate-700/80 bg-[#18263d] p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">
                    Graph Neural Nets for Code Review
                  </span>
                  <span className="rounded bg-[#d3f9e4] px-2 py-0.5 font-semibold text-[#005137]">
                    92% Match
                  </span>
                </div>
                <p className="mt-1.5 text-slate-300">
                  Matches PyTorch, Graph ML, and 12 hrs/wk availability.
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {["PyTorch", "Graph ML", "TypeScript", "Healthy · 86"].map(
                    (chip) => (
                      <span
                        key={chip}
                        className="rounded bg-[#223250] px-2 py-0.5 font-medium text-[#dce2ff]"
                      >
                        {chip}
                      </span>
                    ),
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-slate-700/70 border-t border-slate-700/70 bg-[#0d1624] px-4 py-3 text-center text-xs">
              <div>
                <div className="font-bold text-white">48</div>
                <div className="text-slate-400">Canonical skills</div>
              </div>
              <div>
                <div className="font-bold text-white">4</div>
                <div className="text-slate-400">Ranking methods</div>
              </div>
              <div>
                <div className="font-bold text-white">MiniLM</div>
                <div className="text-slate-400">384-d semantic</div>
              </div>
            </div>
          </div>
        </aside>

        {/* Right authentication card */}
        <section className="lg:col-span-7">
          {supabaseReady === null ? (
            <div
              role="status"
              className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs"
            >
              <div className="h-6 w-40 animate-pulse rounded bg-slate-100" />
              <div className="mt-4 h-4 w-72 animate-pulse rounded bg-slate-100" />
              <div className="mt-6 h-32 animate-pulse rounded-lg bg-slate-100" />
            </div>
          ) : currentUser ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="banner flex items-center justify-between">
                <span>SIGNED IN</span>
                <span className="uppercase">{currentUser.role}</span>
              </div>
              <div className="space-y-5 p-6">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="face h-14 w-14 text-lg">
                    {getInitials(currentUser.full_name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl font-bold text-slate-900">
                      {currentUser.full_name}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {currentUser.email || "Verified SyncStack Member"}
                    </p>
                  </div>
                  <span className="tag uppercase">{currentUser.role}</span>
                </div>

                {currentUser.skills?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {currentUser.skills.slice(0, 6).map((skill) => (
                      <span key={skill} className="tag">
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
                  <Link
                    href="/"
                    className="primary inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95"
                  >
                    Browse Openings
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/profile"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Edit Profile
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleLogout}
                    className="ml-auto inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    {mode === "signin"
                      ? "Sign in to SyncStack"
                      : "Create your builder profile"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {supabaseReady
                      ? mode === "signin"
                        ? "Access your matches, team builder, and project workspace."
                        : "Set up your skills and availability to discover matched teams."
                      : "Choose a demo persona or register a local evaluation profile."}
                  </p>
                </div>

                {/* Editorial tab pills matching Feed .tabs */}
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="tabs inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signin"}
                    onClick={() => {
                      setMode("signin");
                      setError("");
                      setNotice("");
                    }}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
                      mode === "signin"
                        ? "bg-[#111c2d] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signup"}
                    onClick={() => {
                      setMode("signup");
                      setError("");
                      setNotice("");
                    }}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
                      mode === "signup"
                        ? "bg-[#111c2d] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Create account
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              {supabaseReady ? (
                <div className="mt-6 space-y-6">
                  {mode === "signin" ? (
                    <form onSubmit={handleEmailSignIn} className="space-y-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-700">
                          Email address
                        </label>
                        <div className="relative mt-1">
                          <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                          <input
                            required
                            type="email"
                            autoComplete="email"
                            value={loginForm.email}
                            onChange={(e) =>
                              setLoginForm({
                                ...loginForm,
                                email: e.target.value,
                              })
                            }
                            placeholder="you@university.edu"
                            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700">
                          Password
                        </label>
                        <div className="relative mt-1">
                          <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                          <input
                            required
                            type="password"
                            minLength={8}
                            autoComplete="current-password"
                            value={loginForm.password}
                            onChange={(e) =>
                              setLoginForm({
                                ...loginForm,
                                password: e.target.value,
                              })
                            }
                            placeholder="At least 8 characters"
                            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
                      >
                        {busy ? "Signing in…" : "Sign in"}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleEmailSignUp} className="space-y-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="text-xs font-semibold text-slate-700">
                            Full Name
                          </label>
                          <input
                            required
                            value={form.full_name}
                            onChange={(e) =>
                              setForm({ ...form, full_name: e.target.value })
                            }
                            placeholder="e.g. Ananya Rao"
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-700">
                            Email address
                          </label>
                          <input
                            required
                            type="email"
                            autoComplete="email"
                            value={form.email}
                            onChange={(e) =>
                              setForm({ ...form, email: e.target.value })
                            }
                            placeholder="ananya@university.edu"
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="text-xs font-semibold text-slate-700">
                            Password
                          </label>
                          <input
                            required
                            type="password"
                            minLength={8}
                            autoComplete="new-password"
                            value={form.password}
                            onChange={(e) =>
                              setForm({ ...form, password: e.target.value })
                            }
                            placeholder="Min. 8 characters"
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-700">
                            Role
                          </label>
                          <select
                            value={form.role}
                            onChange={(e) =>
                              setForm({ ...form, role: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          >
                            <option value="student">
                              Student Collaborator
                            </option>
                            <option value="owner">
                              Project / Research Owner
                            </option>
                          </select>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="text-xs font-semibold text-slate-700">
                            Department
                          </label>
                          <input
                            value={form.department}
                            onChange={(e) =>
                              setForm({ ...form, department: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-700">
                            Availability (hrs / week)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={40}
                            value={form.availability_hours_per_week}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                availability_hours_per_week: Number(
                                  e.target.value || 10,
                                ),
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700">
                          Skills (comma-separated, normalized to taxonomy)
                        </label>
                        <input
                          value={form.skillsText}
                          onChange={(e) =>
                            setForm({ ...form, skillsText: e.target.value })
                          }
                          placeholder="Python, PyTorch, Next.js, PostgreSQL"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>

                      {consentPanel}

                      <button
                        type="submit"
                        disabled={busy || !consentAccepted}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
                      >
                        <UserPlus className="h-4 w-4" />
                        {busy ? "Creating account…" : "Create Account"}
                      </button>
                    </form>
                  )}

                  {/* OAuth Divider + Social Login */}
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase tracking-wider">
                      <span className="bg-white px-3 font-semibold text-slate-500">
                        Or continue with provider
                      </span>
                    </div>
                  </div>

                  {mode === "signin" && consentPanel}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={busy || !consentAccepted}
                      onClick={() => handleOAuth("github")}
                      className="inline-flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:border-indigo-300 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <GitHubIcon />
                      Continue with GitHub
                    </button>
                    <button
                      type="button"
                      disabled={busy || !consentAccepted}
                      onClick={() => handleOAuth("google")}
                      className="inline-flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:border-indigo-300 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <GoogleIcon />
                      Continue with Google
                    </button>
                  </div>
                </div>
              ) : (
                /* Local Demo Mode — styled consistently with the rest of SyncStack */
                <div className="mt-6">
                  {mode === "signin" ? (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Instant Demo Personas
                      </p>
                      <div className="grid gap-2.5">
                        {demoUsers.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            disabled={busy}
                            onClick={() => loginDemo(u.id)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-indigo-300 hover:bg-slate-50"
                          >
                            <div className="flex items-center gap-3">
                              <span className="face">
                                {getInitials(u.full_name)}
                              </span>
                              <div>
                                <div className="text-sm font-semibold text-slate-900">
                                  {u.full_name}
                                </div>
                                <div className="text-xs text-slate-500">
                                  Sign in instantly as {u.role}
                                </div>
                              </div>
                            </div>
                            <span className="tag uppercase">{u.role}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleDemoSignup} className="space-y-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="text-xs font-semibold text-slate-700">
                            Full Name
                          </label>
                          <input
                            required
                            value={form.full_name}
                            onChange={(e) =>
                              setForm({ ...form, full_name: e.target.value })
                            }
                            placeholder="e.g. Ananya Rao"
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-700">
                            University Email
                          </label>
                          <input
                            required
                            type="email"
                            value={form.email}
                            onChange={(e) =>
                              setForm({ ...form, email: e.target.value })
                            }
                            placeholder="ananya@university.edu"
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="text-xs font-semibold text-slate-700">
                            Department
                          </label>
                          <input
                            value={form.department}
                            onChange={(e) =>
                              setForm({ ...form, department: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-700">
                            Role
                          </label>
                          <select
                            value={form.role}
                            onChange={(e) =>
                              setForm({ ...form, role: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          >
                            <option value="student">
                              Student Collaborator
                            </option>
                            <option value="owner">
                              Project / Research Owner
                            </option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700">
                          Skills (comma-separated, aliases normalized
                          automatically)
                        </label>
                        <input
                          value={form.skillsText}
                          onChange={(e) =>
                            setForm({ ...form, skillsText: e.target.value })
                          }
                          placeholder="JS, Python, NLP, Postgres"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>

                      {consentPanel}

                      <button
                        type="submit"
                        disabled={busy}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
                      >
                        <UserPlus className="h-4 w-4" />
                        Create Profile &amp; Sign In
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
