# API reference

[Architecture](architecture.md) · [Operations](operations.md)

## Browser to Next.js

Paths below start at `/api`. Use session cookies, JSON writes and the configured origin. Hosted data routes require authentication. Demo accounts are local only. Use `web/src/lib/api.ts` for the exact write schemas and `web/src/app/api` for response shapes. The shared limits are 32,768 body bytes and 4,096 URL characters. The process-local limiter allows 120 reads or 40 writes per minute per route, method and identity. Anonymous auth traffic shares a bucket.

| Resource | Contract |
|---|---|
| auth | GET session and configuration. POST action login_email or signup_email with email and password, oauth with provider google or github, or logout. Demo actions login_demo with userId and signup. Provider and verification returns use GET /auth/callback outside the API prefix. |
| profile | GET own profile. PATCH full_name, department, graduation_year or null, github_username, bio, availability_hours_per_week (0–80), is_available and skills. POST github_username for public import. |
| projects | GET filters category, mine and includePending subject to access. Use directory=1 for listings only or repeated healthFor parameters for scores. POST title, description and optional summary, category, compensation, HTTPS repo_url and skills. |
| openings | GET filters type, skill, q and maxHours. POST project_id, title, description and optional opening_type, compensation, required_skills, team_size (1–12), min_hours_per_week (1–40). |
| applications | GET visible applications, optionally by openingId. POST opening_id and optional cover_note. PATCH id and status accepted or rejected for owner/admin review, withdrawn for the applicant. |
| recommend | GET mode=openings for self or mode=students with openingId for owner/admin. Optional studentId must identify self. method defaults to hybrid. topK defaults to 15 and accepts 1–50. Returns method, simplified and items with linked records. |
| team | POST opening_id and optional team_size (1–20). Returns proposed members and coverage. |
| evaluate | GET action=blind-mix or benchmark. POST target_opening_id, relevance_score (0–2), optional shown_rank (1–1000) and ranking attribution via method_name or distinct source_methods. |
| health-score | GET model comparison. POST the measurements below to simulate a prediction. |
| admin | Members POST target_type (user, opening, project), target_id and reason. Admin GET review queue and PATCH id, kind and status to decide a listing or report. |
| sus | GET summary. POST answers as ten integers from 1 to 5 with optional participant_code and comments. |

New accounts require is_adult_confirmed and consent_given set to true. Categories are project, research_paper and paid_project. Include compensation for paid work. Ranking keys are hybrid, tag_overlap, tfidf and embeddings.

### Example requests in a signed-in browser

```js
const matches = await fetch('/api/recommend?mode=openings&topK=5')
if (!matches.ok) throw new Error(String(matches.status))
console.table((await matches.json()).items.map(({score}) => ({score})))
```

```json
{
  "project_id": "sample",
  "age_days": 120,
  "push_events_90d": 42,
  "active_contributors_90d": 5,
  "longest_gap_days_90d": 9,
  "avg_issue_response_hours_90d": 18
}
```

Send the JSON example to POST /api/health-score. Use nonnegative values and a gap of at most 90 days. Missing measurements should stay null. A null health_score is distinct from zero.

### Error handling

Check the status before consuming results. Fix invalid inputs on 400, sign in on 401 and check permissions or origin on 403. Refresh stale records on 404 or 409. Reduce payload or URL length on 413 or 414. Send JSON on 415. Back off on 429 or 503. Check current state before repeating a write after a timeout.

## Next.js to FastAPI

Use a server-side Bearer token for protected calls. See ml/app/schemas.py for Pydantic models and ml/app/main.py for handlers. Invalid model inputs can produce 422.

| Endpoint | Purpose |
|---|---|
| GET /healthz | Public liveness only |
| GET /health | Protected diagnostic that can initialize the model |
| POST /skills/normalize and /embed | Catalog normalization and text vectors with backend information |
| POST /recommend/openings and /recommend/students | One profile against openings or one opening against candidates |
| POST /evaluate/blind-mix and /evaluate/recommendations | Randomized rating set and offline comparison |
| POST /team/form | Team selection, explanations and comparison data |
| POST /health/predict and GET /health/benchmark | Repository prediction and simulated model evaluation |
