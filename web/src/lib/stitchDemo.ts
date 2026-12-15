import type { LocalStoreData, UserProfile, CategoryType } from "./types";
import examples from "./stitch.json";

// These records live only in the local demo. Preserve edits on subsequent reads.
export function includeStitchDemo(data: LocalStoreData) {
  const createUser = (
    id: string,
    full_name: string,
    department: string,
    skills: string[],
    role: UserProfile["role"],
  ) => {
    if (data.users.some((u) => u.id === id)) return;
    data.users.push({
      id,
      full_name,
      department,
      role,
      skills,
      email: id + "@example.invalid",
      bio: "",
      graduation_year: null,
      github_username: "",
      github_languages: [],
      github_repo_summaries: [],
      availability_hours_per_week: 12,
      is_available: true,
      past_activity_score: 0,
      is_adult_confirmed: true,
      consent_given: true,
      created_at: "2026-12-01T00:00:00Z",
    });
  };
  createUser(
    "demo-maya",
    "Maya Lin",
    "M.S. Computer Science · Systems & Bio-ML",
    ["pytorch", "rust", "typescript", "docker", "graph-ml"],
    "student",
  );
  for (const [index, c] of Object.values(examples).entries()) {
    const owner_id = "lead-" + c.id,
      project_id = "project-" + c.id;
    createUser(owner_id, c.author, c.domain, c.skills, "owner");
    const category: CategoryType =
      c.id === "gnn-lab"
        ? "paid_project"
        : c.id === "bio-seq"
          ? "research_paper"
          : "project";
    const common = {
      owner_id,
      owner_name: c.author,
      title: c.title,
      description: c.description,
      approval_status: "approved" as const,
      compensation: category === "paid_project" ? "$24/hr" : null,
    };
    const created_at = new Date(
      Date.UTC(2026, 11, 15, 10) - [2, 5, 24, 48][index] * 3600000,
    ).toISOString();
    // Synthetic first-quarter activity for the four local examples.
    const [age, pushes, contributors, gap, response] = [
      [142, 46, 3, 5, 9],
      [117, 32, 4, 8, 18],
      [102, 16, 2, 19, 32],
      [108, 27, 3, 9, 12],
    ][index];
    if (!data.projects.some((p) => p.id === project_id))
      data.projects.push({
        ...common,
        id: project_id,
        category,
        skills: c.skills,
        summary: c.description,
        repo_url: "",
        age_days: age,
        project_created_at: new Date(
          Date.UTC(2026, 11, 15) - age * 86400000,
        ).toISOString(),
        push_events_90d: pushes,
        active_contributors_90d: contributors,
        longest_gap_days_90d: gap,
        avg_issue_response_hours_90d: response,
      });
    if (!data.openings.some((o) => o.id === c.id))
      data.openings.push({
        ...common,
        id: c.id,
        project_id,
        project_title: c.title,
        project_summary: c.description,
        opening_type: category,
        required_skills: c.skills,
        team_size: [4, 5, 3, 4][index],
        min_hours_per_week: c.minimum,
        status: "open",
        created_at,
      });
  }
}
