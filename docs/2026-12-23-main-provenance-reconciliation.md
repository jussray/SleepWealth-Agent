# Main provenance reconciliation — 2026-12-23

**Status: HOLD until the protected PR lane and successor main evidence pass.** This is a non-authorizing historical reconciliation record, not an approval or attestation that any prior failure passed.

## What happened

The exact main SHA observed on 2026-12-23 is `66b6d43567704c9387cb680e31d7d8bc913e53ef`. Its two commits since the recorded merge of [PR #105](https://github.com/jussray/SleepWealth-Agent/pull/105) at `15341fb516a2b7346b9beca747022ddf4c43c3f3` were:

- `89d724c9384e87e72ee654af55d17d41db535acd`: docs: add current release reality and capability boundary.
- `66b6d43567704c9387cb680e31d7d8bc913e53ef`: docs: distinguish app code from README revision.

[Native GitHub comparison](https://github.com/jussray/SleepWealth-Agent/compare/15341fb516a2b7346b9beca747022ddf4c43c3f3...66b6d43567704c9387cb680e31d7d8bc913e53ef) reports main two commits ahead; the only changed file is README.md, seven added lines and no removals. The two commits and their source changes remain preserved. This review must consider that exact README delta as well as this record.

## Evidence at the historical main SHA

| Workflow | Run | Result |
| --- | --- | --- |
| main provenance witness | [50692101429](https://github.com/jussray/SleepWealth-Agent/actions/runs/50692101429) | Failed |
| ci | [50692101432](https://github.com/jussray/SleepWealth-Agent/actions/runs/50692101432) | Failed |
| Agent Contract v1 | [50692101563](https://github.com/jussray/SleepWealth-Agent/actions/runs/50692101563) | Successful |
| cloudflare welcome checks | [50692101529](https://github.com/jussray/SleepWealth-Agent/actions/runs/50692101529) | Successful |

Both failed workflows recorded `NO_ASSOCIATED_PR`, `verified: false`, and no associated pull request for the exact main SHA. The existing native verifier correctly refused it. CI skipped 22 downstream steps, including installation, lint, tests, read-only probes and browser verification. The successful workflows prove only their respective historical scopes. No current production or runtime proof follows from them.

Incident correlation: `main-provenance:NO_ASSOCIATED_PR:66b6d43567704c9387cb680e31d7d8bc913e53ef` (public, non-secret, non-authorizing).

## Recovery and recurrence prevention

1. Review the historical README delta and this reconciliation record via the protected PR lane; run required CI on the exact PR head and obtain legitimate independent review. Confirm live main still matches the reviewed base or reconcile drift before any merge.
2. Independently inspect live main branch protection/rulesets, required checks, review requirements and bypass permissions. Direct pushes must not be able to repeat this incident; settings review and any necessary changes are separate from this documentation PR.
3. Only after the applicable review and gates pass, authorize a normal protected merge. Never force-push, delete the historical commits, or edit the provenance verifier to waive the check.
4. Independently read the resulting exact main SHA and its fresh main provenance and CI results. The successor must be the recorded merge commit of a genuine merged PR into main. Retain the former failed receipts, and review every skipped check separately.
5. Keep deployment, runtime, account persistence and provider activation as separate evidence gates. This reconciliation authorizes none of them.

The existing paper/mock-only execution policy, human ceiling, approval gates, broker boundaries, and fail-closed provenance verifier remain unchanged. The historical SHA is not retroactively verified.
