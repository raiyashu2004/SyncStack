import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite({ extensions: { vector } });
try {
  await db.exec(
    `create role service_role bypassrls;create role anon;create role authenticated;create schema extensions;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';`,
  );
  for (const file of [
    "001_initial_schema",
    "002_server_boundary",
    "003_moderation",
    "004_paid_projects",
  ])
    await db.exec(
      fs.readFileSync("../supabase/migrations/" + file + ".sql", "utf8"),
    );
  await db.exec("set role service_role");
  const query = async (sql) => (await db.query(sql)).rows[0];
  const { id: u } = await query(
    "insert into public.users(email,full_name) values ('test@example.invalid','Test') returning id",
  );
  const { id: p } = await query(
    `insert into public.projects(owner_id,title,summary,description,category,approval_status) values ('${u}','Test','Test','Test','project','approved') returning id`,
  );
  await query(
    "insert into public.skills(id,name,category) values('python','Python','Language')",
  );
  await query(
    `select public.save_profile('${u}','{"bio":"updated","role":"admin"}',array['python'])`,
  );
  await assert.rejects(
    query(
      `select public.save_profile('${u}','{"bio":"changed"}',array['unknown'])`,
    ),
    { code: "23503" },
  );
  await assert.rejects(
    query(
      `select * from public.publish_opening('${u}','${p}','Paid','Description','paid_project',3,10,array['python'])`,
    ),
    { code: "23514" },
  );
  assert.equal(
    (
      await query(
        `select compensation from public.publish_opening('${u}','${p}','Paid','Description','paid_project',3,10,array['python'],'USD 500 fixed')`,
      )
    ).compensation,
    "USD 500 fixed",
  );
  const { id: o } = await query(
    `select id from public.publish_opening('${u}','${p}','Test','Description','project',3,10,array['python'])`,
  );
  assert.deepEqual(
    await query(
      "select role,bio,has_table_privilege('authenticated','public.users','UPDATE') as permitted from public.users",
    ),
    { role: "student", bio: "updated", permitted: false },
  );
  const review = () =>
    query(
      `select public.review_item('${u}','opening','${o}','approved','') as ok`,
    );
  await assert.rejects(review(), { code: "42501" });
  await query(`update public.users set role='admin' where id='${u}'`);
  assert.equal((await review()).ok, true);
  assert.equal((await review()).ok, false);
  assert.equal(
    (await query("select count(*)::int as n from public.moderation_events")).n,
    1,
  );
  console.log(
    "Database migration, service RPC, role boundary, rollback passed",
  );
} catch (e) {
  console.log(e.message, e.detail, e.position);
  process.exitCode = 1;
}
await db.close();
