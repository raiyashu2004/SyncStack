"""FastAPI entrypoint for the SyncStack ML & Recommendation Service."""

from __future__ import annotations

import os
import secrets
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from .evaluation import evaluate_methods
from .health_score import get_health_service
from .recommender import get_engine
from .schemas import (
    BlindMixRequest,
    BlindMixResponse,
    EmbedTextsRequest,
    EmbedTextsResponse,
    EvaluateRequest,
    EvaluateResponse,
    HealthBenchmarkResponse,
    HealthPredictRequest,
    HealthPredictResponse,
    NormalizeSkillsRequest,
    NormalizeSkillsResponse,
    RecommendOpeningsRequest,
    RecommendResponse,
    RecommendStudentsRequest,
    TeamFormationRequest,
    TeamFormationResponse,
)
from .taxonomy import get_taxonomy
from .team_formation import form_team

app = FastAPI(
    title="SyncStack ML Service",
    description="Skill-aware recommendations, blind evaluation, team formation, and project health scoring.",
    version="1.0.0",
)

@app.middleware("http")
async def require_service(request: Request, call_next):
    if request.method in {"GET", "HEAD"} and request.url.path == "/healthz":
        return JSONResponse({"status": "ok"}, status_code=200)
    token = os.getenv("ML_SERVICE_TOKEN")
    if token:
        expected = ("Bearer " + token).encode()
        if len(token) < 32 or not secrets.compare_digest(request.headers.get("authorization", "").encode(), expected):
            return JSONResponse({"error": "Authentication required"}, status_code=401)
    elif not request.client or request.client.host not in {"127.0.0.1", "::1", "testclient"}:
        return JSONResponse({"error": "Local service only"}, status_code=403)
    if request.method == "POST":
        size = request.headers.get("content-length", "")
        if not size.isdigit() or len(size)>8 or int(size) > 4_194_304:
            return JSONResponse({"error": "Invalid request size"}, status_code=413)
    return await call_next(request)


@app.get("/health")
def service_health() -> dict:
    engine = get_engine()
    return {
        "status": "ok",
        "embedding_backend": engine.embedder.backend_name,
        "taxonomy_skill_count": len(get_taxonomy().skills_by_id),
    }


@app.post("/skills/normalize", response_model=NormalizeSkillsResponse)
def normalize_skills(req: NormalizeSkillsRequest) -> NormalizeSkillsResponse:
    taxonomy = get_taxonomy()
    ids = taxonomy.normalize_list(req.skills)
    names = [taxonomy.display_name(i) for i in ids]
    return NormalizeSkillsResponse(canonical_ids=ids, display_names=names)


@app.post("/embed", response_model=EmbedTextsResponse)
def embed_texts(req: EmbedTextsRequest) -> EmbedTextsResponse:
    engine = get_engine()
    if not req.texts:
        return EmbedTextsResponse(model_name=engine.embedder.backend_name, dimensions=384, embeddings=[])
    vecs = engine.embedder.encode(req.texts)
    return EmbedTextsResponse(
        model_name=engine.embedder.backend_name,
        dimensions=int(vecs.shape[1]),
        embeddings=[[float(x) for x in row] for row in vecs],
    )


@app.post("/recommend/openings", response_model=RecommendResponse)
def recommend_openings(req: RecommendOpeningsRequest) -> RecommendResponse:
    engine = get_engine()
    items = engine.score_openings_for_student(
        student=req.student,
        openings=req.openings,
        method=req.method,
        weights=req.weights,
    )[: req.top_k]
    return RecommendResponse(
        method=req.method,
        embedding_backend=engine.embedder.backend_name,
        items=items,
    )


@app.post("/recommend/students", response_model=RecommendResponse)
def recommend_students(req: RecommendStudentsRequest) -> RecommendResponse:
    engine = get_engine()
    items = engine.score_students_for_opening(
        opening=req.opening,
        students=req.students,
        method=req.method,
        weights=req.weights,
    )[: req.top_k]
    return RecommendResponse(
        method=req.method,
        embedding_backend=engine.embedder.backend_name,
        items=items,
    )


@app.post("/evaluate/blind-mix", response_model=BlindMixResponse)
def blind_mix(req: BlindMixRequest) -> BlindMixResponse:
    engine = get_engine()
    items = engine.build_blind_mix(
        student=req.student,
        openings=req.openings,
        per_method_k=req.per_method_k,
        seed=req.seed,
    )
    return BlindMixResponse(student_id=req.student.id, items=items)


@app.post("/evaluate/recommendations", response_model=EvaluateResponse)
def evaluate_recommendations(req: EvaluateRequest) -> EvaluateResponse:
    engine = get_engine()
    return evaluate_methods(
        engine=engine,
        students=req.students,
        openings=req.openings,
        ratings=req.ratings,
        k=req.k,
    )


@app.post("/team/form", response_model=TeamFormationResponse)
def team_form(req: TeamFormationRequest) -> TeamFormationResponse:
    engine = get_engine()
    return form_team(
        engine=engine,
        opening=req.opening,
        candidates=req.candidates,
        team_size=req.team_size,
        weights=req.weights,
        random_seed=req.random_seed,
    )


@app.post("/health/predict", response_model=HealthPredictResponse)
def predict_project_health(req: HealthPredictRequest) -> HealthPredictResponse:
    return get_health_service().predict(req)


@app.get("/health/benchmark", response_model=HealthBenchmarkResponse)
def health_benchmark() -> HealthBenchmarkResponse:
    return get_health_service().benchmark()
