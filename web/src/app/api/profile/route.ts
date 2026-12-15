import { endpoint } from "@/lib/api";
import { NextResponse } from "next/server";
import { getActiveUser, saveUserProfile } from "@/lib/repo";
import {
  getAllSkills,
  catalogSkills,
  unknownSkills,
  getSkillDisplayName,
  normalizeSkillList,
} from "@/lib/taxonomy";

async function handleGET(req: Request) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("id");

  const user = await getActiveUser();
  if (userId && userId !== user.id)
    return NextResponse.json({ error: "Private profile." }, { status: 403 });

  if (!user) {
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  }

  return NextResponse.json({
    user,
    displaySkills: user.skills.map((s) => ({
      id: s,
      name: getSkillDisplayName(s),
    })),
    taxonomy: getAllSkills(),
  });
}

async function handlePATCH(req: Request) {
  const body = await req.json();
  const current = await getActiveUser();
  if (body.id && body.id !== current.id)
    return NextResponse.json({ error: "Private profile." }, { status: 403 });
  const targetId = current.id;
  if (body.skills && unknownSkills(body.skills).length)
    return NextResponse.json(
      { error: "Choose skills from the catalog." },
      { status: 400 },
    );

  const updated = await saveUserProfile(targetId, {
    full_name: body.full_name,
    department: body.department,
    graduation_year: body.graduation_year,
    bio: body.bio,
    github_username: body.github_username,
    availability_hours_per_week:
      body.availability_hours_per_week !== undefined
        ? Math.max(0, Math.min(80, Number(body.availability_hours_per_week)))
        : undefined,
    is_available:
      body.is_available !== undefined ? Boolean(body.is_available) : undefined,
    skills: Array.isArray(body.skills)
      ? normalizeSkillList(body.skills)
      : undefined,
  });

  if (!updated) {
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  }
  return NextResponse.json({ user: updated });
}

async function handlePOST(req: Request) {
  const body = await req.json();
  const username = String(body.github_username || "")
    .trim()
    .replace(/^@/, "");
  if (!username) {
    return NextResponse.json(
      { error: "GitHub username is required." },
      { status: 400 },
    );
  }

  try {
    const ghRes = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=12`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "SyncStack-Student-Platform",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
        redirect: "error",
      },
    );

    if (!ghRes.ok) {
      return NextResponse.json(
        {
          error: `GitHub API returned ${ghRes.status}. Verify the username is public.`,
        },
        { status: ghRes.status === 404 ? 404 : 502 },
      );
    }

    const repos = (await ghRes.json()) as Array<{
      name: string;
      description: string | null;
      language: string | null;
      topics?: string[];
      stargazers_count: number;
      fork: boolean;
    }>;

    const ownRepos = repos.filter((r) => !r.fork).slice(0, 8);
    const detectedRaw: string[] = [];
    const summaries: string[] = [];

    for (const r of ownRepos) {
      if (r.language) detectedRaw.push(r.language);
      if (Array.isArray(r.topics)) detectedRaw.push(...r.topics);
      const desc = r.description ? `: ${r.description}` : "";
      summaries.push(
        `${r.name}${desc} (${r.language || "Multi"}, ★${r.stargazers_count})`,
      );
    }

    const normalizedDetected = catalogSkills(detectedRaw);
    const current = await getActiveUser();
    const mergedSkills = catalogSkills([
      ...current.skills,
      ...normalizedDetected,
    ]).slice(0, 64);
    const activityBoost = Math.min(
      0.98,
      Math.max(current.past_activity_score, 0.45 + ownRepos.length * 0.06),
    );

    const updated = await saveUserProfile(current.id, {
      github_username: username,
      github_languages: [
        ...new Set(ownRepos.map((r) => r.language).filter(Boolean) as string[]),
      ],
      github_repo_summaries: summaries,
      skills: mergedSkills,
      past_activity_score: Number(activityBoost.toFixed(2)),
    });

    return NextResponse.json({
      user: updated,
      importedReposCount: ownRepos.length,
      detectedSkills: normalizedDetected.map((id) => ({
        id,
        name: getSkillDisplayName(id),
      })),
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Unable to reach GitHub API right now. Check network connectivity.",
      },
      { status: 502 },
    );
  }
}

export const GET = endpoint("profile", handleGET);

export const PATCH = endpoint("profile", handlePATCH);

export const POST = endpoint("profile", handlePOST);
