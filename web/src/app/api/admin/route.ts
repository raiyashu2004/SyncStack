import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import {
  applyModerationAction,
  createReportRecord,
  getActiveUser,
  getAllData,
  isSupabaseDbActive,
} from "@/lib/repo";
import { checkMlHealth } from "@/lib/ml-client";

async function handleGET() {
  const data = await getAllData("admin");
  const mlStatus = await checkMlHealth();
  return NextResponse.json({
    mlStatus,
    dbMode: isSupabaseDbActive() ? "supabase-postgres" : "local-json-demo",
    supabaseConfigured: isSupabaseDbActive(),
    stats: {
      users: data.users.length,
      projects: data.projects.length,
      openings: data.openings.length,
      applications: data.applications.length,
      ratings: data.ratings.length,
      susResponses: data.sus_responses.length,
    },
    pendingProjects: data.projects.filter(
      (p) => p.approval_status === "pending",
    ),
    pendingOpenings: data.openings.filter(
      (o) => o.approval_status === "pending",
    ),
    reports: data.reports,
  });
}

async function handlePOST(req: Request) {
  const body = await req.json();
  const current = await getActiveUser();
  const reason = String(body.reason || "").trim();

  if (!reason) {
    return NextResponse.json(
      { error: "Please provide a reason for the report." },
      { status: 400 },
    );
  }

  const directory = await getAllData();
  const targets =
    body.target_type === "project"
      ? directory.projects
      : body.target_type === "user"
        ? directory.users
        : directory.openings;
  if (!targets.some((t) => t.id === body.target_id))
    return NextResponse.json(
      { error: "Report target not found." },
      { status: 404 },
    );
  const report = await createReportRecord(
    current.id,
    (["project", "opening", "user"].includes(body.target_type)
      ? body.target_type
      : "opening") as "project" | "opening" | "user",
    String(body.target_id || ""),
    reason,
  );
  return NextResponse.json({ report }, { status: 201 });
}

async function handlePATCH(req: Request) {
  const body = await req.json();
  if (!["project", "opening", "report"].includes(body.kind)) {
    return NextResponse.json(
      { error: "Unknown moderation kind." },
      { status: 400 },
    );
  }
  const ok = await applyModerationAction(
    body.kind,
    String(body.id || ""),
    String(body.status || ""),
    String(body.admin_note || ""),
  );
  if (!ok) {
    return NextResponse.json(
      { error: "Target record not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true });
}

export const GET = endpoint("admin", handleGET);

export const POST = endpoint("admin", handlePOST);

export const PATCH = endpoint("admin", handlePATCH);
