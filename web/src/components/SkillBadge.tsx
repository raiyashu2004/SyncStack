import { getSkillDisplayName } from "@/lib/taxonomy";

export function SkillBadge({
  skill,
  variant = "default",
}: {
  skill: string;
  variant?: "default" | "matched" | "missing";
}) {
  const styles =
    variant === "matched"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : variant === "missing"
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : "border-slate-200 bg-slate-100 text-slate-700";

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles}`}
    >
      {skill}
    </span>
  );
}

export function CanonicalSkillBadge({
  skillId,
  variant = "default",
}: {
  skillId: string;
  variant?: "default" | "matched" | "missing";
}) {
  return <SkillBadge skill={getSkillDisplayName(skillId)} variant={variant} />;
}
