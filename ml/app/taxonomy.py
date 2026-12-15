"""Canonical skill taxonomy loader and normalizer."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Iterable


class SkillTaxonomy:
    """Normalizes raw skill names and aliases to canonical skill IDs and display names."""

    def __init__(self, taxonomy_path: Path | None = None) -> None:
        if taxonomy_path is None:
            taxonomy_path = Path(__file__).resolve().parents[2] / "shared" / "skills_taxonomy.json"
        with taxonomy_path.open("r", encoding="utf-8") as f:
            raw = json.load(f)

        self.skills_by_id: dict[str, dict] = {}
        self._lookup: dict[str, str] = {}

        for entry in raw.get("skills", []):
            skill_id = entry["id"]
            self.skills_by_id[skill_id] = entry
            self._register(skill_id, skill_id)
            self._register(entry["name"], skill_id)
            for alias in entry.get("aliases", []):
                self._register(alias, skill_id)

    @staticmethod
    def _clean(value: str) -> str:
        return re.sub(r"\s+", " ", value.strip().lower())

    def _register(self, term: str, skill_id: str) -> None:
        cleaned = self._clean(term)
        if cleaned:
            self._lookup[cleaned] = skill_id

    def normalize(self, raw_skill: str) -> str:
        """Map a raw skill string (e.g. 'JS') to its canonical ID ('javascript'), or slug fallback."""
        cleaned = self._clean(raw_skill)
        if cleaned in self._lookup:
            return self._lookup[cleaned]
        # Partial exact token fallback without distorting unknown skills
        slug = re.sub(r"[^a-z0-9+.#-]+", "-", cleaned).strip("-")
        return slug or cleaned

    def display_name(self, skill_id_or_raw: str) -> str:
        """Return canonical display name (e.g. 'JavaScript') if known, else title-cased raw input."""
        canonical = self.normalize(skill_id_or_raw)
        if canonical in self.skills_by_id:
            return self.skills_by_id[canonical]["name"]
        return skill_id_or_raw.strip()

    def normalize_list(self, skills: Iterable[str]) -> list[str]:
        """Deduplicate and preserve order while mapping raw skills to canonical IDs."""
        seen: set[str] = set()
        result: list[str] = []
        for skill in skills:
            if not skill or not skill.strip():
                continue
            cid = self.normalize(skill)
            if cid not in seen:
                seen.add(cid)
                result.append(cid)
        return result


_TAXONOMY: SkillTaxonomy | None = None


def get_taxonomy() -> SkillTaxonomy:
    """Return singleton SkillTaxonomy instance."""
    global _TAXONOMY
    if _TAXONOMY is None:
        _TAXONOMY = SkillTaxonomy()
    return _TAXONOMY
