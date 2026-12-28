# Reorg Observatory progress

## Candidate status

Development candidate in the Cloudflare workspace. No publication or independent release sign-off. The original smoke test remains in test/baseline.test.mjs. The implementation, tests, HTML, local assets, screenshots, source contract, compiler output, lockfile and operating notes are in this tree. See [captured verification output](docs/verification.txt) and the [walkthrough](README.md).

## Evidence

The captured clean run used Linux x64 in the isolated Cloudflare tool, Node 24.22.2, npm 11.19.1, Chromium 156.0.8078.4 and playwright-core 1.64.1. Commands used for this measurement were `npm ci --ignore-scripts --no-fund --no-audit`, `npm audit`, then `CAPTURE=1 npm run verify`. The verify script invokes `npm test`, `npm run build` and `node scripts/journey.mjs` in order. CAPTURE only enables writing the three walkthrough screenshots. The worker runs on demand. Rendering the sample needs only the small main bundle and local artwork.

| Check | Observation in the captured run |
| --- | --- |
| Installation and audit | 209 packages added in 8 s. Registry audit reported zero known vulnerabilities. Deprecation warnings remain for @types/minimatch and @effect/schema. |
| Node | 12 passing, zero failures or skips in 10.373 s. Fresh dual-client integration took 6.101 s. |
| Reproducibility | Build recompiled Gallery with solc-js and matched the checked-in ABI, creation code and compiler version. Integration compared captured events, calls, log data, topics, gas, status and storage with a fresh execution. |
| Production output | esbuild reported 74.2 KB for the app and 1.8 MB for the on-demand worker. |
| Desktop, 1360 × 940 | 169 ms cold navigation. 4,404 ms from switch click through pause, reload and resume to completion. |
| Touch, 390 × 844 | 136 ms cold navigation. 3,890 ms from tap to completion. |
| Largest scenario | 7,082 ms from applying edits to fresh worker completion, two clients with 20 blocks each plus two failed buys. A checkpoint after mining measured 83,710 JSON characters. The sale price of 9,007,199,254,740,993,001 points rendered exactly. |

These are individual Playwright wall-clock observations on a loopback server. Cold navigation starts before page.goto in a fresh browser context and ends after the load event, first artwork card and document fonts. It excludes the browser process launch, package install and build. Switch time includes deliberately paced delivery, undo, replay and browser actions. Worker time includes bundle loading, Tevm creation, mining, both failure probes and checkpoint publication. Results vary with the sandbox. They provide no live-chain performance estimate.

## Behavior checked

- A lists the original sale at #11. Alex bought Solar Drift for 2,400 points. After undo to #8 the listing is available for 2,600. B replaces #9–11 and lists it for 2,200. Search membership and buyer orders change with the listing. Sam’s 1,400-point Alpine Haze order survives.
- Calls use independent clients. Read-only buy on B succeeds without changing storage. Repeated sale on A and wrong price on B produce mined reverted receipts with empty logs. Native ancestry and shared prefix equivalence are checked.
- Normal, duplicate, reversed, dropped and disconnected deliveries are reopened after each step in tests. Pause after undo, reconnect, gap fill, exact journal restoration, rescan when beyond retention, cancellation and switching back are covered. An independent set of assertions checks sale, order, price, search and ancestry facts alongside the full rescan.
- Browser journeys cover keyboard inspection, touch switching, filters and empty results, paused reload, orphan explanations, buyer isolation, receipt and proof views, persistence, reset, feed recovery, price validation, oversized imports, a recipe round trip up to worker cancellation, new mining, bounded rescan, clean context isolation, a v1 upgrade and malformed-save recovery. The run rejects page exceptions and unexpected page requests.
- Reviewed rendered desktop and phone PNGs in the tool. The screenshot walkthrough uses browser captures. No external imagery, fonts at runtime, wallets or remote chain service.

## Earlier issues and corrections

- An initial npm request named a font version absent from the registry. Removed that dependency, used pinned Inter and system monospace.
- API probing found that the pinned write action needs to, while readContract expects address. Updated the producer and checked persisted reads and failures. The worker also needed browser buffer, process and events dependencies.
- An early scenario test could not load the engine because empty directories did not persist between tools. Created source directories with their contents and reran.
- The initial audit reported three moderate entries through @tevm/ts-plugin, glob and minimatch. The attempted glob 13.0.8 pin was unavailable and installation failed. Pinned published glob 15.0.17 and minimatch 11.0.28, updated the lockfile, reinstalled and audited. The audit result reflects the registry at check time.
- A tool runtime reset interrupted collection of a verification result. The workspace edits persisted. Repeated the clean run and retained its output. No test assertions were removed or weakened to pass.

## Remaining limits and next work

- Independent pre-release and post-release onboarding and upgrade checks remain outstanding. Before any release, have another reviewer perform fresh installation, use the v1 fixture, recover a paused job and compare both branches. Repeat on the delivered artifact after release.
- The UI uses a single origin-local checkpoint, with a stale-tab guard rather than distributed locking. Local storage can be cleared, unavailable or modified. This is not an authenticated data store. The v1 fixture models an earlier selector format. There is no prior production user database.
- The sample, branch choice, feed and finality threshold are local models. State transitions, native block evidence, logs and revert outcomes come from Tevm. Replaying the same reducer can miss a shared implementation error. Independent expected values cover key invariants, not every possible custom recipe.
- Chromium emulation only. Further review should cover physical touch devices, non-Chromium engines, screen-reader operation, storage quota errors and longer concurrency stress. Worker size and timing warrant measurement on slower hardware. No live network, production security or real-funds claims.
