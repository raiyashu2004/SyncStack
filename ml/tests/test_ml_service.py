"""Tests for SyncStack ML service: taxonomy, recommendations, evaluation, team formation, health score."""

from fastapi.testclient import TestClient

from app.main import app
from app.taxonomy import get_taxonomy

client = TestClient(app)


def _sample_students():
    return [
        {
            "id": "s1",
            "full_name": "Aarav Sharma",
            "bio": "Interested in NLP, text classification, and transformer models.",
            "department": "Computer Science",
            "skills": ["py", "NLP", "PyTorch"],
            "github_languages": ["Python"],
            "github_repo_summaries": ["transformer-text-classifier: Fine-tuned MiniLM on academic abstracts"],
            "availability_hours_per_week": 14,
            "is_available": True,
            "past_activity_score": 0.85,
        },
        {
            "id": "s2",
            "full_name": "Diya Patel",
            "bio": "Full-stack builder working with React, Next.js, and PostgreSQL.",
            "department": "Information Technology",
            "skills": ["JS", "TS", "React", "Next", "Postgres"],
            "github_languages": ["TypeScript", "JavaScript"],
            "github_repo_summaries": ["campus-portal: Next.js + Supabase web dashboard"],
            "availability_hours_per_week": 12,
            "is_available": True,
            "past_activity_score": 0.78,
        },
        {
            "id": "s3",
            "full_name": "Rohan Verma",
            "bio": "Data visualization and statistical analysis for HCI user studies.",
            "department": "Data Science",
            "skills": ["Python", "Data Visualization", "Statistical Analysis & Evaluation", "LaTeX"],
            "github_languages": ["Python", "R"],
            "github_repo_summaries": ["hci-sus-analyzer: Automated SUS scoring and charts"],
            "availability_hours_per_week": 10,
            "is_available": True,
            "past_activity_score": 0.72,
        },
    ]


def _sample_openings():
    return [
        {
            "id": "o1",
            "project_id": "p1",
            "title": "Academic Text Classification Paper",
            "description": "Co-author a research paper on classifying arXiv abstracts using embeddings and PyTorch.",
            "project_summary": "NLP benchmark for student research discovery.",
            "opening_type": "research_paper",
            "required_skills": ["Natural Language Processing", "PyTorch", "Research & Technical Writing"],
            "team_size": 2,
            "min_hours_per_week": 8,
        },
        {
            "id": "o2",
            "project_id": "p2",
            "title": "Next.js Collaboration Platform Frontend",
            "description": "Build accessible student profile and project showcase pages with TypeScript and PostgreSQL.",
            "project_summary": "Web platform for university builders.",
            "opening_type": "project",
            "required_skills": ["TypeScript", "Next.js", "PostgreSQL", "UI/UX Design"],
            "team_size": 3,
            "min_hours_per_week": 10,
        },
    ]


def test_skill_normalization():
    taxonomy = get_taxonomy()
    assert taxonomy.normalize("JS") == "javascript"
    assert taxonomy.normalize("JavaScript") == "javascript"
    assert taxonomy.normalize("text classification") == "nlp"
    assert taxonomy.normalize("Postgres") == "postgresql"


def test_recommendations_all_methods():
    students = _sample_students()
    openings = _sample_openings()
    for method in ["tag_overlap", "tfidf", "embeddings", "hybrid"]:
        resp = client.post(
            "/recommend/openings",
            json={"student": students[0], "openings": openings, "method": method, "top_k": 5},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["items"]) == 2
        assert data["items"][0]["target_id"] == "o1"
        assert data["items"][0]["reason"]

    # Reverse direction: opening o2 should rank s2 first
    resp_rev = client.post(
        "/recommend/students",
        json={"opening": openings[1], "students": students, "method": "hybrid", "top_k": 3},
    )
    assert resp_rev.status_code == 200
    assert resp_rev.json()["items"][0]["target_id"] == "s2"


def test_team_formation_covers_missing_skills():
    students = _sample_students()
    opening = {
        "id": "o_combo",
        "project_id": "p_combo",
        "title": "NLP Web Dashboard & Study",
        "description": "Combine NLP backend with Next.js frontend and statistical user evaluation.",
        "project_summary": "Cross-disciplinary capstone.",
        "opening_type": "project",
        "required_skills": ["NLP", "PyTorch", "Next.js", "PostgreSQL", "Research & Technical Writing"],
        "team_size": 3,
        "min_hours_per_week": 8,
    }
    resp = client.post("/team/form", json={"opening": opening, "candidates": students, "team_size": 3})
    assert resp.status_code == 200
    data = resp.json()
    assert data["skill_coverage"] == 1.0
    assert len(data["team"]) == 3
    assert all("explanation" in m and m["explanation"] for m in data["team"])
    assert len(data["baselines"]) == 3


def test_evaluation_precision_and_ndcg():
    students = _sample_students()
    openings = _sample_openings()
    ratings = [
        {"rater_user_id": "s1", "target_opening_id": "o1", "method_name": "hybrid", "shown_rank": 1, "relevance_score": 2},
        {"rater_user_id": "s1", "target_opening_id": "o2", "method_name": "tag_overlap", "shown_rank": 2, "relevance_score": 0},
        {"rater_user_id": "s2", "target_opening_id": "o2", "method_name": "hybrid", "shown_rank": 1, "relevance_score": 2},
        {"rater_user_id": "s2", "target_opening_id": "o1", "method_name": "tfidf", "shown_rank": 2, "relevance_score": 0},
        {"rater_user_id": "s3", "target_opening_id": "o1", "method_name": "embeddings", "shown_rank": 1, "relevance_score": 2},
        {"rater_user_id": "s3", "target_opening_id": "o2", "method_name": "tag_overlap", "shown_rank": 2, "relevance_score": 1},
    ]
    resp = client.post(
        "/evaluate/recommendations",
        json={"students": students, "openings": openings, "ratings": ratings, "k": 5},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["metrics"]) == 4
    for m in data["metrics"]:
        assert 0.0 <= m["precision_at_k"] <= 1.0
        assert 0.0 <= m["ndcg_at_k"] <= 1.0


def test_health_score_rule_and_benchmark():
    young = client.post("/health/predict", json={"project_id": "p_new", "age_days": 45})
    assert young.status_code == 200
    assert young.json()["eligible"] is False

    mature = client.post(
        "/health/predict",
        json={
            "project_id": "p_old",
            "age_days": 140,
            "push_events_90d": 48,
            "active_contributors_90d": 4,
            "longest_gap_days_90d": 6,
            "avg_issue_response_hours_90d": 12,
        },
    )
    assert mature.status_code == 200
    mdata = mature.json()
    assert mdata["eligible"] is True
    assert 0.0 <= mdata["health_score"] <= 100.0
    assert len(mdata["reasons"]) == 4

    bench = client.get("/health/benchmark")
    assert bench.status_code == 200
    bdata = bench.json()
    assert len(bdata["models"]) == 4
    assert all(m["roc_auc"] > 0.5 for m in bdata["models"])


def test_embed_endpoint():
    resp = client.post("/embed", json={"texts": ["Python NLP researcher", "Next.js web developer"]})
    assert resp.status_code == 200
    data = resp.json()
    assert data["dimensions"] == 384
    assert len(data["embeddings"]) == 2
    assert len(data["embeddings"][0]) == 384


def test_internal_token(monkeypatch):
    key = "s" * 40
    monkeypatch.setenv("ML_SERVICE_TOKEN", key)
    assert client.get("/health").status_code == 401
    assert client.get("/health", headers={"authorization": "Bearer "+key}).status_code == 200


def test_batch_limit():
    assert client.post("/embed", json={"texts": ["sample"] * 257}).status_code == 422


def test_health_probe_does_not_require_private_token(monkeypatch):
    monkeypatch.setenv("ML_SERVICE_TOKEN", "x" * 40)
    assert client.get("/healthz").json() == {"status": "ok"}
    assert client.post("/health/predict", json={"age_days": 90, "project_id": "a"}).status_code == 401


def test_health_boundaries():
    body = dict(project_id="edge", age_days=90, push_events_90d=0,
                active_contributors_90d=0, longest_gap_days_90d=90,
                avg_issue_response_hours_90d=0)
    assert client.post("/health/predict", json=body).json()["eligible"]
    for field in ("push_events_90d", "active_contributors_90d", "longest_gap_days_90d", "avg_issue_response_hours_90d"):
        partial = client.post("/health/predict", json={**body, field: None}).json()
        assert not partial["eligible"] and "incomplete" in partial["message"]
        assert client.post("/health/predict", json={**body, field: -1}).status_code == 422
    assert client.post("/health/predict", json={**body, "longest_gap_days_90d": 91}).status_code == 422


def test_empty_and_single_rater_splits():
    from app.evaluation import _split_users
    assert _split_users([]) == (set(), set())
    assert _split_users(["one"]) == (set(), {"one"})
    train, test = _split_users(["one", "two", "one", "three"])
    assert train.isdisjoint(test) and len(train | test) == 3


def test_empty_vocabulary_offline(monkeypatch):
    from app.recommender import EmbeddingEngine
    monkeypatch.setenv("SYNCSTACK_DISABLE_ST_DOWNLOAD", "1")
    result = EmbeddingEngine().encode(["", "the", " "])
    assert result.shape == (3, 384) and not result.any()


def test_empty_team_and_paused_candidates():
    for candidates in ([], [{**_sample_students()[0], "is_available": False}],
                       [{**_sample_students()[1], "availability_hours_per_week": 0}]):
        response = client.post("/team/form", json={"candidates": candidates, "opening": _sample_openings()[0]})
        assert response.status_code == 200
        assert response.json()["team"] == []


def test_blind_mix_is_unique_and_ranked():
    response = client.post("/evaluate/blind-mix", json={
        "student": _sample_students()[0], "openings": _sample_openings(), "seed": 42})
    assert response.status_code == 200
    items = response.json()["items"]
    assert len(items) == len(_sample_openings())
    assert len({item["opening_id"] for item in items}) == len(items)
    assert all(set(item["source_methods"]) == {"tag_overlap", "tfidf", "embeddings", "hybrid"} for item in items)
