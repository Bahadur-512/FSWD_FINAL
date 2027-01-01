# Bahadur Ali | 241895 | engineering record

## Local board

|Story and user outcome|Acceptance|Dependency|Owner|State and evidence|
|---|---|---|---|---|
|ARC-1 Curator can spend a patch once|Blank blocks overlap and policy matches exhaustive tree|444f6bd|Bahadur Ali|Implemented c46fb26, tests and hearing-analysis.json|
|ARC-2 Historian can defend v7 and v8|Pinned versions reproduce both results, correction reason visible|ARC-1|Bahadur Ali|Implemented 505a077, browser.txt and screenshots|
|ARC-3 Operator can recover a replica|Reconcile 100 decisions per run and confirm both servers return v7|ARC-2|Bahadur Ali|Local verification passed, rollback-check.txt|
|ARC-4 Examiner can inspect a signed-off release|Independent review, CI green, digest promoted and human repeat observation|ARC-3|Bahadur Ali|[PR #1](https://github.com/Bahadur-512/FSWD_FINAL/pull/1) open. Local promotion and Edge checks passed. Human observations and review pending.|

Definition of done requires reproducible code, independent expected values, passing tests and build, review, a clean critical scan, deployment and successful authenticated replay. Local verification is a separate milestone. Branch feature/archive retains implementation history. The original tag is ba-241895-v1. The tested application is tagged ba-241895-v2. The examination evidence is on review/arc4-exam under ba-241895-exam. No human approval is claimed.

## Decisions and self-review checklist

1. Count distinct boxes. Two false Ochre cards share one disputed filing source. Counting cards rejected legitimate placements. The corrected opening gives 32 physical and four text pairs. Reconsider if the filing rule changes. Verify with scripts/oracle.cjs.
2. Preserve complete evidence masks. Equal pool sizes may answer different questions. The inherited size cache and depth cutoff could merge distinct states. Both complete trees match every first choice within 1e-9. Revisit compact representations if memory grows.
3. Read authoritative state before Redis. A folio-only cache can serve v7 for a v0 request. Version plus snapshot identity makes old entries unreachable after a commit. Review if SQL latency dominates. See integration.txt.
4. Compare the full validated command. After authorisation an opening retry must still return v1. A T5 substitution for the same T4 key must fail. Both checks passed across the proxy.
5. The original model divided gap by 20 in the API and 25 in training. The shared transformation now uses 25. The integration suite compares a returned probability with the evaluator. The independent grid baseline and calibration bands appear in models.json.

AI disclosure. Codex generated and revised substantial portions of the implementation, oracle, tests, report and runbook. Automated checks include a disjoint-row solver, full recursion, live HTTP workflows, browser actions and database replay. The student must personally review these decisions and demonstrate a change. No human usability session is claimed. The initial journal lacked an explicit superseded marker. The repeat browser path located v7 and v8 successfully.

## Release evidence

Application 505a077, local image palimpsest:241895, Docker manifest list sha256:e66016ef64d2672d6a99593cab76795de767a5516997f09a441f22295d510721. The first release added operations and verification files. Compose launched on loopback 18241. The rollback exercise substituted rc1 on west to simulate a revision mismatch and returned west to 505a077. See rollback.txt. This was a controlled local drill, not a failed hosted promotion. The automated incident run recorded east-only immediate recovery probes, followed by successful dual-replica verification in integration.txt. The tests did not measure an isolated Redis latency penalty.

## Release follow-up

The first hosted run failed during Trivy scanning. The v2 changes addressed the runtime and dependency findings and made staging executable on a GitHub-hosted runner. The local v2 check used an isolated database and port 18242. Both replicas returned the same revision, the hearing published at v7, and the independent checker found four admissible arrangements. See evidence/release-v2.json for the GitHub links and job outcomes.

The registry rejected the first package manifest after verification succeeded on 90d407b. Revision 888351f linked the package to its source repository, selected a single Linux platform and pushed ghcr.io/bahadur-512/palimpsest-241895. The [GitHub run](https://github.com/Bahadur-512/FSWD_FINAL/actions/runs/53099447837) confirmed publication. Separately the loopback registry served the local build by digest. After rollout both replicas returned 888351f and the previous hearing remained published. See the final tagged [source and evidence](https://github.com/Bahadur-512/FSWD_FINAL/tree/ba-241895-v2).


## ARC-4 examination evidence

[Pull request #1](https://github.com/Bahadur-512/FSWD_FINAL/pull/1) started at ea8ccc2. The [automated check](https://github.com/Bahadur-512/FSWD_FINAL/actions/runs/53100986781) covers that revision. The application was unchanged from the previously verified build. The new checks live under ops and run separately on the lab machine.

The student requested local promotion after the hosted staging run. The local staging stack and isolated examination stack used the same locally published digest. The hosted staging image has a different digest. The protected Actions deployment did not run. See evidence/exam/authorization.json for scope and evidence/exam/promotion.json for the two volumes, replica identifiers and image references.

### AI-assisted self-review of the change

Two assumptions needed correction. The first Edge script used a known next version as its fallback. The revised script searches later commands for an L3 revision and uses the explicit supersession marker when present. The original deployment checker read the saved answer after comparing commands. The revised checker reruns both journals and compares the saved answer, catalogue revision, model revision and findings. Both scripts passed again. Neither constitutes independent human review.

### Independent observation still required

A person unfamiliar with the change should use the archived Ash ledger, identify the superseded answer and its reason, report what was difficult, and repeat after the design change. Record the first difficulty, any prompt needed, the revised interaction and the observed repeat result. The two Edge runs are automated evidence only. A separate reviewer should examine the pull request and record their actual decision there.
