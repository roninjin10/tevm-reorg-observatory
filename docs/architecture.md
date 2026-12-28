# Local execution and reconciliation

## What comes from Tevm

[Gallery.sol](../contracts/Gallery.sol) stores a positive uint96 price and a buyer for each work. The curator lists and reprices. A buyer must quote the stored price and a sold work cannot be bought twice. No funds transfer. The UI accepts 1–24 decimal digits without a sign, fraction, leading zero or exponent. Prices enter the ABI as bigint and are stored in JSON as decimal strings. Names, titles, artwork and point units are fixtures.

[produce.mjs](../engine/produce.mjs) creates two independent memory clients, seeds three synthetic accounts in each, and deploys the same compiled contract. There are no signing keys. The stateful actions use `addToBlockchain: true` and explicit gas on Gallery calls. Each transaction is read back by hash and its native block is checked against the parent, height and transaction list. Receipt logs are decoded with viem. The main view replays [a saved run](../engine/sample.json) to avoid making initial rendering wait for the VM. Edited scenarios and imported recipes execute in a dedicated local worker. Termination cancels the entire pair before it replaces a saved run.

| Height | A | B |
| --- | --- | --- |
| 1 | Deploy Gallery | Same call |
| 2–7 | List paintings 1–6 | Same calls |
| 8 | Sam buys Alpine Haze for 1,400 | Same call |
| 9 | Reprice Solar Drift to 2,400 | Check Alpine Haze |
| 10 | Check Solar Drift | Reprice Solar Drift to 2,200 |
| 11 | Alex buys Solar Drift | Check Solar Drift |
| 12, outside timeline | Alex retries a sold painting | Alex offers 2,201 |

Longer scenarios insert check calls for work 5 on A and work 6 on B immediately after #8. The selected work replaces Solar Drift in the last three actions. Per-client listing reads use readContract. The explicit eth_call probe attempts a buy at the current price. On A it reverts. On B it succeeds without committing. Reads before and after the additional mined failed buy must agree. These probe receipts are separate from indexed history.

## What is modeled

[ancestry.mjs](../engine/ancestry.mjs) verifies continuity and coalesces the matching prefix by equivalent calls and decoded and raw log contents. Logical IDs S1–S8, A9 onward and B9 onward preserve separate native hashes. Shared inspection defaults to A and exposes B separately. The branch producer does not mutate a client’s canonical head. The feed selects a tip. There is no peer network, PoS choice, fork RPC, probabilistic finality or claim that the independently mined prefix hashes match.

[session.mjs](../engine/session.mjs) walks both parent paths to a common ancestor. Deliveries are buffered and deduplicated by logical block ID. No tip is published from incomplete deliveries. Gap and reconnect actions request missing IDs from the local raw history. With enough journal entries, undo runs from the current tip backwards, then replacement blocks are applied from oldest to newest. A pause can stop between these phases. The journal retains 2, 6 or 12 before-images. If it is too short, the old projection stays intact until an explicit bounded rescan or cancellation. A cancel reads the prior canonical path again.

[projection.mjs](../engine/projection.mjs) updates listings, searchable rows and per-buyer orders together. Reversal restores an earlier listing and rebuilds its dependent rows. Checked events assert agreement without mutating a listing. The confirmation threshold is a display policy for canonical descendants, including zero for immediate confirmation. It never vetoes a simulated rewrite.

Every automatic transition saves a single synchronous localStorage snapshot. Restore validates the index and the in-flight plan by reproducing at most 49 transitions. Completion compares chain, tip, journal, listings, search and orders against a scan from deployment, then compares all listing prices and buyers with captured EVM reads. The replay shares the reducer, so tests also assert independently specified values. The saved snapshot is local application data, with no authenticity guarantee. Imports accept only versioned recipes, never external receipts, executable code or ABIs.

## Resource bounds

Six listings, one sale under test, one unrelated order, three depth choices (3, 6, 12), at most 20 indexed blocks per path and one additional mined revert per client. The largest graph has 32 logical blocks. Feed history is truncated to 100 rows. The browser rejects imports above 4,096 bytes before reading them and checks UTF-8 size on parse. Checkpoint parsing is limited to 500,000 JavaScript string units. Only one worker runs per tab, with a 60-second wall timer. No periodic polling runs when idle. This is a bounded learning tool for a local browser, with no untrusted chain ingestion or shared server.

All images are original seeded drawings from [draw.mjs](../scripts/draw.mjs). The bundled Inter font carries its font license in the production output.
