# Progress

Checklist of the current release. Updated as work proceeds.

This release offers both signed-in website readings and official API keys.

## Phases

- [x] Phase 0: Setup. Scaffold, tokens, `pnpm check` and CI. Empty popup loads in Chrome with empty `host_permissions`.
- [x] Phase 1: Engine. Schema, pace, ordering, suggestions, value and alerts, with the tests from section 6.
- [x] Phase 2: Official API providers. Key storage, five adapters, validation, retries and error states. Available beside the signed-in reader.
- [x] Phase 3: Shared sign-in reader. Permissions, script registration, page tap, bridge and capture.
- [ ] Phase 4: Claude, then Grok, Cursor, Gemini and ElevenLabs, each from a real capture.
- [x] Phase 5: Popup, Providers and Settings. Signed-in switches and a Read-only keys section.
- [ ] Phase 6: History, alerts and Analytics.
- [ ] Phase 7: In-page pill.
- [ ] Phase 8: Remaining web apps stay hidden until asked.
- [ ] Phase 9: Hardening and launch.

## Status

Waiting on a redacted Claude capture before any signed-in parser is written. No signed-in provider is verified.

Verified from docs fixtures, not from a live account:
- ElevenLabs API `GET /v1/user/subscription`
- OpenRouter `GET /api/v1/credits` and `GET /api/v1/key`
- DeepSeek `GET /user/balance`
- OpenAI `GET /v1/organization/costs`
- Anthropic `GET /v1/organizations/analytics/cost`

Unverified, waiting on capture:
- Claude (`claude.ai`): no real capture yet, so no parser was written.
- Grok (`grok.com`): not started. Claude comes first.
- Cursor (`cursor.com`): not started. Claude comes first.
- Gemini (`gemini.google.com`): not started. Claude comes first.
- ElevenLabs (`elevenlabs.io`): not started. Claude comes first.

Hidden and out of production until asked: ChatGPT, Perplexity, Kimi, GitHub Copilot, Devin, Z.ai, OpenCode Go, Suno, Runway, Midjourney, Hugging Face.

The production manifest lists the five signed-in sites and the five API hosts as optional. `host_permissions` is empty. Signed-in providers show no numbers until verified.

## Docs vs spec

- TypeScript 7.1.2 is the current `latest` tag, but `typescript-eslint` 8.77.0 only supports TypeScript `<6.1.0`. The project pins TypeScript 6.0.3, the newest release that lints.
- Anthropic’s current cost endpoint is `GET /v1/organizations/analytics/cost` with `anthropic-beta: analytics-usage-cost-2026-08-24`. The older `/v1/organizations/cost_report` is marked legacy. Amounts are decimal strings in cents.
- OpenRouter’s credits docs say the response can include active grant totals. The published example only has `data.total_credits` and `data.total_usage`. The parser uses those two fields.
- ElevenLabs `GET /v1/user` returns an email address, so Fumes does not call it. The subscription response has no account ID, so the stored account hash is derived from a per-install salt and the provider id.
- Refresh for a signed-in site currently opens the provider's site origin. Exact usage-page paths will be set only after a capture confirms them.

## Tested / not tested

Tested:
- Working tree and full git history were searched for real API keys. None were found.
- `pnpm check` after restoring the API key option beside the signed-in reader
- Capture redaction replaces strings and ID-like path parts
- Built manifest `host_permissions` is `[]`; optional hosts include the signed-in sites and the API hosts
- Playwright loaded the popup, Providers page with both sections, and Settings capture page
- Browser check of the popup, Providers page, OpenAI powerful-key warning, and Settings capture page

Not tested:
- A live signed-in reading on Claude, Grok, Cursor, Gemini or ElevenLabs
- A live API reading against a real account
- Chrome’s host-permission prompt, because that needs a person to grant it
- A unique chat phrase typed on a real signed-in chat site
- Capture of a real usage response
- Edge, Brave, Arc
