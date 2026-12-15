"""Four-method recommendation engine: Tag Overlap, TF-IDF, Sentence Embeddings, and Hybrid."""

from __future__ import annotations

import hashlib
from threading import Lock
import logging
import os
import random
from typing import Iterable

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .schemas import (
    BlindMixItem,
    HybridWeights,
    MethodName,
    OpeningInput,
    RecommendationItem,
    ScoreBreakdown,
    StudentProfileInput,
)
from .taxonomy import SkillTaxonomy, get_taxonomy

logger = logging.getLogger(__name__)


class EmbeddingEngine:
    """Wrapper around sentence-transformers all-MiniLM-L6-v2 with caching and safe fallback."""

    def __init__(self, model_name: str = "all-MiniLM-L6-v2") -> None:
        self.model_name = model_name
        self._load_lock = Lock()
        self._model = None
        self._backend_name = "uninitialized"
        self._cache: dict[str, np.ndarray] = {}

    def _load_model(self) -> None:
        with self._load_lock:
            self._initialize()

    def _initialize(self) -> None:
        if self._backend_name != "uninitialized":
            return
        if os.environ.get("SYNCSTACK_DISABLE_ST_DOWNLOAD") == "1":
            self._backend_name = "tfidf-fallback"
            return
        try:
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(self.model_name)
            self._backend_name = f"sentence-transformers:{self.model_name}"
            logger.info("Loaded SentenceTransformer model %s", self.model_name)
        except Exception as exc:
            logger.warning("Falling back to character/word TF-IDF embeddings: %s", exc)
            self._model = None
            self._backend_name = "tfidf-fallback"

    @property
    def backend_name(self) -> str:
        self._load_model()
        return self._backend_name

    def encode(self, texts: list[str]) -> np.ndarray:
        """Encode texts into L2-normalized embedding vectors."""
        self._load_model()
        if not texts:
            return np.zeros((0, 384), dtype=np.float32)

        if self._model is not None:
            missing_indices: list[int] = []
            missing_texts: list[str] = []
            keys = [hashlib.sha256(t.encode("utf-8")).hexdigest() for t in texts]
            for idx, (key, text) in enumerate(zip(keys, texts)):
                if key not in self._cache:
                    missing_indices.append(idx)
                    missing_texts.append(text)
            if missing_texts:
                vecs = self._model.encode(missing_texts, normalize_embeddings=True, show_progress_bar=False)
                for idx, vec in zip(missing_indices, vecs):
                    self._cache[keys[idx]] = np.asarray(vec, dtype=np.float32)
            return np.vstack([self._cache[k] for k in keys])

        # Fallback: normalized TF-IDF matrix if sentence-transformers cannot load offline
        vec = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
        try:
            mat = vec.fit_transform(texts).toarray().astype(np.float32)
        except ValueError as exc:
            if "empty vocabulary" not in str(exc):
                raise
            return np.zeros((len(texts), 384), dtype=np.float32)
        norms = np.linalg.norm(mat, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        return mat / norms


class RecommendationEngine:
    """Computes scores and human-readable explanations across all four recommendation methods."""

    def __init__(self, taxonomy: SkillTaxonomy | None = None, embedder: EmbeddingEngine | None = None) -> None:
        self.taxonomy = taxonomy or get_taxonomy()
        self.embedder = embedder or EmbeddingEngine(os.environ.get("EMBEDDING_MODEL", "all-MiniLM-L6-v2"))

    def student_skill_set(self, student: StudentProfileInput) -> set[str]:
        combined = list(student.skills) + list(student.github_languages)
        return set(self.taxonomy.normalize_list(combined))

    def opening_skill_set(self, opening: OpeningInput) -> set[str]:
        return set(self.taxonomy.normalize_list(opening.required_skills))

    def student_text(self, student: StudentProfileInput) -> str:
        skills_display = [self.taxonomy.display_name(s) for s in self.student_skill_set(student)]
        parts = [
            student.full_name,
            student.department,
            student.bio,
            "Skills: " + ", ".join(skills_display),
        ]
        if student.github_repo_summaries:
            parts.append("Repositories: " + " | ".join(student.github_repo_summaries))
        return "\n".join(p for p in parts if p)

    def opening_text(self, opening: OpeningInput) -> str:
        skills_display = [self.taxonomy.display_name(s) for s in self.opening_skill_set(opening)]
        parts = [
            opening.title,
            opening.opening_type.replace("_", " "),
            opening.project_summary,
            opening.description,
            "Required skills: " + ", ".join(skills_display),
        ]
        return "\n".join(p for p in parts if p)

    @staticmethod
    def _tag_overlap_score(student_skills: set[str], opening_skills: set[str]) -> float:
        if not opening_skills:
            return 0.0
        matched = len(student_skills & opening_skills)
        # Blend coverage of required skills (70%) and Jaccard similarity (30%)
        coverage = matched / len(opening_skills)
        union = len(student_skills | opening_skills)
        jaccard = matched / union if union else 0.0
        return 0.7 * coverage + 0.3 * jaccard

    @staticmethod
    def _availability_score(student: StudentProfileInput, opening: OpeningInput) -> float:
        if not student.is_available:
            return 0.0
        if opening.min_hours_per_week <= 0:
            return 1.0
        ratio = student.availability_hours_per_week / float(opening.min_hours_per_week)
        return float(min(1.0, max(0.0, ratio)))

    def _compute_tfidf_matrix(self, query_text: str, candidate_texts: list[str]) -> np.ndarray:
        if not candidate_texts:
            return np.zeros(0, dtype=np.float32)
        corpus = [query_text] + candidate_texts
        vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
        try:
            matrix = vectorizer.fit_transform(corpus)
        except ValueError:
            return np.zeros(len(candidate_texts), dtype=np.float32)
        sims = cosine_similarity(matrix[0:1], matrix[1:])[0]
        return np.clip(sims, 0.0, 1.0)

    def _compute_embedding_sims(self, query_text: str, candidate_texts: list[str]) -> np.ndarray:
        if not candidate_texts:
            return np.zeros(0, dtype=np.float32)
        if self.embedder.backend_name == "tfidf-fallback":
            # Encode query + candidates in shared TF-IDF fallback space
            vecs = self.embedder.encode([query_text] + candidate_texts)
            sims = vecs[0:1] @ vecs[1:].T
            return np.clip(sims[0], 0.0, 1.0)
        query_vec = self.embedder.encode([query_text])
        cand_vecs = self.embedder.encode(candidate_texts)
        sims = (query_vec @ cand_vecs.T)[0]
        return np.clip(sims, 0.0, 1.0)

    def _build_reason(
        self,
        method: MethodName,
        matched_display: list[str],
        total_req: int,
        breakdown: ScoreBreakdown,
        student: StudentProfileInput,
        opening: OpeningInput,
    ) -> str:
        skill_phrase = (
            f"Matches {len(matched_display)}/{total_req} skills ({', '.join(matched_display[:3])})"
            if matched_display
            else f"0/{total_req} direct skill tags matched"
        )
        if method == "tag_overlap":
            return f"{skill_phrase} via standardized skill overlap."
        if method == "tfidf":
            return f"Keyword/text similarity {breakdown.tfidf:.2f}; {skill_phrase}."
        if method == "embeddings":
            return f"Semantic alignment {breakdown.embeddings:.2f} (MiniLM); {skill_phrase}."
        avail_note = (
            f"available {student.availability_hours_per_week}h/wk (needs {opening.min_hours_per_week}h)"
            if student.is_available
            else "currently marked unavailable"
        )
        return (
            f"{skill_phrase}; semantic fit {breakdown.embeddings:.2f}; "
            f"{avail_note}; activity {breakdown.activity:.2f}."
        )

    def score_openings_for_student(
        self,
        student: StudentProfileInput,
        openings: list[OpeningInput],
        method: MethodName = "hybrid",
        weights: HybridWeights | None = None,
    ) -> list[RecommendationItem]:
        if not openings:
            return []

        w = weights or HybridWeights()
        s_skills = self.student_skill_set(student)
        s_text = self.student_text(student)
        o_texts = [self.opening_text(o) for o in openings]

        tfidf_sims = self._compute_tfidf_matrix(s_text, o_texts)
        emb_sims = self._compute_embedding_sims(s_text, o_texts)

        items: list[RecommendationItem] = []
        for idx, opening in enumerate(openings):
            o_skills = self.opening_skill_set(opening)
            matched_ids = sorted(s_skills & o_skills)
            missing_ids = sorted(o_skills - s_skills)
            matched_display = [self.taxonomy.display_name(sid) for sid in matched_ids]
            missing_display = [self.taxonomy.display_name(sid) for sid in missing_ids]

            tag_score = self._tag_overlap_score(s_skills, o_skills)
            tfidf_score = float(tfidf_sims[idx])
            emb_score = float(emb_sims[idx])
            avail_score = self._availability_score(student, opening)
            act_score = float(student.past_activity_score)

            hybrid_score = (
                w.w_emb * emb_score
                + w.w_skill * tag_score
                + w.w_avail * avail_score
                + w.w_act * act_score
            )

            breakdown = ScoreBreakdown(
                tag_overlap=round(tag_score, 4),
                tfidf=round(tfidf_score, 4),
                embeddings=round(emb_score, 4),
                availability=round(avail_score, 4),
                activity=round(act_score, 4),
                hybrid=round(hybrid_score, 4),
            )
            chosen_score = getattr(breakdown, method)
            reason = self._build_reason(
                method, matched_display, len(o_skills), breakdown, student, opening
            )
            items.append(
                RecommendationItem(
                    target_id=opening.id,
                    score=round(chosen_score, 4),
                    method=method,
                    reason=reason,
                    matched_skills=matched_display,
                    missing_skills=missing_display,
                    breakdown=breakdown,
                )
            )

        items.sort(key=lambda item: item.score, reverse=True)
        return items

    def score_students_for_opening(
        self,
        opening: OpeningInput,
        students: list[StudentProfileInput],
        method: MethodName = "hybrid",
        weights: HybridWeights | None = None,
    ) -> list[RecommendationItem]:
        if not students:
            return []

        w = weights or HybridWeights()
        o_skills = self.opening_skill_set(opening)
        o_text = self.opening_text(opening)
        s_texts = [self.student_text(s) for s in students]

        tfidf_sims = self._compute_tfidf_matrix(o_text, s_texts)
        emb_sims = self._compute_embedding_sims(o_text, s_texts)

        items: list[RecommendationItem] = []
        for idx, student in enumerate(students):
            s_skills = self.student_skill_set(student)
            matched_ids = sorted(s_skills & o_skills)
            missing_ids = sorted(o_skills - s_skills)
            matched_display = [self.taxonomy.display_name(sid) for sid in matched_ids]
            missing_display = [self.taxonomy.display_name(sid) for sid in missing_ids]

            tag_score = self._tag_overlap_score(s_skills, o_skills)
            tfidf_score = float(tfidf_sims[idx])
            emb_score = float(emb_sims[idx])
            avail_score = self._availability_score(student, opening)
            act_score = float(student.past_activity_score)

            hybrid_score = (
                w.w_emb * emb_score
                + w.w_skill * tag_score
                + w.w_avail * avail_score
                + w.w_act * act_score
            )

            breakdown = ScoreBreakdown(
                tag_overlap=round(tag_score, 4),
                tfidf=round(tfidf_score, 4),
                embeddings=round(emb_score, 4),
                availability=round(avail_score, 4),
                activity=round(act_score, 4),
                hybrid=round(hybrid_score, 4),
            )
            chosen_score = getattr(breakdown, method)
            reason = self._build_reason(
                method, matched_display, len(o_skills), breakdown, student, opening
            )
            items.append(
                RecommendationItem(
                    target_id=student.id,
                    score=round(chosen_score, 4),
                    method=method,
                    reason=reason,
                    matched_skills=matched_display,
                    missing_skills=missing_display,
                    breakdown=breakdown,
                )
            )

        items.sort(key=lambda item: item.score, reverse=True)
        return items

    def build_blind_mix(
        self,
        student: StudentProfileInput,
        openings: list[OpeningInput],
        per_method_k: int = 3,
        seed: int | None = None,
    ) -> list[BlindMixItem]:
        """Collect top-K from each of the 4 methods, deduplicate, and shuffle blindly."""
        methods: list[MethodName] = ["tag_overlap", "tfidf", "embeddings", "hybrid"]
        opening_map = {o.id: o for o in openings}
        methods_by_opening: dict[str, list[MethodName]] = {}

        for method in methods:
            ranked = self.score_openings_for_student(student, openings, method=method)[:per_method_k]
            for item in ranked:
                methods_by_opening.setdefault(item.target_id, []).append(method)

        pool = list(methods_by_opening.items())
        rng = random.Random(seed)
        rng.shuffle(pool)

        result: list[BlindMixItem] = []
        for rank_idx, (opening_id, src_methods) in enumerate(pool, start=1):
            o = opening_map[opening_id]
            result.append(
                BlindMixItem(
                    opening_id=o.id,
                    title=o.title,
                    opening_type=o.opening_type,
                    description=o.description,
                    required_skills=[self.taxonomy.display_name(s) for s in self.opening_skill_set(o)],
                    source_methods=src_methods,
                    shown_rank=rank_idx,
                )
            )
        return result


_ENGINE: RecommendationEngine | None = None


def get_engine() -> RecommendationEngine:
    """Return singleton RecommendationEngine instance."""
    global _ENGINE
    if _ENGINE is None:
        _ENGINE = RecommendationEngine()
    return _ENGINE
