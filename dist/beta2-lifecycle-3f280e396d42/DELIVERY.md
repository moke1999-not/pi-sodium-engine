# Sodium display lifecycle — PI-Desktop beta.2 source delivery

This cumulative source patch targets **0.25.0-beta.2**, exactly commit

`3f280e396d42f2a287201e0ee377dc89f6f80530`.

It was developed in a dedicated local beta.2 worktree on branch `perf/pi-sodium-beta2-lifecycle`. The machine-specific directory was removed for publication. The version manifests remain beta.2.

## Delivered behavior

- Hidden panes and hidden ancestor disclosures release elapsed display intervals. Revealing a running display refreshes wall time in a layout effect without resetting its original start.
- A collapsed header that still displays elapsed time keeps its timer. Processes with no visible steps and ordinary groups with no elapsed display own no unused timer.
- Hidden completion capture remains independent of display ticking. Old queued timer callbacks are invalidated during cleanup. Inspector session switches refresh immediately and keep the existing cancellable history result handling.
- Tool rows reuse one current immutable argument projection and memoize the argument summary during result streaming. Results and terminal states remain current. Pagination, reading scroll and retained DOM survive updates.
- Backend scheduling, event merging, persistence and the production motion styles are unchanged.

## Contents and verification

Apply the [source patch](./pi-sodium-engine-host-beta2-3f280e396d42.patch) to a clean checkout of the exact base. It contains 19 files, including tests and specifications. The [replay report](./patch-replay.json) proves the exported patch reproduces every staged blob and the complete candidate tree, `615b1b39e14dbc2f30661b5cdab0e2a796fc1a20`.

The [validation summary](./validation.json) records 109 passed unit checks, 81 baseline and 113 candidate display-clock checks, 33 tool component checks, full desktop source typecheck, production renderer build (5619 modules), strict architecture check against the exact beta.2 base, style tokens and diff validation. The independent clock source review found no blocking issue.

The [clock report](./display-clocks.json) uses controlled time and the real production React components:

| Observation over a controlled 3 seconds | Baseline | Candidate |
| --- | ---: | ---: |
| Hidden Working callbacks / React commits | 3 / 3 | 0 / 0 |
| Hidden topology callbacks / React commits | 6 / 3 | 0 / 0 |
| Two retained panes: display timers | 2 | 1 |
| Two retained panes: display callbacks | 6 | 3 |

Additional checks cover actual nested process → topology → delegation providers, rapid reversals, fallback start identity, hidden delegation handoff, hidden completion, retry countdown crossing its deadline, and obsolete inspector callbacks. Revealed elapsed values are cumulative wall time; they are not TTFT or page load times.

The [tool report](./tool-cache-component.json) verifies real ToolRow rendering with synthetic store snapshots, input paging and scroll, latest results, argument replacement and error/completion freshness. Normal and reduced motion match the base. The 150 ms caret transition, its easing, and finite sidebar/banner iteration counts remain unchanged.

The [benchmark](./benchmark.json) measures only pure presentation computation: 120 result updates with 298113 JSON UTF-16 argument units, five alternating rounds. Median total compute was 48.7913 ms uncached versus 0.7374 ms cached. This is not a whole-app performance or model latency measurement.

## Reproduce

From a clean source checkout at the exact base, apply and validate:

```bash
git switch --detach 3f280e396d42f2a287201e0ee377dc89f6f80530
git apply --check /path/to/pi-sodium-engine-host-beta2-3f280e396d42.patch
git apply /path/to/pi-sodium-engine-host-beta2-3f280e396d42.patch
node scripts/verify-sodium-renderer.mjs typecheck
node scripts/verify-sodium-renderer.mjs build
node --test apps/desktop/test/tool-presentation-cache.test.mjs apps/desktop/test/tool-presentation.test.mjs apps/desktop/test/tool-display.test.mjs apps/desktop/test/session-timing.test.mjs apps/desktop/test/turn-process.test.mjs apps/desktop/test/turn-process-header.test.mjs apps/desktop/test/composer-placeholder-metrics.test.mjs apps/desktop/test/assistant-turns.test.mjs apps/desktop/test/transcript-live-turn.test.mjs
node scripts/e2e-transcript-clock.mjs --output display-clocks.json
node scripts/e2e-tool-presentation-cache.mjs tool-cache-component.json
node scripts/benchmark-tool-presentation.mjs benchmark.json
ARCHITECTURE_BASE=3f280e396d42f2a287201e0ee377dc89f6f80530 ARCHITECTURE_STRICT_GROWTH=1 node scripts/check-architecture.mjs
node scripts/check-style-tokens.mjs
git diff --check
```

Dependencies must already be available as described by the repository workflow. This run reused the existing dependency tree through Windows junctions. The renderer verification helper resolves shared types to this candidate source without rebuilding or modifying the shared dependency tree. Both differential component runners default to the exact beta.2 base; `SODIUM_BASE` is an explicit override.

## Installable plugin

The original delivery verified a beta.2-compatible Sodium 0.1.2 plugin (8 files, store-only archive); the [historical plugin notes](./PLUGIN-BETA2.md) retain that record. Legacy plugin binaries and ZIP bundles are not included in this public source distribution. Use the current [0.1.4 plugin package](../local.pi-sodium-engine-0.1.4.piplug) and its adjacent checksum instead. The plugin does **not** enable the host timer/cache source patch by itself. `SHA256SUMS.txt` covers only the files published in this directory.

## Delivery boundary

This archive is a **source patch and evidence bundle**, not a full host installer or an installable plugin update. The previously created Sodium 0.1.2 plugin does not apply these host source changes by itself. No installed app, user data, Git identity, or prior worktree was changed. No install, restart, live provider request, remote push or merge was performed. No commit was created because author identity is unconfigured; the candidate remains staged in its dedicated worktree.

A full host package and installed-application end-to-end comparison were not run. Component store snapshots do not prove real agent execution or disk persistence. An existing beta.2 case in which a terminal delegation lacks `completedAt` may show an empty individual node duration; this port preserves that behavior. Validate an integrated host build before treating this source delivery as active in the installed PI.
