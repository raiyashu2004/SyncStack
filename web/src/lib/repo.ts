import { mlFetch } from "./ml-fetch";
import { AsyncLocalStorage } from "node:async_hooks";
import { getSupabaseServerClient } from "./supabase";
import { live, identity, Unauthorized } from "./session";
import { readStore, writeStore } from "./store";
import { normalizeSkillList } from "./taxonomy";
import type {
  ApplicationRecord,
  LocalStoreData,
  MethodName,
  OpeningRecord,
  ProjectRecord,
  RatingRecord,
  ReportRecord,
  SusResponseRecord,
  UserProfile,
} from "./types";

const ML_URL = process.env.ML_SERVICE_URL?.trim().replace(/\/+$/, "") || "http://127.0.0.1:8001";

export const isSupabaseDbActive = live;

async function syncEmbeddingToSupabase(
  entityType: "user" | "opening",
  entityId: string,
  text: string,
): Promise<void> {
  const sb = getSupabaseServerClient();
  if (!sb || !isSupabaseDbActive()) return;
  try {
    const res = await mlFetch(`${ML_URL}/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts: [text] }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { embeddings: number[][]; model_name: string };
    const vec = data.embeddings?.[0];
    if (vec?.length !== 384 || data.model_name !== "sentence-transformers:all-MiniLM-L6-v2") return;
    await sb.from("embeddings").upsert(
      {
        entity_type: entityType,
        entity_id: entityId,
        model_name: "all-MiniLM-L6-v2",
        embedding: vec,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "entity_type,entity_id,model_name" },
    );
  } catch {
    // Non-blocking: embedding sync is best-effort when ML service is offline
  }
}

export async function getAllData(
  scope:
    | "directory"
    | "admin"
    | "applications"
    | "sus"
    | "evaluate"
    | "team"
    | "recommend"
    | "profile" = "directory",
  userId?: string,
): Promise<LocalStoreData> {
  if (!isSupabaseDbActive()) {
    return readStore();
  }
  const sb = getSupabaseServerClient()!;
  const empty = { data: [], error: null };
  const personal = scope === "profile";
  const include = (key: string) => scope === "admin" || scope === key;
  const directory = scope === "directory";
  const usersQuery = sb
    .from("users")
    .select("*")
    .order("created_at", { ascending: true });
  const skillsQuery = sb.from("user_skills").select("user_id, skill_id");
  const [
    usersRes,
    userSkillsRes,
    projectsRes,
    openingsRes,
    openingSkillsRes,
    appsRes,
    ratingsRes,
    reportsRes,
    susRes,
  ] = await Promise.all([
    scope === "sus"
      ? empty
      : personal
        ? usersQuery.eq("id", userId!)
        : directory
          ? sb.from("users").select("id,full_name")
          : usersQuery,
    scope === "sus"
      ? empty
      : personal
        ? skillsQuery.eq("user_id", userId!)
        : directory
          ? empty
          : skillsQuery,
    personal || scope === "sus"
      ? empty
      : sb
          .from("projects")
          .select("*")
          .order("created_at", { ascending: false }),
    personal || scope === "sus"
      ? empty
      : sb
          .from("openings")
          .select("*")
          .order("created_at", { ascending: false }),
    personal || scope === "sus"
      ? empty
      : sb.from("opening_skills").select("opening_id, skill_id"),
    !include("applications")
      ? empty
      : sb
          .from("applications")
          .select("*")
          .order("created_at", { ascending: false }),
    !include("evaluate")
      ? empty
      : sb
          .from("ratings")
          .select("*")
          .order("created_at", { ascending: false }),
    scope !== "admin"
      ? empty
      : sb
          .from("reports")
          .select("*")
          .order("created_at", { ascending: false }),
    !include("sus")
      ? empty
      : sb
          .from("sus_responses")
          .select("*")
          .order("created_at", { ascending: false }),
  ]);

  if (
    [
      usersRes,
      userSkillsRes,
      projectsRes,
      openingsRes,
      openingSkillsRes,
      appsRes,
      ratingsRes,
      reportsRes,
      susRes,
    ].some((r) => r.error)
  ) {
    throw new Error("Database read failed");
  }
  const uSkillMap = new Map<string, string[]>();
  for (const row of userSkillsRes.data || []) {
    const arr = uSkillMap.get(row.user_id) || [];
    arr.push(row.skill_id);
    uSkillMap.set(row.user_id, arr);
  }

  const oSkillMap = new Map<string, string[]>();
  for (const row of openingSkillsRes.data || []) {
    const arr = oSkillMap.get(row.opening_id) || [];
    arr.push(row.skill_id);
    oSkillMap.set(row.opening_id, arr);
  }

  const users: UserProfile[] = (usersRes.data || []).map((u) => ({
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    role: u.role,
    department: u.department || "",
    graduation_year: u.graduation_year,
    bio: u.bio || "",
    github_username: u.github_username || "",
    github_languages: Array.isArray(u.github_repos?.languages)
      ? u.github_repos.languages
      : [],
    github_repo_summaries: Array.isArray(u.github_repos?.summaries)
      ? u.github_repos.summaries
      : [],
    skills: uSkillMap.get(u.id) || [],
    availability_hours_per_week: u.availability_hours_per_week ?? 10,
    is_available: u.is_available ?? true,
    past_activity_score: u.past_activity_score ?? 0.5,
    is_adult_confirmed: u.is_adult_confirmed ?? false,
    consent_given: u.consent_given ?? false,
    created_at: u.created_at,
  }));
  const userNameMap = new Map(users.map((u) => [u.id, u.full_name]));

  const projects: ProjectRecord[] = (projectsRes.data || []).map((p) => {
    const createdMs = new Date(p.project_created_at || p.created_at).getTime();
    const ageDays = Math.max(
      0,
      Math.floor((Date.now() - createdMs) / 86_400_000),
    );
    return {
      id: p.id,
      owner_id: p.owner_id,
      owner_name: userNameMap.get(p.owner_id) || "Builder",
      title: p.title,
      summary: p.summary,
      description: p.description,
      compensation: p.compensation,
      category: p.category === "internship" ? "project" : p.category,
      repo_url: p.repo_url || "",
      approval_status: p.approval_status,
      age_days: ageDays,
      project_created_at: p.project_created_at || p.created_at,
      push_events_90d: p.push_events_90d,
      active_contributors_90d: p.active_contributors_90d,
      longest_gap_days_90d: p.longest_gap_days_90d,
      avg_issue_response_hours_90d: p.avg_issue_response_hours_90d,
      skills: p.skills || [],
    };
  });
  const projMap = new Map(projects.map((p) => [p.id, p]));

  const openings: OpeningRecord[] = (openingsRes.data || []).map((o) => {
    const proj = projMap.get(o.project_id);
    const reqSkills = oSkillMap.get(o.id) || [];
    if (proj && o.approval_status === "approved" && reqSkills.length > 0) {
      proj.skills = normalizeSkillList([...proj.skills, ...reqSkills]);
    }
    return {
      id: o.id,
      project_id: o.project_id,
      project_title: proj?.title || "Project",
      project_summary: proj?.summary || "",
      owner_id: o.owner_id,
      owner_name: userNameMap.get(o.owner_id) || "Owner",
      title: o.title,
      description: o.description,
      compensation: o.compensation,
      opening_type:
        o.opening_type === "internship" ? "project" : o.opening_type,
      required_skills: reqSkills,
      team_size: o.team_size ?? 3,
      min_hours_per_week: o.min_hours_per_week ?? 6,
      status: o.status,
      approval_status: o.approval_status,
      created_at: o.created_at,
    };
  });

  return {
    metadata: { backend: "supabase-postgres" },
    users,
    projects,
    openings,
    applications: (appsRes.data || []) as ApplicationRecord[],
    ratings: (ratingsRes.data || []) as RatingRecord[],
    reports: (reportsRes.data || []) as ReportRecord[],
    sus_responses: (susRes.data || []) as SusResponseRecord[],
  };
}

export const requestUser = new AsyncLocalStorage<UserProfile>();
export async function getActiveUser(writable = true): Promise<UserProfile> {
  const cached = requestUser.getStore();
  if (cached) return cached;
  const id = await identity(writable);
  const profile = (await getAllData("profile", id)).users.find(
    (u) => u.id === id,
  );
  if (!profile) throw new Unauthorized();
  return profile;
}

export async function saveUserProfile(
  userId: string,
  patch: Partial<UserProfile>,
): Promise<UserProfile | null> {
  if (!isSupabaseDbActive()) {
    const store = readStore();
    const idx = store.users.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    const prev = store.users[idx];
    const updated: UserProfile = {
      ...prev,
      ...Object.fromEntries(
        Object.entries(patch).filter(([, v]) => v !== undefined),
      ),
      skills: patch.skills ? normalizeSkillList(patch.skills) : prev.skills,
    };
    store.users[idx] = updated;
    writeStore(store);
    return updated;
  }

  const sb = getSupabaseServerClient()!;
  const normSkills = patch.skills
    ? normalizeSkillList(patch.skills)
    : undefined;
  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.full_name !== undefined) updatePayload.full_name = patch.full_name;
  if (patch.department !== undefined)
    updatePayload.department = patch.department;
  if (patch.graduation_year !== undefined)
    updatePayload.graduation_year = patch.graduation_year;
  if (patch.bio !== undefined) updatePayload.bio = patch.bio;
  if (patch.github_username !== undefined)
    updatePayload.github_username = patch.github_username;
  if (patch.availability_hours_per_week !== undefined) {
    updatePayload.availability_hours_per_week =
      patch.availability_hours_per_week;
  }
  if (patch.is_available !== undefined)
    updatePayload.is_available = patch.is_available;
  if (patch.past_activity_score !== undefined)
    updatePayload.past_activity_score = patch.past_activity_score;
  if (
    patch.github_languages !== undefined ||
    patch.github_repo_summaries !== undefined
  ) {
    updatePayload.github_repos = {
      languages: patch.github_languages || [],
      summaries: patch.github_repo_summaries || [],
    };
  }

  await sb
    .rpc("save_profile", {
      p_user: userId,
      p_patch: updatePayload,
      p_skills: normSkills ?? null,
    })
    .throwOnError();
  const all = await getAllData("profile", userId);
  const fullUser = all.users.find((u) => u.id === userId) || null;
  if (fullUser) {
    await syncEmbeddingToSupabase(
      "user",
      fullUser.id,
      `${fullUser.department}\n${fullUser.bio}\nSkills: ${fullUser.skills.join(", ")}`,
    );
  }
  return fullUser;
}

export async function createProjectRecord(
  owner: UserProfile,
  input: {
    title: string;
    summary: string;
    description: string;
    compensation?: string;
    category: "project" | "research_paper" | "paid_project";
    repo_url: string;
    skills: string[];
  },
): Promise<ProjectRecord> {
  if (!isSupabaseDbActive()) {
    const store = readStore();
    const newProj: ProjectRecord = {
      id: `proj-${String(store.projects.length + 1).padStart(3, "0")}`,
      owner_id: owner.id,
      owner_name: owner.full_name,
      title: input.title,
      summary: input.summary,
      description: input.description,
      compensation: input.compensation,
      category: input.category,
      repo_url: input.repo_url,
      approval_status: owner.role === "admin" ? "approved" : "pending",
      age_days: 0,
      project_created_at: new Date().toISOString(),
      push_events_90d: null,
      active_contributors_90d: null,
      longest_gap_days_90d: null,
      avg_issue_response_hours_90d: null,
      skills: normalizeSkillList(input.skills),
    };
    store.projects.unshift(newProj);
    writeStore(store);
    return newProj;
  }

  const sb = getSupabaseServerClient()!;
  const now = new Date().toISOString();
  const { data: inserted, error } = await sb
    .from("projects")
    .insert({
      owner_id: owner.id,
      title: input.title,
      summary: input.summary,
      description: input.description,
      compensation: input.compensation,
      category: input.category,
      repo_url: input.repo_url,
      approval_status: owner.role === "admin" ? "approved" : "pending",
      skills: normalizeSkillList(input.skills),
      project_created_at: now,
    })
    .select("*")
    .single();
  if (error || !inserted)
    throw new Error(error?.message || "Failed to insert project");

  return {
    id: inserted.id,
    owner_id: inserted.owner_id,
    owner_name: owner.full_name,
    title: inserted.title,
    summary: inserted.summary,
    description: inserted.description,
    compensation: inserted.compensation,
    category: inserted.category,
    repo_url: inserted.repo_url || "",
    approval_status: inserted.approval_status,
    age_days: 0,
    project_created_at: inserted.project_created_at,
    push_events_90d: null,
    active_contributors_90d: null,
    longest_gap_days_90d: null,
    avg_issue_response_hours_90d: null,
    skills: normalizeSkillList(input.skills),
  };
}

export async function createOpeningRecord(
  owner: UserProfile,
  input: {
    project_id: string;
    project_title: string;
    project_summary: string;
    title: string;
    description: string;
    compensation?: string;
    opening_type: "project" | "research_paper" | "paid_project";
    required_skills: string[];
    team_size: number;
    min_hours_per_week: number;
  },
): Promise<OpeningRecord> {
  const normSkills = normalizeSkillList(input.required_skills);
  if (!isSupabaseDbActive()) {
    const store = readStore();
    const newOpening: OpeningRecord = {
      id: `open-${String(store.openings.length + 1).padStart(3, "0")}`,
      project_id: input.project_id,
      project_title: input.project_title,
      project_summary: input.project_summary,
      owner_id: owner.id,
      owner_name: owner.full_name,
      title: input.title,
      description: input.description,
      compensation: input.compensation,
      opening_type: input.opening_type,
      required_skills: normSkills,
      team_size: input.team_size,
      min_hours_per_week: input.min_hours_per_week,
      status: "open",
      approval_status: owner.role === "admin" ? "approved" : "pending",
      created_at: new Date().toISOString(),
    };
    store.openings.unshift(newOpening);
    writeStore(store);
    return newOpening;
  }

  const sb = getSupabaseServerClient()!;
  const { data: inserted } = await sb
    .rpc("publish_opening", {
      p_owner: owner.id,
      p_project: input.project_id,
      p_title: input.title,
      p_description: input.description,
      p_kind: input.opening_type,
      p_compensation: input.compensation ?? null,
      p_size: input.team_size,
      p_hours: input.min_hours_per_week,
      p_skills: normSkills,
    })
    .single<OpeningRecord>()
    .throwOnError();
  await syncEmbeddingToSupabase(
    "opening",
    inserted.id,
    `${input.title}\n${input.opening_type}\n${input.project_summary}\n${input.description}\nSkills: ${normSkills.join(", ")}`,
  );

  return {
    id: inserted.id,
    project_id: inserted.project_id,
    project_title: input.project_title,
    project_summary: input.project_summary,
    owner_id: inserted.owner_id,
    owner_name: owner.full_name,
    title: inserted.title,
    description: inserted.description,
    compensation: inserted.compensation,
    opening_type: inserted.opening_type,
    required_skills: normSkills,
    team_size: inserted.team_size,
    min_hours_per_week: inserted.min_hours_per_week,
    status: inserted.status,
    approval_status: inserted.approval_status,
    created_at: inserted.created_at,
  };
}

export class Conflict extends Error {}

export async function createApplicationRecord(
  openingId: string,
  applicantId: string,
  coverNote: string,
): Promise<ApplicationRecord> {
  if (!isSupabaseDbActive()) {
    const store = readStore();
    if (
      store.applications.some(
        (a) => a.opening_id === openingId && a.applicant_id === applicantId,
      )
    )
      throw new Conflict();
    const app: ApplicationRecord = {
      id: `app-${String(store.applications.length + 1).padStart(3, "0")}`,
      opening_id: openingId,
      applicant_id: applicantId,
      cover_note: coverNote,
      status: "pending",
      created_at: new Date().toISOString(),
    };
    store.applications.unshift(app);
    writeStore(store);
    return app;
  }

  const sb = getSupabaseServerClient()!;
  const { data, error } = await sb
    .from("applications")
    .insert({
      opening_id: openingId,
      applicant_id: applicantId,
      cover_note: coverNote,
      status: "pending",
    })
    .select("*")
    .single();
  if (error?.code === "23505") throw new Conflict();
  if (error || !data) throw new Error("Application failed");
  return data as ApplicationRecord;
}

export async function updateApplicationRecord(
  id: string,
  status: ApplicationRecord["status"],
): Promise<ApplicationRecord | null> {
  if (!isSupabaseDbActive()) {
    const store = readStore();
    const idx = store.applications.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    if (store.applications[idx].status !== "pending") throw new Conflict();
    store.applications[idx].status = status;
    writeStore(store);
    return store.applications[idx];
  }
  const sb = getSupabaseServerClient()!;
  const { data } = await sb
    .from("applications")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("status", "pending")
    .eq("id", id)
    .select("*")
    .single();
  return (data as ApplicationRecord) || null;
}

export async function saveBlindRatings(
  raterId: string,
  openingId: string,
  methods: MethodName[],
  shownRank: number,
  relevanceScore: 0 | 1 | 2,
): Promise<number> {
  if (!isSupabaseDbActive()) {
    const store = readStore();
    for (const method of methods) {
      const idx = store.ratings.findIndex(
        (r) =>
          r.rater_user_id === raterId &&
          r.target_opening_id === openingId &&
          r.method_name === method,
      );
      const rec: RatingRecord = {
        id:
          idx !== -1
            ? store.ratings[idx].id
            : `rat-${String(store.ratings.length + 1).padStart(4, "0")}`,
        rater_user_id: raterId,
        target_opening_id: openingId,
        method_name: method,
        shown_rank: shownRank,
        relevance_score: relevanceScore,
        created_at: new Date().toISOString(),
      };
      if (idx !== -1) store.ratings[idx] = rec;
      else store.ratings.push(rec);
    }
    writeStore(store);
    return store.ratings.length;
  }

  const sb = getSupabaseServerClient()!;
  await sb
    .from("ratings")
    .upsert(
      methods.map((method) => ({
        rater_user_id: raterId,
        target_opening_id: openingId,
        method_name: method,
        shown_rank: shownRank,
        relevance_score: relevanceScore,
      })),
      { onConflict: "rater_user_id,target_opening_id,method_name" },
    )
    .throwOnError();
  const { count } = await sb
    .from("ratings")
    .select("*", { count: "exact", head: true });
  return count ?? 0;
}

export async function createReportRecord(
  reporterId: string,
  targetType: ReportRecord["target_type"],
  targetId: string,
  reason: string,
): Promise<ReportRecord> {
  if (!isSupabaseDbActive()) {
    const store = readStore();
    const report: ReportRecord = {
      id: `rep-${String(store.reports.length + 1).padStart(3, "0")}`,
      reporter_id: reporterId,
      target_type: targetType,
      target_id: targetId,
      reason,
      status: "open",
      admin_note: "",
      created_at: new Date().toISOString(),
    };
    store.reports.unshift(report);
    writeStore(store);
    return report;
  }

  const sb = getSupabaseServerClient()!;
  const { data, error } = await sb
    .from("reports")
    .insert({
      reporter_id: reporterId,
      target_type: targetType,
      target_id: targetId,
      reason,
    })
    .select("*")
    .single();
  if (error || !data)
    throw new Error(error?.message || "Failed to create report");
  return data as ReportRecord;
}

export async function applyModerationAction(
  kind: "project" | "opening" | "report",
  id: string,
  status: string,
  adminNote = "",
): Promise<boolean> {
  if (!isSupabaseDbActive()) {
    const store = readStore();
    if (kind === "project") {
      const p = store.projects.find((item) => item.id === id);
      if (!p || p.approval_status !== "pending") return false;
      p.approval_status = status as ProjectRecord["approval_status"];
    } else if (kind === "opening") {
      const o = store.openings.find((item) => item.id === id);
      if (!o || o.approval_status !== "pending") return false;
      o.approval_status = status as OpeningRecord["approval_status"];
    } else {
      const r = store.reports.find((item) => item.id === id);
      if (!r || r.status !== "open") return false;
      r.status = status as ReportRecord["status"];
      r.admin_note = adminNote;
    }
    writeStore(store);
    return true;
  }

  const sb = getSupabaseServerClient()!;
  const actor = await getActiveUser();
  const { data } = await sb
    .rpc("review_item", {
      actor: actor.id,
      kind,
      target: id,
      decision: status,
      note: adminNote,
    })
    .throwOnError();
  return data === true;
}

export async function createSusResponseRecord(
  participantCode: string,
  answers: number[],
  susScore: number,
  comments: string,
): Promise<SusResponseRecord> {
  if (!isSupabaseDbActive()) {
    const store = readStore();
    const entry: SusResponseRecord = {
      id: `sus-${String(store.sus_responses.length + 1).padStart(3, "0")}`,
      participant_code: participantCode,
      answers,
      sus_score: susScore,
      comments,
      created_at: new Date().toISOString(),
    };
    store.sus_responses.unshift(entry);
    writeStore(store);
    return entry;
  }

  const sb = getSupabaseServerClient()!;
  const { data, error } = await sb
    .from("sus_responses")
    .insert({
      participant_code: participantCode,
      answers,
      sus_score: susScore,
      comments,
    })
    .select("*")
    .single();
  if (error || !data)
    throw new Error(error?.message || "Failed to save SUS response");
  return data as SusResponseRecord;
}
