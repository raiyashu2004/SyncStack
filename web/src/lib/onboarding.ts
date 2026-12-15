import type { User } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "./supabase";
import { catalogSkills } from "./taxonomy";

// Only authenticated Supabase identities enter here. Metadata is user-editable.
export async function ensureProfile(user: User, confirmed: boolean) {
  const db = getSupabaseServerClient()!;
  const existing = await db
    .from("users")
    .select("id,is_adult_confirmed,consent_given")
    .eq("auth_uid", user.id)
    .maybeSingle()
    .throwOnError();
  if (existing.data?.is_adult_confirmed && existing.data.consent_given)
    return true;
  if (!confirmed) return false;
  const consent = { is_adult_confirmed: true, consent_given: true };
  if (existing.data) {
    await db
      .from("users")
      .update(consent)
      .eq("auth_uid", user.id)
      .throwOnError();
    return true;
  }
  const meta = user.user_metadata || {};
  const hours = Number(meta.availability_hours_per_week ?? 10);
  const skills = catalogSkills(
    Array.isArray(meta.skills)
      ? meta.skills.filter((v: unknown) => typeof v === "string").slice(0, 64)
      : [],
  );
  const { data } = await db
    .from("users")
    .insert({
      ...consent,
      auth_uid: user.id,
      email: user.email || user.id + "@github.local",
      full_name:
        String(meta.full_name || meta.name || "Student")
          .trim()
          .slice(0, 120) || "Student",
      department: String(meta.department || "Computer Science").slice(0, 120),
      role: meta.role === "owner" ? "owner" : "student",
      availability_hours_per_week:
        Number.isInteger(hours) && hours >= 0 && hours <= 80 ? hours : 10,
    })
    .select("id")
    .single()
    .throwOnError();
  if (skills.length) {
    const { error } = await db
      .from("user_skills")
      .insert(skills.map((skill_id) => ({ user_id: data!.id, skill_id })));
    if (error) return "skills_pending";
  }
  return true;
}
