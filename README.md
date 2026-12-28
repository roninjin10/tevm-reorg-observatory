# Reorg Observatory

Explore how a local gallery corrects its storefront when a different history wins. Select a star to read the receipt behind a listing, follow one buyer through a rollback, or interrupt the index and reopen it mid-switch.

**Development candidate.** This is a synthetic, single-browser experiment. It uses no RPC endpoint, wallet, credentials or live funds. Independent onboarding and upgrade review is outstanding.

![The chain timeline and gallery in Chromium](docs/overview-1360.jpg)

## Follow a sale across a reorg

1. Select a sale and note the artwork and its owner.
2. Switch histories. Step through the rewind and the replacement events.
3. Open verification and compare the rebuilt index with the active chain’s state. In **Tevm results**, check the list of changed works. Solar Drift loses its buyer and falls by 200 points.

Choose **Find** or press **Ctrl+K** or **⌘K** for the field guide. Search for a control on the current screen and use the arrow keys and Enter to focus it. Focusing a control leaves the decision to activate it with you. Escape closes the guide.

## Run locally

Use Node 24 and npm 11. A clean install needs the npm registry. Browser verification also needs the matching Playwright Chromium build installed in the environment. The provided Cloudflare image has it.

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm run verify
npm start
```

Open [the local observatory](http://127.0.0.1:4173). To use another port, set `PORT`. For front-end work, `npm run build` checks the contract and writes a self-contained static site to `dist/`. Run it over HTTP so the worker and storage are available. There are no runtime package or network services beyond serving these files.

- `npm test` runs the original smoke check, a fresh two-client Tevm scenario, and feed, projection and migration tests.
- `npm run compile` reproduces the Gallery ABI and creation bytecode using pinned solc-js 0.8.30, Shanghai and the optimizer at 200 runs. Builds compare the output byte for byte.
- `npm run verify` runs the tests, production build and Chromium journeys with a temporary loopback server. Set `CAPTURE=1` to regenerate walkthrough screenshots.
- `npm run art` redraws the original seeded plates with Canvas and Chromium, and creates a temporary contact sheet named `plates.png`. Browser rasterization may vary across versions.

## Walkthrough

1. Open **Observatory**. Solar Drift is sold. Select #11 on the mint line to inspect Alex Chen’s 2,400-point purchase. Open **Buyer history** to see Alex and Sam. Return to the marketplace, search for Solar and choose Available. There are no matches.
2. Choose **Simulate reorg**. Events on A are reversed through #9, then B is applied through #11. Solar Drift now matches the search at 2,200 points. Only Sam’s earlier Alpine Haze order remains. Select the dimmed #11 to see exactly what changed. **Restore original** reverses the switch.
3. Open **Event log** for block membership, native receipts and confirmation labels. **Tevm results** compares storage reads, read-only buy simulations and intentionally reverted purchases. **Verify index** checks every indexed field against a rescan and compares listings with captured storage reads.

![Inspecting the removed purchase](docs/correction.jpg)

4. Open the gear or depth selector. Change the painting, either price or depth to mine both histories again. Feed-only changes keep your current branch. Recipes contain the saved inputs and policy only. Importing one always runs fresh clients. Use the reset arrow for the original sample.
5. Try reverse delivery or a duplicate and inspect **Event log → Feed history**. Drop waits for **Fetch missing**. Disconnect waits for **Reconnect**. Select **Pause after undo**, run a switch and reload at #8. Choose **Resume replay**, then verify the index. If the depth exceeds undo retention, explicitly rescan the target branch or cancel. Cancel rebuilds the previous tip.

On small screens, swipe horizontally across longer timelines. Use Tab and Enter or Space to inspect controls and Escape to dismiss dialogs. [Phone layout](docs/overview-390.jpg).

## Storage and recovery

One local run lives in the current origin’s browser storage, under `observatory:session`. Sessions are shared by tabs on that origin. Use separate browser profiles or contexts for independent users. A conflicting tab stops automatic steps and asks you to reload. This is a convenience guard, not multi-writer locking. An unavailable store leaves an in-memory run. No saved run is sent elsewhere.

The v1 fixture in [fixtures/upgrade-v1.json](fixtures/upgrade-v1.json) saved only the sample branch and confirmation count. On open it is rebuilt and written as v2. Version 2 includes both receipt histories, policy, materialized index, job and recent deliveries. An interrupted automatic job waits for explicit resume. A damaged or unknown checkpoint opens the sample with a warning. Export any needed recipe before resetting. Reset discards the current run. To remove all local data, clear site storage or remove the single key, then close the tab. Stop the server with Ctrl+C. Removing `dist` and `node_modules` cleans the build and installation.

## Troubleshooting

- For an import or peer mismatch, restore the pinned manifests as a pair, then run a clean install. Use the specified Node version. A missing Chromium executable means the image needs Playwright Core 1.64.1’s matching Chromium.
- An unchanged marketplace may be waiting on a missing parent, disconnection, manual pause, open inspector or retention decision. Read the status under the sky. Close the dialog to resume automatic delivery.
- After a worker failure, the prior run stays available. Recheck positive integer prices, use the three-block sample or reset. A 60-second worker timeout cancels mining. Local files opened directly and restrictive storage settings can prevent persistence.
- If a build reports a contract mismatch, review the Solidity changes, recompile and regenerate the sample with `npm run sample` before rerunning verification. Native hashes and timestamps can differ between fresh Tevm runs.

See [architecture and limits](docs/architecture.md), [evidence and open issues](PROGRESS.md), [changes](CHANGELOG.md) and the [brief](BUILD.md).
