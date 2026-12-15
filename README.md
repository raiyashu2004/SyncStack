# SyncStack

SyncStack helps students and researchers find projects, compare requirements, apply for openings and assemble a team. Project owners review applicants. Administrators moderate listings and reports. Paid projects advertise terms. SyncStack does not process payments.

**Start here** · [User guide](docs/demo_guide.md) · [Architecture and data](docs/architecture.md) · [API reference](docs/api.md) · [Operations](docs/operations.md) · [QA and release decision](docs/qa.md)

## Run a local demo

Use a clean checkout and synthetic accounts. The tested environment uses Node 22, npm, Python 3.11 and uv. The first installation and model download require network access. Run the commands in separate terminals starting at the repository root.

**Terminal one — matching service**

```sh
cd ml
uv venv --python 3.11 .venv
uv pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --no-proxy-headers
```

**Terminal two — web app**

```sh
cd web
npm ci
npm run verify
npm run demo
```

Open [the compiled demo](http://127.0.0.1:3018). For hot reload, use `npm run dev:demo` at [port 3000](http://127.0.0.1:3000). Keep demo servers on loopback. A demo session can switch roles and defaults to a sample student. Keep production credentials out of both terminals.

**Terminal three — connected checks**

```sh
(cd web && npm run test:stack)
(cd ml && .venv/bin/python -m pytest -q)
(cd ml && .venv/bin/python -m scripts.run_benchmarks)
```

The connected check expects the compiled demo on port 3018 with populated sample data. If the embedding model is still downloading, wait for it to finish and rerun the check. Stop the preview before rebuilding its Next.js output.

## Repository map

| Path | Purpose |
|---|---|
| web/src/app | Next.js routes, server handlers, layouts and global styles |
| web/src/components | Navigation, openings feed, project health, project previews and reusable controls |
| web/src/lib | Request validation, session, onboarding, data access, taxonomy and ML transport |
| web/scripts | Production preflight, API integration, database tests, onboarding and connected checks |
| ml/app | FastAPI, ranking, evaluation, team formation and experimental health models |
| ml/tests and ml/scripts | Python tests, fixture generation and benchmarks |
| shared | 48 canonical skills and synthetic fixtures shared by both runtimes |
| supabase | Four ordered SQL migrations and the server-only seed script |
| render.yaml and ml/Dockerfile | Render service configuration with repository-root build context |
| docs | Product, engineering, release and academic material |

## Data and research limits

The base fixture contains 60 users, 25 projects, 45 openings, 360 ratings, three applications, one report and five survey responses. Demo mode overlays additional Stitch examples. These counts are fixture sizes, not real adoption metrics.

Repository health uses simulated training data and four first-90-day measurements. New project URLs do not automatically collect those measurements. Scores are experimental and should never determine who gets a role.

[Research outline](docs/report_outline.md) · [Student survey](docs/student_survey.md) · [Literature notes](docs/synopsis_and_literature_review.md). These are supporting materials. Use the QA report for measured results and limitations.
