# Progress

Checklist of the phases in `PROMPT.md`. Updated at the end of each phase.

## Phases

- [x] Phase 0: Setup. Scaffold, tokens, `pnpm check` and CI. Empty popup loads in Chrome with empty `host_permissions`.
- [x] Phase 1: Engine. Schema, pace, ordering, suggestions, value and alerts, with the tests from section 6.
- [ ] Phase 2: API providers. Key storage, five official adapters, validation, retries and error states.
- [ ] Phase 3: Popup. All popup states in light and dark.
- [ ] Phase 4: Claude and capture mode. Permissions, script registration, page tap, bridge and capture.
- [ ] Phase 5: Side panel, Providers and Settings.
- [ ] Phase 6: History, alerts and Analytics.
- [ ] Phase 7: In-page pill.
- [ ] Phase 8: Remaining web apps, one at a time, starting with ChatGPT, Gemini and Grok.
- [ ] Phase 9: Hardening and launch.

## Status

Phase 1 is done. Engine functions are covered by unit tests. No provider adapter has been written. Every provider is unverified.

## Docs vs spec

- TypeScript 7.1.2 is the current `latest` tag, but `typescript-eslint` 8.77.0 only supports TypeScript `<6.1.0`. The project pins TypeScript 6.0.3, the newest release that lints.

## Tested / not tested

Tested:
- `pnpm check` after Phase 1
- 20 engine unit tests, including the five pace rows from the spec, nulls, zero use, passed resets, a clock before window start, and real February, leap February and March lengths
- Playwright popup load from Phase 0, rerun after Phase 1

Not tested:
- Any live provider reading
- Edge, Brave, Arc
