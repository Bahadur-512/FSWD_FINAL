# Palimpsest | Bahadur Ali 241895

## Clean launch

Open Palimpsest from the extracted ZIP. Alternatively run git clone -b main source.bundle archive from the ZIP root and enter archive. The local tag is ba-241895-v1. Use Node 22.12+ in the 22 series or Node 24. The tested image uses Node 22. Host-side checks ran on Node 26.3.

    npm ci
    npm run check
    npm run build
    npm test
    npm run evaluate
    npm start

Use the private development accounts in README.md only on loopback. Open three browser profiles at http://127.0.0.1:3000/#/lab?folio=demo and select the curator, examiner and historian desks. Use a new lowercase name per hearing. The ledger accepts #/ledger?folio=demo&at=3. Select a strip with Tab and Enter, then choose an exchange partner or Reverse. Verify strips calls the historical check route. Select a different candidate to reset a draft.

In a second terminal run the following on a fresh database.

    node scripts/field.cjs data/hearing.json hearing
    node scripts/replay.cjs exports/hearing.json 3
    node scripts/replay.cjs exports/hearing.json
    node scripts/oracle.cjs evidence/original.json

For the second configuration stop the first server and use PowerShell.

    $env:COLLECTION="ash"
    $env:DB_FILE="ash.sqlite"
    npm start

In another terminal run these commands. Replay uses the frozen catalogue in the journal even if the active collection changes.

    node scripts/field.cjs data/appeal.json appeal
    node scripts/replay.cjs exports/appeal.json 7
    node scripts/replay.cjs exports/appeal.json 8
    node scripts/proof.cjs

Use a disposable checkout for npm run train. Restart after training. The model file records the transformations and seed. To test a new catalogue place a validated JSON file inside data and set COLLECTION to its basename. Use a separate database. The enumerator retains admissible worlds in memory. Highly permissive 14-strip inputs can exceed available memory and were not stress-tested.

## Two replicas

Run in a fresh terminal with Docker Compose v2. Keep .env private. The recorded run set EDGE_PORT=18241 in .env because 8080 was occupied. The following commands use the default 8080.

    node scripts/setup.cjs
    docker build --build-arg REVISION=505a077 -t palimpsest:local .
    docker compose -p archive up --no-build -d --wait
    $env:BASE_URL="http://127.0.0.1:8080"
    $env:LAB_PROJECT="archive"
    node --env-file=.env scripts/field.cjs data/hearing.json hearing
    node --env-file=.env scripts/integration.cjs
    node --env-file=.env scripts/browser.cjs
    node --env-file=.env scripts/load.cjs
    node --env-file=.env scripts/load.cjs interrupted

The browser test expects installed Chrome and the published hearing. Set ASH_URL to a separate running Ash service with appeal published for the optional fifth journey. Interrupted mode intentionally stops west on the specified isolated Compose project. Use docker compose -p archive start west and docker compose -p archive exec -T edge nginx -s reload to recover if interrupted. Recheck both X-Node values after the 5-second upstream backoff. Grafana on 3100 uses admin and GRAFANA_PASSWORD. Prometheus on 9090 scrapes every 5 s. Both bind to loopback. Run node --env-file=.env scripts/dashboard.cjs for a screenshot.

ReplicaMissing fires below two up targets for 10 s. Inspect up, container health and the proxy. Restart the failed node, reload the upstream and wait for two healthy targets plus successful reads from each. SlowConsole fires above 0.5 s p95 over two minutes for one minute. Check database locks, cache misses and event loop pressure. Reduce load or restore capacity and verify sustained p95 at or below 0.5 s. Redis failure leaves SQL authoritative. Database errors fail the request.

## Database and API

New volumes run schema.sql then 002.sql. After a backup, upgrade an existing compatible schema with Get-Content ops/002.sql | docker compose -p archive exec -T db psql -U evidence -d evidence -v ON_ERROR_STOP=1. Legacy rows without frozen catalogues need their original input preserved before conversion. The recorded upgrade tests the request column and trigger on populated snapshots. To reproduce the lock test pipe ops/verify-db.sh to sh inside db. Within three seconds use a separate psql session and SET lock_timeout='500ms' followed by SELECT pg_advisory_xact_lock(hashtext('hearing')). Use another name as a control. The application timeout is four seconds.

Run pg_dump -U evidence -Fc evidence -f /tmp/archive.dump inside db. Copy the dump into an isolated PostgreSQL 17 instance and run pg_restore --no-owner -U postgres -d postgres /tmp/archive.dump. Export the following query with psql -At and replay the JSON. Compare to the original result. Never submit a raw database.

    SELECT json_agg(d ORDER BY version) FROM
    (SELECT seq,folio,version,actor,key,command::json,snapshot::json,request,at
    FROM decision WHERE folio='hearing') d;

Import both Postman JSON files in ops. Set local environment values and sign in after each role change. Use a new commandKey per new decision. For retries preserve all fields. GET /api/folio/:id accepts at. Its /analysis route also accepts omit or allowance for temporary comparisons. /events returns every event. /plan returns the policy. POST /check accepts a key and optional at query. POST to the folio requires action, key and version. Add test for authorise, test and answer for record, and a nonempty reason for revise. Responses include X-Node and X-Request-Id. Validation, session, role and state errors use 400, 401, 403 and 409 respectively.

## Release gate

The local image scan reported 47 high and 2 critical findings. See evidence/scan.json and audit.json. Keep the environment isolated. The CI critical gate should block promotion until the base image and affected packages are remediated and rescanned. The recorded manifest digest is local. No registry deployment is claimed. Staging and archive require separate protected environments, isolated runners and separate RELEASE_DIR settings. Configure the archive approval and ENABLE_RELEASE only after verification. See ops/release.sh.
