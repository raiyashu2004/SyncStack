import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getCurrentUser,
  readStore,
  SESSION_COOKIE,
  writeStore,
} from "@/lib/store";
import { getAllData, getActiveUser } from "@/lib/repo";
import { ensureProfile } from "@/lib/onboarding";
import {
  getAllSkills,
  normalizeSkillList,
  unknownSkills,
} from "@/lib/taxonomy";
import { live, sessionClient, Unauthorized } from "@/lib/session";

const VALID_SKILL_IDS = new Set(getAllSkills().map((s) => s.id));

async function handleGET() {
  if (live()) {
    let currentUser = null;
    try {
      currentUser = await getActiveUser();
    } catch (e) {
      if (!(e instanceof Unauthorized)) throw e;
    }
    return NextResponse.json({
      currentUser: currentUser && {
        id: currentUser.id,
        full_name: currentUser.full_name,
        role: currentUser.role,
      },
      supabaseConfigured: true,
      supabaseDbActive: true,
      demoUsers: [],
    });
  }
  const currentUser = await getCurrentUser();
  const data = readStore();
  const demoUsers = [
    data.users.find((u) => u.id === "demo-maya"),
    data.users.find((u) => u.email.startsWith("yashu")) || data.users[0],
    data.users.find((u) => u.email.startsWith("aarav")) || data.users[1],
    data.users.find((u) => u.role === "owner"),
    data.users.find((u) => u.role === "admin"),
  ].filter(Boolean);

  return NextResponse.json({
    currentUser,
    supabaseConfigured: false,
    supabaseDbActive: false,
    demoUsers: demoUsers.flatMap((u) =>
      u ? [{ id: u.id, full_name: u.full_name, role: u.role }] : [],
    ),
  });
}

async function handlePOST(req: Request) {
  const body = await req.json();
  const action = body.action as
    | "oauth"
    | "login_email"
    | "signup_email"
    | "login_demo"
    | "signup"
    | "logout";
  const cookieStore = await cookies();
  if (action === "signup" || action === "signup_email") {
    const unknown = unknownSkills(body.skills ?? []);
    if (unknown.length)
      return NextResponse.json(
        {
          error:
            "Unrecognized skills: " +
            unknown.join(", ") +
            ". Remove them or leave skills blank to choose from suggestions later.",
        },
        { status: 400 },
      );
  }

  if (live()) {
    const client = await sessionClient();
    if (action === "logout") {
      const { error } = await client.auth.signOut({ scope: "local" });
      return NextResponse.json({ ok: !error }, { status: error ? 503 : 200 });
    }
    if (action === "login_email") {
      const email = String(body.email || "")
        .trim()
        .toLowerCase();
      const { data, error } = await client.auth.signInWithPassword({
        email,
        password: String(body.password || ""),
      });
      if (error || !data.user) {
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 },
        );
      }
      try {
        const ready = await ensureProfile(
          data.user,
          body.is_adult_confirmed === true && body.consent_given === true,
        );
        if (ready)
          return NextResponse.json({
            ok: true,
            skillsPending: ready === "skills_pending",
          });
      } catch {
        await client.auth.signOut({ scope: "local" });
        return NextResponse.json(
          { error: "Could not load your profile. Please try again." },
          { status: 503 },
        );
      }
      await client.auth.signOut({ scope: "local" });
      return NextResponse.json(
        {
          needsConsent: true,
          error:
            "Confirm your age and matching preferences to finish setting up your profile.",
        },
        { status: 403 },
      );
    }
    if (action === "signup_email") {
      const email = String(body.email || "")
        .trim()
        .toLowerCase();
      const fullName = String(body.full_name || "")
        .trim()
        .slice(0, 120);
      const role = body.role === "owner" ? "owner" : "student";
      const department = String(body.department || "Computer Science").slice(
        0,
        120,
      );
      const skillIds = normalizeSkillList(
        Array.isArray(body.skills) ? body.skills : [],
      ).filter((s) => VALID_SKILL_IDS.has(s));
      const { data, error } = await client.auth.signUp({
        email,
        password: String(body.password || ""),
        options: {
          emailRedirectTo: process.env.APP_ORIGIN + "/auth/callback",
          data: {
            full_name: fullName,
            role,
            department,
            availability_hours_per_week: Number(
              body.availability_hours_per_week ?? 12,
            ),
            skills: skillIds,
          },
        },
      });
      if (error || !data.user) {
        return NextResponse.json(
          {
            error:
              "Unable to create account. Check your details or try signing in.",
          },
          { status: 400 },
        );
      }
      if (data.session) {
        try {
          const ready = await ensureProfile(data.user, true);
          return NextResponse.json(
            {
              ok: true,
              needsConfirmation: false,
              skillsPending: ready === "skills_pending",
            },
            { status: 201 },
          );
        } catch {
          await client.auth.signOut({ scope: "local" });
          return NextResponse.json(
            {
              error: "Could not complete profile setup. Try signing in again.",
            },
            { status: 503 },
          );
        }
      }
      cookieStore.set("ss_consent", "yes", {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
        maxAge: 3600,
      });
      return NextResponse.json(
        { ok: true, needsConfirmation: true },
        { status: 200 },
      );
    }
    if (action !== "oauth")
      return NextResponse.json(
        { error: "Use a verified provider." },
        { status: 403 },
      );
    const { data, error } = await client.auth.signInWithOAuth({
      provider: body.provider,
      options: {
        redirectTo: process.env.APP_ORIGIN + "/auth/callback",
        skipBrowserRedirect: true,
      },
    });
    if (error || !data.url)
      return NextResponse.json(
        { error: "Unable to start sign in." },
        { status: 503 },
      );
    cookieStore.set("ss_consent", "yes", {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return NextResponse.json({ url: data.url });
  }
  if (action === "logout") {
    cookieStore.delete(SESSION_COOKIE);
    return NextResponse.json({ ok: true, user: null });
  }

  const data = await getAllData();

  if (action === "login_demo") {
    const target = data.users.find(
      (u) =>
        u.id === body.userId ||
        u.email.toLowerCase() === String(body.email || "").toLowerCase(),
    );
    if (!target) {
      return NextResponse.json(
        { error: "User account not found." },
        { status: 404 },
      );
    }
    cookieStore.set(SESSION_COOKIE, target.id, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 14,
    });
    return NextResponse.json({ ok: true, user: target });
  }

  if (action === "signup") {
    if (!body.is_adult_confirmed || !body.consent_given) {
      return NextResponse.json(
        {
          error:
            "You must confirm you are 18+ and provide research/platform consent to register.",
        },
        { status: 400 },
      );
    }
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const fullName = String(body.full_name || "").trim();
    if (!email || !fullName) {
      return NextResponse.json(
        { error: "Full name and email are required." },
        { status: 400 },
      );
    }
    const existing = data.users.find((u) => u.email.toLowerCase() === email);
    if (existing) {
      return NextResponse.json(
        { error: "Email already registered." },
        { status: 409 },
      );
    }
    const normSkills = normalizeSkillList(body.skills || []);
    const store = readStore();
    const newUser = {
      id: `user-${String(store.users.length + 1).padStart(3, "0")}`,
      email,
      full_name: fullName,
      role: (body.role === "owner" ? "owner" : "student") as
        | "student"
        | "owner",
      department: String(body.department || "Computer Science"),
      graduation_year: Number(body.graduation_year || 2027),
      bio: String(body.bio || ""),
      github_username: String(body.github_username || ""),
      github_languages: [] as string[],
      github_repo_summaries: [] as string[],
      skills: normSkills,
      availability_hours_per_week: Number(
        body.availability_hours_per_week ?? 10,
      ),
      is_available: true,
      past_activity_score: 0.6,
      is_adult_confirmed: true,
      consent_given: true,
      created_at: new Date().toISOString(),
    };
    store.users.push(newUser);
    writeStore(store);
    cookieStore.set(SESSION_COOKIE, newUser.id, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 14,
    });
    return NextResponse.json({ ok: true, user: newUser }, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}

export const GET = endpoint("auth", handleGET);

export const POST = endpoint("auth", handlePOST);
