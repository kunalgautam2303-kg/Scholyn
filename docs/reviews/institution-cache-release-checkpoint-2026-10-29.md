# Scholyn post-release cache follow-up — 29 October 2026

**Disposition: existing production is live; PR #222 is on hold for actual browser QA and review.** No merge or deployment of this follow-up has occurred.

GitHub main and the [live deployment manifest](https://scholyn.in/deployment-manifest.json) identify `7f4baa815957fb537f95df9331299a0a95d1b6b4`. PR #221 is already merged and deployed. Nothing further is required to publish that approved release.

The follow-up is [PR #222](https://github.com/kunalgautamsa2303/CareerGuide/pull/222), branch `codex/fix-institution-cache-refresh`. The application change is commit `8eab0a131e28bd4c01da4a4a9cdf97040704b955`; validation included source-access report commit `c02e426d0a40c42d862c75748468ce23ed14286e`. The exact final documentation-inclusive head is recorded in the PR description.

## Scoped correction

Returning visitors could retain an older force-cached university index, showing eleven Delhi central-university cards and obsolete alias destinations despite corrected server files. The optimizer now gives the directory client and index independent cache keys derived from their exact SHA-256 hashes. The browser client uses the supplied index revision; an unversioned preview revalidates. Hosting validation checks both keys and requires exactly one client tag.

This keeps unchanged content cacheable. Previously cached HTML still follows the existing HTML cache policy; the fix takes effect when the updated page is received. Firebase headers, settings, rules, authentication, course records and institution identities are unchanged.

## Completed local verification

| Check | Result |
| --- | --- |
| New regressions | Three failed before the fix; all nine directory tests pass after it. |
| Complete production build | `npm run production:build`, exit 0; integrated data/content/source-structure, SEO, syntax, security, institution and Hosting validations passed. |
| Full final suite | `npm test`: **734 passed, 0 failed, 0 cancelled, 0 skipped**. |
| Two-pass generation | Unchanged `npm run generated:idempotence`: **exit 0**, deterministic across both complete generation runs. |
| Final generated tree | Clean before documentation integration; no generated changes require committing. |
| Artifact comparison | All 8,857 files compared with the previous verified artifact. Only the directory client, directory HTML and optimization report changed; no files added or deleted. |
| Artifact stability | Existing artifact hashes stayed unchanged through subsequent tests/generation; file-set verification is recorded in the structured proof. |
| Preserved course content | 229 records and URLs, 226 discovery cards, 173 supplemental reviews plus three previous NIFT reviews, and 43 explicit frameworks. Course-data SHA-256 remains `f85afeb27463821be0fafa14f1b08eb05fde78ea4312a338c1c8e46a2ab00930`. |
| Preserved other pages | All 804 rich university pages and existing auth pages are unchanged. |
| Actual desktop/mobile QA of this follow-up | **Blocked, zero cases performed.** Unit simulation is not browser QA. |
| GitHub CI | Unverified; available readers returned empty check/status/run lists. Workflow definitions exist. |

The initial production test run had 732 passes and two skips because Git Bash was absent from that command's PATH. The complete suite was rerun with the installed Git Bash and passed with no skips. No tests or validation gates were removed or relaxed.

The first generation check stopped on an empty stale Git index lock. Its age, absence of Git processes and exclusive accessibility were checked; the empty lock was preserved as a backup, and the actual index was unchanged by that move. The full check was rerun using a copy of the clean index so its staging/reset operations stayed isolated. A real-index byte checksum changed during the run; independent checks confirmed the staged tree and working tree remained clean. Byte-identical Git index metadata is not claimed. The original VS Code checkout and its existing untracked nested folder were preserved.

Structured results: [validation proof](institution-cache-validation-proof-2026-10-29.json).

## Browser blocker and release order

The user explicitly approved `http://127.0.0.1:5512` and `http://127.0.0.1:5513`, then reported enabling access. The browser still returned a saved-permission or managed-policy denial before page loading. No alternate origin/browser, raw browser debugging or network workaround was used.

The documented controls are **Settings → Browser → Agent permissions**. Both exact origins must be permitted by the effective policy; organization restrictions can override local settings. See [official browser guidance](https://learn.chatgpt.com/docs/browser).

Remaining release steps for **PR #222**:

1. Resolve the effective browser-origin denial.
2. Run desktop 1440 × 900 and mobile 390 × 844 tests using the final artifact. Seed a controlled old client/index fixture with long-lived browser caching, confirm the warm cache, then load the current artifact on the same origin. Verify six canonical cards, JMI alias detail navigation, query/type/stream filters, pagination, console and layout. The preview fixture is planned; it was not executed.
3. Review the exact final PR head and available CI, retaining any CI limitations; obtain the applicable merge/deployment approval.
4. After approval, merge and use the official Windows script with all gates enabled. Verify the resulting main commit and artifact in the live manifest and repeat affected live checks.

Earlier PR #221 browser results remain evidence for that release and do not substitute for this follow-up's blocked browser check. PR #222 is not recommended for release approval until its browser gate is completed.

## Evidence and account limits

The [20-URL source follow-up](course-library-source-access-followup-2026-10-29.json) recovered one NID portal identifying **2027–28**, which does not verify its former 2026–27 label or linked handbooks. Nineteen originals remain inaccessible: sixteen HTTP 409 challenges, one certificate failure and two timeouts. None returned a verified 404/410. These are scoped access/edition warnings; no new programme claims or status promotions follow. Earlier claim-level remediation remains unchanged.

The 43 frameworks still require their documented exact-programme, provider, cohort, curriculum, admission or professional-scope evidence. Authenticated workflows remain unverified because dedicated test accounts are unavailable. These disclosures do not mean the already approved public website is offline.
