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
