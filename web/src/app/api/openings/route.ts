import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import { createOpeningRecord, getActiveUser, getAllData } from "@/lib/repo";
import {
  normalizeSkill,
  normalizeSkillList,
  unknownSkills,
} from "@/lib/taxonomy";

async function handleGET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "all";
  const skill = searchParams.get("skill") || "";
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const maxHours = Number(searchParams.get("maxHours") || "0");

  const data = await getAllData();
  const current = await getActiveUser();

  let list = data.openings.filter(
    (o) =>
      o.approval_status === "approved" ||
      o.owner_id === current.id ||
      current.role === "admin",
  );

  if (type !== "all") {
    list = list.filter((o) => o.opening_type === type);
  }
  if (skill) {
    const norm = normalizeSkill(skill);
    list = list.filter((o) =>
      normalizeSkillList(o.required_skills).includes(norm),
    );
  }
  if (maxHours > 0) {
    list = list.filter((o) => o.min_hours_per_week <= maxHours);
  }
  if (q) {
    list = list.filter(
      (o) =>
        o.title.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        o.project_title.toLowerCase().includes(q) ||
        o.required_skills.some((s) => s.toLowerCase().includes(q)),
    );
  }

  return NextResponse.json({
    openings: list,
    canReview: list
      .filter((o) => current.role === "admin" || o.owner_id === current.id)
      .map((o) => o.id),
  });
}

async function handlePOST(req: Request) {
  const body = await req.json();
  const data = await getAllData();
  const current = await getActiveUser();

  const project = data.projects.find((p) => p.id === body.project_id);
  if (
    !project ||
    project.owner_id !== current.id ||
    project.approval_status !== "approved"
  )
    return NextResponse.json(
      { error: "Choose an approved project you own." },
      { status: 403 },
    );
  if (
    project.category === "paid_project" &&
    body.opening_type &&
    body.opening_type !== "paid_project"
  )
    return NextResponse.json(
      { error: "A paid project requires a paid opening." },
      { status: 400 },
    );
  const kind = body.opening_type ?? project.category;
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
      { error: "Opening title and description are required." },
      { status: 400 },
    );
  }

  const unknown = unknownSkills(body.required_skills ?? []);
  if (unknown.length)
    return NextResponse.json(
      {
        error:
          "Unrecognized skills: " +
          unknown.join(", ") +
          ". Use skills from the profile catalog.",
      },
      { status: 400 },
    );
  const opening = await createOpeningRecord(current, {
    project_id: project.id,
    project_title: project.title,
    project_summary: project.summary,
    title,
    description,
    opening_type: kind,
    compensation,
    required_skills: Array.isArray(body.required_skills)
      ? body.required_skills
      : [],
    team_size: Math.max(1, Math.min(12, Number(body.team_size || 3))),
    min_hours_per_week: Math.max(
      1,
      Math.min(40, Number(body.min_hours_per_week || 8)),
    ),
  });

  return NextResponse.json({ opening }, { status: 201 });
}

export const GET = endpoint("openings", handleGET);

export const POST = endpoint("openings", handlePOST);
