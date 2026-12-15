"""Recommendation evaluation: tuning/test split, Precision@K, and NDCG@K across all 4 methods."""

from __future__ import annotations

import math

from .recommender import RecommendationEngine
from .schemas import (
    EvaluateResponse,
    HybridWeights,
    MethodMetrics,
    MethodName,
    OpeningInput,
    RatingRecord,
    StudentProfileInput,
)


def precision_at_k(relevances: list[int], k: int) -> float:
    """Binary relevance precision@k where ratings >= 1 count as relevant."""
    if k <= 0 or not relevances:
        return 0.0
    top = relevances[:k]
    relevant = sum(1 for r in top if r >= 1)
    return relevant / float(min(k, len(top)))


def ndcg_at_k(relevances: list[int], k: int) -> float:
    """Graded NDCG@k using gain = 2^rel - 1 for rel in {0, 1, 2}."""
    if k <= 0 or not relevances:
        return 0.0

    def dcg(scores: list[int]) -> float:
        total = 0.0
        for idx, rel in enumerate(scores[:k], start=1):
            gain = (2 ** rel) - 1
            total += gain / math.log2(idx + 1)
        return total

    actual = dcg(relevances)
    ideal = dcg(sorted(relevances, reverse=True))
    return actual / ideal if ideal > 0 else 0.0


def _split_users(user_ids: list[str]) -> tuple[set[str], set[str]]:
    sorted_ids = sorted(set(user_ids))
    if len(sorted_ids) <= 1:
        return set(), set(sorted_ids)
    mid = max(1, len(sorted_ids) // 2)
    return set(sorted_ids[:mid]), set(sorted_ids[mid:])


def evaluate_methods(
    engine: RecommendationEngine,
    students: list[StudentProfileInput],
    openings: list[OpeningInput],
    ratings: list[RatingRecord],
    k: int = 5,
) -> EvaluateResponse:
    """Tune hybrid weights on first half of raters, then compare all 4 methods on held-out raters."""
    student_map = {s.id: s for s in students}
    opening_map = {o.id: o for o in openings}

    # Aggregate unique (user, opening) ground-truth relevance (max rating if rated under multiple methods)
    user_opening_rel: dict[str, dict[str, int]] = {}
    for r in ratings:
        if r.rater_user_id not in student_map or r.target_opening_id not in opening_map:
            continue
        per_user = user_opening_rel.setdefault(r.rater_user_id, {})
        prev = per_user.get(r.target_opening_id, -1)
        per_user[r.target_opening_id] = max(prev, r.relevance_score)

    tune_users, test_users = _split_users(list(user_opening_rel.keys()))

    # Precompute component scores for every rated (user, opening) pair once
    precomputed: dict[str, list[tuple[str, int, dict[MethodName, float], float, float]]] = {}
    for uid, rated_dict in user_opening_rel.items():
        student = student_map[uid]
        rated_openings = [opening_map[oid] for oid in rated_dict]
        scored = engine.score_openings_for_student(student, rated_openings, method="hybrid")
        rows = []
        for item in scored:
            rel = rated_dict[item.target_id]
            b = item.breakdown
            rows.append(
                (
                    item.target_id,
                    rel,
                    {
                        "tag_overlap": b.tag_overlap,
                        "tfidf": b.tfidf,
                        "embeddings": b.embeddings,
                        "hybrid": b.hybrid,
                    },
                    b.availability,
                    b.activity,
                )
            )
        precomputed[uid] = rows

    # Grid search hybrid weights on tuning split
    best_weights = HybridWeights()
    best_tune_ndcg = -1.0
    candidate_grids = [
        (0.55, 0.25, 0.10, 0.10),
        (0.45, 0.30, 0.15, 0.10),
        (0.40, 0.35, 0.15, 0.10),
        (0.35, 0.40, 0.15, 0.10),
        (0.50, 0.30, 0.10, 0.10),
        (0.30, 0.35, 0.20, 0.15),
    ]
    for w_emb, w_skill, w_avail, w_act in (candidate_grids if tune_users else []):
        ndcgs = []
        for uid in tune_users:
            rows = precomputed.get(uid, [])
            if not rows:
                continue
            ranked = sorted(
                rows,
                key=lambda row: (
                    w_emb * row[2]["embeddings"]
                    + w_skill * row[2]["tag_overlap"]
                    + w_avail * row[3]
                    + w_act * row[4]
                ),
                reverse=True,
            )
            ndcgs.append(ndcg_at_k([r[1] for r in ranked], k))
        mean_ndcg = sum(ndcgs) / len(ndcgs) if ndcgs else 0.0
        if mean_ndcg > best_tune_ndcg:
            best_tune_ndcg = mean_ndcg
            best_weights = HybridWeights(w_emb=w_emb, w_skill=w_skill, w_avail=w_avail, w_act=w_act)

    # Evaluate all four methods on held-out test users using identical rated items
    methods: list[MethodName] = ["tag_overlap", "tfidf", "embeddings", "hybrid"]
    results: list[MethodMetrics] = []

    for method in methods:
        p_scores: list[float] = []
        n_scores: list[float] = []
        total_ratings = 0

        for uid in test_users:
            rows = precomputed.get(uid, [])
            if not rows:
                continue
            total_ratings += len(rows)
            if method == "hybrid":
                ranked = sorted(
                    rows,
                    key=lambda row: (
                        best_weights.w_emb * row[2]["embeddings"]
                        + best_weights.w_skill * row[2]["tag_overlap"]
                        + best_weights.w_avail * row[3]
                        + best_weights.w_act * row[4]
                    ),
                    reverse=True,
                )
            else:
                ranked = sorted(rows, key=lambda row: row[2][method], reverse=True)

            rels = [r[1] for r in ranked]
            p_scores.append(precision_at_k(rels, k))
            n_scores.append(ndcg_at_k(rels, k))

        results.append(
            MethodMetrics(
                method=method,
                precision_at_k=round(sum(p_scores) / len(p_scores), 4) if p_scores else 0.0,
                ndcg_at_k=round(sum(n_scores) / len(n_scores), 4) if n_scores else 0.0,
                num_eval_users=len(p_scores),
                num_ratings=total_ratings,
            )
        )

    return EvaluateResponse(
        k=k,
        tuned_weights=best_weights,
        tuning_user_count=len(tune_users),
        test_user_count=len(test_users),
        metrics=results,
    )
