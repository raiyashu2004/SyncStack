import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseServerClient } from "@/lib/supabase";
import { checkHost, live, sessionClient } from "@/lib/session";

export async function GET(req: Request) {
  if (!live() || !(await checkHost()))
    return new Response(null, { status: 404 });
  const base = process.env.APP_ORIGIN!;
  const fail = () => NextResponse.redirect(base + "/auth?error=oauth_failed");
  const code = new URL(req.url).searchParams.get("code");
  const jar = await cookies();
  if (!code || jar.get("ss_consent")?.value !== "yes") return fail();
  jar.delete("ss_consent");
  const client = await sessionClient();
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail();
  const user = data.user;
  const db = getSupabaseServerClient()!;
  const existing = await db
    .from("users")
    .select("id")
    .eq("auth_uid", user.id)
    .maybeSingle();
  const consent = { is_adult_confirmed: true, consent_given: true };
  const role = user.user_metadata?.role === "owner" ? "owner" : "student";
  const department = String(
    user.user_metadata?.department || "Computer Science",
  ).slice(0, 120);
  const result = existing.data
    ? await db.from("users").update(consent).eq("auth_uid", user.id)
    : await db.from("users").insert({
        ...consent,
        auth_uid: user.id,
        email: user.email || user.id + "@github.local",
        full_name: String(
          user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            "Student",
        ).slice(0, 120),
        department,
        role,
      });
  if (existing.error || result.error) {
    await client.auth.signOut({ scope: "local" });
    return fail();
  }
  return NextResponse.redirect(base + "/profile");
}
