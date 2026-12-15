"use client";
import { clientRequest } from "@/lib/client-request";

import ui from "./access.module.css";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  ArrowLeft,
  UserRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
} from "lucide-react";

import type { UserProfile } from "@/lib/types";

function GitHubIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4 fill-current"
    >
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
  const [provider, setProvider] = useState<"github" | "google" | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [supabaseReady, setSupabaseReady] = useState<boolean | null>(null);
  const [demoUsers, setDemoUsers] = useState<UserProfile[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [needsConsent, setNeedsConsent] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    department: "Computer Science",
    graduation_year: 2027,
    role: "student",
    github_username: "",
    skillsText: "",
    availability_hours_per_week: 12,
    is_adult_confirmed: false,
    consent_given: false,
  });

  useEffect(() => {
    setSignedOut(new URLSearchParams(location.search).has("signed-out"));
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
      setError(
        "Please confirm the two privacy and age checkboxes below first.",
      );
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
        ...(needsConsent && {
          is_adult_confirmed: form.is_adult_confirmed,
          consent_given: form.consent_given,
        }),
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      if (data.needsConsent) setNeedsConsent(true);
      setError(data.error || "Invalid email or password.");
      return;
    }
    window.location.assign(
      data.skillsPending ? "/profile?skills=pending" : "/",
    );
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
      setForm({ ...form, password: "" });
      setShowPassword(false);
      return;
    }
    window.location.assign(
      data.skillsPending ? "/profile?skills=pending" : "/profile",
    );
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
    if (r.ok) window.location.replace("/auth?signed-out");
    else setError("Sign out failed. Try again.");
  }

  const signup = mode === "signup";
  const changeView = (next: typeof mode, social: typeof provider = null) => {
    setProvider(social);
    setMode(next);
    setShowPassword(false);
    setError("");
    setNotice("");
    setSignedOut(false);
    setLoginForm((prev) => ({ ...prev, password: "" }));
    setForm((prev) => ({
      ...prev,
      password: "",
      is_adult_confirmed: false,
      consent_given: false,
    }));
  };
  const consent = (
    <fieldset className={ui.consent}>
      <legend>
        <ShieldCheck size={16} /> Privacy and consent
      </legend>
      <label>
        <input
          required
          type="checkbox"
          checked={form.is_adult_confirmed}
          onChange={(e) =>
            setForm({ ...form, is_adult_confirmed: e.target.checked })
          }
        />
        I’m 18 or older.
      </label>
      <label>
        <input
          required
          type="checkbox"
          checked={form.consent_given}
          onChange={(e) =>
            setForm({ ...form, consent_given: e.target.checked })
          }
        />
        I agree to profile matching and evaluation of recommendations. When I’m
        available, my name, skills, department and weekly hours may appear in
        team suggestions.
      </label>
    </fieldset>
  );
  const message = (
    <>
      {error && (
        <p className={ui.error} role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className={ui.notice} role="status">
          {notice}
        </p>
      )}
    </>
  );
  const fields = signup ? form : loginForm;
  const providerName = provider === "github" ? "GitHub" : "Google";
  const providers = (
    <div className={ui.providers}>
      <button disabled={busy} onClick={() => changeView(mode, "google")}>
        <GoogleIcon />
        Google
      </button>
      <button disabled={busy} onClick={() => changeView(mode, "github")}>
        <GitHubIcon />
        GitHub
      </button>
    </div>
  );
  const roleName = (role: string) =>
    role === "owner"
      ? "Project owner"
      : role === "admin"
        ? "Administrator"
        : role === "mentor"
          ? "Mentor"
          : "Student";
  return (
    <section className={ui.shell}>
      <aside className={ui.cover}>
        <div>
          {!currentUser && (
            <Link href="/" className={ui.home}>
              <ArrowLeft size={15} /> Browse openings
            </Link>
          )}
          <h2>
            Find your people.
            <br />
            <em>Build together.</em>
          </h2>
          <p>
            Explore paid projects, join research teams and find collaborators
            who share your interests.
          </p>
        </div>
        <StackDiagram />
      </aside>
      <div className={ui.panel}>
        {supabaseReady === null ? (
          <>
            <h1>
              {error ? "Can’t load your account" : "Checking your account…"}
            </h1>
            {message}
            {error && (
              <button className={ui.primary} onClick={() => location.reload()}>
                Try again
              </button>
            )}
          </>
        ) : currentUser ? (
          <>
            <h1>Your account</h1>
            <div className={ui.identity}>
              <span>{getInitials(currentUser.full_name)}</span>
              <div>
                <strong>{currentUser.full_name}</strong>
                <p>{roleName(currentUser.role)}</p>
              </div>
            </div>
            <Link className={ui.primary} href="/">
              Browse openings <ArrowRight size={17} />
            </Link>
            <Link className={ui.secondary} href="/profile">
              <UserRound size={16} /> Edit profile
            </Link>
            {message}
            <div className={ui.exit}>
              <button disabled={busy} onClick={handleLogout}>
                <LogOut size={16} />
                {busy ? "Signing out…" : "Sign out"}
              </button>
              <small>On this device</small>
            </div>
          </>
        ) : provider ? (
          <>
            <button
              className={ui.back}
              disabled={busy}
              onClick={() => changeView(mode)}
            >
              <ArrowLeft size={16} />
              Back
            </button>
            <h1>Continue with {providerName}</h1>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleOAuth(provider);
              }}
            >
              {consent}
              {message}
              <button className={ui.primary} disabled={busy}>
                {provider === "github" ? <GitHubIcon /> : <GoogleIcon />}
                {busy ? "Connecting…" : "Continue with " + providerName}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1>
              {signup
                ? "Create your account"
                : signedOut
                  ? "You’re signed out"
                  : "Welcome back"}
            </h1>
            <p className={ui.sub}>
              {signup ? "Already a member?" : "New to SyncStack?"}{" "}
              <button
                disabled={busy}
                onClick={() => changeView(signup ? "signin" : "signup")}
              >
                {signup ? "Sign in" : "Create an account"}
              </button>
            </p>
            {supabaseReady && (
              <>
                {providers}
                <div className={ui.or}>
                  or {signup ? "sign up" : "sign in"} with email
                </div>
              </>
            )}
            {!supabaseReady && !signup ? (
              <div className={ui.demo}>
                <strong>Choose a demo account</strong>
                {demoUsers.map((u) => (
                  <button
                    key={u.id}
                    disabled={busy}
                    onClick={() => loginDemo(u.id)}
                  >
                    <span>{getInitials(u.full_name)}</span>
                    <div>
                      {u.full_name}
                      <small>{roleName(u.role)}</small>
                    </div>
                    <ArrowRight size={16} />
                  </button>
                ))}
                {message}
              </div>
            ) : (
              <form
                key={mode}
                onSubmit={
                  signup
                    ? supabaseReady
                      ? handleEmailSignUp
                      : handleDemoSignup
                    : handleEmailSignIn
                }
              >
                {signup && (
                  <label>
                    Full name
                    <input
                      required
                      autoComplete="name"
                      maxLength={128}
                      value={form.full_name}
                      onChange={(e) =>
                        setForm({ ...form, full_name: e.target.value })
                      }
                    />
                  </label>
                )}
                <div>
                  <label htmlFor="access-email">Email address</label>
                  <div className={ui.input}>
                    <Mail size={17} />
                    <input
                      id="access-email"
                      type="email"
                      autoComplete="username"
                      placeholder="you@example.com"
                      required
                      maxLength={254}
                      value={fields.email}
                      onChange={(e) =>
                        signup
                          ? setForm({ ...form, email: e.target.value })
                          : setLoginForm({
                              ...loginForm,
                              email: e.target.value,
                            })
                      }
                    />
                  </div>
                </div>
                {supabaseReady && (
                  <div>
                    <label htmlFor="access-pass">Password</label>
                    <div className={ui.input}>
                      <Lock size={17} />
                      <input
                        id="access-pass"
                        required
                        type={showPassword ? "text" : "password"}
                        placeholder={
                          signup
                            ? "At least 8 characters"
                            : "Enter your password"
                        }
                        autoComplete={
                          signup ? "new-password" : "current-password"
                        }
                        minLength={8}
                        maxLength={128}
                        value={fields.password}
                        onChange={(e) =>
                          signup
                            ? setForm({ ...form, password: e.target.value })
                            : setLoginForm({
                                ...loginForm,
                                password: e.target.value,
                              })
                        }
                      />
                      <button
                        type="button"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <EyeOff size={17} />
                        ) : (
                          <Eye size={17} />
                        )}
                      </button>
                    </div>
                  </div>
                )}
                {signup && (
                  <>
                    <label>
                      Account type
                      <select
                        value={form.role}
                        onChange={(e) =>
                          setForm({ ...form, role: e.target.value })
                        }
                      >
                        <option value="student">Student</option>
                        <option value="owner">Project owner</option>
                      </select>
                    </label>
                    <div className={ui.pair}>
                      <label>
                        Department
                        <input
                          required
                          maxLength={120}
                          value={form.department}
                          onChange={(e) =>
                            setForm({ ...form, department: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Hours per week
                        <input
                          required
                          type="number"
                          min={1}
                          max={40}
                          value={form.availability_hours_per_week || ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              availability_hours_per_week: Number(
                                e.target.value,
                              ),
                            })
                          }
                        />
                      </label>
                    </div>
                    <label>
                      Skills (optional)
                      <input
                        placeholder="Python, React, SQL"
                        value={form.skillsText}
                        onChange={(e) =>
                          setForm({ ...form, skillsText: e.target.value })
                        }
                      />
                    </label>
                    {consent}
                  </>
                )}
                {!signup && needsConsent && consent}
                {message}
                <button className={ui.primary} disabled={busy}>
                  {busy
                    ? signup
                      ? "Creating account…"
                      : "Signing in…"
                    : signup
                      ? "Create account"
                      : "Sign in"}
                  <ArrowRight size={17} />
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function StackDiagram() {
  return (
    <svg aria-hidden="true" viewBox="0 0 440 302" fill="none">
      <defs>
        <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="8" cy="8" r="1" fill="#465571" />
        </pattern>
      </defs>
      <rect width="440" height="302" fill="url(#dots)" />
      <g stroke="#8996b2" strokeDasharray="4 5">
        <path d="M0 204 364 22M76 22L440 204M0 110 376 298M64 298 440 110" />
      </g>
      {[2, 1, 0].map((i) => (
        <g key={i} transform={"translate(220 " + (94 + i * 53) + ")"}>
          <path
            d="M-148 0v9L0 83 148 9V0"
            fill={["#7164ef", "#344564", "#4cb69d"][i]}
            stroke="#111c2d"
          />
          <path
            d="M-148 0 0-74 148 0 0 74Z"
            fill={["#c2bbff", "#253550", "#a2f5d8"][i]}
            stroke={i === 1 ? "#bcb8fd" : "#111c2d"}
          />
          {i === 0 && (
            <>
              <g stroke="#9b90eb">
                {[-2, -1, 0, 1, 2].map((n) => (
                  <path
                    key={n}
                    d={`M${-74 + 24 * n} ${-37 - 12 * n}l148 74M${74 - 24 * n} ${-37 - 12 * n}l-148 74`}
                  />
                ))}
              </g>
              <path
                d="M-90 4-42-20 30 16 88-13M-17 39 30 16"
                stroke="#321dbb"
                strokeWidth="3"
              />
              {[
                [-90, 4],
                [-42, -20],
                [30, 16],
                [88, -13],
                [-17, 39],
              ].map(([x, y], i) => (
                <ellipse
                  key={i}
                  cx={x}
                  cy={y}
                  rx="10"
                  ry="6"
                  fill={i === 2 ? "#a2f5d8" : "white"}
                  stroke="#321dbb"
                  strokeWidth="3"
                />
              ))}
            </>
          )}
        </g>
      ))}
    </svg>
  );
}
