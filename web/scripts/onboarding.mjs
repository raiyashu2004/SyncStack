// Exercise the real profile setup and Supabase query builder. Replace HTTP only.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import ts from "typescript";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "syncstack-auth-"));
try {
  const lib = path.join(tmp, "web/src/lib");
  fs.mkdirSync(lib, { recursive: true });
  fs.mkdirSync(path.join(tmp, "shared"));
  fs.copyFileSync(
    "../shared/skills_taxonomy.json",
    path.join(tmp, "shared/skills_taxonomy.json"),
  );
  fs.symlinkSync(
    path.resolve("node_modules"),
    path.join(tmp, "web/node_modules"),
    "junction",
  );
  for (const name of ["supabase", "taxonomy", "onboarding"]) {
    const code = fs.readFileSync("src/lib/" + name + ".ts", "utf8");
    fs.writeFileSync(
      path.join(lib, name + ".js"),
      ts.transpileModule(code, {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
      }).outputText,
    );
  }
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.example.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "local-test";
  let current = null,
    failSkills = false;
  const writes = [];
  globalThis.fetch = async (url, init) => {
    const target = new URL(url);
    assert.equal(target.hostname, "db.example.invalid");
    if (init.method === "GET") {
      assert.equal(target.searchParams.get("auth_uid"), "eq.account");
      return Response.json(current ? [current] : []);
    }
    const row = JSON.parse(init.body);
    writes.push({ table: target.pathname, method: init.method, row });
    if (target.pathname.endsWith("/user_skills") && failSkills)
      return Response.json({ message: "Catalog unavailable" }, { status: 400 });
    return Response.json({ id: "member" });
  };
  const { ensureProfile } = createRequire(import.meta.url)(
    path.join(lib, "onboarding.js"),
  );
  const user = {
    id: "account",
    email: "student@example.invalid",
    user_metadata: {
      full_name: "Test Student",
      role: "owner",
      skills: ["py", "python", "ts", null, "unknown"],
      availability_hours_per_week: 17,
    },
  };
  assert.equal(await ensureProfile(user, false), false);
  assert.equal(writes.length, 0);
  assert.equal(await ensureProfile(user, true), true);
  assert.equal(writes[0].row.availability_hours_per_week, 17);
  assert.equal(writes[0].row.role, "owner");
  assert.equal(writes[0].row.auth_uid, "account");
  assert.deepEqual(writes[1].row, [
    { user_id: "member", skill_id: "python" },
    { user_id: "member", skill_id: "typescript" },
  ]);
  current = { id: "member", is_adult_confirmed: true, consent_given: true };
  assert.equal(await ensureProfile(user, false), true);
  assert.equal(writes.length, 2);
  current.consent_given = false;
  assert.equal(await ensureProfile(user, false), false);
  assert.equal(await ensureProfile(user, true), true);
  assert.equal(writes[2].method, "PATCH");
  assert.deepEqual(writes[2].row, {
    is_adult_confirmed: true,
    consent_given: true,
  });
  current = null;
  failSkills = true;
  user.user_metadata.role = "admin";
  user.user_metadata.availability_hours_per_week = 10000;
  assert.equal(await ensureProfile(user, true), "skills_pending");
  assert.equal(writes[3].row.role, "student");
  assert.equal(writes[3].row.availability_hours_per_week, 10);
  console.log(
    "Mocked onboarding passed – consent, role, hours, skills, existing profile and partial failure.",
  );
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
