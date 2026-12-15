export type UserRole = "student" | "owner" | "mentor" | "admin";
export type CategoryType = "project" | "research_paper" | "paid_project";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type MethodName = "tag_overlap" | "tfidf" | "embeddings" | "hybrid";

export interface SkillDefinition {
  id: string;
  name: string;
  category: string;
  aliases: string[];
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  department: string;
  graduation_year: number | null;
  bio: string;
  github_username: string;
  github_languages: string[];
  github_repo_summaries: string[];
  skills: string[];
  availability_hours_per_week: number;
  is_available: boolean;
  past_activity_score: number;
  is_adult_confirmed: boolean;
  consent_given: boolean;
  created_at: string;
}

export interface ProjectRecord {
  id: string;
  owner_id: string;
  owner_name: string;
  title: string;
  summary: string;
  description: string;
  compensation?: string | null;
  category: CategoryType;
  repo_url: string;
  approval_status: ApprovalStatus;
  age_days: number;
  project_created_at: string;
  push_events_90d: number | null;
  active_contributors_90d: number | null;
  longest_gap_days_90d: number | null;
  avg_issue_response_hours_90d: number | null;
  skills: string[];
}

export interface OpeningRecord {
  id: string;
  project_id: string;
  project_title: string;
  project_summary: string;
  owner_id: string;
  owner_name: string;
  title: string;
  description: string;
  compensation?: string | null;
  opening_type: CategoryType;
  required_skills: string[];
  team_size: number;
  min_hours_per_week: number;
  status: "open" | "closed";
  approval_status: ApprovalStatus;
  created_at: string;
}

export interface ApplicationRecord {
  id: string;
  opening_id: string;
  applicant_id: string;
  cover_note: string;
  status: "pending" | "accepted" | "rejected" | "withdrawn";
  created_at: string;
}

export interface RatingRecord {
  id: string;
  rater_user_id: string;
  target_opening_id: string;
  method_name: MethodName;
  shown_rank: number;
  relevance_score: 0 | 1 | 2;
  created_at: string;
}

export interface ReportRecord {
  id: string;
  reporter_id: string;
  target_type: "project" | "opening" | "user";
  target_id: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  admin_note: string;
  created_at: string;
}

export interface SusResponseRecord {
  id: string;
  participant_code: string;
  answers: number[];
  sus_score: number;
  comments: string;
  created_at: string;
}

export interface LocalStoreData {
  metadata: Record<string, unknown>;
  users: UserProfile[];
  projects: ProjectRecord[];
  openings: OpeningRecord[];
  applications: ApplicationRecord[];
  ratings: RatingRecord[];
  reports: ReportRecord[];
  sus_responses: SusResponseRecord[];
}

export interface ScoreBreakdown {
  tag_overlap: number;
  tfidf: number;
  embeddings: number;
  availability: number;
  activity: number;
  hybrid: number;
}

export interface RecommendationItem {
  target_id: string;
  score: number;
  method: MethodName;
  reason: string;
  matched_skills: string[];
  missing_skills: string[];
  breakdown: ScoreBreakdown;
}

export interface HealthReason {
  feature: string;
  impact: string;
  detail: string;
}

export interface HealthPrediction {
  retryable?: boolean;
  project_id: string;
  eligible: boolean;
  message: string;
  health_score?: number | null;
  abandonment_risk?: number | null;
  status_label?: string | null;
  reasons: HealthReason[];
}
