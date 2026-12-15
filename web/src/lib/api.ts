import { z } from "zod";
import { checkHost, live, Unauthorized } from "./session";
import { Conflict, getActiveUser, requestUser } from "./repo";

const id = z.string().trim().min(1).max(128);
const text = z.string().trim().max(5000);
const skills = z.array(z.string().trim().min(1).max(80)).max(64);
const category = z.enum(["project", "research_paper", "paid_project"]);
const method = z.enum(["hybrid", "tag_overlap", "tfidf", "embeddings"]);
const integer = (min: number, max: number) =>
  z.number().int().min(min).max(max);
const profile = z.object({
  id: id.optional(),
  full_name: id,
  department: text,
  graduation_year: integer(1900, 2150).nullable(),
  github_username: z.string().max(40),
  bio: text,
  availability_hours_per_week: integer(0, 80),
  is_available: z.boolean(),
  skills,
});
const consent = {
  is_adult_confirmed: z.literal(true),
  consent_given: z.literal(true),
};
const metrics = z.number().min(0).max(10000000).nullish();
const schemas: Record<string, z.ZodType> = {
  "auth:POST": z.discriminatedUnion("action", [
    z.object({ action: z.literal("login_demo"), userId: id }),
    z.object({ action: z.literal("logout") }),
    z.object({
      action: z.literal("oauth"),
      provider: z.enum(["github", "google"]),
      ...consent,
    }),
    z.object({
      action: z.literal("login_email"),
      is_adult_confirmed: z.boolean().optional(),
      consent_given: z.boolean().optional(),
      email: z.email().max(254),
      password: z.string().min(8).max(128),
    }),
    profile.partial().extend({
      action: z.literal("signup_email"),
      email: z.email().max(254),
      password: z.string().min(8).max(128),
      full_name: id,
      role: z.enum(["student", "owner"]).optional(),
      ...consent,
    }),
    profile.partial().extend({
      action: z.literal("signup"),
      email: z.email().max(254),
      full_name: id,
      role: z.enum(["student", "owner"]).optional(),
      ...consent,
    }),
  ]),
  "profile:PATCH": profile.partial(),
  "profile:POST": z.object({
    github_username: z.string().regex(/^@?[a-zA-Z0-9-]{1,39}$/),
  }),
  "projects:POST": z.object({
    title: id,
    summary: text.optional(),
    description: text.min(1),
    compensation: z.string().trim().max(100).optional(),
    category: category.optional(),
    repo_url: z
      .union([z.literal(""), z.url({ protocol: /^https$/ }).max(2048)])
      .optional(),
    skills: skills.optional(),
  }),
  "openings:POST": z.object({
    title: id,
    project_id: id,
    description: text.min(1),
    compensation: z.string().trim().max(100).optional(),
    opening_type: category.optional(),
    required_skills: skills.optional(),
    team_size: integer(1, 12).optional(),
    min_hours_per_week: integer(1, 40).optional(),
  }),
  "applications:POST": z.object({
    opening_id: id,
    cover_note: text.optional(),
  }),
  "applications:PATCH": z.object({
    id,
    status: z.enum(["accepted", "withdrawn", "rejected"]),
  }),
  "admin:POST": z.object({
    target_type: z.enum(["user", "opening", "project"]),
    target_id: id,
    reason: text.min(1),
  }),
  "admin:PATCH": z.union([
    z.object({
      id,
      kind: z.enum(["project", "opening"]),
      status: z.enum(["approved", "rejected"]),
    }),
    z.object({
      id,
      kind: z.literal("report"),
      status: z.enum(["resolved", "dismissed"]),
      admin_note: text.optional(),
    }),
  ]),
  "sus:POST": z.object({
    participant_code: z.string().max(100).optional(),
    answers: z.array(integer(1, 5)).length(10),
    comments: text.optional(),
  }),
  "team:POST": z.object({
    opening_id: id,
    team_size: integer(1, 20).optional(),
  }),
  "evaluate:POST": z.object({
    target_opening_id: id,
    source_methods: z.array(method).min(1).max(4).refine(values => new Set(values).size === values.length).optional(),
    method_name: method.optional(),
    shown_rank: integer(1, 1000).optional(),
    relevance_score: integer(0, 2),
  }),
  "health-score:POST": z.object({
    project_id: id.optional(),
    age_days: integer(0, 100000),
    push_events_90d: metrics,
    active_contributors_90d: metrics,
    longest_gap_days_90d: z.number().min(0).max(90).nullish(),
    avg_issue_response_hours_90d: metrics,
  }),
};

const buckets = new Map<string, { until: number; count: number }>();
function limited(key: string, max: number) {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.until <= now) buckets.delete(k);
    if (buckets.size > 5000 && !buckets.has(key)) return true;
  }
  const bucket = buckets.get(key);
  if (!bucket || bucket.until <= now) {
    buckets.set(key, { until: now + 60000, count: 1 });
    return false;
  }
  return ++bucket.count > max;
}
const fail = (status: number, error: string) =>
  Response.json({ error }, { status });
async function validated(req: Request, key: string) {
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return fail(415, "JSON required.");
  const reader = req.body?.getReader();
  if (!reader) return fail(400, "Missing body.");
  const bytes = new Uint8Array(32768);
  let offset = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (offset + value.length > bytes.length) {
      await reader.cancel();
      return fail(413, "Request too large.");
    }
    bytes.set(value, offset);
    offset += value.length;
  }
  let body;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset)));
  } catch {
    return fail(400, "Malformed JSON.");
  }
  const result = schemas[key]?.safeParse(body);
  if (!result?.success)
    return fail(400, "Check the submitted fields and try again.");
  return new Request(req.url, {
    method: req.method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(result.data),
  });
}

export function endpoint(
  name: string,
  handler: (req: Request) => Promise<Response>,
) {
  return async (req: Request) => {
    try {
      if (!(await checkHost())) return fail(403, "Invalid host.");
      if (req.url.length > 4096) return fail(414, "URL too long.");
      const write = req.method !== "GET";
      if (write) {
        const origin = req.headers.get("origin");
        const expected = live()
          ? process.env.APP_ORIGIN
          : "http://" + req.headers.get("host");
        if (
          (live() && !origin) ||
          (origin && origin !== expected) ||
          req.headers.get("sec-fetch-site") === "cross-site"
        )
          return fail(403, "Invalid origin.");
      }
      const user = name === "auth" ? null : await getActiveUser();
      if (name === "admin" && req.method !== "POST" && user?.role !== "admin")
        return fail(403, "Administrator access required.");
      const key = name + ":" + req.method;
      if (limited((user?.id || "public") + ":" + key, write ? 40 : 120))
        return fail(429, "Try again in a minute.");
      const input = write ? await validated(req, key) : req;
      if (input instanceof Response) return input;
      return user
        ? await requestUser.run(user, () => handler(input))
        : await handler(input);
    } catch (error) {
      if (error instanceof Unauthorized) return fail(401, "Please sign in.");
      if (error instanceof Conflict)
        return fail(409, "This record has already been submitted or reviewed.");
      console.error(
        "API failure",
        name,
        req.method,
        error instanceof Error ? error.name : "unknown",
      );
      return fail(503, "Service temporarily unavailable.");
    }
  };
}
