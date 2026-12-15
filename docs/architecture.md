# Architecture and data

[Start](../README.md) · [API](api.md) · [Operations](operations.md)

## One request through the system

1. Next.js renders the feed at `/` and account access at `/auth`. Member pages use a session guard. Route protection and API authorization are separate checks. The browser requests data from the same origin.
2. Handlers in `web/src/app/api` use `web/src/lib/api.ts` to enforce request limits, validate payloads and return private responses. Handlers resolve identity on the server and check resource ownership before returning private results or writing changes.
3. `repo.ts` reads Supabase through server credentials in hosted mode. In demo mode, `store.ts` initializes `.local-db/store.json` from shared fixtures and adds the Stitch examples. Use one writer. Saved opening IDs live in browser storage per user and do not sync between devices.
4. `ml-client.ts` sends scoring requests to FastAPI. Python computes results using the supplied records. The web layer joins results with listing data and limits the profile fields returned. The ML token and database service key stay on the server.

## Identity and persistence

Supabase Auth supplies the verified identity. The application profile links by auth_uid. The callback, email signup and login use onboarding.ts to normalize profile details. New users must confirm adulthood and consent. Public signup allows student or owner. Administrative access requires separate provisioning. Initial profile creation and skill insertion are separate writes. If skill insertion fails, reopen Profile and save the missing skills. Existing profile edits use the transactional save_profile function.

| Screen | Records and transitions |
|---|---|
| Profile | User plus catalog skill links. Aliases resolve through the shared taxonomy. Availability controls candidate discovery. |
| Projects and openings | One owner can publish multiple projects, each with openings and required skills. Approved, open roles on approved projects enter recommendations. Paid listings require terms. |
| Opening detail | One application per applicant and opening. Pending can become accepted or rejected by a reviewer, or withdrawn by its applicant. All three outcomes are final. |
| Administration | Listings move from pending to approved or rejected. Reports refer to a user, opening or project and can be resolved or dismissed. Hosted review_item records an audit event. |
| Matches and Team Builder | Rankings and proposed groups are computed on demand. No invitation or membership is created. |
| Evaluate and feedback | Relevance ratings associate a displayed opening with ranking methods. SUS submissions contain ten answers and optional participant code and comments. |

Migration 001 establishes the schema and 384-dimensional vectors. Migration 002 restricts browser roles and introduces server operations including save_profile and publish_opening. Migration 003 adds audited review. Migration 004 updates paid project rules and publishing. Keep schema and web releases compatible. Server credentials can bypass browser restrictions, so review every new handler for object-level access.

## Matching and evaluation

The home feed uses 80% required skill coverage and 20% weekly time fit. Some sample cards have curated scores. The Matches screen uses the following Python methods.

| Method | Interpretation |
|---|---|
| tag_overlap | 70% required skill coverage plus 30% Jaccard similarity of skill sets |
| tfidf | Cosine similarity of weighted single words and word pairs |
| embeddings | MiniLM text similarity with a lexical fallback if the model cannot load |
| hybrid | Default weights of 45% semantic similarity, 30% skills, 15% availability and 10% activity |

When Python cannot respond, the web ranking fallback shows Basic match and omits the detailed model percentages. Fallback vectors must never be persisted as MiniLM vectors. Profile embedding text omits the explicit name field. Free text can still contain identifying information.

Team formation favors additional skill coverage. Candidates must be available adults with consent and positive hours. Administrators and the opening owner are excluded. Suggested people may have no application. Blind evaluation mixes and deduplicates results before rating. Precision@5 measures relevant results among five slots. NDCG@5 rewards placing higher relevance earlier. Tuning and test users are separated. Evaluation weights do not automatically update production.

## Two independent project requests

The directory loads first. Signed-in clients request scores for batches of up to 24 IDs. The web service tries the first prediction and then groups of six, stopping further calls on a shared service failure. The client retries transient failures after 10 and 25 seconds. A service outage should leave listings usable.

The model requires the first 90 days of pushes, active contributors, longest push gap and mean issue response time. Risk combines 60% random forest and 40% logistic regression. Health is 100 times one minus risk, rounded to one decimal. It estimates project activity using simulated training data. It does not assess code quality, security or a student's ability.

GitHub profile import samples up to eight non-forks among twelve recent public repositories for activity and skill hints. It does not collect historical project measurements. There is no scheduled repository ingestion. The standalone simulator at `/health-monitor` does not backfill missing data.
