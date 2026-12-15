import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import net from "node:net";
import { setTimeout as wait } from "node:timers/promises";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "syncstack-test-"));
const cwd = path.join(tmp, "web");
fs.mkdirSync(cwd);
fs.cpSync(".next", cwd + "/.next", {
  recursive: true,
  filter: (src) => path.basename(src) !== "cache",
});
fs.symlinkSync(path.resolve("node_modules"), cwd + "/node_modules");
fs.copyFileSync("package.json", cwd + "/package.json");
fs.mkdirSync(tmp + "/shared");
fs.copyFileSync("../shared/seed_data.json", tmp + "/shared/seed_data.json");
// The test server never sends user data to GitHub.
fs.writeFileSync(
  path.join(tmp, "github.cjs"),
  `
const original=globalThis.fetch;
globalThis.fetch=(url,...opts)=>{
 if(String(url)==="http://127.0.0.1:1/health/predict") {
   const {project_id}=JSON.parse(opts[0].body);
   return Promise.resolve(Response.json({project_id, eligible:true, health_score:81, reasons:[]}));
 }
 if(String(url).startsWith("https://api.github.com/users/"))return Promise.resolve(Response.json([{name:"demo",description:null,language:"Python",topics:["ts","repo-topic-outside-catalog"],fork:false,stargazers_count:1},{name:"fork",fork:true}]));
 return original(url,...opts);
};`,
);
const probe = net.createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const port = probe.address().port;
probe.close();
await once(probe, "close");
const origin = "http://127.0.0.1:" + port;
const child = spawn(
  process.execPath,
  [
    "--require",
    path.join(tmp, "github.cjs"),
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    String(port),
  ],
  {
    cwd,
    stdio: "inherit",
    env: {
      PATH: process.env.PATH,
      HOME: tmp,
      NEXT_TELEMETRY_DISABLED: "1",
      SYNCSTACK_DEMO: "1",
      ML_SERVICE_URL: "http://127.0.0.1:1/",
    },
  },
);
let cookie = "",
  checks = 0;
async function request(
  route,
  status,
  body,
  method = body === undefined ? "GET" : "POST",
  headers = {},
) {
  const r = await fetch(origin + "/api/" + route, {
    method,
    headers: { cookie, "content-type": "application/json", origin, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  assert.equal(r.status, status, method + " " + route);
  assert.match(r.headers.get("cache-control") || "", /no-store/);
  if (r.headers.has("set-cookie")) {
    const value = r.headers.get("set-cookie");
    if (body?.action === "logout")
      assert.match(value, /^syncstack_user_id=;.*Expires=Thu, 01 Jan 1970/i);
    else assert.match(value, /HttpOnly/i);
    cookie = value.split(";")[0];
  }
  checks++;
  return r.json();
}
try {
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw Error("Local server exited");
    try {
      await fetch(origin + "/auth");
      break;
    } catch {
      await wait(100);
    }
  }
  const { demoUsers } = await request("auth", 200);
  assert.ok(demoUsers.every((u) => !("email" in u) && !("bio" in u)));
  const admin = demoUsers.find((u) => u.role === "admin");
  const opening = (await request("openings", 200)).openings.find(
    (o) => o.status === "open" && o.approval_status === "approved",
  );
  const signup = {
    action: "signup",
    email: "test@example.invalid",
    full_name: "Test Student",
    consent_given: true,
    is_adult_confirmed: true,
  };
  await request("auth", 400, { ...signup, consent_given: false });
  await request("auth", 400, { ...signup, is_adult_confirmed: false });
  await request("auth", 400, { ...signup, skills: ["not-in-catalog"] });
  await request("auth", 400, {
    action: "login_email",
    email: signup.email,
    password: "short",
  });
  const student = (await request("auth", 201, signup)).user;
  await request("auth", 409, signup);
  await request("admin", 403);
  await request(
    "admin",
    403,
    { kind: "project", id: opening.project_id, status: "approved" },
    "PATCH",
  );
  await request("profile", 400, { skills: ["not-in-catalog"] }, "PATCH");
  await request("admin", 404, {
    target_type: "project",
    target_id: "missing",
    reason: "Test",
  });
  await request("recommend?mode=students", 400);
  await request("evaluate?action=unknown", 400);
  await request("recommend?mode=invalid", 400);
  await request("recommend?topK=0", 400);
  await request("recommend?studentId=" + admin.id, 403);
  const ranked = await request("recommend?method=embeddings&topK=2", 200);
  assert.equal(ranked.simplified, true);
  assert.equal(ranked.items.length, 2);
  assert.equal(ranked.student.email, undefined);
  const directory = await request("projects?directory=1", 200);
  assert.ok(
    directory.projects.length &&
      directory.projects.every((p) => !("health" in p)),
  );
  await request("evaluate", 400, {
    target_opening_id: opening.id,
    source_methods: ["hybrid", "hybrid"],
    relevance_score: 1,
  });
  await request("team", 404, { opening_id: "missing" });
  await request("health-score", 400, {
    age_days: 91,
    longest_gap_days_90d: 91,
  });
  await request("profile", 403, { id: admin.id, bio: "test" }, "PATCH");
  await request("profile", 400, { availability_hours_per_week: 100 }, "PATCH");
  await request("profile", 403, { bio: "test" }, "PATCH", {
    origin: "https://other.invalid",
  });
  await request("profile", 400, "{", "PATCH");
  await request("profile", 415, "{}", "PATCH", {
    "content-type": "text/plain",
  });
  await request("profile", 413, { bio: "x".repeat(34000) }, "PATCH");
  const profile = (
    await request("profile", 200, { bio: "Testing", role: "admin" }, "PATCH")
  ).user;
  assert.equal(profile.full_name, student.full_name);
  assert.equal(profile.role, "student");
  await request("openings", 403, {
    project_id: opening.project_id,
    title: "Role",
    description: "Test",
  });
  await request("sus", 400, { answers: Array(10).fill(2.5) });
  assert.equal((await request("sus", 200)).responses, undefined);
  const app = (await request("applications", 201, { opening_id: opening.id }))
    .application;
  await request("applications", 409, { opening_id: opening.id });
  const accept = { id: app.id, status: "accepted" };
  await request("applications", 403, accept, "PATCH");
  await request("projects", 400, {
    title: "Test",
    description: "Test",
    category: "paid_project",
  });
  const project = (
    await request("projects", 201, { title: "Test", description: "Test" })
  ).project;
  const login = (userId) =>
    request("auth", 200, { action: "login_demo", userId });
  // The recommendation engine is offline, but health prediction is available.
  const ready = await request(
    "projects?healthFor=proj-001&healthFor=proj-002",
    200,
  );
  assert.deepEqual(
    ready.projects.map((p) => p.health.health_score),
    [81, 81],
  );
  const incomplete = await request("health-score", 200, { age_days: 120 });
  assert.match(incomplete.message, /incomplete/);
  const healthQuery = "projects?healthFor=" + encodeURIComponent(project.id);
  const { projects: scores } = await request(
    healthQuery + "&healthFor=" + encodeURIComponent(project.id),
    200,
  );
  assert.equal(scores.length, 1);
  assert.deepEqual(Object.keys(scores[0]).sort(), ["age_days", "health", "id"]);
  assert.equal(scores[0].health.eligible, false);
  await request(
    "projects?" +
      Array.from({ length: 25 }, (_, i) => "healthFor=" + i).join("&"),
    400,
  );
  await login(opening.owner_id);
  assert.deepEqual((await request(healthQuery, 200)).projects, []);
  await login(admin.id);
  await request("admin", 200);
  await request(
    "admin",
    200,
    { kind: "project", id: project.id, status: "approved" },
    "PATCH",
  );
  await login(opening.owner_id);
  await request("applications", 200, accept, "PATCH");
  await request("applications", 409, accept, "PATCH");
  await login(student.id);
  await request("openings", 400, {
    project_id: project.id,
    title: "Unknown",
    description: "Test",
    required_skills: ["not-in-catalog"],
  });
  await request("openings", 201, {
    project_id: project.id,
    title: "Approved project role",
    description: "Test",
  });
  assert.equal(
    (await request("applications?openingId=" + opening.id, 200)).applications[0]
      .status,
    "accepted",
  );
  const paid = {
    project_id: project.id,
    title: "Design",
    description: "Build a prototype",
    opening_type: "paid_project",
  };
  await request("openings", 400, paid);
  const terms = "USD 500 fixed";
  const paidProject = (
    await request("projects", 201, {
      title: "Paid design project",
      description: "Prototype",
      category: "paid_project",
      compensation: terms,
    })
  ).project;
  assert.equal(paidProject.compensation, terms);
  const posted = await request("openings", 201, {
    ...paid,
    compensation: terms,
  });
  assert.equal(posted.opening.compensation, terms);
  const results = await request("openings?type=paid_project", 200);
  assert(
    results.openings.some(
      (o) => o.id === posted.opening.id && o.compensation === terms,
    ),
  );
  const imported = await request("profile", 200, {
    github_username: "syncstack-fixture",
  });
  assert.equal(imported.importedReposCount, 1);
  assert.deepEqual(imported.user.skills, ["python", "typescript"]);
  const reportIds = [];
  for (const reason of ["Broken listing", "Duplicate listing"]) {
    const result = await request("admin", 201, {
      target_type: "opening",
      target_id: opening.id,
      reason,
    });
    reportIds.push(result.report.id);
  }
  const feedback = await request("sus", 201, {
    answers: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1],
    comments: "test",
  });
  assert.equal(feedback.entry.sus_score, 100);
  for (const relevance_score of [0, 1, 2])
    await request("evaluate", 201, {
      target_opening_id: opening.id,
      relevance_score,
      source_methods: ["hybrid"],
      shown_rank: 1,
    });
  await request("recommend?mode=students&openingId=" + opening.id, 403);
  await login(admin.id);
  const moderation = await request("admin", 200);
  assert(moderation.pendingOpenings.some((o) => o.id === posted.opening.id));
  for (const [kind, id, status] of [
    ["report", reportIds[0], "resolved"],
    ["report", reportIds[1], "dismissed"],
    ["project", paidProject.id, "rejected"],
    ["opening", posted.opening.id, "approved"],
    [
      "opening",
      moderation.pendingOpenings.find(
        (o) => o.project_id === project.id && o.id !== posted.opening.id,
      ).id,
      "rejected",
    ],
  ]) {
    await request("admin", 200, { kind, id, status }, "PATCH");
  }
  const moderated = await request("admin", 200);
  assert.equal(
    moderated.reports.find((r) => r.id === reportIds[0]).status,
    "resolved",
  );
  assert.equal(
    moderated.reports.find((r) => r.id === reportIds[1]).status,
    "dismissed",
  );
  await login(demoUsers[0].id);
  const other = await request("applications", 201, {
    opening_id: posted.opening.id,
  });
  await login(student.id);
  await request(
    "applications",
    200,
    { id: other.application.id, status: "rejected" },
    "PATCH",
  );
  const ownMatches = await request("recommend?topK=50", 200);
  assert.ok(ownMatches.items.every((i) => i.opening.owner_id !== student.id));
  await login(demoUsers[1].id);
  const pending = (
    await request("applications", 201, { opening_id: posted.opening.id })
  ).application;
  const withdrawal = { id: pending.id, status: "withdrawn" };
  await login(student.id);
  await request("applications", 403, withdrawal, "PATCH");
  await login(demoUsers[1].id);
  await request("applications", 200, withdrawal, "PATCH");
  await request("applications", 409, withdrawal, "PATCH");
  await request("applications", 409, { opening_id: posted.opening.id });
  await request("auth", 200, { action: "logout" });
  assert.equal((await request("auth", 200)).currentUser, null);
  console.log(checks + " isolated API checks passed");
} finally {
  if (child.exitCode === null) {
    child.kill();
    await once(child, "exit");
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}
