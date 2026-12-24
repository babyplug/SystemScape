# SystemScape · 24 Dec 2026

Consistent hashing simulator based on babyplug/SystemScape main at d91f76d6506cb0607388e9670257a4edf105cbde.

Open index.html directly. The Thai UI shows clockwise ownership, virtual positions, moved and stationary keys, per-node counts and the same input under modulo. The seed 480 example adds D to ABC and moves 27/120 keys on the ring versus 80/120 under modulo. Reset reproduces the transition.

## Verification

- Node 24.24.0 passed node --check app.js and all 10 tests in tests/ring.test.js. Node experimental coverage for ring.js only was 100% lines, 96.97% branches and 100% functions.
- Python Playwright 1.62.0 with Chromium 138.0.7204.0 passed tests/ui.py on 1366×900, 390×844 and 320×680 viewports. Checks cover sample totals, moved/stayed filters, removal and re-add, virtual positions, seed change, empty and 1,000-key datasets, node limits, reset, horizontal overflow and page errors.
- No build step or runtime dependencies. See README.md for commands.

These are Chromium viewport checks, not physical devices or cross-browser tests. Marker overlap is possible at high density. Counts reflect equal-weight keys in a local model. No network transfers, live cluster or workload measurements.
