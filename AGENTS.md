# Fumes

Rules that override everything else.

## Never invent data

- Never show a made-up, default or placeholder number as a real reading. If a value is missing, show the matching empty or error state.
- A missing field is `null`, never `0`. Do not write `?? 0` in a parser.
- Sample data may exist only in `/tests/fixtures` and a dev-only preview page that is excluded from production builds. Label it "Sample data".
- Never guess an endpoint or a response shape. An adapter stays `unverified` until its parser passes a test against a real, redacted capture.

## Privacy

- No server, no account, no analytics, no telemetry, no remote fonts.
- Never read, store, log or forward prompts, replies, file names, conversation titles, cookies, tokens or email addresses.
- Account IDs are stored only as a salted SHA-256 hash. The salt is random per install.
- An API key goes only to the provider it belongs to. It never appears in logs, exports, errors or content scripts.

## Store policy

- All logic ships in the package. No `eval`, no remote scripts, and no fetched rules that act as code.
- Ask for the narrowest permissions. Do not list a site for a provider that has not been verified.
- Do not use provider logos or imply that any provider endorses this.

## Provider safety

- Never bypass a CAPTCHA, bot check, paywall or limit. Never create or rotate accounts.
- Never add automatic background requests that reuse a signed-in web session. Read what the page already loads, or make one request when the user clicks Refresh.
