import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ensureProfile } from "@/lib/onboarding";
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
  try {
    const ready = await ensureProfile(data.user, true);
    return NextResponse.redirect(
      base +
        (ready === "skills_pending" ? "/profile?skills=pending" : "/profile"),
    );
  } catch {
    await client.auth.signOut({ scope: "local" });
    return fail();
  }
}
