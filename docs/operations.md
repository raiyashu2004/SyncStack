# Running SyncStack

## Local evaluation

Use synthetic data only. From ml, start the Python environment and run
`.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --no-proxy-headers`.
From web, run `npm ci`, then `npm run dev:demo`. For a compiled preview, run
`npm run build` and `npm run demo` on port 3018. Run one JSON writer at a time.
Role switching, default identities and local signup are demonstration features.
Keep the demo on loopback. Do not place a reverse proxy or public tunnel in front of it.
Demo mode rejects a configured service role or APP_ORIGIN.

## Staging and production

1. Use a dedicated Supabase project. Take a backup before migration and test recovery in staging. Apply 001, 002, 003 and 004 from supabase/migrations in order, once each. For an existing 001 installation, start at 002. Use matching application and schema releases. Migration 002 removes direct access to the listed app tables for anonymous and authenticated browser roles. Existing clients that directly access those tables need to move to the web APIs.
2. Install the web dependencies. From the repository root with server variables supplied, run `node supabase/seed_supabase.mjs --skills-only`. Omit demo identities in live environments. User and opening skills must exist in the skills catalog. Back up existing data before making taxonomy changes.
3. Register Google and GitHub providers in Supabase Auth and allow only your HTTPS callback at APP_ORIGIN/auth/callback. Use an exact HTTPS origin without a trailing slash. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY before the web build and at runtime. Configure SUPABASE_SERVICE_ROLE_KEY only in the server secret store. The server verifies Supabase users and maps by auth_uid. Review old profiles and remove unverified account links before rollout. Never link an existing account by email alone. Assign the first admin to a verified profile through a controlled database operation.
4. Give both services the same high-entropy ML_SERVICE_TOKEN (at least 32 characters). Generate it in a secret manager. Provide it as an environment variable to uvicorn and Next.js. Keep the ML service private, disable proxy headers on direct loopback, and use HTTPS across hosts. Point ML_SERVICE_URL at the private origin. The CLI does not automatically load ml/.env. An absent token permits only local testing. Do not use forwarded addresses for access control.
5. Run `npm ci`, `npm run verify`, `npm audit` in web. Run `npm start` behind TLS with the original Host header, a trusted proxy, request size limits, shared rate limiting, and access logs that exclude cookies, callback codes and bodies. Production preflight checks required configuration. The app includes a per-process limiter, not a shared quota. The unauthenticated auth bucket is shared per process. Avoid running the demo behind the same hostname.
6. In ml, run `.venv/bin/python -m pytest -q`. The macOS Python 3.11 constraints file records the tested dependencies. Resolve and audit separately on a different platform. Pin and validate the model artifact before rollout. The health benchmark uses simulated data. Do not use it to make consequential decisions.

## Release checks

- Sign in through both providers using staging accounts. Verify consent, reload, session renewal, sign out, revocation and denied access when signed out. Check the callback path, TLS, cookie flags and token rotation in the target environment.
- Check student, owner and admin workflows separately. Verify project approval, opening creation, application review and the moderation_events table. Confirm that direct browser table access is denied. Verify profile edits and GitHub import with a staging account.
- Run a realistic concurrency and latency test before scaling. Several list and ranking endpoints still use in-memory collections subject to PostgREST row limits. Verify result completeness at the expected data volume and move to paginated database queries before exceeding those limits. The local JSON store is not a production database.
- Monitor 401/403/429/5xx rates, ML latency and fallback usage. Configure alerting, tested backups and retention limits for moderation records and participant feedback. Schedule regular dependency checks and independent security review.

The automated API suite runs against a disposable copy of the built demo. The database suite uses PGlite with pgvector and temporary Supabase role definitions. Neither connects to your live database or verifies hosted Auth, RLS configuration outside these migrations, or network policy.

## Paid projects

Apply migration 004 before deploying the web and ML changes. Historical internship records retain their original database values and appear as general projects until a project owner confirms payment. New paid posts require compensation text, which is shown to applicants. The platform does not verify payments or transfer funds. Demo amounts are fictional and labelled Sample.

## Vercel and Render

Set Vercel's web root to web. Use separate staging and production values for APP_ORIGIN, Supabase keys and the ML connection. Configure Render from render.yaml with the repository root as Docker context. For the existing deployment the web origin is [SyncStack](https://syncstack-one.vercel.app) and ML_SERVICE_URL is [the Render service](https://syncstack-ml.onrender.com). Coordinate token changes and rebuild the web app when public configuration changes. Run the repository verification separately from the hosting provider's standard build.

For email signup, configure Supabase email confirmation, delivery and redirect allowlists. Test a new address in staging and verify that skills and weekly hours survive verification. Try a used link and a different browser. Check that a missing consent record requires confirmation and that existing profiles retain their settings.

## Diagnosing missing project health

1. Verify that you are signed in. Check the directory request separately from the healthFor request in the browser network panel. Record status and elapsed time without copying cookies or personal data.
2. For a young project, wait for the 90-day window. For incomplete records, check all four metrics in the API guide. A repository URL alone cannot populate them. Do not substitute zeros.
3. For a service error, check [Render liveness](https://syncstack-ml.onrender.com/healthz). A 200 only confirms the process is up. Use the simulator with the sample API payload to exercise the authenticated prediction path. Inspect sanitized web and service logs for timeouts or rejected credentials. Compare secret versions in the deployment dashboards without printing their values.
4. The prediction request has a 12-second timeout. Allow the retry cycle during a cold start. If a warm process fails, check URL, token, service memory and compatible request schema. Verify the directory remains visible during recovery.

## Incident response and data handling

Limit access to profile records, application notes, moderation history, ratings and survey comments. Never put a real database export into the fixtures. Exclude personal data, vectors, tokens and auth URLs from issue reports. Define retention and deletion responsibilities before collecting research data. Include linked records, embeddings, logs, backups and local browser saves in a deletion review.

For unintended disclosure, restrict the affected route, preserve restricted incident evidence, rotate affected credentials and invalidate affected sessions. Check the time window and affected records with the service owner. Verify access boundaries again with separate accounts before reopening.

For a regression, record the deployment IDs and schema level. Roll back Vercel and Render to compatible known-good builds. Check migration compatibility first. Avoid dropping live tables or replaying seed data. For data corruption restore a backup into an isolated database, reconcile intervening writes and validate counts, permissions and application states before switching traffic. Recheck authentication, a listing, a prediction and a moderation event after recovery.
