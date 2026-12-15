import { mlFetch } from "./ml-fetch";
import { getSkillDisplayName, normalizeSkillList } from "./taxonomy";
import type {
  HealthPrediction,
  MethodName,
  OpeningRecord,
  RatingRecord,
  RecommendationItem,
  UserProfile,
} from "./types";

const ML_URL = process.env.ML_SERVICE_URL?.trim().replace(/\/+$/, "") || "http://127.0.0.1:8001";

function toStudentPayload(u: UserProfile) {
  return {
    id: u.id,
    full_name: "", // Names are resolved locally after ranking.
    bio: u.bio,
    department: u.department,
    skills: u.skills,
    github_languages: u.github_languages,
    github_repo_summaries: u.github_repo_summaries,
    availability_hours_per_week: u.availability_hours_per_week,
    is_available: u.is_available,
    past_activity_score: u.past_activity_score,
  };
}

function toOpeningPayload(o: OpeningRecord) {
  return {
    id: o.id,
    project_id: o.project_id,
    title: o.title,
    description: o.description,
    project_summary: o.project_summary,
    opening_type: o.opening_type,
    required_skills: o.required_skills,
    team_size: o.team_size,
    min_hours_per_week: o.min_hours_per_week,
  };
}

function fallbackTagOverlapRecommend(
  student: UserProfile,
  openings: OpeningRecord[],
  method: MethodName
): { method: MethodName; embedding_backend: string; items: RecommendationItem[] } {
  const sSkills = new Set(normalizeSkillList([...student.skills, ...student.github_languages]));
  const items: RecommendationItem[] = openings.map((o) => {
    const oSkills = normalizeSkillList(o.required_skills);
    const oSet = new Set(oSkills);
    const matched = oSkills.filter((s) => sSkills.has(s));
    const missing = oSkills.filter((s) => !sSkills.has(s));
    const cov = oSet.size > 0 ? matched.length / oSet.size : 0;
    const union = new Set([...sSkills, ...oSet]).size;
    const jacc = union > 0 ? matched.length / union : 0;
    const tagScore = Number((0.7 * cov + 0.3 * jacc).toFixed(4));
    const avail = student.is_available
      ? Math.min(1, student.availability_hours_per_week / Math.max(1, o.min_hours_per_week))
      : 0;
    const hybrid = Number(
      (0.55 * tagScore + 0.25 * avail + 0.2 * student.past_activity_score).toFixed(4)
    );
    const matchedNames = matched.map(getSkillDisplayName);
    const missingNames = missing.map(getSkillDisplayName);
    return {
      target_id: o.id,
      score: method === "tag_overlap" ? tagScore : hybrid,
      method,
      reason: `Matched ${matchedNames.length}/${oSkills.length} required skills (${matchedNames.slice(0, 3).join(", ") || "none"}) [local fallback].`,
      matched_skills: matchedNames,
      missing_skills: missingNames,
      breakdown: {
        tag_overlap: tagScore,
        tfidf: tagScore,
        embeddings: tagScore,
        availability: Number(avail.toFixed(4)),
        activity: student.past_activity_score,
        hybrid,
      },
    };
  });
  items.sort((a, b) => b.score - a.score);
  return {
    method,
    embedding_backend: "ts-fallback (start ML service on :8001 for MiniLM)",
    items,
  };
}

export async function recommendOpeningsForStudent(
  student: UserProfile,
  openings: OpeningRecord[],
  method: MethodName = "hybrid",
  topK = 15
): Promise<{ method: MethodName; embedding_backend: string; items: RecommendationItem[] }> {
  try {
    const res = await mlFetch(`${ML_URL}/recommend/openings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        student: toStudentPayload(student),
        openings: openings.map(toOpeningPayload),
        method,
        top_k: topK,
      }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`ML service returned ${res.status}`);
    return await res.json();
  } catch {
    const fallback = fallbackTagOverlapRecommend(student, openings, method);
    return { ...fallback, items: fallback.items.slice(0, topK) };
  }
}

export async function recommendStudentsForOpening(
  opening: OpeningRecord,
  students: UserProfile[],
  method: MethodName = "hybrid",
  topK = 15
): Promise<{ method: MethodName; embedding_backend: string; items: RecommendationItem[] }> {
  try {
    const res = await mlFetch(`${ML_URL}/recommend/students`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        opening: toOpeningPayload(opening),
        students: students.map(toStudentPayload),
        method,
        top_k: topK,
      }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`ML service returned ${res.status}`);
    return await res.json();
  } catch {
    const oSet = new Set(normalizeSkillList(opening.required_skills));
    const items: RecommendationItem[] = students.map((st) => {
      const sSet = new Set(normalizeSkillList([...st.skills, ...st.github_languages]));
      const matched = [...oSet].filter((s) => sSet.has(s));
      const missing = [...oSet].filter((s) => !sSet.has(s));
      const tagScore = oSet.size > 0 ? matched.length / oSet.size : 0;
      const avail = st.is_available
        ? Math.min(1, st.availability_hours_per_week / Math.max(1, opening.min_hours_per_week))
        : 0;
      const hybrid = Number((0.6 * tagScore + 0.25 * avail + 0.15 * st.past_activity_score).toFixed(4));
      return {
        target_id: st.id,
        score: method === "tag_overlap" ? Number(tagScore.toFixed(4)) : hybrid,
        method,
        reason: `Matches ${matched.length}/${oSet.size} required skills (${matched.map(getSkillDisplayName).join(", ") || "none"}) [local fallback].`,
        matched_skills: matched.map(getSkillDisplayName),
        missing_skills: missing.map(getSkillDisplayName),
        breakdown: {
          tag_overlap: Number(tagScore.toFixed(4)),
          tfidf: Number(tagScore.toFixed(4)),
          embeddings: Number(tagScore.toFixed(4)),
          availability: Number(avail.toFixed(4)),
          activity: st.past_activity_score,
          hybrid,
        },
      };
    });
    items.sort((a, b) => b.score - a.score);
    return {
      method,
      embedding_backend: "ts-fallback (start ML service on :8001 for MiniLM)",
      items: items.slice(0, topK),
    };
  }
}

export async function fetchBlindMix(
  student: UserProfile,
  openings: OpeningRecord[],
  perMethodK = 3
) {
  const res = await mlFetch(`${ML_URL}/evaluate/blind-mix`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      student: toStudentPayload(student),
      openings: openings.map(toOpeningPayload),
      per_method_k: perMethodK,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`ML service returned ${res.status}`);
  return await res.json();
}

export async function evaluateRatings(
  students: UserProfile[],
  openings: OpeningRecord[],
  ratings: RatingRecord[],
  k = 5
) {
  const res = await mlFetch(`${ML_URL}/evaluate/recommendations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      students: students.map(toStudentPayload),
      openings: openings.map(toOpeningPayload),
      ratings: ratings.map((r) => ({
        rater_user_id: r.rater_user_id,
        target_opening_id: r.target_opening_id,
        method_name: r.method_name,
        shown_rank: r.shown_rank,
        relevance_score: r.relevance_score,
      })),
      k,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`ML service returned ${res.status}`);
  return await res.json();
}

export async function formTeamForOpening(
  opening: OpeningRecord,
  candidates: UserProfile[],
  teamSize?: number
) {
  const res = await mlFetch(`${ML_URL}/team/form`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      opening: toOpeningPayload(opening),
      candidates: candidates.map(toStudentPayload),
      team_size: teamSize ?? opening.team_size,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`ML service returned ${res.status}`);
  return await res.json();
}

export async function predictProjectHealth(
  payload: {
    project_id: string;
    age_days: number;
    push_events_90d: number | null;
    active_contributors_90d: number | null;
    longest_gap_days_90d: number | null;
    avg_issue_response_hours_90d: number | null;
  },
  batch?: { offline: boolean; retryable?: boolean },
): Promise<HealthPrediction> {
  const unavailable = (message: string): HealthPrediction => ({
    project_id: payload.project_id, eligible: false, message, reasons: [],
  });
  if (payload.age_days < 90)
    return unavailable(`Needs 90 days of history before getting a health score (${90 - payload.age_days} day(s) remaining).`);
  if ([payload.push_events_90d, payload.active_contributors_90d,
       payload.longest_gap_days_90d, payload.avg_issue_response_hours_90d]
      .some(value => value == null))
    return unavailable("First-90-day repository metrics are incomplete.");

  const offline = unavailable("Project health is temporarily unavailable. Try again later.");
  if (batch?.offline) return { ...offline, retryable: batch.retryable };
  function failure(retryable: boolean) {
    if (batch) {
      batch.offline = true;
      batch.retryable = retryable;
    }
    return { ...offline, retryable };
  }
  try {
    if (process.env.VERCEL && !process.env.ML_SERVICE_URL?.trim())
      throw new Error("Missing ML_SERVICE_URL");
    const res = await mlFetch(`${ML_URL}/health/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    }, 12000);
    if (!res.ok) {

      console.warn("Project health HTTP status", res.status);
      return res.status === 422 ? offline : failure(res.status >= 500 || res.status === 408);
    }
    const prediction = await res.json();
    if (typeof prediction?.eligible !== "boolean" ||
        (prediction.eligible && !Number.isFinite(prediction.health_score)))
      throw new Error("Invalid prediction");
    return prediction;
  } catch (error) {
    if (!batch?.offline) {
      const reason = error instanceof Error ? error.message : "";
      console.warn("Project health unavailable",
        ["Missing ML_SERVICE_URL", "ML transport not configured", "Invalid prediction"].includes(reason)
          ? reason : error instanceof Error ? error.name : "Network error");
    }
    return failure(error instanceof Error && ["TimeoutError", "AbortError", "TypeError", "SyntaxError"].includes(error.name));
  }
}

export async function fetchHealthBenchmark() {
  const res = await mlFetch(`${ML_URL}/health/benchmark`, { cache: "no-store" });
  if (!res.ok) throw new Error(`ML service returned ${res.status}`);
  return await res.json();
}

export async function checkMlHealth() {
  try {
    const res = await mlFetch(
      `${ML_URL}/health`,
      { cache: "no-store" },
      2500,
    );
    if (!res.ok) return { online: false };
    const data = await res.json();
    return { online: true, ...data };
  } catch {
    return { online: false };
  }
}
