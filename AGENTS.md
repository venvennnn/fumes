# Fumes

Rules that override everything else.

This release offers both signed-in website readings and official API keys.

## Never invent data

- Never show a made-up, default or placeholder number as a real reading. If a value is missing, show the matching empty or error state.
- A missing field is `null`, never `0`. Do not write `?? 0` in a parser.
- Sample data may exist only in `/tests/fixtures` and a dev-only preview page that is excluded from production builds. Label it "Sample data".
- Never guess an endpoint or a response shape. An adapter stays `unverified` until its parser passes a test against a real, redacted capture.
- Write a signed-in parser only from that capture. Do not guess endpoints, field names, limits or window lengths.
- Do not estimate remaining quota from message counts.

## Privacy

- No server, no account, no analytics, no telemetry, no remote fonts.
- Never read, store, log or forward prompts, replies, file names, conversation titles, cookies, tokens, passwords, session tokens or email addresses.
- Account IDs are stored only as a salted SHA-256 hash. The salt is random per install.
- An API key goes only to the provider it belongs to. It never appears in logs, exports, errors or content scripts.
- The page tap picks out numbers, reset times and plan name inside the page. Raw responses never leave the page.
- Capture mode redacts all text and IDs, shows the result, and saves only when the person presses Save.

## Store policy

- All logic ships in the package. No `eval`, no remote scripts, and no fetched rules that act as code.
- Ask for the narrowest permissions. `host_permissions` stays empty. Request a site only when the person clicks to turn that provider on or save its key.
- Register the page tap and bridge only for granted sites, as unlisted scripts.
- Do not use provider logos or imply that any provider endorses this.
- A signed-in provider never shows a number until it is verified. Keep every other provider unverified, hidden, and out of the production build and manifest until asked.

## Provider safety

- Never bypass a CAPTCHA, bot check, paywall or limit. Never create or rotate accounts.
- Never add automatic background requests that reuse a signed-in web session. Read what the page already loads.
- Never contact signed-in sites on a timer. Refresh opens the provider's site in a tab.
- Official API providers may refresh on a timer.
