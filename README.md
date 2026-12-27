# Reorg Observatory

Watch an event index unwind a discarded history and rebuild itself in real time.

**In development.** This initial commit contains the product brief and an executable [Tevm](https://github.com/evmts/tevm) smoke test. The experience described below is the build target.

## The first minute

An event-sourced marketplace shows a sold painting. Replace the last three blocks with an alternate Tevm history and watch the listing, search results and buyer history roll back together.

## Run the engine check

Use Node.js 24 and npm 11 in a fresh checkout. Installing dependencies requires network access. The test runs locally without a wallet, RPC endpoint, login or API key.

```sh
npm ci --ignore-scripts
npm test
```

Expect one passing test. In one Tevm client a contract returns 42. A second client has no contract at that address. Replacing the first contract with reverting bytecode must make the call reject. See [the runnable example](test/baseline.test.mjs).

Keep the lockfile and the pinned Tevm, EthereumJS and viem versions together. If an import fails after dependencies change, restore the committed manifests and run a clean `npm ci --ignore-scripts`. Removing `node_modules` cleans up the install. This initial check saves no user state.

## Product scope

Build a branch producer from separate clients, a block ancestry adapter, a durable reversible index and a small example storefront. Keep raw events, projections, finality policy and UI separate. Include a controlled feed for gaps, reordered delivery and reconnects. Explain exactly how the experimental chain switch is modeled.

## Interaction design

A branching night sky connected to a live marketplace. Clicking a disappearing star should explain the precise user-visible correction.

## Acceptance scenarios

Drop, duplicate and reorder deliveries. Stop between undo and replay, reopen, then prove the entire index matches a clean canonical rescan. Keep unrelated orders intact. Show a bounded recovery path when history exceeds retention.

Read the [engineering brief](BUILD.md) for milestones and release criteria. This is a simulated environment for local fixtures. Never supply keys, personal data or funds.
