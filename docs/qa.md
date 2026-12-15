# SyncStack QA and release decision

16 December 2026 · Base revision 17b257d plus local changes · Node 22.23.2 · Next.js 15.5.29 · Python 3.11

**Local regression checks passed. Production sign-off remains open.** The production observations below cover the previously deployed version. The working tree includes fixes and new tests that have not been published.

## Evidence from this run

| Scope | Result | Boundary |
|---|---|---|
| Web verification | Lint, TypeScript and production build passed. 88 isolated API checks passed. | Disposable demo store, including administrative routes |
| Database | Migrations 001–004, service functions, role restrictions, paid listing rules, moderation audit and rollback passed. | PGlite with pgvector and simulated Supabase roles |
| Onboarding | Consent, role restrictions, hours, aliases, existing profile and partial failure passed. | Supabase client with mocked HTTP |
| Connected services | 12 page responses, separate project loading, predictions, four-model benchmark, three-person team, four sorted top-five rankings, blind mix and evaluation passed. | Local Next.js and Python with cached MiniLM. HTTP checks do not exercise every page control. |
| Python | 14 tests passed including token enforcement, input bounds, 90-day eligibility, empty vocabulary, candidate selection and evaluation edge cases. | Local runtime |
| Dependencies | npm production audit and pip-audit of the installed Python environment reported no known vulnerabilities. Seed script passed syntax checking. | Snapshot only. No penetration test or live seed run. |

The 12 page responses covered home, account, projects, project detail, openings, opening detail, matches, profile, team builder, health simulator, evaluation and feedback.

## Browser and deployment observations

In an isolated demo with Python offline, tested sample sign-in, sign-out, profile access, reduced matching and opening details. Submitted an application with a note. Cancelling withdrawal preserved pending status. Confirming withdrawal persisted after reload and prevented reapplication. The account page showed one return link after a clean build. The team deep link selected the expected opening and size of four. A service failure showed a recoverable error.

Measured zero document-level horizontal overflow at 320, 390, 774 and 1280 CSS pixels across home, profile, matches, opening detail, projects, team builder and both account states. Some measurements occurred while loading or before the final control edits. This leaves individual card clipping, physical devices and assistive technology for further review.

Read-only hosted checks returned HTTP 200 for home and account, 307 to sign-in for projects, 401 for anonymous project API access and 200 for Render liveness. No authenticated hosted writes were attempted. These responses do not establish that live project predictions work.

## Defects addressed

| Risk | Change and regression expectation |
|---|---|
| Account settings lost after verification or consent inferred at login | Shared onboarding preserves valid hours and skills, requires explicit consent and limits signup roles. Partial skill saves are surfaced. |
| Unknown skill IDs causing database failures | Normalize aliases and check catalog membership across profile, posting and matching inputs. Ignore unsupported GitHub topics. |
| Ineligible or private recommendations | Respect ownership, approved parents, available hours and consent. Deny access to another student's private recommendations. Exclude duplicate and unavailable team candidates. |
| Offline ranking returned 47 entries for a limit of two | Enforce topK, reject invalid modes and limits, label reduced results and hide unsupported score details. |
| Withdrawal dialog stalled and account navigation repeated | Inline keep and confirm controls, submission lock and one return link. |
| Invalid submissions and silent errors | Check report targets, reject duplicate ranking attribution and negative health metrics, and show simulator failures. |
| Embedding and fixture integrity | Omit explicit names from vector text, keep fallback vectors out of MiniLM storage, retain project skills and surface seed errors. Validate hosted writes in staging. |
| ML edge cases | Serialize initial model loading, handle empty vocabularies and keep a lone evaluator out of tuning. |

## Reproduction

Run from the repository root with the web dependencies and Python environment installed. Stop the web preview before rebuilding. Use synthetic fixtures.

```sh
(cd web && npm run verify && npm audit --omit=dev)
(cd ml && .venv/bin/python -m pytest -q)
(cd ml && .venv/bin/python -m scripts.run_benchmarks)
node --check supabase/seed_supabase.mjs
uvx pip-audit --path ml/.venv/lib/python3.11/site-packages
```

Start the local Python and compiled web services as described in the README. Then run `cd web && npm run test:stack`. The script targets 127.0.0.1 on port 3018. Repeat the browser workflow in a disposable demo with Python stopped to exercise degradation. Restore Python and check for full rankings.

## Synthetic benchmark results

MiniLM was available from cache. The evaluation used 15 tuning users and 15 held-out users. The fitted weights were 30% embeddings, 35% skills, 20% availability and 15% activity. Runtime defaults differ.

| Ranking | Precision@5 | NDCG@5 |
|---|---:|---:|
| Skill overlap | 0.6800 | 0.9270 |
| TF-IDF | 0.6267 | 0.8724 |
| Embeddings | 0.5867 | 0.8526 |
| Hybrid | 0.6667 | 0.9301 |

Skill overlap led precision. Hybrid led ranking quality by 0.0031 over overlap. The sample does not establish a reliable advantage. On one example opening, greedy selection and individual top results both covered all skills. Random selection averaged 60% over 20 runs.

| Health model | Precision | Recall | ROC AUC |
|---|---:|---:|---:|
| Simple rule | 0.7510 | 0.5714 | 0.6932 |
| Logistic regression | 0.7386 | 0.7580 | 0.8017 |
| Random forest | 0.7235 | 0.7551 | 0.7702 |
| Gradient boosted trees | 0.7364 | 0.7493 | 0.7625 |

The health benchmark uses 1,200 simulated training and 600 test examples. It does not report the deployed blend's AUC or validate predictions against real repositories.

## Outstanding release checks

- [ ] Deploy the candidate to staging. Verify email confirmation, expired links, Google and GitHub login, session renewal, sign-out and revocation. Confirm an unverified account cannot claim an existing profile.
- [ ] Use distinct student, owner, unrelated member and administrator accounts against hosted Supabase. Test listing approval, application review, withdrawal, private access denial, paid terms, report resolution and audit history. Confirm direct browser table access is denied.
- [ ] Exercise real GitHub import, a known complete project and an incomplete project through the hosted web app after Render sleeps. Check recovery and secret configuration. Automatic historical metric collection remains unimplemented.
- [ ] Verify keyboard navigation, focus, screen reader feedback and fully loaded layouts on mobile Safari, Android Chrome and desktop browsers.
- [ ] Exercise realistic concurrency, multi-instance limits and data volumes above the database response cap. Verify pagination or constrain launch volume. Rehearse backup restoration and document retention and deletion handling.
- [ ] After deployment, record release IDs and repeat the hosted smoke checks. Keep the previous compatible deployment available for rollback.
