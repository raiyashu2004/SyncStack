# SyncStack Demo & Rehearsal Guide

## Local Startup (Two Terminals)

### Terminal 1 — FastAPI ML Service (`http://127.0.0.1:8001`)
```bash
cd ml
source .venv/bin/activate
uvicorn app.main:app --reload --port 8001
```

### Terminal 2 — Next.js Web App (`http://localhost:3000`)
```bash
cd web
npm run dev
```

## Demo Accounts (Pre-Seeded in Local Store)

Use the top-right account switcher or `/auth`:
- **Student (`user-001`)**: `Yashu Kulkarni` (`yashu@syncstack.edu`) — NLP & AI Systems track.
- **Student (`user-002`)**: `Aarav ...` (`aarav@syncstack.edu`) — Full-Stack Web & Cloud track.
- **Project Owner (`user-006`)**: `Kabir ...` (`owner`) — Owns projects & openings; test viewing recommended applicants.
- **Admin (`user-060`)**: `Dr. Aishwarya Kulkarni (Admin)` — Test approving pending projects/openings and resolving moderation reports.

## 5-Minute Live Demo Script (Rehearse Twice)

1. **Home (`/`)**: Show live ML service status badge (`sentence-transformers:all-MiniLM-L6-v2`) and 60 profiles / 25 projects / 45 openings.
2. **Profile & GitHub Import (`/profile`)**: Add skill alias `JS` → resolves to `JavaScript`. Import a public GitHub username (e.g. `vercel` or a student handle) to show live repo language extraction.
3. **Recommendations (`/recommendations`)**: Switch between **Tag Overlap**, **TF-IDF**, **Sentence Embeddings**, and **Hybrid Ranking**; point out the explainability reason and matched/missing skill chips.
4. **Blind Eval Lab (`/evaluate`)**: Show the **Precision@5 & NDCG@5** comparison table on held-out users, then flip to **Blind Rating Session** and submit a `0/1/2` rating.
5. **Team Builder (`/team-builder`)**: Generate a 3-person team for an opening; highlight marginal missing skills added by each person and higher coverage vs. Top-K and Random baselines.
6. **Projects & Health Monitor (`/projects` & `/health-monitor`)**: Show a mature project's Health Score + reasons vs. a `<90 day` project displaying *"Needs 90 days of history"*, then inspect the temporal ROC-AUC benchmark.
7. **Admin & SUS (`/admin` & `/sus`)**: Approve a pending opening in `/admin`, then show `/sus` usability scoring.
