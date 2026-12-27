# Progress

Checklist of the phases in `PROMPT.md`. Updated at the end of each phase.

## Phases

- [x] Phase 0: Setup. Scaffold, tokens, `pnpm check` and CI. Empty popup loads in Chrome with empty `host_permissions`.
- [x] Phase 1: Engine. Schema, pace, ordering, suggestions, value and alerts, with the tests from section 6.
- [x] Phase 2: API providers. Key storage, five official adapters, validation, retries and error states.
- [ ] Phase 3: Popup. All popup states in light and dark.
- [ ] Phase 4: Claude and capture mode. Permissions, script registration, page tap, bridge and capture.
- [ ] Phase 5: Side panel, Providers and Settings.
- [ ] Phase 6: History, alerts and Analytics.
- [ ] Phase 7: In-page pill.
- [ ] Phase 8: Remaining web apps, one at a time, starting with ChatGPT, Gemini and Grok.
- [ ] Phase 9: Hardening and launch.

## Status

Phase 2 is done and waiting on a live ElevenLabs check. Official API parsers pass tests against fixtures copied from current docs. Web providers are still unverified and are not in the production build.

Verified from docs fixtures, not from a live account:
- ElevenLabs `GET /v1/user/subscription`
- OpenRouter `GET /api/v1/credits` and `GET /api/v1/key`
- DeepSeek `GET /user/balance`
- OpenAI `GET /v1/organization/costs`
- Anthropic `GET /v1/organizations/analytics/cost`

Unverified: Claude, ChatGPT, Gemini, Grok, Perplexity, Kimi, Cursor, GitHub Copilot, Devin, Z.ai, OpenCode Go, Suno, Runway, Midjourney, Hugging Face.

## Docs vs spec

- TypeScript 7.1.2 is the current `latest` tag, but `typescript-eslint` 8.77.0 only supports TypeScript `<6.1.0`. The project pins TypeScript 6.0.3, the newest release that lints.
- Anthropic’s current cost endpoint is `GET /v1/organizations/analytics/cost` with `anthropic-beta: analytics-usage-cost-2026-08-24`. The older `/v1/organizations/cost_report` is marked legacy. Amounts are decimal strings in cents.
- OpenRouter’s credits docs say the response can include active grant totals. The published example only has `data.total_credits` and `data.total_usage`. The parser uses those two fields.
- ElevenLabs `GET /v1/user` returns an email address, so Fumes does not call it. The subscription response has no account ID, so the stored account hash is derived from a per-install salt and the provider id.

## Tested / not tested

Tested:
- `pnpm check` after Phase 2
- Parser tests against docs fixtures, including null ElevenLabs fields, OpenRouter remaining balance, separate DeepSeek currencies, OpenAI spend against a user budget, and Anthropic cents
- HTTP 401 mapped to `key_rejected` with no retry
- Built manifest `host_permissions` is `[]`; API hosts are optional only
- Playwright loaded the popup, showed the key form, and showed the OpenAI powerful-key warning
- Production bundle contains the documented API URLs and does not contain docs fixture files, sample-data labels, or remote font hosts

Not tested:
- A live ElevenLabs reading against a real account
- Live OpenRouter, DeepSeek, OpenAI or Anthropic readings
- Chrome’s host-permission prompt, because that needs a person to grant it
- Edge, Brave, Arc
