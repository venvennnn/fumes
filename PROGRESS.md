# Progress

Checklist of the signed-in release. Updated as work proceeds.

This release reads usage from websites where the person is already signed in. No API keys.

## Phases

- [x] Phase 0: Setup. Scaffold, tokens, `pnpm check` and CI. Empty popup loads in Chrome with empty `host_permissions`.
- [x] Phase 1: Engine. Schema, pace, ordering, suggestions, value and alerts, with the tests from section 6.
- [x] Phase 2: API keys removed from the production build. Adapters and docs-fixture tests stay in the repo and out of production.
- [x] Phase 3: Shared sign-in reader. Permissions, script registration, page tap, bridge and capture.
- [ ] Phase 4: Claude, then Grok, Cursor, Gemini and ElevenLabs, each from a real capture.
- [x] Phase 5: Popup, Providers and Settings for signed-in readings. No provider is verified yet, so no numbers are shown.
- [ ] Phase 6: History, alerts and Analytics.
- [ ] Phase 7: In-page pill.
- [ ] Phase 8: Remaining web apps stay hidden until asked.
- [ ] Phase 9: Hardening and launch.

## Status

Waiting on a redacted Claude capture before any signed-in parser is written. No provider in this release is verified.

Verified: none.

Unverified, waiting on capture:
- Claude (`claude.ai`): no real capture yet, so no parser was written.
- Grok (`grok.com`): not started. Claude comes first.
- Cursor (`cursor.com`): not started. Claude comes first.
- Gemini (`gemini.google.com`): not started. Claude comes first.
- ElevenLabs (`elevenlabs.io`): not started. Claude comes first.

Hidden and out of production until asked: ChatGPT, Perplexity, Kimi, GitHub Copilot, Devin, Z.ai, OpenCode Go, Suno, Runway, Midjourney, Hugging Face, OpenRouter, DeepSeek, OpenAI API, Anthropic API.

The production manifest lists the five capture sites as optional hosts so they can be turned on and captured. `host_permissions` is empty. No unverified provider shows a number.

API adapters remain in the repo for tests only. They are not part of this release.

## Docs vs spec

- TypeScript 7.1.2 is the current `latest` tag, but `typescript-eslint` 8.77.0 only supports TypeScript `<6.1.0`. The project pins TypeScript 6.0.3, the newest release that lints.
- Earlier API docs notes stay with the unused adapters. This release does not call those APIs.
- Refresh currently opens the provider's site origin. Exact usage-page paths will be set only after a capture confirms them.

## Tested / not tested

Tested:
- Working tree and full git history were searched for real API keys. None were found.
- `pnpm check` after the signed-in reader change
- Capture redaction replaces strings and ID-like path parts, and a unique phrase does not survive redaction
- Impossible negative readings are rejected
- Built manifest `host_permissions` is `[]`; optional hosts are the five signed-in sites, including `www` variants
- Production bundle has no API hosts, key fields, sample data, or timed API refresh
- Playwright loaded the popup, Providers page and Settings capture page, with no key fields
- Browser check of the popup empty state, Settings capture page and Providers page

Not tested:
- A live signed-in reading on Claude, Grok, Cursor, Gemini or ElevenLabs
- Chrome’s host-permission prompt, because that needs a person to grant it
- A unique chat phrase typed on a real signed-in chat site
- Capture of a real usage response
- Edge, Brave, Arc
