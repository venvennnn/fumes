# Build Fumes, a Chrome extension

You are the lead engineer on this repo. Build a Manifest V3 browser extension that shows how much quota is left across a person's AI tools, how fast they are using it, and which tool has the most room. Work through the phases in order. The approved design is in `/design`.

## Release override: signed-in accounts and API keys

This release offers both options: read usage from websites where the person is already signed in, and read official APIs with a key the person enters. This section overrides every later section wherever they conflict. All other rules still apply, especially "never invent data" and the privacy rules.

- Keep the signed-in reader. Also keep key fields, key storage, and API polling for the official API providers.
- An API key goes only to the provider it belongs to. It never appears in logs, exports, errors or content scripts.
- Do not delete saved API keys on startup.
- Site permission is requested only when the person clicks to turn a provider on.
- The page tap and bridge are registered only for granted sites, as unlisted scripts. The built manifest keeps `host_permissions` empty.
- The tap reads only matching usage responses. It picks out numbers, reset times and plan name inside the page. Raw responses never leave the page.
- Never read or store passwords, cookies, session tokens, emails, prompts, replies or chat titles.
- Never contact these sites on a timer. Refresh opens the provider's site in a tab, and Fumes reads what that page loads.
- Capture mode redacts all text and IDs, shows the result, and saves only when the person presses Save.
- Add providers one at a time, in this order: Claude (`claude.ai`), Grok (`grok.com`), Cursor (`cursor.com`), Gemini (`gemini.google.com`), ElevenLabs (`elevenlabs.io`).
- For each provider: stop and give numbered capture steps; write the parser from that capture only; do not guess endpoints, field names, limits or window lengths; a missing value is `null`, never `0`; add tests for the real capture, a missing field, a changed response, signed out, and an impossible value; stop and ask the person to compare Fumes with the provider's own usage page; mark it verified only after they confirm the numbers match; commit, then start the next one.
- If a site has no readable usage data, or uses a format that cannot be decoded and tested, leave it unverified, write down why, and move on. Do not estimate from message counts.
- Providers shows the signed-in sites and a "Read-only keys" section for official APIs. Each signed-in row has one switch.
- Text under the title: "Sign in to your tools as usual. Fumes reads only your usage numbers, and they stay in this browser."
- Every reading shows its age, such as "Read 2 min ago".
- A reading over 24 hours old is marked out of date and never used for the "most room" suggestion.
- If a reset time has passed without a new reading, show "Should have reset", not 100%.
- Signed out: "Sign in to Claude to update this", with an Open button. Use the right provider name in each message.
- No reading yet: "Open Claude to get your first reading", with an Open button.
- Keep every other provider unverified, hidden from the interface, and out of the production build and manifest until asked.

- Name: **Fumes**, always written this way
- Store title: **Fumes: AI usage and limits**
- Tagline: **Know before you run out.**
- Package name: `fumes`

## 1. How to work

1. Before writing code, read this whole file and everything in `/design`. Then create `AGENTS.md` with the rules in section 2 and `PROGRESS.md` with a checklist of the phases.
2. Do one phase at a time. At the end of each phase run `pnpm check` (typecheck, lint, unit tests, build), fix every failure, update `PROGRESS.md` and commit.
3. Carry on to the next phase without asking, except at a **STOP** line. There, tell me exactly what to do by hand and wait.
4. If a fact here conflicts with a provider's current official docs, the docs win. Write the difference in `PROGRESS.md`.
5. Never claim something works unless you ran it. Say what you tested and what you could not.
6. Use the latest stable version of each library and check its docs instead of relying on memory.

## 2. Rules that override everything else

**Never invent data**
- Never show a made-up, default or placeholder number as a real reading. If a value is missing, show the matching empty or error state.
- A missing field is `null`, never `0`. Do not write `?? 0` in a parser.
- Sample data may exist only in `/tests/fixtures` and a dev-only preview page that is excluded from production builds. Label it "Sample data".
- Never guess an endpoint or a response shape. An adapter stays `unverified` until its parser passes a test against a real, redacted capture.

**Privacy**
- No server, no account, no analytics, no telemetry, no remote fonts.
- Never read, store, log or forward prompts, replies, file names, conversation titles, cookies, tokens or email addresses.
- Account IDs are stored only as a salted SHA-256 hash. The salt is random per install.
- An API key goes only to the provider it belongs to. It never appears in logs, exports, errors or content scripts.

**Store policy**
- All logic ships in the package. No `eval`, no remote scripts, and no fetched rules that act as code.
- Ask for the narrowest permissions. `host_permissions` stays empty. Optional hosts are only the sites needed to turn on and capture the five signed-in providers in this release. After a provider is confirmed unverified, remove its site from the production manifest.
- Do not use provider logos or imply that any provider endorses this.

**Provider safety**
- Never bypass a CAPTCHA, bot check, paywall or limit. Never create or rotate accounts.
- Never add automatic background requests that reuse a signed-in web session. Read what the page already loads, or make one request when the user clicks Refresh.

## 3. Stack

- WXT, React, TypeScript in `strict` mode, Tailwind CSS, pnpm
- Zod for every external response, Dexie for history, `browser.storage.local` for settings and latest readings
- Vitest for units, Playwright for the loaded extension
- Inter, bundled locally as woff2
- Hand-written SVG for rings, bars and trend lines. No chart library.
- Targets: Chrome, Edge, Brave and Arc first. Firefox is a later build and must not block launch.

## 4. Structure

```text
entrypoints/
  background.ts          alarms, notifications, script registration
  page-tap.ts            unlisted script, runs in the page's MAIN world
  bridge.ts              unlisted script, runs in the isolated world, hosts the pill
  popup/  sidepanel/  dashboard/     dashboard holds Analytics, Providers, Settings
src/
  engine/     schema.ts  pace.ts  suggest.ts  value.ts  alerts.ts
  storage/    snapshots.ts  history.ts  settings.ts
  providers/  registry.ts  types.ts  web/   api/ stays in the repo and out of production
  ui/         tokens.css  Ring  CapsuleBar  GroupCard  Row  Segmented  Switch  Button
tests/        unit/  fixtures/  e2e/
design/       approved screens, reference only
```

## 5. Data model

```ts
type Confidence = "exact" | "session" | "estimated";
type SnapshotStatus =
  | "ok" | "stale" | "signed_out" | "key_rejected"
  | "unreadable" | "rate_limited" | "offline" | "no_reading";

interface QuotaWindow {
  id: string;                    // "5h", "weekly", "monthly", "credits"
  label: string;                 // "5 hour", "Weekly"
  used: number | null;
  limit: number | null;          // null when the provider reports no limit
  remaining: number | null;      // for prepaid balances
  unit: "percent" | "characters" | "credits" | "requests" | "hours" | "currency";
  currency?: string;             // ISO code, only when unit is "currency"
  resetsAt: number | null;       // epoch ms
  durationMs: number | null;     // needed for pace; null means pace is unknown
}

interface ProviderSnapshot {
  providerId: string;
  accountHash: string;
  accountLabel?: string;         // set by the user
  tierName?: string;
  confidence: Confidence;
  status: SnapshotStatus;
  windows: QuotaWindow[];
  fetchedAt: number;
}
```

Key snapshots by `providerId:accountHash`. Version the storage schema and write migrations from the start.

## 6. Engine

Write these as pure functions that take `now` as an argument.

**Pace**
```text
elapsed   = durationMs - (resetsAt - now)
usedPct   = used / limit * 100
evenPct   = elapsed / durationMs * 100
paceRatio = usedPct / evenPct
runsOutAt = now + elapsed * (100 - usedPct) / usedPct
```
- Pace is unknown if a value is `null`, if `durationMs` is unknown, or if less than 5% of the window has passed. Do not show a run-out time then.
- For calendar-month windows, compute the real month length. Do not assume 30 days.
- A window is **low** if `paceRatio >= 1.15` and `runsOutAt < resetsAt`, or if `usedPct` is at or above the first warning level (default 80).
- A tool is low if any of its windows is low.

Use these as unit tests, with the clock fixed:

| Window | Used | Resets in | Expected |
| :--- | :--- | :--- | :--- |
| 5 hours | 88% | 1h 42m | runs out in 27 min, low |
| 5 hours | 50% | 4h | ratio 2.5, runs out in 1 hour, low |
| 30 days | 62% | 18 days | runs out in 7 days, low |
| 30 days | 64% | 12 days | ratio 1.07, not low |
| 7 days | 61% | 2d 6h | not low |

**Headline figure:** a run-out time if the tool will run out before it resets ("27 min"), else the smallest percentage left ("29%"), else a balance ("$6.40"), else "No reading yet".

**Order:** low tools first, soonest run-out at the top. Then the rest by least left.

**Most room:** the highest percentage left, using each tool's tightest window. Only suggest a tool that can replace the current one, so chat and coding can swap with each other but a voice tool cannot replace a chat tool. Skip tools that are low, estimated, or older than 24 hours. If none qualifies, hide the suggestion.

**After a reset time passes** with no new reading, do not claim 100%. Show "Should have reset" and mark it estimated until a new reading arrives.

**Value for money:** the user types each plan's price. Never fill in prices for them. Average the weekly peaks of the last 5 full weeks. "Barely used" is under 18%, "Often near the limit" is 90% or more. Show nothing until there are at least 14 days of history, and say how many days are left.

## 7. Permissions and page reading

- Required permissions: `storage`, `alarms`, `notifications`, `scripting`, `sidePanel`.
- Put this release's signed-in provider sites and official API hosts in `optional_host_permissions`. `host_permissions` must be empty. Add a test that reads the built manifest and fails if it is not.
- **Do not declare the page scripts as WXT content scripts.** WXT's `registration: "runtime"` adds their matches to `host_permissions`, which breaks the line above. Make them unlisted scripts and register them with `browser.scripting.registerContentScripts` after the user grants that site.
- Call `permissions.request` directly inside the click handler, before any `await`. Ask for all chosen sites in one request.
- When a permission is removed, unregister that site's scripts and mark the tool as off.
- Reconcile registered scripts with granted permissions on install, update and browser start.

**`page-tap.ts`** runs at `document_start` in the MAIN world:
- Wrap `fetch` and `XMLHttpRequest` without changing their behaviour, timing, errors or return values.
- Act only if the URL matches a packaged pattern for that host. Never clone or read event streams or chat responses.
- Read the clone, pick only the numeric quota fields, reset times and plan name, then discard the rest inside the page. The raw body must never leave the page.
- If anything throws, fail silently and leave the page working.

**`bridge.ts`** runs in the isolated world. Treat everything from the page as untrusted, because the page can forge messages. Check the origin, validate with Zod, limit size and rate, and reject impossible values.

Call `storage.local.setAccessLevel` with `TRUSTED_CONTEXTS`, so content scripts cannot read stored data. The pill gets its few numbers by message.

## 8. Providers

One typed config per provider in `registry.ts`, with a `verification: "verified" | "unverified"` field. An unverified provider never shows a number and is left out of production builds.

### Signed-in web apps: this release

Add these one at a time, and only from a real redacted capture. Do not guess endpoints, field names, limits or window lengths.

| Order | Provider | Host |
| :--- | :--- | :--- |
| 1 | Claude | claude.ai |
| 2 | Grok | grok.com |
| 3 | Cursor | cursor.com |
| 4 | Gemini | gemini.google.com |
| 5 | ElevenLabs | elevenlabs.io |

Every other provider stays unverified, hidden, and out of the production build and manifest until asked.

### Official APIs: optional key path

| Provider | Request | Notes |
| :--- | :--- | :--- |
| ElevenLabs | `GET https://api.elevenlabs.io/v1/user/subscription`, header `xi-api-key` | `character_count`, `character_limit`, `tier`. `next_character_count_reset_unix` is in seconds and can be null. |
| OpenRouter | `GET https://openrouter.ai/api/v1/credits`, Bearer | Needs a **management key**. Balance is `data.total_credits - data.total_usage`. With a normal key use `GET /api/v1/key` and show only what it returns. |
| DeepSeek | `GET https://api.deepseek.com/user/balance`, Bearer | `balance_infos[]` holds strings, and can hold both CNY and USD. Never add currencies together. |
| OpenAI API | `GET https://api.openai.com/v1/organization/costs`, Bearer | Needs an **admin key**. Returns spend, not a balance or a hard limit. |
| Anthropic API | Usage and Cost Analytics API. Check the current path in Anthropic's docs. | Needs an **Admin API key**, which individual accounts cannot create. The older `/v1/organizations/cost_report` is marked legacy. Returns spend, not a balance. |

For OpenAI and Anthropic, let the user set an optional monthly budget and measure against that. Label it "your budget". Before saving an admin or management key, warn in plain words that it is powerful and is stored unencrypted on this device.

**Capture mode** (Settings, "Capture data from a broken site"): the user picks an open tab on a granted site and starts a capture for up to 60 seconds. List the JSON responses seen by path. Show the chosen response as keys and types, with every string replaced by `"<string>"` and ID-like path parts replaced by `{id}`. Keep numbers and dates only for fields the user ticks. Nothing is saved until they press Save. Save produces a local fixture file and sends nothing.

## 9. Design

`/design/screens` has pictures of the approved screens and `/design/source` has their markup. Match them closely. The source files are mockups with their own template syntax, so rebuild them as React components instead of copying them. Every number in them is a sample.

**Principles**
- One main idea per surface. The popup answers "how long have I got?"
- Low tools come first. Healthy tools fold into one "7 on track" row.
- Quiet and minimal. No gradients, no decoration, no extra cards.
- Each colour has one job: blue for actions, orange for low, green for on track. Always pair colour with a word or number.

**Tokens**

| Token | Light | Dark |
| :--- | :--- | :--- |
| Background | `#F1F2F5` | `#101113` |
| Card | `#FFFFFF` | `#1E2024` |
| Text | `#1A1C20` | `#F3F4F6` |
| Secondary text | `#5F646D` | `#A3A8B0` |
| Action | `#0B62E0` | `#2F6FE4` |
| On track, and its track | `#2FA36B`, `#DCF0E5` | `#46C583`, `#22392E` |
| Low, and its track | `#F0701C`, `#FCE5D7` | `#FF9352`, `#46301F` |
| Low as text | `#B04100` | `#FF9352` |

- Text sizes: 13, 15, 17, 20, 34 and 48 px. Weights: 400, 500, 600 and 700. Tabular numbers everywhere.
- Cards have a 24 px radius, 16 to 20 px padding, and sit 12 px from the popup edge. Buttons and segmented controls are full capsules. Rows are 56 px tall in the popup and side panel, 52 px in settings.
- Follow the system light or dark setting on **every** screen, not only the popup.

**Surfaces**
1. **Popup, 400 x 600.** The tool that needs attention, its large figure, its windows as capsule bars, and one blue button to open the suggested tool. Then "Also running low", then "N on track", which expands. Clicking a tool moves it to the top.
2. **Side panel.** Filter by All, Chat, Coding, Media, APIs. Most-room card, then Running low and On track. A row expands to show windows, source, time read, Open, Refresh and Pin. It must work from 320 px wide.
3. **In-page pill.** Off by default. A small capsule near the composer that opens a card. Render it in a Shadow DOM, never cover the send button, and allow "Hide on this site".
4. **Analytics.** Spending, time of day, active hours, then the plan table with 90-day trend lines. Export as CSV and JSON.
5. **Providers.** Show only verified providers. Remove the "Read-only keys" section. Each row has one switch. Text under the title: "Sign in to your tools as usual. Fumes reads only your usage numbers, and they stay in this browser."
6. **Settings.** Alerts, account names, stored data viewer, export, capture, delete everything.
7. **States.** Out of date, signed out, can't be read, key rejected, rate limited, offline, no reading yet, nothing tracked yet. Each says what happened and offers one action.

The mockup lists Suno (7 days) above ChatGPT (1 hour). Use the order in section 6 instead.

**Writing:** plain sentence case. Say "27 min left at this pace", not "burn rate". Buttons name the action.

**Accessibility:** WCAG AA contrast, full keyboard use, visible focus, labels on icon buttons and gauges, and reduced motion respected.

## 10. Background work

- The service worker can stop at any time. Keep no important state in memory.
- Never refresh signed-in sites on a timer. Refresh opens the provider's site in a tab, and Fumes reads what that page loads. Official API providers may refresh every 30 minutes with `alarms`.
- Set one alarm at each known reset time for the "ready again" notice.
- Save a history point when a value changes, and at most once an hour otherwise. Delete points older than 90 days.
- Alerts fire at the first level (80% used), the last level (95%), when a tool is going too fast, and on reset. Send each at most once per window, and keep that record across restarts. Support mute until reset.

## 11. Phases

**Phase 0: Setup.** Scaffold the project, tokens, `pnpm check` and CI. Done when an empty popup loads in Chrome with an empty `host_permissions`.

**Phase 1: Engine.** Schema, pace, ordering, suggestions, value and alerts, with the tests from section 6. Cover null values, zero use, passed resets, clock changes and month lengths.

**Phase 2: Official API providers.** Key storage, the five official adapters, validation, retries and error states. This stays available beside the signed-in reader.

**Phase 3: Shared sign-in reader.** Permissions on click, unlisted page tap and bridge for granted sites only, capture mode, and no timed requests to provider sites.

**Phase 4: Signed-in providers, one at a time.** Claude, then Grok, then Cursor, then Gemini, then ElevenLabs.
**STOP** before each parser: give numbered steps to turn the provider on, open its usage page, and save a redacted capture. Write the parser only from that capture.
**STOP** after the parser: ask me to compare Fumes with the provider's own usage page. Mark it verified only after I confirm the numbers match. Then commit and start the next one.

**Phase 5: Popup, Providers and Settings.** Signed-in readings, reading age, out-of-date and reset states, and the empty states in the release override. Keep the approved design otherwise.

**Phase 6: History, alerts and Analytics.** Use generated history only in tests and the dev preview.

**Phase 7: In-page pill.** Confirm that chat, streaming, uploads and shortcuts still work on the site with it on and off.

**Phase 8: Remaining web apps.** Leave every other provider unverified, hidden, and out of production until asked.

**Phase 9: Hardening and launch.** Test an offline start, denied and revoked permissions, two accounts on one provider, an update that migrates old data, and 90 days of history. Then write `PRIVACY.md`, `STORE_LISTING.md` with a reason for each permission and a statement that the extension is independent, `README.md`, and a zipped production build.
**STOP:** I submit to the store myself. Before that, list the provider terms I should read about reading my own usage data.

## 12. Finished means

- `pnpm check` and the Playwright suite pass.
- The production build has empty `host_permissions` and contains no sample data and no unverified signed-in provider numbers.
- A search of the build finds no analytics, no remote code and no timed request to a signed-in provider site.
- With a unique marker phrase typed into a tracked chat site, that phrase appears nowhere in extension storage, logs, messages or exports.
- Every number on screen traces to a real reading with a source and a time.
- `PROGRESS.md` states honestly what is verified, unverified and untested.

Start now. Read `/design`, create `AGENTS.md` and `PROGRESS.md`, tell me in under 10 lines what you will do in Phase 0, then do it.
