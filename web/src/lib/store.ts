import {includeStitchDemo} from "./stitchDemo";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import type { LocalStoreData, UserProfile } from "./types";

const LOCAL_DB_DIR = path.resolve(process.cwd(), ".local-db");
const LOCAL_DB_FILE = path.join(LOCAL_DB_DIR, "store.json");
const SEED_FILE = path.resolve(process.cwd(), "..", "shared", "seed_data.json");
export const SESSION_COOKIE = "syncstack_user_id";

function ensureStoreInitialized(): void {
  if (!fs.existsSync(LOCAL_DB_DIR)) {
    fs.mkdirSync(LOCAL_DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(LOCAL_DB_FILE)) {
    const seedRaw = fs.readFileSync(SEED_FILE, "utf-8");
    fs.writeFileSync(LOCAL_DB_FILE, seedRaw, "utf-8");
  }
}

export function readStore(): LocalStoreData {
  ensureStoreInitialized();
  const raw = fs.readFileSync(LOCAL_DB_FILE, "utf-8");
  const data = JSON.parse(raw) as LocalStoreData;
  // Upgrade only the bundled examples. Older custom listings have no verified pay.
  if (raw.includes('"internship"')) {
    const seed = JSON.parse(
      fs.readFileSync(SEED_FILE, "utf8"),
    ) as LocalStoreData;
    for (const p of data.projects) {
      if (String(p.category) !== "internship") continue;
      const sample = seed.projects.find(
        (s) =>
          s.id === p.id &&
          s.category === "paid_project" &&
          s.title === p.title.replace("Micro-Internship", "Paid Project"),
      );
      p.category = sample ? "paid_project" : "project";
      if (sample) {
        p.compensation = sample.compensation;
        for (const key of ["title", "summary", "description"] as const)
          p[key] = p[key].replace(
            "Campus Micro-Internship Marketplace",
            "Campus Paid Project Marketplace",
          );
      }
    }
    for (const o of data.openings) {
      if (String(o.opening_type) !== "internship" &&
          !(o.opening_type==="research_paper" && o.id==="open-024" && o.project_id==="proj-012")) continue;
      const sample = seed.openings.find(
        (s) =>
          s.id === o.id &&
          s.opening_type === "paid_project" &&
          s.title === o.title.replace("Micro-Internship", "Paid Project"),
      );
      o.opening_type = sample ? "paid_project" : "project";
      if (sample) {
        o.compensation = sample.compensation;
        for (const key of [
          "title",
          "project_title",
          "project_summary",
          "description",
        ] as const)
          o[key] = o[key].replace(
            "Campus Micro-Internship Marketplace",
            "Campus Paid Project Marketplace",
          );
      }
    }
  }
  if(process.env.SYNCSTACK_DEMO==="1")includeStitchDemo(data);
  return data;
}

export function writeStore(data: LocalStoreData): void {
  ensureStoreInitialized();
  const temp = LOCAL_DB_FILE + "." + crypto.randomUUID();
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), {
    mode: 0o600,
    flag: "wx",
  });
  fs.renameSync(temp, LOCAL_DB_FILE);
}

export function resetStoreToSeed(): LocalStoreData {
  const seedRaw = fs.readFileSync(SEED_FILE, "utf-8");
  const parsed = JSON.parse(seedRaw) as LocalStoreData;
  writeStore(parsed);
  return parsed;
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  const cookieStore = await cookies();
  const uid = cookieStore.get(SESSION_COOKIE)?.value;
  if (!uid) return null;
  const store = readStore();
  return store.users.find((u) => u.id === uid) ?? null;
}

export async function getActiveOrDefaultUser(): Promise<UserProfile> {
  const current = await getCurrentUser();
  if (current) return current;
  const store = readStore();
  return store.users.find(u=>u.id==="demo-maya") ?? store.users[0];
}
