// Read-only checks on the loopback demo with a running Python service.
// No login, external API calls, mutations or production host overrides.
import assert from "node:assert/strict";

const root = "http://127.0.0.1:3018";
async function read(path, body) {
  const response = await fetch(root + "/api/" + path, {
    redirect: "error",
    signal: AbortSignal.timeout(60000),
    ...(body
      ? {
          method: "POST",
          headers: { origin: root, "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  return response.json();
}
const auth = await read("auth");
assert.ok(
  !auth.supabaseConfigured && auth.demoUsers.length,
  "Requires npm run demo",
);
const directory = await read("projects?directory=1");
assert.ok(
  directory.projects.length &&
    directory.projects.every((p) => !("health" in p)),
);
const project = directory.projects.find(
  (p) =>
    p.age_days >= 90 &&
    p.push_events_90d != null &&
    p.avg_issue_response_hours_90d != null,
);
assert.ok(project, "Needs a mature seeded project");
const {
  projects: [{ health }],
} = await read("projects?healthFor=" + encodeURIComponent(project.id));
assert.ok(health.eligible && Number.isFinite(health.health_score));
assert.equal(health.reasons.length, 4);
const bench = await read("health-score");
assert.equal(bench.models.length, 4);
const { openings } = await read("openings");
const role = openings.find(
  (o) => o.status === "open" && o.approval_status === "approved",
);
const team = await read("team", { opening_id: role.id, team_size: 3 });
assert.equal(team.team.length, 3);
assert.ok(
  team.team.every(
    (m) => m.full_name && !("student_id" in m) && !("email" in m),
  ),
);
assert.ok(!("baselines" in team));
for (const method of ["hybrid", "tfidf", "tag_overlap", "embeddings"]) {
  const result = await read("recommend?topK=5&method=" + method);
  assert.equal(result.simplified, false, "Python ranking unavailable");
  assert.equal(result.items.length, 5);
  assert.equal(result.method, method);
  assert.ok(
    result.items.every(
      (m, i, a) =>
        m.opening &&
        m.score >= 0 &&
        m.score <= 1 &&
        (!i || m.score <= a[i - 1].score),
    ),
  );
}
const mix = await read("evaluate?action=blind-mix");
assert.ok(mix.items.length > 0 && mix.items.length <= 12);
assert.equal(
  new Set(mix.items.map((i) => i.opening_id)).size,
  mix.items.length,
);
const evaluation = await read("evaluate?action=benchmark");
assert.equal(evaluation.metrics.length, 4);
assert.ok(evaluation.test_user_count > 0);
for (const route of [
  "/",
  "/auth",
  "/projects",
  "/projects/" + project.id,
  "/openings",
  "/openings/" + role.id,
  "/recommendations",
  "/profile",
  "/team-builder",
  "/health-monitor",
  "/evaluate",
  "/sus",
]) {
  const res = await fetch(root + route, { redirect: "error" });
  assert.equal(res.status, 200, route);
  assert.match(await res.text(), /SyncStack/);
}
console.log(
  "Connected demo passed – 12 page responses, project health, benchmark, team, four rankings, blind mix and evaluation.",
);
