# Contributing

Issues and pull requests are welcome.

## Development
1. Clone the repo and load it unpacked from `chrome://extensions` (Developer mode).
2. After editing files, click the reload icon on the extension's card, then refresh Google.
3. Debug the content script in the Google tab's DevTools. Debug the service worker from the **Inspect views: service worker** link on the extension's card.

There's no build step: the extension is plain JavaScript and CSS, with no dependencies.

## Guidelines
- Keep it dependency-free and Manifest V3 compatible.
- Never commit tokens or personal data.
- Google's markup changes often. Prefer stable selectors (`#search`, `h3`, ARIA roles) and degrade gracefully when they don't match.
- Respect Raindrop's rate limits: cache where you can, and avoid extra requests per page.
- Update `CHANGELOG.md` and bump `version` in `manifest.json` for user-facing changes.

## Reporting bugs
Please include:
- the browser and version
- the Google domain you were searching on
- what you expected and what happened
- any console errors

Redact your token and any private bookmark details.