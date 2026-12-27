# Building Reorg Observatory

Own the entire product from first interaction to repeat use. Treat this as a multi-week flagship project. The first working example is the beginning. Deliver a polished tool someone would choose to use again.

## Milestone 1 · Prove the core behavior

An event-sourced marketplace shows a sold painting. Replace the last three blocks with an alternate Tevm history and watch the listing, search results and buyer history roll back together.

Implement this as an executable integration scenario first. Use real local Tevm execution for the decisive state changes, receipts and failures. Include readable contract sources and reproducible compilation for any bytecode. A simulation must expose its inputs, assumptions and exact observed outcomes. Keep modeled data separate from EVM results.

## Milestone 2 · Make the whole workflow usable

Build a branch producer from separate clients, a block ancestry adapter, a durable reversible index and a small example storefront. Keep raw events, projections, finality policy and UI separate. Include a controlled feed for gaps, reordered delivery and reconnects. Explain exactly how the experimental chain switch is modeled.

A branching night sky connected to a live marketplace. Clicking a disappearing star should explain the precise user-visible correction.

Support first run, meaningful edits, a repeat visit, reset, cancellation, empty data and recovery. Keep a useful sample one click away. Give the project a distinct visual identity. Include keyboard navigation, readable focus, touch layouts, screen-reader labels, clear failure messages and reduced motion. Test the principal interaction at phone and desktop widths. Remove dead controls.

## Milestone 3 · Make it trustworthy

Drop, duplicate and reorder deliveries. Stop between undo and replay, reopen, then prove the entire index matches a clean canonical rescan. Keep unrelated orders intact. Show a bounded recovery path when history exceeds retention.

Write independent expected results, negative cases, integration tests and a real browser journey. Check isolation between users and runs. Set size and execution limits on imports and background work. Use local synthetic fixtures and integer units. Never handle live funds or require secrets. Measure cold start and the largest sample. Report the environment, workload, timing and specific limitations.

## Milestone 4 · Ship responsibly

Provide pinned dependencies, reproducible builds, a CI-ready command, architecture notes, an illustrated walkthrough, troubleshooting, cleanup and a changelog. Audit dependencies before release, document remaining issues, and avoid unsupported safety claims. Maintain versioned data, an upgrade fixture and a recovery procedure as soon as state persists. Test clean installation and state migration against the exact candidate. Keep failed runs visible and correct the cause of any flaky test. Record measured evidence and remaining gaps. Keep release status accurate until independent pre-release and post-release onboarding and upgrade checks have passed.
