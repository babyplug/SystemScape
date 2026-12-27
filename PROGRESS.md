# SystemScape · 24 Dec 2026

Consistent hashing simulator based on babyplug/SystemScape main at d91f76d6506cb0607388e9670257a4edf105cbde.

Open index.html directly. The Thai UI shows clockwise ownership, virtual positions, moved and stationary keys, per-node counts and the same input under modulo. The seed 480 example adds D to ABC and moves 27/120 keys on the ring versus 80/120 under modulo. Reset reproduces the transition.

## Verification

- Node 24.24.0 passed node --check app.js and all 10 tests in tests/ring.test.js. Node experimental coverage for ring.js only was 100% lines, 96.97% branches and 100% functions.
- Python Playwright 1.62.0 with Chromium 138.0.7204.0 passed tests/ui.py on 1366×900, 390×844 and 320×680 viewports. Checks cover sample totals, moved/stayed filters, removal and re-add, virtual positions, seed change, empty and 1,000-key datasets, node limits, reset, horizontal overflow and page errors.
- No build step or runtime dependencies. See README.md for commands.

These are Chromium viewport checks, not physical devices or cross-browser tests. Marker overlap is possible at high density. Counts reflect equal-weight keys in a local model. No network transfers, live cluster or workload measurements.

## S02 · Interactive key routing · 25 Dec 2026

Parent [PR #1](https://github.com/babyplug/SystemScape/pull/1) at 6846948fdb0c17e154e67dc6fcb6708540c9ca00.

Open index.html and choose a table row or ring point. Arrow keys, Home and End change the selection. The ring shows the coordinate, dashed previous path and solid current path. Thai explanations cover clockwise lookup, exact matches and wraparound. Selection uses the retained before/after pair. The fixed 0–99 example restores the previous comparison on exit. Modulo and seeded placement rules are unchanged.

Node 24.24.0 passed node --check app.js and all 12 tests with node --experimental-test-coverage --test tests/ring.test.js. Coverage for ring.js alone was 100% lines, 97.37% branches and 100% functions.

Playwright tests/ui.py passed in Chromium 138.0.7204.0 at 1366×900 and touch-emulated 390×844 and 320×680. Verified table and SVG selection, keyboard focus and navigation, Thai text, 25 and 40 from B to D, exact endpoint 40, 95 wrapping to A twice, removed owners, reset, filters, empty selections, and restoring a 1,000-key custom seed. Tests also check previous S01 metrics and controls.

The tests do not cover physical devices, screen readers or other browser engines. Dense points can overlap. The table offers the same keys and keyboard selection. No runtime dependencies or build step.

## 2026-12-25 · S03 Virtual nodes and physical load

Built on #2 at f324a19. Reused the existing selector, key generation, distribution rows and selection logic. The Thai view now compares peak key count divided by mean for each physical topology, including idle members. An empty sample has no ratio. All keys have equal weight regardless of the table filter. This does not measure production traffic or guarantee better balance with more virtual nodes.

Node 24.24.0 passed node --check app.js and all 15 tests with node --experimental-test-coverage --test tests/ring.test.js. Coverage for ring.js was 100% lines, 97.78% branches and 100% functions. Checks include all six selector values, repeatability, conserved counts, one machine, zero keys, topology membership and a real placement tie at 1634864427 in both node orders.

Playwright tests/ui.py passed in Chromium 138.0.7204.0 at 1366×900 and touch-emulated 390×844 and 320×680. Verified seed, IDs, hash coordinates and selected key across 1 → 2 → 4 → 1, before/after ratios, totals, the 0–99 example, empty and single-machine states, no NaN and viewport fit. Physical devices and other engines were not tested.

## 2026-12-25 · S04 Key Movement Inspector

Parent [PR #3](https://github.com/babyplug/SystemScape/pull/3) at ed256568164d92545f443611efed91d40d4ebfdd. Kept existing filters, routes, aggregate bars and selection. The comparison now groups changed physical owners into directed pairs. Each pair's percentage uses moved keys, while the overall fraction uses all keys. No new dependencies.

Seed 808, ABC, four keys and 1 → 8 virtual nodes per machine produced A → A, A → B, B → B, B → C. Two of four moved (50%). Each moved pair accounted for one of two moves. Verified both filters, selection and matching old/new SVG owners for all four rows, unchanged topology (0/4), no data, and C → D then D → C (27/120, one pair covering 100% of moves).

Node 24.24.0 passed node --check app.js and all 17 tests via node --experimental-test-coverage --test tests/ring.test.js. ring.js coverage was 100% lines, 97.87% branches and 100% functions. Playwright tests/ui.py passed in Chromium 138.0.7204.0 at 1366×900 and touch-emulated 390×844 and 320×680, including viewport overflow checks. Physical devices and other engines were not tested. See README.md for reproduction.

## 2026-12-25 · S05 Hot Key Simulator

Stacked on [PR #4](https://github.com/babyplug/SystemScape/pull/4) at a357bceef5fdde17552ea93273583efe42e6a14d. Added equal and 60% hot-key modes with a selectable key and total RPS. Paired bars use all current physical owners, independent of route filters. Rate changes leave the ring and route selection intact.

Seed 480, ABCD, five keys, 1000 RPS, key-002 hot. The hot key takes 600 and four others take 100 each. With one virtual node per machine, A/B/C/D receive 0/200/100/700 RPS. At two they receive 700/200/0/100. Both total 1000. README.md includes the Thai exercise.

Node 24.24.0 passed node --check app.js and all 20 tests with node --experimental-test-coverage --test tests/ring.test.js. ring.js coverage was 100% lines, 98.59% branches and 100% functions. Tests include every hot key at six virtual node settings, unchanged source data, fractional shares, topology changes, idle nodes, one or zero keys, invalid IDs and rates.

Playwright tests/ui.py passed Chromium 138.0.7204.0 at 1366×900 and touch-emulated 390×844 and 320×680. Verified bar widths, values, mode and key selection, virtual nodes, input validation, example restoration, previous routing and movement checks, and viewport fit. No physical devices or other engines tested. Simulated primary request rates only. Display rounds to three decimal places.

## 2026-12-25 · S06 Replica Placement

Stacked on [PR #5](https://github.com/babyplug/SystemScape/pull/5) at 7868d4633e76dc58bd5c4ecf65b1fc72481664ba. The selected key uses the current ring and the same lower-bound lookup as routing. RF includes the primary. Each position is visited at most once, even if distinct machines share a hash. The Thai panel shows ordered physical owners, skipped positions and any shortfall.

Seed 119, key-001, ABC, four positions per machine and RF 3 visit A,A,B,A,C. Owners are A,B,C after five of twelve positions. Removing C leaves A,B and a shortfall of one after eight of eight positions. README.md includes reproduction steps.

Node 24.24.0 passed node --check app.js, node --check ring.js and all 25 tests with node --experimental-test-coverage --test tests/ring.test.js. ring.js coverage was 100% lines, 98.70% branches and 100% functions. Tests include exact matches, wraparound, repeated positions, colliding hashes, RF 1, oversized and invalid factors, and the one-pass bound.

Playwright tests/ui.py passed Chromium 138.0.7204.0 at 1366×900 and touch-emulated 390×844 and 320×680. Verified the seeded sequence, RF changes, shortfalls, unchanged seed, key coordinates, route, RPS and movement, empty and filtered states, example restoration, and prior S01–S05 checks. Physical devices and other browser engines were not tested. Placement only, with no real copies or availability simulation.

## 2026-12-25 · S07 Node Failure & Read Availability

Stacked on [PR #6](https://github.com/babyplug/SystemScape/pull/6) at 44d31406bf49f2b49311f25a9b1402ec94eeb64c. Each key uses its S06 placement. Machine toggles and R changes only evaluate the fixed owners. Counts cover the entire key set while route filters select full, degraded or unavailable keys. Membership changes still use the existing ring controls.

At seed 119, ABC, four virtual positions each, five keys, RF 3 and R 2, the full/degraded/unavailable totals were 5/0/0 initially, 0/5/0 with A down, 0/0/5 with A and B down, then 5/0/0 after restoration. The original owners, selected route, key positions, movement summary and simulated primary load were preserved. With the default four machines and 120 keys, taking A and B down left 52 degraded and 68 unavailable.

Node 24.24.0 passed node --check app.js, node --check ring.js and all 29 tests with node --experimental-test-coverage --test tests/ring.test.js. ring.js coverage was 100% lines, 98.85% branches and 100% functions. Tests include no replacement of failed owners, restoration, insufficient machines, invalid R, one machine and empty samples.

Playwright tests/ui.py passed on Chromium 138.0.7204.0 at 1366×900 and touch-emulated 390×844 and 320×680. Verified toggles, thresholds, matched and empty filters, selected responses, RF reduction, example and reset handling, zero keys, viewport fit and S01–S06 regression checks. No physical device or cross-engine tests. The model counts responses only and does not check freshness, consistency, repair or redistribution.

## 2026-12-25 · S08 Shard Migration Budget

Stacked on [PR #7](https://github.com/babyplug/SystemScape/pull/7) at 0454f1352d2b7f232ebc32c9dc3ec739f2dc08bc. The budget reads S04 directed primary transfer counts. Changing the two numeric inputs only updates the estimate. Pair times use the full shared bandwidth one pair at a time. The lower bound divides total MiB by aggregate MiB/s.

Seed 204, ABCD, 500 keys and 1 → 2 virtual positions per node move 250 primaries. At 4 MiB/key and 100 MiB/s, B → D costs 300 MiB (3 s), A → C 540 MiB (5.4 s), and C → B 160 MiB (1.6 s). Total 1,000 MiB and 10 seconds. See README.md for reproduction.

Node 24.24.0 passed node --check app.js, node --check ring.js and all 33 tests with node --experimental-test-coverage --test tests/ring.test.js. ring.js coverage was 100% lines, 99% branches and 100% functions. Cases include reversed transfers, fractional inputs, unchanged topology, no keys, invalid counts, nonpositive inputs, unsafe totals and time underflow.

Playwright tests/ui.py passed in Chromium 138.0.7204.0 at 1366×900 and touch-emulated 390×844 and 320×680. Checked the three pairs and total, invalid input and recovery, restoration, filters, selection, seed, routing, traffic, replica and read state, viewport fit and earlier S01–S07 behavior. Physical devices, other engines and assistive technology were not tested. Uniform object size and ideal throughput only. No replica redistribution, concurrent writes, system or network overhead, or real transfers.

## 2026-12-26 · S09 Stale Read Timeline

Stacked on [S08 #8](https://github.com/babyplug/SystemScape/pull/8) at f117e822f2daf331296921c5b8758cf0223f8ec7. The isolated A/B/C scenario has no dependency on placement, seed, key selection or availability controls. [Thai guide and example events](docs/S09-stale-read-timeline.md).

Starting at v1, A writes v2 at 100 logical ms. With B delayed 80 ms and C delayed 200 ms the default read of C at 200 ms succeeds with stale v1 while A and B have v2. C still returns v1 at 299 ms and returns v2 at 300 ms. Updates precede reads at equal timestamps. No network replication or durability is simulated.

Node 24.24.0 passed syntax checks for all JavaScript files and all 39 tests (33 existing, six S09). Coverage for timeline.js was 100% lines, branches and functions. ring.js was unchanged at 100% lines, 99% branches and 100% functions. Cases include reversed, equal, zero and maximum lag, boundary reads, rewind, reset and invalid values.

Playwright tests/ui.py passed S01–S09 on Chromium 138.0.7204.0 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard input, accessible control names, touch slider and reset, event order, exact time entry, unchanged ring state, zero keys, invalid input recovery, viewport fit and console/page errors. No physical device, screen reader or other browser engine was tested.

## 2026-12-26 · S10 Read and Write Quorum

Stacked on [S09 #9](https://github.com/babyplug/SystemScape/pull/9) at d53eb39a6c5d5b1d5fb90da455d2e5613583fbd0. [Thai guide and three examples](docs/S10-read-write-quorum.md). The panel uses its own fixed replica universe per scenario and leaves the ring and S09 timeline untouched.

For N=4 and R=W=2, ACK AB with reads CD returned stale v1. Changing reads to BC returned v2 with B in common despite a zero guaranteed minimum. With W=3, ACK ABC and reads CD, C was shared and the minimum was one. An underfilled read has no value. A failed write can expose partial values without a freshness verdict. This single-write model makes no durability or linearizability guarantee.

Node 24.24.0 passed syntax checks and all 45 tests, including six S10 tests. The 5,214 nonempty exact set pairs for N=1..6 verified both the intersection bound and its attainability for every R/W combination. quorum.js coverage reached 100% lines, branches and functions.

Playwright on Chromium 138.0.7204.0 passed S01–S10 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard focus and Space, accessible labels, touch selection, presets, incomplete responses, invalid counts, changing N from four to one to eight, local and global reset, preserved key and timeline state, viewport fit and console/page errors. No physical devices, screen readers or other engines were tested.

## 2026-12-27 · S11 Read Your Writes

Stacked on [S10 #10](https://github.com/babyplug/SystemScape/pull/10) at 774e278e28af73a443309dfe263509c122d29f01. [Thai guide and trace](docs/S11-read-your-writes.md). Eight independent reads replay the same acknowledged synthetic address change. Both policies share the seeded schedule. Arrival precedes reads and deadline expiry on ties.

Seed 7 picked BBCBBCBC at 0..350 logical ms in steps of 50. With delay and timeout both 120 ms, ordinary reads returned three old and five fresh addresses. Session reads returned eight fresh addresses with 210 ms cumulative wait. A 119 ms timeout caused one expiry, rising to four with C stalled. Expired reads contribute wait and return no address. No real network timing or global consistency claim.

Node 24.24.0 passed syntax checks and 51 tests, including six S11 tests covering all 1,001 seeds, bounds, exact arrival and expiry, stalled propagation, resets and invalid input. Playwright with Chromium 138.0.7204.0 passed S01–S11 at 1366×900 and touch-emulated 390×844 and 320×680, including keyboard and touch controls, labels, validation, ring selection preservation, layout and console checks. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S12 Read Repair

Stacked on [S11 #11](https://github.com/babyplug/SystemScape/pull/11) at 21fe22f95f5386d7d06c62cae5c01fec8459cd78. [Thai examples and ordering](docs/S12-read-repair.md). Paired logical replays share a read snapshot and compare versions again at repair completion.

Default A v2, B/C v1 returned v2 with two attempts and two applied writes per policy. Blocking responded and converged at 40 ms. Async responded at 10 ms and converged at 120 ms. With v3 reaching B at 70 ms, async applied one of two attempts and both ended divergent. No real network measurements or general conflict resolution.

Node 24.24.0 passed syntax checks and all 59 tests. Eight S12 tests covered all 27 read participation combinations, deadline and arrival ties, rejected writes, no replies, transient agreement, monotonicity and invalid inputs. repair.js reached 100% lines, branches and functions.

Playwright on Chromium 138.0.7204.0 passed S01–S12 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard, labels, touch presets, invalid values, reset, prior panel and key state, overflow and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S13 Zone-aware Placement

Stacked on [S12 #12](https://github.com/babyplug/SystemScape/pull/12) at 7c847cd3b952fa88b3968f1c593dadc144e8c507. [Thai guide and outage table](docs/S13-zone-aware-placement.md). The isolated six-node panel reuses Ring.compare and Ring.placement with 16 positions per node. Outages never change assignment.

At seed 0, 120 keys, RF 3 and R 2, losing Z1/Z2/Z3 left 101/90/85 keys meeting R on the ordinary ring and 120/120/120 with zone spread. For Z1 the ordinary loss histogram was 15/86/19/0 keys losing 0/1/2/3 copies versus 0/120/0/0. At R 3 the same Z1 outage left 15 versus zero keys meeting R. Only reachable copy counts are modeled.

Node 24.24.0 passed syntax checks and all 65 tests. Six S13 tests include 24,000 key/seed/RF cases and all valid RF/R combinations across three single-zone outages and no outage. Checked tied positions, wraparound, fallback, physical uniqueness, unchanged primaries, shortfalls, empty sets and invalid input.

Playwright on Chromium 138.0.7204.0 passed S01–S13 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard selection, labels, touch reset, input validation, preserved prior state, layout and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S14 Network Partition

Stacked on [S13 #13](https://github.com/babyplug/SystemScape/pull/13) at 5fd4162cdb194e645b8e1cfa34cb5a55c7da644d. [Thai guide and ingress examples](docs/S14-network-partition.md). Six live machines form disjoint fully connected groups. Splitting or healing connectivity never reassigns key-001.

At RF 3, R = W = 2 and owners ABE, ingress C reached two replicas in ABC/DEF, one in ACDF/BE, none in C/ABDEF and three after healing. In ACDF/BE only B and E met both thresholds. No real requests, data migration, freshness or linearizability guarantees.

Node 24.24.0 passed syntax checks and 71 tests. Six new tests covered 203 set partitions × 63 nonempty owner sets × 6 ingress paths (76,734 cases), local counting, isolation, healing, RF shortfall, threshold boundaries and invalid configurations. partition.js reached 100% lines, branches and functions.

Playwright on Chromium 138.0.7204.0 passed S01–S14 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard and touch controls, labels, invalid inputs, resets, preserved key and prior panels, layout and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S15 Conflict Playground

Stacked on [S14 #14](https://github.com/babyplug/SystemScape/pull/14) at 82890e1a2d2546aaaaddbe946c1cad48f69e9548. [Thai guide and trace](docs/S15-conflict-playground.md). Two isolated writers start from one synthetic stock baseline. Timestamp ties prefer B. Replays preserve event IDs, and conflicting payloads for an ID reject reconciliation.

Starting at 10 with A selling 3 and B selling 4, LWW selected B's absolute 6 while event union returned 3, including after reordering and replay. Selling the last item twice returned 0 versus −1. No stock floor, business invariant or real distributed service is modeled.

Node 24.24.0 passed syntax checks and all 77 tests. Six S15 tests cover union laws including 4,096 triples of overlapping subsets, order, replay, collisions, ties, mixed signs, negative stock and validation. conflict.js reached 100% lines, branches and functions.

Playwright on Chromium 138.0.7204.0 passed S01–S15 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard, touch presets, accessible labels, invalid input, collision rejection, reset, retained key and prior panel state, overflow and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S16 Weighted Nodes

Stacked on [S15 #15](https://github.com/babyplug/SystemScape/pull/15) at 6122a84fc596d2a60c10235d2fd36fb326fd66fb. [Thai guide and worked example](docs/S16-weighted-nodes.md). Reuses Ring.compare, Ring.points and Ring.route. Equal counts use the minimum weight times the multiplier. Weighted counts retain existing positions and add vnodes per capacity.

For weights 1/2/4, multiplier 8, seed 0 and 1,000 keys, total vnodes rose from 24 to 56. Counts changed from 454/219/327 to 137/379/484 with 529 primary changes (52.9%). Peak load per unit divided by system mean fell from 3.178 to 1.3265. Seed 177 instead increased it from 1.197 to 1.253. This models equal-cost keys, not throughput.

Node 24.24.0 passed syntax checks and all 83 tests. Six S16 tests covered all 512 weight triples, stable positions, single-node growth, uniform weights, capacity normalization, directed moves, invalid input and zero keys.

Playwright on Chromium 138.0.7204.0 passed S01–S16 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard, labels, presets, touch, validation, reset, prior panel and key state, overflow and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S17 Hot Key Splitting

Stacked on [S16 #16](https://github.com/babyplug/SystemScape/pull/16) at 70cbfa9a5d5a5690e8080777ba5cec60f8be47f3. [Thai examples and counting rules](docs/S17-hot-key-splitting.md). Both policies replay the same unit increments on one four-machine ring. Shard zero retains the base key. Reads sum every shard once after writes finish.

With seed 47, 16 vnodes per machine, K = 4 and 1,000 increments, key-001 mapped to B/D/C/A. Peak writes fell from 1,000 to 250 while read destinations rose from one to four. For key-005 all four shards landed on C, keeping the peak at 1,000 and read destinations at one. Every total was 1,000. No throughput or concurrent snapshot guarantee.

Node 24.24.0 passed syntax checks and all 89 tests. Six S17 tests include 3,200 workloads checking conservation and physical aggregation, independent one-shard route checks, stable IDs, co-location, sparse writes, bounds, reset and invalid input.

Playwright on Chromium 138.0.7204.0 passed S01–S17 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard, labels, touch, validation, presets, reset, retained prior state, overflow and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S18 Rolling Migration

Stacked on [S17 #17](https://github.com/babyplug/SystemScape/pull/17) at c3eb20fdcaee1ef784f269fcf76feb7c5294933e. [Thai tick table and scenarios](docs/S18-rolling-migration.md). The isolated panel accepts a primary migration backlog independently of S08. Whole MiB arrivals precede one capped batch per logical second. Completion requires no pending arrivals.

Default 60 MiB plus four arrivals of 5 MiB drained in 6 simulated seconds with 20 MiB/s bandwidth, 25% reserved and a 16 MiB batch cap. Reserving 0% or 50% yielded 5 or 8 seconds respectively. Continuous 15 or 20 MiB/s arrivals left 60 or 110 MiB after 10 seconds. Reserving 100% left 80 MiB with default arrivals. No wall-clock performance claims.

Node 24.24.0 passed syntax checks and all 96 tests. Seven S18 tests include 3,600 configurations for conservation, reservation rounding, service caps and bounded termination, plus horizon boundaries, temporary zero, validation and reset. rolling.js reached 100% lines, branches and functions.

Playwright on Chromium 138.0.7204.0 passed S01–S18 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard, labels, touch presets, invalid values, 120 rows, reset, preserved S08 and prior state, overflow and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S19 Live Resharding

Stacked on [S18 #18](https://github.com/babyplug/SystemScape/pull/18) at 60eb09713bccaa78bfefc9340deeb4baf4981b3e. [Thai step-through guide](docs/S19-live-resharding.md). Three fixed SKUs, one logical writer, up to 30 price changes and ten recent trace entries. Snapshot capture and log start share one boundary. Copy and catch-up use the same monotonic guard.

Chromium rejected cutover while SKU-2 was 225 v3 at A and 220 v2 at B with one pending update. Another edit revoked readiness. After catch-up to 226 v4 and cutover, a 9999 v5 write reached B alone. This is a sequential in-memory simulation without distributed consistency guarantees.

Node 24.24.0 passed syntax checks and all 102 tests. Six S19 tests exercised boundary edits, partial replay, duplicate and stale records, equal-price version mismatch, blocked and successful barriers, routing, validation, reset and bounded accounting. reshard.js reached 100% lines, branches and functions.

Playwright on Chromium 138.0.7204.0 passed S01–S19 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard, labels, touch, invalid prices, resets, retained prior state, overflow and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S20 Rebalance Cooldown

Stacked on [S19 #19](https://github.com/babyplug/SystemScape/pull/19) at 78bd8edc06b1a02ad0b8bb0de772a1b2a4d97eb3. [Thai rules and comparison](docs/S20-rebalance-cooldown.md). Both policies replay the same load and 120 keys on 2–4 machines with 16 stable vnodes each. A wait of two requires three consecutive signals. Overload is assessed after each decision.

At seed 0, alternating 201/199 for ten ticks caused 350 moves and 35 distinct returning keys immediately versus zero moves with waiting. Overload rose from zero to five ticks. For six ticks at 350 followed by six at 180 both policies moved 110 primaries with 46 returning keys, but overload rose from one to five ticks. These are logical counts without actual migration or throughput measurements.

Node 24.24.0 passed syntax checks and all 109 tests. Seven S20 tests cover zero wait, equality, streak resets, bounds, sustained changes, invalid inputs and independent owner history accounting across three seeds and six waits.

Playwright on Chromium 138.0.7204.0 passed S01–S20 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard, labels, touch, presets, validation, reset, prior state, viewport fit and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S21 Cold Cache After Scale-out

Stacked on [S20 #20](https://github.com/babyplug/SystemScape/pull/20) at 342357f83d1dd87f30e54afa5105de3754b21c31. [Thai examples and assumptions](docs/S21-cold-cache-after-scale-out.md). Replay one seeded, popularity-weighted sequence on a shared A/B to A/B/C mapping. Both runs start with identical A/B caches. Charge all prewarming reads in tick zero.

Seed 3 moved 36 of 120 keys. Across 12 ticks of 50 requests, prewarming eight keys reduced demand reads from 26 to 19 but raised total reads from 26 to 27. Peak demand fell from 9 to 4, overall peak from 9 to 8. Two consecutive ticks with at least 90% hits were first confirmed at tick 3 versus 2. Warming all moved keys peaked at 36. Two-slot caches did not recover. Logical counts only.

Node 24.24.0 passed syntax checks and 115 tests. Six S21 tests include an independent array-based LRU replay across 288 configurations, accounting, shared routing, zero cases, deterministic ties, threshold equality and validation.

Playwright on Chromium 138.0.7204.0 passed S01–S21 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard, touch, accessible labels, validation, presets, reset, retained key and prior panels, overflow and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S22 Replica Routing

Stacked on [S21 #21](https://github.com/babyplug/SystemScape/pull/21) at 1d6c2a43a70d4eed9d220d9776d31132bfc14050. [Thai guide and FIFO examples](docs/S22-replica-routing.md). Three policies replay identical offers on A/B/C. Queue depth includes running work. Service completion frees the worker before network delay. All requests drain.

Seed 3 and 300 requests produced nearest-rank p99 values of 935 ms random, 4476 ms nearest and 37 ms shortest queue. The six-request burst with expensive remote links yielded 108, 25 and 108 ms respectively. Logical times assume instantaneous queue observation and do not predict production latency.

Node 24.24.0 passed syntax checks and 122 tests. Seven S22 tests cover percentile boundaries, deterministic offers, simultaneous events, FIFO accounting across 36 configurations and three policies, ties, zero and maximum workloads, and invalid settings.

Playwright on Chromium 138.0.7204.0 passed S01–S22 at 1366×900 and touch-emulated 390×844 and 320×680. Checked keyboard, labels, touch, validation, presets, reset, retained key and prior state, overflow and console errors. No physical device, screen reader or other browser engine tested.

## 2026-12-27 · S23 Ring Challenge

Stacked on [S22 #22](https://github.com/babyplug/SystemScape/pull/22) at d9aaec2c12ce8ef60f795572debf44249e091454. [Thai practice guide](docs/S23-ring-challenge.md). Six questions use Ring.compare and Ring.route with 2–4 physical machines and two vnodes each. Removing one machine preserves every surviving position. The diagram shows clockwise order with equal spacing. Each reveal locks one guess, awards at most one point and shows only the current path.

Node 24.24.0 passed syntax checks and 127 tests. Five S23 tests include 3,456 owner/path comparisons across 64 seeds, all supported sizes and removals, coordinate ties, wraparound, single survivor, validation, replay and scoring.

Playwright on Chromium 138.0.7204.0 passed S01–S23 at 1366×900 and touch-emulated 390×844 and 320×680. Checked concealed answers, six reveals and a 6/6 finish, optional destination, keyboard, touch, seed bounds and rollover, reset, retained prior state, overflow and console errors. No physical device, screen reader or other browser engine tested.
