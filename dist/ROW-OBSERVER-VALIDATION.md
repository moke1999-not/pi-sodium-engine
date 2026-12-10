# PI-Desktop beta.2 row-observer optimization

> Historical development evidence supplied with the source patch. Publication checks do not rerun the host component suite or prove installed-application performance.

Base commit: 3f280e396d42f2a287201e0ee377dc89f6f80530 (0.25.0-beta.2).
Worktree: <local-worktree> (machine-specific path removed for publication).

Patch: [pi-sodium-engine-host-row-observer-3f280e396d42.patch](pi-sodium-engine-host-row-observer-3f280e396d42.patch)
SHA-256: 1c6ff81c2297892a17beaa6f39aca4a3302982c3ec1c75527548824b73d492eb

## Scope

The patch contains the history-paging hook and two new browser-test files. It is independent of the previously delivered timestamp patch. It requires rebuilding the host; plugin 0.1.4 cannot enable this host-only change.

The hook synchronizes ResizeObserver membership only when relevant DOM rows are added, removed, or retagged. Initial mounting scans once. A MutationObserver handles child-only commits; a layout effect drains pending records before paint. Both observers disconnect on cleanup. Existing anchor restoration, streaming cadence, animations, and protocol handling remain unchanged.

## Validation on the final development source

- Native Electron regression: 20 assertions; 100 unchanged text updates; 0 extra full-row scans; 0px reading-anchor drift when one row grows and another shrinks by the same amount. Includes child-only replacement, marker edits, subtree changes, StrictMode, hiding/revealing, and unmount/remount.
- Negative control using the baseline hook fails with: streaming text and unchanged rows must not rescan history.
- Negative control disabling the mutation callback fails with: child-only replacement updates row membership without parent render.
- Combined row-observation, transcript-window, disclosure-reading, and reading-position-fallback tests: 43/43 passed. transcript-window uses a scratch source alias because the shared package dist is absent.
- Targeted strict TypeScript check of the hook and browser fixture passed. Style-token check and git diff --check passed.
- Existing timestamp regression passed 1/1 separately. Its implementation is not included in this patch.

## Performance evidence and limits

Earlier source instrumentation measured 602 full-row scans during 300 streaming deltas, of which 599 changed no membership (181.9ms total). The new regression establishes zero scans for 100 unchanged updates. Earlier A/B CPU samples placed querySelectorAll at 131.6/153.7ms on baseline and below the top-45 cutoff on the then-current candidate. That cutoff does not mean zero CPU cost; it is not a final exact speedup measurement.

Three subsequent candidate streaming runs rendered the final 1800-character store value and reported 0 long tasks. Overall commit timings varied; one run overlapped an independent switch probe. These are smoke checks, not evidence of a total-render speedup. The switch probe also used a hidden window, so its observed attribute timing is not a visible-first-frame guarantee.

Full desktop typecheck is not green: reused dependency declarations resolve to another worktree and plugin-devkit is unresolved. No dependency reinstall or shared dependency edits were made. Targeted checks use the current worktree package sources. No full installed-app/visual regression has been performed.

## Apply and verify

From a clean checkout at the base above, inspect then run:

    git apply --check /path/to/pi-sodium-engine-host-row-observer-3f280e396d42.patch
    git apply /path/to/pi-sodium-engine-host-row-observer-3f280e396d42.patch
    node --test apps/desktop/test/transcript-row-observation.test.mjs

Use the repository build workflow to build a separate host candidate. Do not apply it inside an installed application. Current delivery does not install, modify, or restart the live PI.

Source-alias and targeted typing configs were local verification artifacts, not part of this delivery; their machine-specific paths have been removed.
