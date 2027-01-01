# Palimpsest | Bahadur Ali 241895

## Clean launch

Open Palimpsest from the extracted ZIP. Alternatively run git clone -b review/arc4-exam source.bundle archive from the ZIP root and enter archive. The [private GitHub repository](https://github.com/Bahadur-512/FSWD_FINAL) carries the delivery tag ba-241895-v2. The offline bundle includes the ARC-4 verification scripts on review/arc4-exam and the application on submission. Use the ZIP root reports for the latest evidence. Use Node 22.12+ in the 22 series or Node 24. The tested image uses Node 22. Host-side checks ran on Node 26.3.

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
    docker build --build-arg REVISION=888351f00679cb720279d605b75ca0dd3ec137b0 -t palimpsest:local .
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

The initial scan recorded 47 high and two critical findings. The v2 local image scan and npm audit are in evidence/scan-v2.json and evidence/audit-v2.json. The Dockerfile pins the base, updates Alpine and removes npm and Corepack from the runtime. The workflow scans a saved image before publishing that same artifact to GHCR. Staging pulls the digest on an isolated GitHub runner, verifies both replicas through /health, replays the hearing and tears down its test stack.

The exam environment requires a trusted Linux runner labelled palimpsest, private registry pull access, a protected archive environment with approval, ENABLE_RELEASE=yes and RELEASE_DIR with its own .env on the runner. See ops/release.sh. This protected step was not enabled in the lab. See evidence/release-v2.json for actual run results.

The final lab rollout used a loopback registry on port 18552. After the scan the image was pushed, pulled by manifest digest and deployed on 18242. The registry was stopped after verification. The installed image remains on the host. See evidence/lab-registry.txt, replicas-release.json and network-release.txt. Use the clean build commands above on a new host.

## Local examination promotion

The instructor allows local isolated Compose environments. The running lab uses 18242 for preflight and 18243 for the examination, with monitoring on 19243 and 13243 for the latter. Keep both .env files outside the submission. Use the local URL http://127.0.0.1:18243/#/ledger?folio=hearing to inspect the publication with the role credentials generated in the examination directory.

For a new host, repeat the registry build once using the tested application revision. Push the image to an approved lab registry, then pin IMAGE in each fresh .env to the same repository@sha256 digest. Use a distinct Compose project, new role secrets and a unique database volume per stack. Record the actual approval after staging, before launching the examination instance. Never reuse the recorded approval for another deployment.

The original setup uses project ba241895v2 for staging and ba241895exam for examination. The recorded local exam launch ran from a clean working copy with EDGE_PORT=18243 in .env and the Prometheus and Grafana loopback ports changed from 9090 and 3100 to 19243 and 13243 in compose.yaml. No API or web code was changed. To reproduce in another lab, adapt the ports and project names to your authorized configuration. Set IMAGE to the approved digest, pull it once and use these commands in the exam copy.

    docker compose -p ba241895exam up -d --no-build --pull never --wait
    docker compose -p ba241895exam exec -T db psql -v ON_ERROR_STOP=1 -U evidence -d evidence -f /docker-entrypoint-initdb.d/02.sql
    $env:BASE_URL="http://127.0.0.1:18243"
    node --env-file=.env scripts/field.cjs data/hearing.json hearing
    node --env-file=.env scripts/integration.cjs

Use a fresh volume for the field command. For the supplied records, run npm ci and npm run build in the extracted Palimpsest folder, followed by node scripts/replay.cjs evidence/exam/hearing.json and node scripts/oracle.cjs evidence/exam/replay.json. The live node ops/check-exam.cjs check expects both original lab stacks. It compares their image digests, distinct volumes, health and archived decisions.

To repeat the browser comparison from Git history, clone the bundle with the command above, install dependencies and launch Ash on port 3219 with folio appeal already published. Run node ops/edge-review.cjs from the clone. It uses Microsoft Edge, free port 18343 and the baseline web client from 444f6bd. The active and original clients read the same Ash API. Results are saved in evidence/exam.
