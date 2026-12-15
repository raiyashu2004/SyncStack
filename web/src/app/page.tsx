import { notFound } from "next/navigation";
import { checkHost, live, Unauthorized } from "@/lib/session";
import { getActiveUser, getAllData } from "@/lib/repo";
import { getSupabaseServerClient } from "@/lib/supabase";
import { Feed } from "@/components/Feed";
import type { ApplicationRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

async function viewer() {
  try {
    return await getActiveUser(false);
  } catch (error) {
    if (error instanceof Unauthorized) return null;
    throw error;
  }
}

export default async function HomePage() {
  if (!(await checkHost())) notFound();
  const [data, user] = await Promise.all([getAllData(), viewer()]);
  const approved = new Set(
    data.projects
      .filter((p) => p.approval_status === "approved")
      .map((p) => p.id),
  );
  const visible = data.openings.filter(
    (o) => o.approval_status === "approved" && approved.has(o.project_id),
  );
  const roles = visible
    .filter((o) => o.status === "open")
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  let applications: Pick<
    ApplicationRecord,
    "opening_id" | "status" | "created_at"
  >[] = [];
  if (user) {
    applications = live()
      ? (
          await getSupabaseServerClient()!
            .from("applications")
            .select("opening_id,status,created_at")
            .eq("applicant_id", user.id)
            .order("created_at", { ascending: false })
            .throwOnError()
        ).data
      : data.applications.filter((a) => a.applicant_id === user.id);
  }
  const updates = applications
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .flatMap((a) => {
      const o = visible.find((o) => o.id === a.opening_id);
      return o && o.owner_id !== user?.id
        ? [{ id: o.id, role: o, status: a.status }]
        : [];
    });
  const own = roles.filter((o) => o.owner_id === user?.id);
  return (
    <Feed
      key={user?.id ?? "guest"}
      roles={roles}
      updates={updates}
      ownIds={own.map((o) => o.id)}
      profile={
        user
          ? {
              id: user.id,
              name: user.full_name,
              department: user.department,
              year: user.graduation_year,
              role: user.role,
              skills: user.skills,
              hours: user.availability_hours_per_week,
              available: user.is_available,
            }
          : null
      }
    />
  );
}
