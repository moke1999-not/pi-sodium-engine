# Changelog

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
