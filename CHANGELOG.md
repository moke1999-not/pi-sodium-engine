# Changelog

## 0.2.4 — 2026-12-20

- Keep function slot entries and reuse the composer and log views across unrelated host updates.
- Reuse up to 512 timestamp labels, gated by local instant and formatter identity. Avoid creating a temporary Date on the matched path.
- Discard stale clipboard feedback after a new request, source replacement or unmount. Preserve selection and scroll on unchanged log input.
- Keep history comparison opt-in. No new permissions or host changes.

## 0.2.3 — 2026-12-20

- Add an official plugin-owned plain-text log block renderer for explicitly namespaced closed code fences.
- Keep the full source in one read-only text control with scrolling, selection and copy; preserve host rendering for ordinary and streaming code blocks.

## 0.2.2 — 2026-12-20

- Keep recently queried transcript roots resident under the existing 32-root cache limit; evict the least recently used root when capacity is reached.
- Preserve exact query invalidation, observer cleanup and native fallback behavior.

## 0.2.1 — 2026-12-19

- Separate pure history comparison policy from runtime discovery and hook lifecycle.
- Keep running/live histories on the original path; reject changed props and list lengths before additional clock reads or deep comparison.
- Compare newest entries first while retaining descriptor checks, key ordering, bounded work, Context/state behavior and owned restoration.
- Keep experimental reuse opt-in; validate the refactor directly against 0.2.0 and extend streaming-to-settled user-path regressions.

## 0.2.0 — 2026-12-19

- Add an experimental reversible runtime comparator for recognized transcript history memo components, without rewriting PI files or React state.
- Keep the original comparator, fall back on changes or unsupported structures, bound discovery/equality work, and restore ownership on disable/unload.
- Expose an opt-in switch and detection status; preserve existing preferences and the MemOS-aligned launcher. Leave the experimental hook disabled by default because final latency measurements do not show a consistent end-to-end benefit.
- Validate semantic reuse, live updates, Context/state propagation, lifecycle and isolated official beta.4 session-switch behavior.

## 0.1.20 — 2026-12-19

- Stack the Sodium launcher above MemOS with a 4px gap, matching its 104px width, 28px minimum height, theme radius, font, padding and border tokens.
- Use the same left-gutter threshold as MemOS; keep a below-composer fallback for narrow gutters.
- Preserve settings-panel behavior and independent loading; cover alignment and responsive fallbacks in the browser fixture.

## 0.1.19 — 2026-12-19

- Precompute timestamp option checks and preserve native errors for empty locales.
- Skip redundant subtree scans until invalidated message rows are queried again.
- Roll back failed cache activation and avoid rewriting unchanged motion rules.

## 0.1.18 — 2026-12-17

- Bound the PI-Desktop beta compatibility declaration to `>=0.25.0-beta.2 <0.25.0-beta.5`; source-audited beta.2 and beta.4, with beta.3 not independently inspected.
- Verify renderer loading, permission, composer slot, React import-map, row-query, and timestamp-format contracts against both target source revisions.
- Update package version and compatibility documentation; no renderer behavior or dependency changes.

## 0.1.17 — 2026-12-17

- Roll back partially installed timestamp hooks and restore their original property descriptors. Reject accessor-owned methods without invoking setters.
- Release the engine-owned style and any installed cache hooks when initialization fails.
- Keep extra non-enumerable, inherited Intl options and accessor-based options on the native formatting path; preserve Invalid Date handling and native option errors.
- Add failure-injection and native-compatibility regressions; include timestamp tests in the default test command. No new performance claim or live-PI installation.

## 0.1.16 — 2026-12-15

- Observe direct child changes along cached transcript ancestor paths for removal cleanup. Keep row membership tracking scoped to each transcript.
- Rebuild paths after moves and discard partial registrations on observer errors. Affected roots fall back to native queries.
- Cover concurrent moves, registration failures, sibling isolation and unrelated content updates in the lifecycle fixture.

## 0.1.15 — 2026-12-15

- Harden the timestamp cache against runtime time-zone changes, historical second-level offsets and Date method overrides; permanent regressions cover DST, Kathmandu, New York, Lord Howe and Monrovia.
- Add accessible 10-second sampling controls and bounded attribution assertions to the offline browser fixture.
- Keep the split A/B runner as diagnostic-only: the retained artifact lacks per-cache statistics and does not establish cache hits or a valid isolated performance delta, so this release makes no cache-speed or live-PI claim.

## 0.1.14 — 2026-12-11

- Withdraw the 0.1.13 `contain: layout paint` rule on the width-handle overlay. It shipped without a recording that showed a layout or paint bottleneck there, which the updated optimization plan (sections 8.7 and 14.2, P3) requires before any browser-rendering change.
- Map the README status table to the plan's new session-switch acceptance (14.4) and P3 rules. No runtime behavior changes beyond the withdrawal.

## 0.1.13 — 2026-12-11

- Add layout and paint containment to the plugin-owned width-handle overlay. This keeps its fixed-height measurement and painting work local without changing any visible animation or transition.

## 0.1.12 — 2026-12-11

- Withdraw the 0.1.10 sidebar toggle speedup. It shortened the visible sidebar, chat-width and top-bar motion to 1 ms, which trades motion for speed. All visible animations now keep PI's native timing again; a browser check asserts this.

## 0.1.11 — 2026-12-11

- Label a sample as optimized whenever the master switch is on; it no longer reports "off" when only the hidden-session option is disabled.
- Reuse the timestamp formatter when callers omit the locale, instead of failing the cached path and falling back to native on every call.
- Remove dead code and duplicate files: an unused `setOptions` return value, a repeated test `mkdir`, duplicate host patches and unused pre-0.1.7 backups.

## 0.1.10 — 2026-12-11

- Shorten the outer sidebar's native enter and exit animations to 1 ms and trim the paired chat-width and top-bar transitions during the toggle. Keep the animation names and completion events that PI uses to finish the transition.
- In an isolated beta.2 source fixture, median toggle completion fell from 214.0 to 12.3 ms on open and 159.6 to 14.2 ms on close. Median Chromium layouts fell from 38.5 to 3 on open and 29 to 3 on close.

## 0.1.9 — 2026-12-11

- Stabilize the dock-covered host width-handle box with plugin-owned CSS clipping; in six alternating isolated Electron trials at 650 px, the exact ResizeObserver warning fell from 3/3 baseline trials to 0/3 candidate trials while all 16 session, focus, scroll-anchor and layout checks passed.
- Leave the beta.2 review-diff reveal animation as a documented host limitation; no animation lifecycle workaround is shipped.

## 0.1.8 — 2026-12-11

- Skip descendant selector queries for leaf mutations and traverse mutation node lists directly. Keep row-marker invalidation, cache hits and detached root cleanup.
- Cover inline leaf replacement and nested row mutations. In a separate switch diagnostic, descendant queries fell from 156 to 12 across 18 switches; six timing pairs showed comparable warm switch latency.
- Keep the docked launcher out of inline layout during initial placement. Three isolated trials removed its redundant mount resize notification; the native notification during narrow-window spacing remains. Preserve the non-docked inline fallback.

## 0.1.7 — 2026-12-10

- Release transcript root references and observers after containers leave the document. Keep connected hidden sessions and same-turn reparenting cached; use native queries outside the observed document.
- Drop stale row NodeLists when membership changes, without waiting for another query. A shared child-list observer runs only while roots are cached, with no polling or layout reads.
- Keep disposed timestamp wrappers in pass-through mode when another layer retains them, so unloading cannot repopulate the formatter cache.
- Add source-module lifecycle regressions and a reproducible comparison with preserved 0.1.6 source. No installed-app memory or GPU performance claims.

## 0.1.6 — 2026-12-10

- Implement transcript row-query caching in the renderer runtime, enabled by default with its own setting. Exact-selector results are invalidated by row insertion/removal and marker attribute changes; text-only streaming leaves the cache hot.
- Scope cached queries and their observers to `.thread-content` roots. Disabling or unloading disconnects observers and makes retained wrappers pass through to the previous method.
- Add isolated browser regression coverage for stable streaming text, row membership changes, option toggling, and unload cleanup. Remove inert host patches from the package.

## 0.1.5 — 2026-12-10

- Earlier package included host patch files as manual audit resources. They were not executable plugin functionality and are no longer included.

## 0.1.4 — 2026-12-10

- Add the “消息时间戳” option (on by default): reuse one Intl.DateTimeFormat for the two timestamp formats PI 0.25.0-beta.2 uses in transcript rows. In an isolated beta.2 harness the same host-side change cut warm session-switch reveal from 99 ms to 58 ms (mean).
- Only calls with exactly PI's option shapes and a single string locale are cached; everything else, including invalid dates, uses the native methods. Turning the option or the plugin off restores the original Date methods.

## 0.1.3 — 2026-12-10

- Move the fallback launcher to the composer’s lower-left gutter when there is room; keep it below the composer when the window is too narrow.
- Keep the settings panel anchored to the launcher in each placement.

## 0.1.2 — 2026-12-09

- Shorten the launcher caption and tooltip to “钠引擎”.

## 0.1.1 — 2026-12-09

- Place the launcher to the left of MemOS when the composer gutter has room.
- Move the launcher below the composer as the gutter narrows, and keep settings anchored to the launcher.

## 0.1.0 — 2026-12-09

- Add reversible hidden-session decorative animation pausing.
- Preserve all visible transitions and reduced-motion preferences.
- Add compact composer controls with host-owned layers, local preferences and opt-in bounded performance sampling.
- Add no-network, no-message-content sampling, cleanup tests and a store-only piplug package.
- Keep host React/event/cache/scroll rewrites explicitly out of scope; no performance multiplier claims.
