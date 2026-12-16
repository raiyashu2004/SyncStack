"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bookmark,
  CircleCheck,
  CirclePlus,
  Check,
  Clock3,
  Info,
  TrendingUp,
  ArrowRight,
  BookmarkFilled,
} from "./Symbols";
import Link from "next/link";
import { ChevronRight, SlidersHorizontal, Users, X } from "lucide-react";
import { getAllSkills, getSkillDisplayName } from "@/lib/taxonomy";
import type { OpeningRecord, ApplicationRecord } from "@/lib/types";
import { HealthDetails, useProjectHealth } from "./ProjectHealth";
import examples from "@/lib/stitch.json";
const samples: Record<string, (typeof examples)["gnn-lab"]> = examples;
const sampleSkills = ["pytorch", "rust", "typescript", "docker", "graph-ml"];
const categories = new Map(getAllSkills().map((s) => [s.id, s.category]));
const labels = {
  project: "Project",
  research_paper: "Research",
  paid_project: "Paid project",
};
function skillName(s: string) {
  const label = getSkillDisplayName(s);
  const compact: Record<string, string> = {
    "graph-ml": "Graph ML",
    cuda: "CUDA",
    scanpy: "Scanpy",
    postgis: "PostGIS",
    "lean-4": "Lean 4",
    "Natural Language Processing": "NLP",
    "Research & Technical Writing": "Technical writing",
    "Statistical Analysis & Evaluation": "Statistical analysis",
  };
  return compact[label] ?? label;
}
function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("");
}
function flip(list: string[], item: string) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}
type Props = {
  roles: OpeningRecord[];
  profile: {
    id: string;
    name: string;
    department: string;
    year: number | null;
    role: string;
    skills: string[];
    hours: number;
    available: boolean;
  } | null;
  updates: {
    id: string;
    role: OpeningRecord;
    status: ApplicationRecord["status"];
  }[];
  ownIds: string[];
};

export function Feed({ roles, profile, updates, ownIds }: Props) {
  const maya = profile?.id === "demo-maya";
  const original =
    maya &&
    profile.available &&
    profile.hours === 12 &&
    profile.skills.length === 5 &&
    sampleSkills.every((s) => profile.skills.includes(s));
  const example = (o: OpeningRecord) =>
    maya && Object.hasOwn(samples, o.id) ? samples[o.id] : undefined;
  const query = useSearchParams().get("q")?.trim().toLowerCase() ?? "";
  const [tab, setTab] = useState("Recommended");
  const [skills, setSkills] = useState<string[]>([]);
  const [domains, setDomains] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [hours, setHours] = useState("");
  const [sort, setSort] = useState("match");
  const [profileOpen, setProfileOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [inspect, setInspect] = useState<OpeningRecord | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const [limit, setLimit] = useState(6);
  const [saved, setSaved] = useState<string[]>(maya ? ["gnn-lab"] : []);
  const [error, setError] = useState(false);

  const storageKey = "syncstack.saved." + (profile?.id ?? "guest");
  useEffect(() => {
    try {
      const old = localStorage.getItem("syncstack.saved");
      const ids = JSON.parse(
        localStorage.getItem(storageKey) ??
          old ??
          (maya ? '["gnn-lab"]' : "[]"),
      );
      if (Array.isArray(ids)) {
        setSaved(ids);
        if (old) {
          localStorage.setItem(storageKey, JSON.stringify(ids));
          localStorage.removeItem("syncstack.saved");
        }
      }
    } catch {
      setError(true);
    }
  }, [storageKey, maya]);
  function toggle(id: string) {
    const next = saved.includes(id)
      ? saved.filter((s) => s !== id)
      : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setError(true);
    }
  }
  const cap = profile?.hours ?? 0;
  const matches = (o: OpeningRecord) =>
    o.required_skills.filter((s) => profile?.skills.includes(s));
  const fits = (o: OpeningRecord) => cap > 0 && cap >= o.min_hours_per_week;
  const overlap = (o: OpeningRecord) =>
    matches(o).length / Math.max(o.required_skills.length, 1);
  const rating = (o: OpeningRecord) =>
    original && example(o)
      ? samples[o.id].score
      : Math.round(overlap(o) * 80) + (fits(o) ? 20 : 0);
  const applied = new Map(updates.map((u) => [u.id, u.status]));
  const recommended = roles.filter(
    (o) =>
      (!maya || !!example(o) || !!query) &&
      !ownIds.includes(o.id) &&
      !applied.has(o.id),
  );
  const lists: Record<string, OpeningRecord[]> = {
    Recommended: recommended,
    Saved: roles.filter((o) => saved.includes(o.id)),
    Applied: updates.map((u) => u.role),
  };
  const skillCounts = new Map<string, number>();
  const domainCounts = new Map<string, number>();
  for (const o of [
    ...roles,
    ...updates.filter((u) => u.role.status === "closed").map((u) => u.role),
  ]) {
    for (const s of o.required_skills) {
      skillCounts.set(s, (skillCounts.get(s) || 0) + 1);
      const d = categories.get(s);
      if (d) domainCounts.set(d, (domainCounts.get(d) || 0) + 1);
    }
  }
  const popular = maya
    ? profile.skills
    : [...skillCounts.keys()].sort(
        (a, b) => skillCounts.get(b)! - skillCounts.get(a)!,
      );
  const domainOptions = maya
    ? [...new Set(Object.values(examples).map((x) => x.domain))]
    : [...domainCounts.keys()].sort(
        (a, b) => domainCounts.get(b)! - domainCounts.get(a)!,
      );
  const missing = popular
    .filter((s) => !profile?.skills.includes(s))
    .map((s) => ({
      s,
      count: recommended.filter(
        (o) =>
          o.required_skills.includes(s) && matches(o).length > 0 && fits(o),
      ).length,
    }))
    .sort((a, b) => b.count - a.count)[0];
  const results = lists[tab]
    .filter(
      (o) =>
        (!query ||
          [
            o.title,
            o.project_title,
            o.description,
            o.owner_name,
            labels[o.opening_type],
            example(o)?.type,
            example(o)?.domain,
            ...o.required_skills.map(skillName),
            ...o.required_skills.map(getSkillDisplayName),
            ...o.required_skills,
          ]
            .join(" ")
            .toLowerCase()
            .includes(query)) &&
        skills.every((s) => o.required_skills.includes(s)) &&
        (!domains.length ||
          (maya && domains.includes(example(o)?.domain ?? "")) ||
          (!maya &&
            o.required_skills.some((s) =>
              domains.includes(categories.get(s) ?? ""),
            ))) &&
        (!types.length || types.includes(example(o)?.type ?? o.opening_type)) &&
        (!hours || o.min_hours_per_week <= Number(hours)),
    )
    .sort((a, b) =>
      sort === "hours"
        ? a.min_hours_per_week - b.min_hours_per_week
        : sort === "latest"
          ? b.created_at.localeCompare(a.created_at)
          : rating(b) - rating(a),
    );
  const health = useProjectHealth(
    profile ? results.slice(0, limit).map((o) => o.project_id) : [],
  );
  const breakdown = original && inspect ? example(inspect) : undefined;
  const profileUrl = profile ? "/profile" : "/auth";
  const filterCount =
    skills.length + domains.length + types.length + Number(!!hours);
  function reset() {
    setSkills([]);
    setDomains([]);
    setTypes([]);
    setHours("");
    setLimit(6);
    const search = document.getElementById(
      "global-search",
    ) as HTMLInputElement | null;
    if (search) search.value = "";
    window.history.replaceState(null, "", "/");
  }
  function chip(s: string) {
    return (
      <button
        key={s}
        aria-pressed={skills.includes(s)}
        onClick={() => setSkills(flip(skills, s))}
      >
        {skillName(s)}
      </button>
    );
  }
  function domain(d: string) {
    return (
      <label key={d}>
        <input
          type="checkbox"
          checked={domains.includes(d)}
          onChange={() => setDomains(flip(domains, d))}
        />
        {d}
      </label>
    );
  }
  return (
    <div className="collab">
      <aside className="rail student" aria-label="Profile">
        <div className="profile-summary sheet">
          <Link href={profileUrl}>
            <span className={maya ? "face portrait maya" : "face"}>
              {maya ? null : profile ? initials(profile.name) : "?"}
            </span>
            <span>
              <strong>{profile?.name || "Sign in"}</strong>
              <br />
              {profile
                ? cap + " hrs/wk · " + profile.skills.length + " skills"
                : "Personalize your feed"}
            </span>
          </Link>
          <button
            className="accent"
            aria-controls="profile-details"
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen(!profileOpen)}
          >
            {profileOpen ? "Hide profile" : "Show profile"}
          </button>
        </div>
        <div
          id="profile-details"
          className={"stack" + (profileOpen ? " expanded" : "")}
        >
          <article className="sheet bio">
            <div className="banner">
              {maya
                ? "Spring 2027"
                : profile?.year
                  ? "Class of " + profile.year
                  : "SyncStack"}
            </div>
            <div className="stack">
              <div className="spread">
                <Link
                  className={maya ? "face portrait maya" : "face"}
                  href={profileUrl}
                  aria-label="View profile"
                >
                  {maya ? null : profile ? initials(profile.name) : "?"}
                </Link>
                {profile && (
                  <span className="tag good">
                    <i />
                    {profile.role === "student"
                      ? "Contributor"
                      : profile.role === "owner"
                        ? "Project Lead"
                        : profile.role}
                  </span>
                )}
              </div>
              <div>
                <h2>
                  <Link href={profileUrl}>
                    {profile?.name || "Sign in to personalize"}
                  </Link>
                </h2>
                <p>{profile?.department || "Academic collaboration"}</p>
              </div>
              {profile && (
                <>
                  <div className="divider">
                    <div className="spread">
                      <strong>Availability</strong>
                      <b className="green">
                        {cap} hrs/wk {maya ? "free" : "budget"}
                      </b>
                    </div>
                    <meter
                      min={0}
                      max={Math.max(16, cap)}
                      value={cap}
                      aria-label="Weekly hours available"
                    />
                    <Link href="/profile">
                      {!profile.available
                        ? "New teams paused · Edit profile"
                        : cap
                          ? maya
                            ? "Open Thu afternoons & Fri mornings"
                            : "Open to collaboration"
                          : "Update availability"}
                    </Link>
                  </div>
                  <div className="divider stats">
                    {maya ? (
                      <div><h2>14</h2>Lab views</div>
                    ) : (
                      <Link href="/openings">
                        <h2>{recommended.length}</h2>
                        Openings
                      </Link>
                    )}
                    <Link href="/profile">
                      <h2>{profile.skills.length}</h2>
                      {maya ? "Endorsed skills" : "Profile skills"}
                    </Link>
                  </div>
                </>
              )}
            </div>
          </article>
          {profile && (
            <article className="sheet">
              <div className="spread">
                <strong>Your Skills</strong>
                <Link className="accent" href="/profile">
                  {profile.skills.length ? "Edit" : "Add skills"}
                </Link>
              </div>
              {profile.skills.length ? (
                <div className="chips">{profile.skills.map(chip)}</div>
              ) : (
                <p style={{ marginTop: 8 }}>
                  No skills saved yet — add skills on your profile to unlock
                  skill-aware match percentages.
                </p>
              )}
            </article>
          )}
          {(!maya || ownIds.length > 0) && (
            <article className="sheet actions">
              <Link href="/openings">
                All openings <ArrowRight size={15} />
              </Link>
              <Link href={profile ? "/projects?create=1" : "/auth"}>
                Post a project <ArrowRight size={15} />
              </Link>
              {roles
                .filter((o) => ownIds.includes(o.id))
                .map((o) => (
                  <Link key={o.id} href={"/openings/" + o.id}>
                    Manage {o.title}
                  </Link>
                ))}
            </article>
          )}
        </div>
      </aside>
      <section className="rail stream" aria-label="Collaboration feed">
        <header className="sheet stack">
          <div className="spread">
            <div>
              <h1>Openings for You</h1>
              <p>
                {profile
                  ? maya
                    ? "Based on your profile, coursework, and weekly availability."
                    : "Based on your skills and weekly availability."
                  : "Sign in to see how your skills match each opening."}
              </p>
            </div>
            <span role="status">
              Showing {Math.min(limit, results.length)} of {lists[tab].length}
            </span>
          </div>
          <div className="spread divider">
            <div className="tabs">
              {Object.keys(lists).map((k) => (
                <button
                  key={k}
                  aria-pressed={tab === k}
                  onClick={() => {
                    setTab(k);
                    setLimit(6);
                  }}
                >
                  {k} ({lists[k].length})
                </button>
              ))}
            </div>
            <label className="sort">
              Sort:{" "}
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="match">Best Match</option>
                <option value="hours">Lowest Hours</option>
                <option value="latest">Newest</option>
              </select>
            </label>
            <button
              className="filter-toggle"
              aria-expanded={showFilters}
              onClick={() => {
                setShowFilters(!showFilters);
                window.scrollTo(0, 0);
              }}
            >
              <SlidersHorizontal size={15} /> Filters {filterCount || ""}
            </button>
          </div>
          {(query || !!filterCount) && (
            <div className="spread">
              <span>
                {query && "“" + query + "” "}{" "}
                {filterCount > 0 && filterCount + (filterCount === 1 ? " active filter" : " active filters")}
              </span>
              <button className="accent" onClick={reset}>
                Clear all
              </button>
            </div>
          )}
          {error && (
            <p role="alert">Bookmarks cannot be saved on this browser.</p>
          )}
        </header>
        {!results.length && (
          <div className="sheet stack">
            <h2>
              {query || filterCount
                ? "No openings match those filters"
                : "No " + tab.toLowerCase() + " openings yet"}
            </h2>
            <button
              className="accent"
              onClick={() => {
                reset();
                setTab("Recommended");
              }}
            >
              Browse recommendations
            </button>
          </div>
        )}
        {results.slice(0, limit).map((o) => {
          const card = example(o);
          const savedRole = saved.includes(o.id);
          const shared = matches(o);
          const status = applied.get(o.id);
          const url = profile ? "/openings/" + o.id : "/auth";
          const [role, ...project] = o.title.split(" — ");
          return (
            <article className="sheet listing stack" key={o.id}>
              <header>
                <span className={card ? "face portrait " + card.photo : "face"}>
                  {!card && initials(o.owner_name)}
                </span>
                <div>
                  <div className="meta">
                    <span className="tag navy">
                      {card?.type ?? labels[o.opening_type]}
                    </span>{" "}
                    {card ? (
                      card.posted
                    ) : (
                      <>
                        Posted{" "}
                        {new Date(o.created_at).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "UTC",
                        })}
                      </>
                    )}
                  </div>
                  <h2>
                    <Link href={url}>
                      {project.join(" — ") || o.project_title}
                    </Link>
                  </h2>
                  <p>
                    {card ? (
                      card.byline
                    ) : (
                      <>
                        {o.owner_name} · {role}
                        {o.compensation && " · " + o.compensation}
                      </>
                    )}
                  </p>
                </div>
                <div className="badges">
                  {profile && (
                    <button
                      type="button"
                      className={
                        profile.skills.length
                          ? "tag good match-trigger"
                          : "tag match-trigger"
                      }
                      aria-haspopup="dialog"
                      aria-controls="match-details"
                      title={
                        profile.skills.length
                          ? "View match breakdown"
                          : "Add skills to personalize match score"
                      }
                      aria-label={
                        profile.skills.length
                          ? rating(o) +
                            "% Match — view breakdown for " +
                            o.title
                          : "Add skills to match — view breakdown for " + o.title
                      }
                      onClick={() => {
                        setInspect(o);
                        modal.current?.showModal();
                      }}
                    >
                      {profile.skills.length
                        ? `${rating(o)}% Match`
                        : "Add skills to match"}
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    aria-label={"Save " + o.title}
                    aria-pressed={savedRole}
                    onClick={() => toggle(o.id)}
                  >
                    {savedRole ? (
                      <BookmarkFilled size={18} />
                    ) : (
                      <Bookmark size={18} />
                    )}
                  </button>
                </div>
              </header>
              <div>
                <p className="description">{o.description}</p>
                <div className="activity-row">
                  {card && card.team ? (
                    <div className="roster">
                      <span className="people">
                        <i className={"portrait " + card.photo} />
                        <i
                          className={
                            "portrait " +
                            (card.photo === "elena" ? "soren" : "maya")
                          }
                        />
                      </span>
                      {card.team}
                    </div>
                  ) : (
                    <div className="roster">
                      <Users size={16} />
                      Team of {o.team_size} ·{" "}
                      {o.status === "open"
                        ? "Accepting applications"
                        : "Closed"}
                    </div>
                  )}
                  {profile && (
                    <HealthDetails
                      project={health[o.project_id]}
                      projectId={o.project_id}
                    />
                  )}
                </div>
              </div>
              <div className="chips">
                {o.required_skills.map((s) => (
                  <span
                    key={s}
                    className={
                      "tag " +
                      (!profile
                        ? ""
                        : shared.includes(s)
                          ? "good"
                          : "gap-skill")
                    }
                  >
                    {profile &&
                      (shared.includes(s) ? (
                        <CircleCheck size={14} />
                      ) : (
                        <CirclePlus size={14} />
                      ))}
                    {skillName(s)}
                    {profile && !shared.includes(s) && " (Missing)"}
                  </span>
                ))}
              </div>
              {card && original ? (
                <div className="why">
                  <div className="spread">
                    <strong>Why matched</strong>
                    <span className="green">{card.schedule}</span>
                  </div>
                  {card.why.map((line, i) => (
                    <p key={line}>
                      {i === 0 ? (
                        <Check />
                      ) : i === card.why.length - 1 ? (
                        <Info />
                      ) : (
                        <Clock3 />
                      )}
                      {line}
                    </p>
                  ))}
                </div>
              ) : (
                profile && (
                  <div className="why">
                    <div className="spread">
                      <strong>
                        {shared.length ? "Why matched" : "Match details"}
                      </strong>
                      <span className={fits(o) ? "green" : ""}>
                        {o.min_hours_per_week} hrs/wk ·{" "}
                        {fits(o)
                          ? "Fits your " + cap + "h cap"
                          : cap
                            ? "Exceeds your " + cap + "h cap"
                            : "Unavailable"}
                      </span>
                    </div>
                    <p>
                      {shared.length ? <Check /> : <Info />}
                      {shared.length
                        ? "Matches your " +
                          shared.map(skillName).join(", ") +
                          " skills."
                        : "No shared skills on your profile yet."}
                    </p>
                    <p>
                      <Clock3 />
                      {fits(o)
                        ? cap -
                          o.min_hours_per_week +
                          " hours left each week after this commitment."
                        : cap
                          ? "Requires " +
                            (o.min_hours_per_week - cap) +
                            " more hours per week."
                          : "Update your availability to include time in your match."}
                    </p>
                    {shared.length < o.required_skills.length && (
                      <p>
                        <Info />
                        Review{" "}
                        {o.required_skills
                          .filter((s) => !shared.includes(s))
                          .map(skillName)
                          .join(", ")}{" "}
                        before applying.
                      </p>
                    )}
                  </div>
                )
              )}
              <footer className="divider">
                <span>
                  {status
                    ? "Application · " + status
                    : (card?.location ??
                      o.min_hours_per_week + " hrs/wk minimum")}
                </span>
                <Link className="apply-link" href={url}>
                  {!profile
                    ? "Sign in to apply"
                    : status || ownIds.includes(o.id)
                      ? "View opening"
                      : "Apply now"}
                  <ArrowRight size={17} />
                </Link>
              </footer>
            </article>
          );
        })}
        {results.length > limit && (
          <button className="sheet accent" onClick={() => setLimit(limit + 6)}>
            Show more openings
          </button>
        )}
      </section>
      <aside
        className={"rail filters " + (showFilters ? "revealed" : "")}
        aria-label="Quick filters"
      >
        <section className="sheet stack">
          <div className="spread">
            <h2>Filters</h2>
            <button onClick={reset} className="accent">
              Reset
            </button>
          </div>
          <div className="divider">
            <strong>Skills</strong>
            <div className="chips">{popular.slice(0, 6).map(chip)}</div>
            {popular.length > 6 && (
              <details>
                <summary>More skills</summary>
                <div className="chips">{popular.slice(6).map(chip)}</div>
              </details>
            )}
          </div>
          <label className="divider">
            <strong>Weekly Hours</strong>
            <span className="hours-label">{hours ? hours + "h" : "Any"}</span>
            <select value={hours} onChange={(e) => setHours(e.target.value)}>
              <option value="">All weekly commitments</option>
              {cap > 0 && <option value={cap}>My budget ({cap}h)</option>}
              {[5, 8, 10, 12, 15, 20]
                .filter((n) => n !== cap)
                .map((n) => (
                  <option key={n} value={n}>
                    Up to {n} hrs/wk
                  </option>
                ))}
            </select>
          </label>
          <div className="divider domains">
            <strong>Domain</strong>
            {domainOptions.slice(0, 4).map(domain)}
            {domainOptions.length > 4 && (
              <details>
                <summary>More domains</summary>
                {domainOptions.slice(4).map(domain)}
              </details>
            )}
          </div>
          <div className="divider">
            <strong>Project Type</strong>
            <div className="chips">
              {Object.entries(
                maya
                  ? {
                      "Research Lab": "Research Lab",
                      Capstone: "Capstone",
                      "Open Source": "Open Source",
                    }
                  : labels,
              ).map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={types.includes(key)}
                  onClick={() => setTypes(flip(types, key))}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button
            className="filter-toggle"
            onClick={() => {
              setShowFilters(false);
              window.scrollTo(0, 0);
            }}
          >
            Show {results.length} {results.length === 1 ? "result" : "results"}
          </button>
        </section>
        {(original || missing?.count > 0 || (profile && !profile.skills.length)) && (
          <article className="sheet tip">
            <strong>
              <TrendingUp size={18} />
              Recommended Skill
            </strong>
            <p>
              {original ? (
                "Adding CUDA would match you with 2 more systems labs this term."
              ) : missing?.count > 0 ? (
                <>
                  {skillName(missing.s)} appears in {missing.count}{" "}
                  {missing.count === 1 ? "opening" : "openings"} within your
                  weekly budget that also use your skills.
                </>
              ) : (
                "Add skills from your coursework or GitHub to replace the 20% schedule-only baseline with full skill matching."
              )}
            </p>
            <Link href={profileUrl}>
              Update Skill Profile <ArrowRight size={15} />
            </Link>
          </article>
        )}
      </aside>
      <dialog
        id="match-details"
        ref={modal}
        aria-labelledby="match-title"
        className="sheet"
      >
        {inspect && (
          <div className="stack">
            <div className="spread">
              <h2 id="match-title">{rating(inspect)}% Match Breakdown</h2>
              <button
                aria-label="Close match breakdown"
                onClick={() => modal.current?.close()}
              >
                <X />
              </button>
            </div>
            <p>{inspect.title}</p>
            {breakdown ? (
              <>
                {[
                  "Verified Skill Overlap",
                  "Weekly Hours & Sync Fit",
                  "Academic Domain Alignment",
                ].map((part, i) => (
                  <div key={part} className="divider spread">
                    <strong>{part}</strong>+{breakdown.parts[i]}%
                  </div>
                ))}
                <p>{breakdown.note}</p>
              </>
            ) : (
              <>
                <div className="divider spread">
                  <strong>Skill overlap</strong>+
                  {Math.round(overlap(inspect) * 80)}%
                </div>
                <p>
                  {matches(inspect).length} of {inspect.required_skills.length}{" "}
                  required skills appear in your profile. Skill overlap
                  contributes up to 80 points.
                </p>
                <div className="divider spread">
                  <strong>Weekly availability</strong>+{fits(inspect) ? 20 : 0}%
                </div>
                <p>
                  This role requires {inspect.min_hours_per_week} hours per
                  week. Your weekly budget is {cap} hours. A schedule that fits
                  adds 20 points.
                </p>
              </>
            )}
            {profile && !profile.skills.length && (
              <Link
                href="/profile"
                className="primary"
                onClick={() => modal.current?.close()}
              >
                Add skills on your Profile
              </Link>
            )}
            <button className="primary" onClick={() => modal.current?.close()}>
              Close
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}
