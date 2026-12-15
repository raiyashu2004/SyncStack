# SyncStack — A Skill-Aware Recommendation Platform for Student Project and Research Collaboration

SyncStack is an end-to-end collaboration network for student tech builders and researchers. It combines a Next.js web platform, a Supabase (PostgreSQL + `pgvector`) data layer (with an instant zero-config local demo mode), and a Python FastAPI machine learning service for skill-aware recommendations, greedy set-cover team formation, and repository health scoring.

## Repository Structure

```text
SyncStack/
├── web/          # Next.js (App Router, TypeScript, Tailwind CSS) frontend & API routes
├── ml/           # Python FastAPI service (Tag Overlap, TF-IDF, all-MiniLM-L6-v2, Hybrid, Team Formation, Health Score)
├── supabase/     # PostgreSQL + pgvector schema, RLS policies, and seed helpers
├── shared/       # Shared canonical skill taxonomy (alias normalization e.g. JS -> JavaScript)
└── docs/         # Architecture, screen-to-table mapping, synopsis, survey, SUS & demo guides
```

## Quick Start (Local Demo Mode — Zero External Setup)

You can run the entire platform locally out of the box using the included 60-student / 25-project / 45-opening dataset.

### 1. Start the Python ML Service (`ml/`)

```bash
cd ml
uv venv .venv
source .venv/bin/activate
uv pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```

### 2. Start the Next.js Web Platform (`web/`)

```bash
cd web
npm install
npm run dev:demo
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). This single-process local demo uses synthetic data and allows switching roles. Never expose it to other people or enter real personal information.

## Verification and production setup

From web run `npm run verify` for lint, build, isolated API tests and embedded PostgreSQL migration tests. Run `.venv/bin/python -m pytest -q` from ml. Follow [operations and staging checks](docs/operations.md) for live Supabase setup. All four migrations are required.

## Core Capabilities

1. **Standardized Skill Profiles & GitHub Import**: Canonical skill normalization + public GitHub repository/language import via GitHub REST API.
2. **Projects, Research Papers & Paid projects**: Browse, filter, post, apply, and moderate openings with admin approval and user reporting.
3. **4-Method Recommendation Engine + Blind Evaluation**:
   - **Tag Overlap** (Baseline)
   - **TF-IDF + Cosine Similarity** (Second Baseline)
   - **Sentence Embeddings (`all-MiniLM-L6-v2`)** (Main Model)
   - **Hybrid Ranking** (Proposed: Embeddings + Skill Overlap + Availability + Activity)
   - Blind 0/1/2 relevance rating UI + Precision@5 & NDCG@5 evaluation dashboard.
4. **Greedy Set-Cover Team Formation**: Builds balanced teams maximizing missing skill coverage (breaking ties by recommendation score) and compares against random and top-individual baselines.
5. **Project Health Score (simulated benchmark)**: Predicts 6-month abandonment risk from first-90-day repository metrics (`push_events_90d`, `active_contributors_90d`, `longest_gap_days_90d`, `avg_issue_response_hours_90d`) using Logistic Regression and Random Forest/XGBoost vs. a simple recent-push baseline, with per-feature explanations.
6. **System Usability Scale (SUS)**: Built-in 10-item SUS questionnaire with automatic 0–100 scoring.
