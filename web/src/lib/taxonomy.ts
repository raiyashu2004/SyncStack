import taxonomyData from "../../../shared/skills_taxonomy.json";
import type { SkillDefinition } from "./types";

interface TaxonomyFile {
  version: string;
  skills: SkillDefinition[];
}

const parsed = taxonomyData as TaxonomyFile;
const cachedSkills: SkillDefinition[] = parsed.skills;
const cachedLookup = new Map<string, string>();
const cachedById = new Map<string, SkillDefinition>();

for (const skill of cachedSkills) {
  cachedById.set(skill.id, skill);
  cachedLookup.set(skill.id.toLowerCase(), skill.id);
  cachedLookup.set(skill.name.toLowerCase(), skill.id);
  for (const alias of skill.aliases) {
    cachedLookup.set(alias.toLowerCase().trim(), skill.id);
  }
}

export function getAllSkills(): SkillDefinition[] {
  return cachedSkills;
}

export function normalizeSkill(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!cleaned) return "";
  const hit = cachedLookup.get(cleaned);
  if (hit) return hit;
  return cleaned.replace(/[^a-z0-9+.#-]+/g, "-").replace(/^-+|-+$/g, "") || cleaned;
}

export function normalizeSkillList(skills: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of skills) {
    const cid = normalizeSkill(s);
    if (cid && !seen.has(cid)) {
      seen.add(cid);
      out.push(cid);
    }
  }
  return out;
}

export function getSkillDisplayName(idOrRaw: string): string {
  const cid = normalizeSkill(idOrRaw);
  const found = cachedById.get(cid);
  return found ? found.name : idOrRaw.trim();
}

// Only catalog IDs are valid foreign keys in user_skills and opening_skills.
export function catalogSkills(values: string[]) {
  return normalizeSkillList(values).filter(id => cachedById.has(id));
}
export function unknownSkills(values: string[]) {
  return values.filter(value => !cachedById.has(normalizeSkill(value)));
}
