# SyncStack System Architecture & Screen-to-Table Mapping

## 1. High-Level Architecture

- **Frontend (`web/`)**: Next.js App Router (TypeScript, Tailwind CSS) serving UI views and server-side API route handlers (`/api/*`).
- **Database & Auth (`supabase/migrations/001_initial_schema.sql`)**: Supabase PostgreSQL with `pgvector` (384-dim `all-MiniLM-L6-v2` vectors), GitHub/Google OAuth, and Row-Level Security (RLS). Includes a zero-config local JSON persistence mode (`web/.local-db/store.json`) seeded from `shared/seed_data.json` for local development and demos.
- **ML & Recommendation Service (`ml/`)**: Python 3.11 + FastAPI + `scikit-learn` + `sentence-transformers` (`all-MiniLM-L6-v2`). Exposes `/recommend/openings`, `/recommend/students`, `/evaluate/blind-mix`, `/evaluate/recommendations`, `/team/form`, `/health/predict`, and `/health/benchmark`.
- **Shared Taxonomy (`shared/skills_taxonomy.json`)**: Canonical skill list and alias map (e.g., `JS` → `JavaScript`, `text classification` → `Natural Language Processing`).

## 2. Screen-to-Table Mapping (Step 3 Done-Criteria)

| Screen / Route | Tables Read | Tables Written |
| :--- | :--- | :--- |
| `/auth` (Sign-In & Onboarding) | `users` | `users` (enforces `is_adult_confirmed` & `consent_given`) |
| `/profile` (Skill Profile & GitHub Import) | `users`, `skills`, `user_skills` | `users`, `user_skills`, `embeddings` |
| `/projects` & `/projects/[id]` | `projects`, `openings`, `skills` | `projects`, `reports` |
| `/openings` & `/openings/[id]` | `openings`, `opening_skills`, `projects`, `applications`, `users` | `openings`, `opening_skills`, `applications`, `reports` |
| `/recommendations` | `users`, `user_skills`, `openings`, `opening_skills`, `embeddings` | *(Read-only ranking + explanations)* |
| `/evaluate` (Blind Rating & Eval Lab) | `users`, `openings`, `ratings`, `embeddings` | `ratings` |
| `/team-builder` | `openings`, `opening_skills`, `users`, `user_skills`, `embeddings` | *(On-demand team synthesis)* |
| `/health-monitor` | `projects` | *(On-demand 90-day prediction)* |
| `/sus` (Usability Scale) | `sus_responses` | `sus_responses` |
| `/admin` (Moderation & KPIs) | `projects`, `openings`, `reports`, `users`, `ratings`, `sus_responses` | `projects` (`approval_status`), `openings` (`approval_status`), `reports` (`status`, `admin_note`) |
