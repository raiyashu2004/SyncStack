import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import { getActiveUser, getAllData } from "@/lib/repo";
import {
  recommendOpeningsForStudent,
  recommendStudentsForOpening,
} from "@/lib/ml-client";
import type { MethodName } from "@/lib/types";

async function handleGET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode") || "openings";
  const method = (searchParams.get("method") || "hybrid") as MethodName;
  const studentId = searchParams.get("studentId");
  const openingId = searchParams.get("openingId");
  const topK = Number(searchParams.get("topK") || "15");

  const data = await getAllData("recommend");
  const current = await getActiveUser();

  if (
    !["openings", "students"].includes(mode) ||
    (mode === "students" && !openingId) ||
    !Number.isInteger(topK) ||
    topK < 1 ||
    topK > 50 ||
    !["tfidf", "tag_overlap", "embeddings", "hybrid"].includes(method)
  )
    return NextResponse.json(
      { error: "Invalid ranking parameters." },
      { status: 400 },
    );
  if (studentId && studentId !== current.id)
    return NextResponse.json({ error: "Private matches." }, { status: 403 });
  if (mode === "students" && openingId) {
    const opening = data.openings.find((o) => o.id === openingId);
    if (!opening) {
      return NextResponse.json(
        { error: "Opening not found." },
        { status: 404 },
      );
    }
    if (opening.owner_id !== current.id && current.role !== "admin")
      return NextResponse.json(
        { error: "Owner access required." },
        { status: 403 },
      );
    const candidates = data.users.filter(
      (u) =>
        u.is_adult_confirmed &&
        u.consent_given &&
        u.is_available &&
        u.availability_hours_per_week > 0 &&
        u.role !== "admin" &&
        u.id !== opening.owner_id,
    );
    const result = await recommendStudentsForOpening(
      opening,
      candidates,
      method,
      topK,
    );
    const userMap = new Map(
      candidates.map(
        ({ id, full_name, department, availability_hours_per_week }) => [
          id,
          { id, full_name, department, availability_hours_per_week },
        ],
      ),
    );
    return NextResponse.json({
      method: result.method,
      simplified: result.embedding_backend?.startsWith("ts-fallback") ?? false,
      items: result.items.map((item) => ({
        ...item,
        student: userMap.get(item.target_id),
      })),
    });
  }

  const targetStudent = studentId
    ? data.users.find((u) => u.id === studentId) || current
    : current;
  const approvedProjects = new Set(
    data.projects
      .filter((p) => p.approval_status === "approved")
      .map((p) => p.id),
  );
  const approvedOpenings = data.openings.filter(
    (o) =>
      approvedProjects.has(o.project_id) &&
      o.owner_id !== current.id &&
      o.approval_status === "approved" &&
      o.status === "open",
  );
  const result = await recommendOpeningsForStudent(
    targetStudent,
    approvedOpenings,
    method,
    topK,
  );
  const openingMap = new Map(approvedOpenings.map((o) => [o.id, o]));

  return NextResponse.json({
    student: {
      full_name: targetStudent.full_name,
      is_available: targetStudent.is_available,
      availability_hours_per_week: targetStudent.availability_hours_per_week,
    },
    method: result.method,
    simplified: result.embedding_backend?.startsWith("ts-fallback") ?? false,
    items: result.items.map((item) => ({
      ...item,
      opening: openingMap.get(item.target_id),
    })),
  });
}

export const GET = endpoint("recommend", handleGET);
