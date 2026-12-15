import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import { fetchHealthBenchmark, predictProjectHealth } from "@/lib/ml-client";

async function handleGET() {
  try {
    const benchmark = await fetchHealthBenchmark();
    return NextResponse.json(benchmark);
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

async function handlePOST(req: Request) {
  const body = await req.json();
  const prediction = await predictProjectHealth({
    project_id: String(body.project_id || "custom-repo"),
    age_days: Number(body.age_days ?? 0),
    push_events_90d:
      body.push_events_90d !== undefined && body.push_events_90d !== null
        ? Number(body.push_events_90d)
        : null,
    active_contributors_90d:
      body.active_contributors_90d !== undefined &&
      body.active_contributors_90d !== null
        ? Number(body.active_contributors_90d)
        : null,
    longest_gap_days_90d:
      body.longest_gap_days_90d !== undefined &&
      body.longest_gap_days_90d !== null
        ? Number(body.longest_gap_days_90d)
        : null,
    avg_issue_response_hours_90d:
      body.avg_issue_response_hours_90d !== undefined &&
      body.avg_issue_response_hours_90d !== null
        ? Number(body.avg_issue_response_hours_90d)
        : null,
  });
  return NextResponse.json(prediction);
}

export const GET = endpoint("health-score", handleGET);

export const POST = endpoint("health-score", handlePOST);
