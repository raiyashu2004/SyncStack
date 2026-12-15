import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const env = process.env;
const httpsOrigin = (value) => {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && u.origin === value;
  } catch {
    return false;
  }
};
if (
  env.SYNCSTACK_DEMO === "1" ||
  !httpsOrigin(env.APP_ORIGIN) ||
  !httpsOrigin(env.NEXT_PUBLIC_SUPABASE_URL) ||
  !env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  !env.SUPABASE_SERVICE_ROLE_KEY ||
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY === env.SUPABASE_SERVICE_ROLE_KEY ||
  (env.ML_SERVICE_TOKEN?.length ?? 0) < 32
) {
  console.error(
    "Production configuration incomplete. See docs/operations.md. For local data use npm run demo.",
  );
  process.exit(1);
}
