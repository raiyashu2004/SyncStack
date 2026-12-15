"""Greedy Set-Cover Team Formation with Recommendation-Score Tie Breaking and Baselines."""

from __future__ import annotations

import random

from .recommender import RecommendationEngine
from .schemas import (
    HybridWeights,
    OpeningInput,
    StudentProfileInput,
    TeamBaselineSummary,
    TeamFormationResponse,
    TeamMemberExplanation,
)


def _compute_team_metrics(
    selected_ids: list[str],
    student_skills_map: dict[str, set[str]],
    required_skills: set[str],
) -> tuple[float, float]:
    """Return (skill_coverage in [0, 1], skill_overlap ratio)."""
    if not required_skills or not selected_ids:
        return 0.0, 0.0

    covered: set[str] = set()
    total_hits = 0
    for sid in selected_ids:
        matched = student_skills_map.get(sid, set()) & required_skills
        covered |= matched
        total_hits += len(matched)

    coverage = len(covered) / float(len(required_skills))
    # Overlap = redundant skill hits divided by total covered unique skills (or 0 if none)
    redundant_hits = max(0, total_hits - len(covered))
    overlap = redundant_hits / float(len(covered)) if covered else 0.0
    return round(coverage, 4), round(overlap, 4)


def form_team(
    engine: RecommendationEngine,
    opening: OpeningInput,
    candidates: list[StudentProfileInput],
    team_size: int | None = None,
    weights: HybridWeights | None = None,
    random_seed: int = 42,
) -> TeamFormationResponse:
    """
    Step 6 algorithm:
    1. Take the project's required skills and team size.
    2. Add people one at a time, choosing whoever covers the most missing skills.
       Break ties by hybrid recommendation score.
    3. Compare against random teams and top individual matches.
    """
    candidates = list({c.id: c for c in candidates if c.is_available and c.availability_hours_per_week > 0}.values())
    target_size = min(team_size or opening.team_size, len(candidates))
    req_skills = engine.opening_skill_set(opening)
    taxonomy = engine.taxonomy

    if target_size <= 0 or not candidates:
        return TeamFormationResponse(
            opening_id=opening.id,
            required_skills=[taxonomy.display_name(s) for s in sorted(req_skills)],
            team_size=0,
            team=[],
            skill_coverage=0.0,
            skill_overlap=0.0,
            uncovered_skills=[taxonomy.display_name(s) for s in sorted(req_skills)],
            baselines=[],
        )

    # Precompute hybrid recommendation scores for every candidate
    rec_items = engine.score_students_for_opening(opening, candidates, method="hybrid", weights=weights)
    rec_score_map = {item.target_id: item.score for item in rec_items}
    candidate_map = {c.id: c for c in candidates}
    skills_map = {c.id: engine.student_skill_set(c) for c in candidates}

    missing = set(req_skills)
    remaining_ids = [c.id for c in candidates]
    chosen: list[TeamMemberExplanation] = []
    chosen_ids: list[str] = []

    for _ in range(target_size):
        best_id = max(
            remaining_ids,
            key=lambda cid: (
                len(skills_map[cid] & missing),
                rec_score_map.get(cid, 0.0),
                candidate_map[cid].availability_hours_per_week if candidate_map[cid].is_available else -1,
            ),
        )
        remaining_ids.remove(best_id)
        chosen_ids.append(best_id)

        added = sorted(skills_map[best_id] & missing)
        missing -= set(added)
        all_matched = sorted(skills_map[best_id] & req_skills)

        added_names = [taxonomy.display_name(s) for s in added]
        all_matched_names = [taxonomy.display_name(s) for s in all_matched]
        student = candidate_map[best_id]
        rec_score = rec_score_map.get(best_id, 0.0)

        if added_names:
            explanation = (
                f"Adds {len(added_names)} missing skill(s): {', '.join(added_names)} "
                f"(hybrid score {rec_score:.2f}, {student.availability_hours_per_week}h/wk)."
            )
        else:
            explanation = (
                f"Reinforces existing coverage ({', '.join(all_matched_names) or 'general domain fit'}) "
                f"as top available match (hybrid score {rec_score:.2f})."
            )

        chosen.append(
            TeamMemberExplanation(
                student_id=best_id,
                full_name=student.full_name,
                added_skills=added_names,
                all_matched_skills=all_matched_names,
                recommendation_score=round(rec_score, 4),
                availability_hours_per_week=student.availability_hours_per_week,
                explanation=explanation,
            )
        )

    cov, ovl = _compute_team_metrics(chosen_ids, skills_map, req_skills)

    # Baseline 1: Top-k individual matches by hybrid score
    top_k_ids = [item.target_id for item in rec_items[:target_size]]
    top_k_cov, top_k_ovl = _compute_team_metrics(top_k_ids, skills_map, req_skills)

    # Baseline 2: Random team (averaged across 20 deterministic draws, plus one sample roster)
    rng = random.Random(random_seed)
    all_ids = [c.id for c in candidates]
    rand_covs: list[float] = []
    rand_ovls: list[float] = []
    sample_rand_ids: list[str] = []
    for i in range(20):
        draw = rng.sample(all_ids, target_size)
        if i == 0:
            sample_rand_ids = draw
        rc, ro = _compute_team_metrics(draw, skills_map, req_skills)
        rand_covs.append(rc)
        rand_ovls.append(ro)

    baselines = [
        TeamBaselineSummary(
            strategy="Greedy Set-Cover (Proposed)",
            member_ids=chosen_ids,
            member_names=[candidate_map[cid].full_name for cid in chosen_ids],
            skill_coverage=cov,
            skill_overlap=ovl,
        ),
        TeamBaselineSummary(
            strategy="Top-K Individual Matches",
            member_ids=top_k_ids,
            member_names=[candidate_map[cid].full_name for cid in top_k_ids],
            skill_coverage=top_k_cov,
            skill_overlap=top_k_ovl,
        ),
        TeamBaselineSummary(
            strategy="Random Team (20-run avg)",
            member_ids=sample_rand_ids,
            member_names=[candidate_map[cid].full_name for cid in sample_rand_ids],
            skill_coverage=round(sum(rand_covs) / len(rand_covs), 4),
            skill_overlap=round(sum(rand_ovls) / len(rand_ovls), 4),
        ),
    ]

    return TeamFormationResponse(
        opening_id=opening.id,
        required_skills=[taxonomy.display_name(s) for s in sorted(req_skills)],
        team_size=target_size,
        team=chosen,
        skill_coverage=cov,
        skill_overlap=ovl,
        uncovered_skills=[taxonomy.display_name(s) for s in sorted(missing)],
        baselines=baselines,
    )
