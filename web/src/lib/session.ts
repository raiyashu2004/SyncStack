import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { getSupabaseServerClient, isSupabaseConfigured } from "./supabase";
import { getActiveOrDefaultUser } from "./store";

export function live() {
  if (process.env.SYNCSTACK_DEMO === "1") {
    if (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.APP_ORIGIN)
      throw new Error("Demo mode cannot use live server credentials");
    return false;
  }
  const configured =
    isSupabaseConfigured() && !!process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (configured && process.env.APP_ORIGIN) {
    const url = new URL(process.env.APP_ORIGIN);
    if (
      url.origin === process.env.APP_ORIGIN &&
      url.protocol === "https:" &&
      process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith("https://")
    )
      return true;
  }
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.APP_ORIGIN ||
    process.env.NODE_ENV === "production"
  ) {
    throw new Error(
      "Missing or inconsistent SyncStack deployment configuration",
    );
  }
  return false;
}

export async function checkHost() {
  const host = (await headers()).get("host") || "";
  return live()
    ? host === new URL(process.env.APP_ORIGIN!).host
    : /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
}

export async function sessionClient(writable = true) {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (changes) => {
          if (writable)
            for (const { name, value, options } of changes) {
              jar.set(name, value, {
                ...options,
                path: "/",
                httpOnly: true,
                secure: true,
                sameSite: "lax",
              });
            }
        },
      },
    },
  );
}

export class Unauthorized extends Error {}
export async function identity(writable = true) {
  if (!live()) return (await getActiveOrDefaultUser()).id;
  const auth = await sessionClient(writable);
  const {
    data: { user },
    error,
  } = await auth.auth.getUser();
  if (error || !user) throw new Unauthorized();
  const result = await getSupabaseServerClient()!
    .from("users")
    .select("id")
    .eq("auth_uid", user.id)
    .eq("is_adult_confirmed", true)
    .eq("consent_given", true)
    .maybeSingle();
  if (result.error) throw new Error("Profile lookup failed");
  if (!result.data) throw new Unauthorized();
  return result.data.id as string;
}
