# Bahadur Ali | 241895 | engineering record

## Local board

|Story and user outcome|Acceptance|Dependency|Owner|State and evidence|
|---|---|---|---|---|
|ARC-1 Curator can spend a patch once|Blank blocks overlap and policy matches exhaustive tree|444f6bd|Bahadur Ali|Implemented c46fb26, tests and hearing-analysis.json|
|ARC-2 Historian can defend v7 and v8|Pinned versions reproduce both results, correction reason visible|ARC-1|Bahadur Ali|Implemented 505a077, browser.txt and screenshots|
|ARC-3 Operator can recover a replica|Reconcile 100 decisions per run and confirm both servers return v7|ARC-2|Bahadur Ali|Local verification passed, rollback-check.txt|
|ARC-4 Examiner can inspect a signed-off release|Independent review, CI green, digest promoted and human repeat observation|ARC-3|Bahadur Ali|Open, hosted sign-off pending|

Definition of done requires reproducible code, independent expected values, passing tests and build, review, a clean critical scan, deployment and successful authenticated replay. Local verification is a separate milestone. Branch feature/archive retains implementation history. The submission tag is ba-241895-v1. There is no claim of a hosted pull request or human approval.

## Decisions and self-review checklist

1. Count distinct boxes. Two false Ochre cards share one disputed filing source. Counting cards rejected legitimate placements. The corrected opening gives 32 physical and four text pairs. Reconsider if the filing rule changes. Verify with scripts/oracle.cjs.
2. Preserve complete evidence masks. Equal pool sizes may answer different questions. The inherited size cache and depth cutoff could merge distinct states. Both complete trees match every first choice within 1e-9. Revisit compact representations if memory grows.
3. Read authoritative state before Redis. A folio-only cache can serve v7 for a v0 request. Version plus snapshot identity makes old entries unreachable after a commit. Review if SQL latency dominates. See integration.txt.
4. Compare the full validated command. After authorisation an opening retry must still return v1. A T5 substitution for the same T4 key must fail. Both checks passed across the proxy.
5. The original model divided gap by 20 in the API and 25 in training. The shared transformation now uses 25. The integration suite compares a returned probability with the evaluator. The independent grid baseline and calibration bands appear in models.json.

AI disclosure. Codex generated and revised substantial portions of the implementation, oracle, tests, report and runbook. Automated checks include a disjoint-row solver, full recursion, live HTTP workflows, browser actions and database replay. The student must personally review these decisions and demonstrate a change. No human usability session is claimed. The initial journal lacked an explicit superseded marker. The repeat browser path located v7 and v8 successfully.

## Release evidence

Application 505a077, local image palimpsest:241895, Docker manifest list sha256:e66016ef64d2672d6a99593cab76795de767a5516997f09a441f22295d510721. The final source adds operations and verification files. Compose launched on loopback 18241. The rollback exercise substituted rc1 on west to simulate a revision mismatch and returned west to 505a077. See rollback.txt. This was a controlled local drill, not a failed hosted promotion. The automated incident run recorded east-only immediate recovery probes, followed by successful dual-replica verification in integration.txt. The tests did not measure an isolated Redis latency penalty.
