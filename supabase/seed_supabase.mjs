/**
 * Seed a live Supabase PostgreSQL (+ pgvector) project from shared/skills_taxonomy.json
 * and shared/seed_data.json, including 384-dim all-MiniLM-L6-v2 embeddings when the ML
 * service is running on ML_SERVICE_URL (default http://127.0.0.1:8001).
 *
 * Usage:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node supabase/seed_supabase.mjs
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createClient } = require(path.resolve(process.cwd(), "web/node_modules/@supabase/supabase-js"));

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ML_URL = process.env.ML_SERVICE_URL || "http://127.0.0.1:8001";

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL and/or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

function toUuid(strId) {
  const hash = crypto.createHash("md5").update(strId).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

async function batchEmbed(texts) {
  try {
    const res = await fetch(`${ML_URL}/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(process.env.ML_SERVICE_TOKEN ? {Authorization: "Bearer " + process.env.ML_SERVICE_TOKEN} : {}) }, redirect: "error", signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ texts }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.model_name === "sentence-transformers:all-MiniLM-L6-v2" && data.dimensions === 384 ? data.embeddings : null;
  } catch {
    return null;
  }
}

async function main() {
  const taxonomy = JSON.parse(fs.readFileSync("shared/skills_taxonomy.json", "utf-8"));
  const seed = JSON.parse(fs.readFileSync("shared/seed_data.json", "utf-8"));

  console.log(`1/6 Upserting ${taxonomy.skills.length} canonical skills...`);
  const { error: skillErr } = await sb.from("skills").upsert(taxonomy.skills, { onConflict: "id" });
  if (skillErr) throw skillErr;
  if (process.argv.includes("--skills-only")) return;

  console.log(`2/6 Upserting ${seed.users.length} users & user_skills...`);
  const userRows = seed.users.map((u) => ({
    id: toUuid(u.id),
    email: u.email,
    full_name: u.full_name,
    role: u.role,
    department: u.department,
    graduation_year: u.graduation_year,
    bio: u.bio,
    github_username: u.github_username,
    github_repos: { languages: u.github_languages, summaries: u.github_repo_summaries },
    availability_hours_per_week: u.availability_hours_per_week,
    is_available: u.is_available,
    past_activity_score: u.past_activity_score,
    is_adult_confirmed: u.is_adult_confirmed,
    consent_given: u.consent_given,
    created_at: u.created_at,
  }));
  const { error: uErr } = await sb.from("users").upsert(userRows, { onConflict: "email" });
  if (uErr) throw uErr;

  const userSkillRows = [];
  for (const u of seed.users) {
    for (const sid of u.skills) {
      userSkillRows.push({ user_id: toUuid(u.id), skill_id: sid, source: "both", proficiency: 4 });
    }
  }
  const { error: usErr } = await sb.from("user_skills").upsert(userSkillRows, { onConflict: "user_id,skill_id" });
  if (usErr) throw usErr;

  console.log(`3/6 Upserting ${seed.projects.length} projects...`);
  const projRows = seed.projects.map((p) => ({
    id: toUuid(p.id),
    owner_id: toUuid(p.owner_id),
    title: p.title,
    summary: p.summary,
    skills: p.skills || [],
    description: p.description,
    category: p.category,compensation:p.compensation??null,
    repo_url: p.repo_url,
    approval_status: p.approval_status,
    project_created_at: p.project_created_at,
    push_events_90d: p.push_events_90d,
    active_contributors_90d: p.active_contributors_90d,
    longest_gap_days_90d: p.longest_gap_days_90d,
    avg_issue_response_hours_90d: p.avg_issue_response_hours_90d,
  }));
  const { error: pErr } = await sb.from("projects").upsert(projRows, { onConflict: "id" });
  if (pErr) throw pErr;

  console.log(`4/6 Upserting ${seed.openings.length} openings & opening_skills...`);
  const openRows = seed.openings.map((o) => ({
    id: toUuid(o.id),
    project_id: toUuid(o.project_id),
    owner_id: toUuid(o.owner_id),
    title: o.title,
    description: o.description,
    opening_type: o.opening_type,compensation:o.compensation??null,
    team_size: o.team_size,
    min_hours_per_week: o.min_hours_per_week,
    status: o.status,
    approval_status: o.approval_status,
    created_at: o.created_at,
  }));
  const { error: oErr } = await sb.from("openings").upsert(openRows, { onConflict: "id" });
  if (oErr) throw oErr;

  const openSkillRows = [];
  for (const o of seed.openings) {
    for (const sid of o.required_skills) {
      openSkillRows.push({ opening_id: toUuid(o.id), skill_id: sid, is_required: true });
    }
  }
  const { error: osErr } = await sb.from("opening_skills").upsert(openSkillRows, { onConflict: "opening_id,skill_id" });
  if (osErr) throw osErr;

  console.log(`5/6 Upserting applications, ratings, reports, and SUS responses...`);
  await sb.from("applications").upsert(
    seed.applications.map((a) => ({
      id: toUuid(a.id),
      opening_id: toUuid(a.opening_id),
      applicant_id: toUuid(a.applicant_id),
      cover_note: a.cover_note,
      status: a.status,
      created_at: a.created_at,
    })),
    { onConflict: "opening_id,applicant_id" }
  ).throwOnError();

  await sb.from("ratings").upsert(
    seed.ratings.map((r) => ({
      id: toUuid(r.id),
      rater_user_id: toUuid(r.rater_user_id),
      target_opening_id: toUuid(r.target_opening_id),
      method_name: r.method_name,
      shown_rank: r.shown_rank,
      relevance_score: r.relevance_score,
      created_at: r.created_at,
    })),
    { onConflict: "rater_user_id,target_opening_id,method_name" }
  ).throwOnError();

  await sb.from("reports").upsert(
    seed.reports.map((rep) => ({
      id: toUuid(rep.id),
      reporter_id: toUuid(rep.reporter_id),
      target_type: rep.target_type,
      target_id: toUuid(rep.target_id),
      reason: rep.reason,
      status: rep.status,
      admin_note: rep.admin_note,
      created_at: rep.created_at,
    })),
    { onConflict: "id" }
  ).throwOnError();

  await sb.from("sus_responses").upsert(
    seed.sus_responses.map((s) => ({
      id: toUuid(s.id),
      participant_code: s.participant_code,
      answers: s.answers,
      sus_score: s.sus_score,
      comments: s.comments,
      created_at: s.created_at,
    })),
    { onConflict: "id" }
  ).throwOnError();

  console.log("6/6 Generating all-MiniLM-L6-v2 embeddings into pgvector...");
  const userTexts = seed.users.map((u) => `${u.department}\n${u.bio}\nSkills: ${u.skills.join(", ")}`);
  const openingTexts = seed.openings.map((o) => `${o.title}\n${o.opening_type}\n${o.description}\nSkills: ${o.required_skills.join(", ")}`);
  const [userVecs, openingVecs] = await Promise.all([batchEmbed(userTexts), batchEmbed(openingTexts)]);

  if (userVecs && openingVecs) {
    const embRows = [
      ...seed.users.map((u, idx) => ({
        entity_type: "user",
        entity_id: toUuid(u.id),
        model_name: "all-MiniLM-L6-v2",
        embedding: userVecs[idx],
      })),
      ...seed.openings.map((o, idx) => ({
        entity_type: "opening",
        entity_id: toUuid(o.id),
        model_name: "all-MiniLM-L6-v2",
        embedding: openingVecs[idx],
      })),
    ];
    const { error: eErr } = await sb.from("embeddings").upsert(embRows, { onConflict: "entity_type,entity_id,model_name" });
    if (eErr) throw eErr;
    console.log(`Stored ${embRows.length} 384-dim vectors in public.embeddings.`);
  } else {
    console.log("Skipped pgvector embedding backfill (start ML service on :8001 to backfill vectors).");
  }

  console.log("Supabase seeding complete!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
