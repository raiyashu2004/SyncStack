import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import { createSusResponseRecord, getAllData } from "@/lib/repo";

async function handleGET() {
  const data = await getAllData("sus");
  const responses = data.sus_responses;
  const meanScore =
    responses.length > 0
      ? Number(
          (
            responses.reduce((acc, r) => acc + r.sus_score, 0) /
            responses.length
          ).toFixed(1),
        )
      : 0;
  return NextResponse.json({ meanScore, count: responses.length });
}

async function handlePOST(req: Request) {
  const body = await req.json();
  const answers = body.answers as number[];
  if (
    !Array.isArray(answers) ||
    answers.length !== 10 ||
    answers.some((a) => a < 1 || a > 5)
  ) {
    return NextResponse.json(
      { error: "All 10 SUS items must be rated from 1 to 5." },
      { status: 400 },
    );
  }

  const susScore =
    answers.reduce(
      (acc, val, idx) => acc + (idx % 2 === 0 ? val - 1 : 5 - val),
      0,
    ) * 2.5;

  const data = await getAllData("sus");
  const entry = await createSusResponseRecord(
    String(
      body.participant_code || `P-${data.sus_responses.length + 1}`,
    ).trim(),
    answers,
    susScore,
    String(body.comments || "").trim(),
  );
  return NextResponse.json({ entry }, { status: 201 });
}

export const GET = endpoint("sus", handleGET);

export const POST = endpoint("sus", handlePOST);
