import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import {
  createApplicationRecord,
  getActiveUser,
  getAllData,
  updateApplicationRecord,
} from "@/lib/repo";

async function handleGET(req: Request) {
  const { searchParams } = new URL(req.url);
  const openingId = searchParams.get("openingId");
  const data = await getAllData("applications");
  const current = await getActiveUser();

  const apps = data.applications
    .filter((a) => {
      if (openingId && a.opening_id !== openingId) return false;
      const opening = data.openings.find((o) => o.id === a.opening_id);
      return (
        a.applicant_id === current.id ||
        opening?.owner_id === current.id ||
        current.role === "admin"
      );
    })
    .map((a) => {
      const applicant = data.users.find((u) => u.id === a.applicant_id);
      const opening = data.openings.find((o) => o.id === a.opening_id);
      return {
        ...a,
        applicant_name: applicant?.full_name || "Unknown",
        applicant_skills: applicant?.skills || [],
        opening_title: opening?.title || "Unknown opening",
      };
    });

  return NextResponse.json({ applications: apps, viewerId: current.id });
}

async function handlePOST(req: Request) {
  const body = await req.json();
  const data = await getAllData("applications");
  const current = await getActiveUser();

  const openingId = String(body.opening_id || "");
  const opening = data.openings.find((o) => o.id === openingId);
  if (!opening) {
    return NextResponse.json({ error: "Opening not found." }, { status: 404 });
  }

  if (
    opening.status !== "open" ||
    opening.approval_status !== "approved" ||
    opening.owner_id === current.id
  ) {
    return NextResponse.json(
      { error: "This opening is unavailable for applications." },
      { status: 403 },
    );
  }

  const existing = data.applications.find(
    (a) => a.opening_id === openingId && a.applicant_id === current.id,
  );
  if (existing) {
    return NextResponse.json(
      { error: "You have already applied to this opening." },
      { status: 409 },
    );
  }

  const application = await createApplicationRecord(
    openingId,
    current.id,
    String(body.cover_note || "").trim(),
  );
  return NextResponse.json({ application }, { status: 201 });
}

async function handlePATCH(req: Request) {
  const body = await req.json();
  const status = body.status as
    "pending" | "accepted" | "rejected" | "withdrawn";
  if (!["pending", "accepted", "rejected", "withdrawn"].includes(status)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }
  const [data, current] = await Promise.all([
    getAllData("applications"),
    getActiveUser(),
  ]);
  const record = data.applications.find((a) => a.id === body.id);
  if (!record) {
    return NextResponse.json(
      { error: "Application not found." },
      { status: 404 },
    );
  }
  if (record.status !== "pending")
    return NextResponse.json({ error: "Already reviewed." }, { status: 409 });
  const opening = data.openings.find((o) => o.id === record.opening_id);
  const allowed =
    status === "withdrawn"
      ? record.applicant_id === current.id
      : opening?.owner_id === current.id || current.role === "admin";
  if (!allowed) {
    return NextResponse.json({ error: "Permission denied." }, { status: 403 });
  }
  const application = await updateApplicationRecord(
    String(body.id || ""),
    status,
  );
  if (!application) {
    return NextResponse.json(
      { error: "Application not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ application });
}

export const GET = endpoint("applications", handleGET);

export const POST = endpoint("applications", handlePOST);

export const PATCH = endpoint("applications", handlePATCH);
