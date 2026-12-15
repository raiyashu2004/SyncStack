import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import { getActiveUser, getAllData, saveBlindRatings } from "@/lib/repo";
import { evaluateRatings, fetchBlindMix } from "@/lib/ml-client";
import type { MethodName } from "@/lib/types";

async function handleGET(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action") || "benchmark";
  if (!["benchmark", "blind-mix"].includes(action))
    return NextResponse.json({error:"Unknown evaluation action."},{status:400});
  const data = await getAllData("evaluate");
  const current = await getActiveUser();

  if (action === "blind-mix") {
    const studentId = current.id;
    const student = data.users.find((u) => u.id === studentId) || current;
    const approved = data.openings.filter(
      (o) => o.approval_status === "approved",
    );
    try {
      const mix = await fetchBlindMix(student, approved, 3);
      return NextResponse.json({
        ...mix,
        existingRatings: data.ratings.filter(
          (r) => r.rater_user_id === student.id,
        ),
      });
    } catch {
      return NextResponse.json(
        {
          error:
            "This feature is temporarily unavailable. Please try again later.",
        },
        { status: 503 },
      );
    }
  }

  try {
    const report = await evaluateRatings(
      data.users.filter((u) => u.consent_given && u.is_adult_confirmed),
      data.openings.filter((o) => o.approval_status === "approved"),
      data.ratings,
      5,
    );
    return NextResponse.json({
      ...report,
      totalStoredRatings: data.ratings.length,
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "This feature is temporarily unavailable. Please try again later.",
        totalStoredRatings: data.ratings.length,
      },
      { status: 503 },
    );
  }
}

async function handlePOST(req: Request) {
  const body = await req.json();
  const current = await getActiveUser();

  const raterId = current.id;
  const openingId = String(body.target_opening_id || "");
  const sourceMethods = (
    Array.isArray(body.source_methods)
      ? body.source_methods
      : [body.method_name || "hybrid"]
  ) as MethodName[];
  const relevance = Number(body.relevance_score) as 0 | 1 | 2;
  const shownRank = Number(body.shown_rank || 1);

  if (
    !(await getAllData("evaluate")).openings.some(
      (o) => o.id === openingId && o.approval_status === "approved",
    ) ||
    ![0, 1, 2].includes(relevance)
  ) {
    return NextResponse.json(
      { error: "Valid opening ID and relevance (0, 1, or 2) are required." },
      { status: 400 },
    );
  }

  const totalRatings = await saveBlindRatings(
    raterId,
    openingId,
    sourceMethods,
    shownRank,
    relevance,
  );
  return NextResponse.json({ ok: true, totalRatings }, { status: 201 });
}

export const GET = endpoint("evaluate", handleGET);

export const POST = endpoint("evaluate", handlePOST);
