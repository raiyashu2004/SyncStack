"""Run end-to-end ML benchmarks on shared/seed_data.json and print exact metrics."""

from __future__ import annotations

import json
from pathlib import Path

from app.evaluation import evaluate_methods
from app.health_score import get_health_service
from app.recommender import get_engine
from app.schemas import OpeningInput, RatingRecord, StudentProfileInput
from app.team_formation import form_team

ROOT = Path(__file__).resolve().parents[2]
SEED_PATH = ROOT / "shared" / "seed_data.json"


def main() -> None:
    with SEED_PATH.open("r", encoding="utf-8") as f:
        data = json.load(f)

    students = [StudentProfileInput(**u) for u in data["users"]]
    openings = [OpeningInput(**o) for o in data["openings"] if o["approval_status"] == "approved"]
    ratings = [RatingRecord(**r) for r in data["ratings"]]

    engine = get_engine()
    print(f"Embedding backend: {engine.embedder.backend_name}")

    eval_res = evaluate_methods(engine, students, openings, ratings, k=5)
    print("\n=== Recommendation Benchmark (k=5) ===")
    print(f"Tuning users: {eval_res.tuning_user_count}, Test users: {eval_res.test_user_count}")
    print(f"Tuned hybrid weights: {eval_res.tuned_weights.model_dump()}")
    for m in eval_res.metrics:
        print(f"  {m.method:12s} | Precision@5={m.precision_at_k:.4f} | NDCG@5={m.ndcg_at_k:.4f}")

    team_res = form_team(engine, openings[0], students[:55], team_size=3)
    print(f"\n=== Team Formation Benchmark ({openings[0].title}) ===")
    for b in team_res.baselines:
        print(f"  {b.strategy:28s} | Coverage={b.skill_coverage:.4f} | Overlap={b.skill_overlap:.4f}")

    health_bench = get_health_service().benchmark()
    print("\n=== Project Health Score Temporal Benchmark ===")
    for hm in health_bench.models:
        print(f"  {hm.model_name:38s} | P={hm.precision:.4f} | R={hm.recall:.4f} | AUC={hm.roc_auc:.4f}")


if __name__ == "__main__":
    main()
