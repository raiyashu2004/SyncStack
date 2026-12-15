import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import { createProjectRecord, getActiveUser, getAllData } from "@/lib/repo";
import { predictProjectHealth } from "@/lib/ml-client";

async function handleGET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || "all";
  const includePending = searchParams.get("includePending") === "true";

  const data = await getAllData();
  const current = await getActiveUser();

  let projects = data.projects.filter((p) => {
    if (includePending && current.role === "admin") return true;
    if (p.approval_status === "approved") return true;
    return p.owner_id === current.id || current.role === "admin";
  });

  if (category !== "all") {
    projects = projects.filter((p) => p.category === category);
  }

  if (searchParams.get("mine") === "true")
    return NextResponse.json({
      projects: projects.filter(
        (p) => p.owner_id === current.id && p.approval_status === "approved",
      ),
    });
  const healthIds = new Set(searchParams.getAll("healthFor"));
  if (healthIds.size > 24)
    return NextResponse.json(
      { error: "Too many project IDs." },
      { status: 400 },
    );
  if (healthIds.size) projects = projects.filter((p) => healthIds.has(p.id));
  const countOpenings = (id: string) => data.openings.filter(
    (o) => o.project_id === id && o.status === "open" && o.approval_status === "approved",
  ).length;
  if (!healthIds.size && searchParams.get("directory") === "1")
    return NextResponse.json({
      projects: projects.map((p) => ({ ...p, openCount: countOpenings(p.id) })),
    });
  // Score directly. The recommendation model can be cold even when scoring is ready.
  const batch = { offline: false };
  const enriched = [];
  for (let start = 0; start < projects.length; start += start === 0 ? 1 : 6) {
    const chunk = await Promise.all(
      projects.slice(start, start + (start === 0 ? 1 : 6)).map(async (p) => {
        const health = await predictProjectHealth(
          {
            project_id: p.id,
            age_days: p.age_days,
            push_events_90d: p.push_events_90d,
            active_contributors_90d: p.active_contributors_90d,
            longest_gap_days_90d: p.longest_gap_days_90d,
            avg_issue_response_hours_90d: p.avg_issue_response_hours_90d,
          },
          batch,
        );
        if (healthIds.size) return { id: p.id, age_days: p.age_days, health };
        return { ...p, health, openCount: countOpenings(p.id) };
      }),
    );
    enriched.push(...chunk);
  }
  return NextResponse.json({ projects: enriched });
}

async function handlePOST(req: Request) {
  const body = await req.json();
  const current = await getActiveUser();
  const kind = body.category ?? "project";
  const compensation = kind === "paid_project" ? body.compensation : undefined;
  if (kind === "paid_project" && (!compensation || !/[1-9]/.test(compensation)))
    return NextResponse.json(
      { error: "Include the amount and payment schedule." },
      { status: 400 },
    );
  const title = String(body.title || "").trim();
  const description = String(body.description || "").trim();
  if (!title || !description) {
    return NextResponse.json(
      { error: "Project title and description are required." },
      { status: 400 },
    );
  }

  const project = await createProjectRecord(current, {
    title,
    summary: String(body.summary || description.slice(0, 120)),
    description,
    category: kind,
    compensation,
    repo_url: String(body.repo_url || ""),
    skills: Array.isArray(body.skills) ? body.skills : [],
  });
  return NextResponse.json({ project }, { status: 201 });
}

export const GET = endpoint("projects", handleGET);

export const POST = endpoint("projects", handlePOST);
