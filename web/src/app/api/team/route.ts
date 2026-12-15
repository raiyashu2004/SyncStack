import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import { getAllData } from "@/lib/repo";
import { formTeamForOpening } from "@/lib/ml-client";

async function handlePOST(req: Request) {
  const body = await req.json();
  const data = await getAllData("team");
  const opening = data.openings.find((o) => o.id === body.opening_id);

  if (
    !opening ||
    opening.approval_status !== "approved" ||
    opening.status !== "open"
  ) {
    return NextResponse.json({ error: "Opening not found." }, { status: 404 });
  }

  const candidates = data.users.filter(
    (u) =>
      u.is_adult_confirmed &&
      u.availability_hours_per_week > 0 &&
      u.consent_given &&
      u.is_available &&
      u.id !== opening.owner_id &&
      u.role !== "admin",
  );
  try {
    const result = await formTeamForOpening(
      opening,
      candidates,
      body.team_size,
    );
    const names = new Map(candidates.map((u) => [u.id, u.full_name]));
    const team = result.team.flatMap(
      (member: {
        student_id: string;
        added_skills: string[];
        recommendation_score: number;
        availability_hours_per_week: number;
      }) => {
        const full_name = names.get(member.student_id);
        return full_name
          ? [
              {
                full_name,
                added_skills: member.added_skills,
                recommendation_score: member.recommendation_score,
                availability_hours_per_week: member.availability_hours_per_week,
              },
            ]
          : [];
      },
    );
    return NextResponse.json({
      team,
      required_skills: result.required_skills,
      uncovered_skills: result.uncovered_skills,
      skill_coverage: result.skill_coverage,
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

export const POST = endpoint("team", handlePOST);
