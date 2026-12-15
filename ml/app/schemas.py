"""Pydantic request/response models for the SyncStack ML service."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

MethodName = Literal["tag_overlap", "tfidf", "embeddings", "hybrid"]


class StudentProfileInput(BaseModel):
    id: str
    full_name: str
    bio: str = ""
    department: str = ""
    skills: list[str] = Field(default_factory=list)
    github_languages: list[str] = Field(default_factory=list)
    github_repo_summaries: list[str] = Field(default_factory=list)
    availability_hours_per_week: int = 10
    is_available: bool = True
    past_activity_score: float = Field(default=0.5, ge=0.0, le=1.0)


class OpeningInput(BaseModel):
    id: str
    project_id: str = ""
    title: str
    description: str
    project_summary: str = ""
    opening_type: Literal["project", "research_paper", "paid_project", "internship"] = "project"
    required_skills: list[str] = Field(default_factory=list)
    team_size: int = Field(default=3,ge=1,le=20)
    min_hours_per_week: int = 6


class HybridWeights(BaseModel):
    w_emb: float = 0.45
    w_skill: float = 0.30
    w_avail: float = 0.15
    w_act: float = 0.10


class RecommendOpeningsRequest(BaseModel):
    student: StudentProfileInput
    openings: list[OpeningInput] = Field(max_length=1000)
    method: MethodName = "hybrid"
    top_k: int = Field(default=10, ge=1, le=50)
    weights: HybridWeights | None = None


class RecommendStudentsRequest(BaseModel):
    opening: OpeningInput
    students: list[StudentProfileInput] = Field(max_length=1000)
    method: MethodName = "hybrid"
    top_k: int = Field(default=10, ge=1, le=50)
    weights: HybridWeights | None = None


class BlindMixRequest(BaseModel):
    student: StudentProfileInput
    openings: list[OpeningInput] = Field(max_length=1000)
    per_method_k: int = Field(default=3, ge=1, le=10)
    seed: int | None = None


class ScoreBreakdown(BaseModel):
    tag_overlap: float
    tfidf: float
    embeddings: float
    availability: float
    activity: float
    hybrid: float


class RecommendationItem(BaseModel):
    target_id: str
    score: float
    method: MethodName
    reason: str
    matched_skills: list[str]
    missing_skills: list[str]
    breakdown: ScoreBreakdown


class BlindMixItem(BaseModel):
    opening_id: str
    title: str
    opening_type: str
    description: str
    required_skills: list[str]
    source_methods: list[MethodName]
    shown_rank: int


class RecommendResponse(BaseModel):
    method: MethodName
    embedding_backend: str
    items: list[RecommendationItem]


class BlindMixResponse(BaseModel):
    student_id: str
    items: list[BlindMixItem]


class RatingRecord(BaseModel):
    rater_user_id: str
    target_opening_id: str
    method_name: MethodName
    shown_rank: int
    relevance_score: int = Field(ge=0, le=2)


class EvaluateRequest(BaseModel):
    students: list[StudentProfileInput] = Field(max_length=1000)
    openings: list[OpeningInput] = Field(max_length=1000)
    ratings: list[RatingRecord] = Field(max_length=20000)
    k: int = 5


class MethodMetrics(BaseModel):
    method: MethodName
    precision_at_k: float
    ndcg_at_k: float
    num_eval_users: int
    num_ratings: int


class EvaluateResponse(BaseModel):
    k: int
    tuned_weights: HybridWeights
    tuning_user_count: int
    test_user_count: int
    metrics: list[MethodMetrics]


class TeamFormationRequest(BaseModel):
    opening: OpeningInput
    candidates: list[StudentProfileInput] = Field(max_length=1000)
    team_size: int | None = Field(default=None, ge=1, le=20)
    weights: HybridWeights | None = None
    random_seed: int = 42


class TeamMemberExplanation(BaseModel):
    student_id: str
    full_name: str
    added_skills: list[str]
    all_matched_skills: list[str]
    recommendation_score: float
    availability_hours_per_week: int
    explanation: str


class TeamBaselineSummary(BaseModel):
    strategy: str
    member_ids: list[str]
    member_names: list[str]
    skill_coverage: float
    skill_overlap: float


class TeamFormationResponse(BaseModel):
    opening_id: str
    required_skills: list[str]
    team_size: int
    team: list[TeamMemberExplanation]
    skill_coverage: float
    skill_overlap: float
    uncovered_skills: list[str]
    baselines: list[TeamBaselineSummary]


class HealthPredictRequest(BaseModel):
    project_id: str
    age_days: int = Field(ge=0)
    push_events_90d: int | None = Field(default=None, ge=0)
    active_contributors_90d: int | None = Field(default=None, ge=0)
    longest_gap_days_90d: float | None = Field(default=None, ge=0, le=90)
    avg_issue_response_hours_90d: float | None = Field(default=None, ge=0)


class HealthReason(BaseModel):
    feature: str
    impact: str
    detail: str


class HealthPredictResponse(BaseModel):
    project_id: str
    eligible: bool
    message: str
    health_score: float | None = None
    abandonment_risk: float | None = None
    status_label: str | None = None
    reasons: list[HealthReason] = Field(default_factory=list)


class HealthModelComparison(BaseModel):
    model_name: str
    precision: float
    recall: float
    roc_auc: float
    notes: str


class HealthBenchmarkResponse(BaseModel):
    train_count: int
    test_count: int
    train_period: str
    test_period: str
    models: list[HealthModelComparison]


class NormalizeSkillsRequest(BaseModel):
    skills: list[str]


class NormalizeSkillsResponse(BaseModel):
    canonical_ids: list[str]
    display_names: list[str]


class EmbedTextsRequest(BaseModel):
    texts: list[str] = Field(min_length=1,max_length=256)


class EmbedTextsResponse(BaseModel):
    model_name: str
    dimensions: int
    embeddings: list[list[float]]

