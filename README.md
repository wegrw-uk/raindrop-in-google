# Raindrop in Google

A Chrome extension that shows matching bookmarks from your [Raindrop.io](https://raindrop.io) library in a floating panel on Google search results, so you can see what you've already saved and act on it without leaving the page.

> Not affiliated with or endorsed by Raindrop.io.

![The Raindrop panel on a Google search for "cli tools", with collection filters, thumbnails and bookmark actions](docs/images/panel.png)

## Features

- **Your bookmarks next to Google results.** A floating panel shows the Raindrop bookmarks that best match your search.
- **Smart search.** Filler words are dropped, every word is tried first, then any-word matches fill the gaps. Results are re-ranked by tag, title, domain and note/highlight matches, combined with Raindrop's own relevance (which, on Pro, includes full-text and meaning-based search).
- **Search operators.** Quoted phrases (`"css grid"`) and exclusions (`-superman`) are passed through to Raindrop.
- **Rich results.** Thumbnails, collection names, an important marker (★), and matching highlights or notes.
- **Collection filters.** Narrow the panel to one collection with a click.
- **Act from Google.**
  - Add or remove the important marker, edit tags, or move a bookmark to Trash.
  - Open any bookmark's edit view in Raindrop.
  - Use "Save to Raindrop" buttons on Google's results; links you've already saved show "Saved".
- **Floating panel you control.**
  - Drag it, resize it from the corner, minimise or hide it.
  - Position and size are remembered.
  - It hides automatically while Google popups (like "About this result") are open.
- **Keyboard shortcut.** `Alt+Shift+R` shows or hides the panel; you can change it in Chrome.
- **Settings.**
  - Search mode, result count and cache duration.
  - Which collection new bookmarks are saved to, and whether save buttons appear.
  - Theme, thumbnails, start-minimised, and default panel size.

## Installation

The extension isn't on the Chrome Web Store, so install it unpacked:

1. Download or clone this repository.
   ```
   git clone https://github.com/wegrw-uk/raindrop-in-google.git
   ```
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the repository folder.
4. Optional: pin the extension from Chrome's puzzle-piece menu.

It should also work in other Chromium-based browsers; see [Browser compatibility](#browser-compatibility).

## Setup

1. Go to [Raindrop Settings → Integrations](https://app.raindrop.io/settings/integrations).
2. Under **For Developers**, click **Create new app** and give it any name.
3. Open the app and click **Create test token**. Copy the token.
4. Click the extension's icon to open its settings, paste the token, and click **Test connection**.
5. Click **Save**, then search on Google.

A test token gives full access to your own account only. Keep it private and don't commit it anywhere.

## Usage

| Action | How |
| --- | --- |
| Move the panel | Drag its header |
| Reset position | Double-click the header, or use **Reset panel position & size** in settings |
| Resize | Drag the bottom-right corner |
| Minimise / expand | The `–` / `+` button |
| Hide / show | The `×` button, or `Alt+Shift+R` |
| Filter by collection | Click a collection button at the top of the panel |
| Edit tags | **Tags**, type comma-separated tags, then **Save** |
| Remove a bookmark | **Trash** (it moves to Raindrop's Trash and can be restored) |
| Save a Google result | **+ Save to Raindrop** under the result |

## Settings

<p align="center"><img src="docs/images/settings.png" alt="The settings page" width="520"></p>

| Setting | Default | Notes |
| --- | --- | --- |
| Results to show | 5 | Per collection filter |
| Search mode | Smart | Smart, Strict (all words only), or Title & description only |
| Cache results | 5 min | `0` disables caching |
| Save buttons on Google results | On | |
| Save new bookmarks to | Unsorted | Any of your collections |
| Start minimised | Off | |
| Hide while Google popups are open | On | |
| Show thumbnails | On | |
| Theme | Match system | Light or Dark |
| Default width / max height | 360 px / 70% | |
| Extra Google domains | None | Add any Google country domain |

## Supported Google domains

Built in: google.com, .co.uk, .ie, .ca, .com.au, .de, .fr, .es, .it and .nl.

To add another (for example `google.co.jp`), open the extension's settings, go to **Google domains**, type the domain and click **Add**. Chrome asks you to allow access to that site, and the extension works there as soon as you refresh Google. Click **Remove** to take a domain off the list and withdraw the permission.

## Browser compatibility

The extension uses Manifest V3 and only standard extension features, so it should run in any up-to-date Chromium-based browser. Install it the same way in each: turn on Developer mode on the extensions page, then click **Load unpacked**. Only Chrome has been tested; the notes below are expected behaviour.

| Browser | Status | Notes |
| --- | --- | --- |
| Google Chrome | Primary target | Built and tested here |
| Microsoft Edge | Should work | Use `edge://extensions` (Developer mode switch is in the left sidebar). It only runs on Google, not Bing. |
| Brave | Should work | Brave Shields may block some thumbnail images |
| Vivaldi | Should work | |
| Arc | Should work | Uses the standard Chrome extensions page |
| Opera | Extra step | On the extension's details page, turn on **Allow access to search page results**. The settings link to the shortcut page may not open; set the shortcut from Opera's extensions page instead. |
| Firefox, Safari | Not supported | Different extension systems; see below |

Settings sync with your browser's own sync. Your token stays on the device where you entered it, so add it on each device.

### Porting and forking

The code is small, dependency-free and has no build step, so it's a good starting point for your own version:

- **Firefox:** Firefox supports Manifest V3. A port mainly needs:
  - a `browser_specific_settings.gecko.id` in `manifest.json`
  - `background.scripts` in place of `background.service_worker`
  - checks that `chrome.storage.session` and `chrome.scripting.registerContentScripts` behave as expected
- **Safari:** Safari needs Apple's Safari Web Extension converter (`xcrun safari-web-extension-converter`) and Xcode.
- **Other search engines:** adapt the content-script `matches` in `manifest.json` and the result selectors in `content.js` (`#search a:has(h3)`).
- **Other bookmark services:** all API calls are in `background.js` (`rdSearch`, `api`, `checkSaved`, `getCollections`). Swap these, and keep the same message shapes so the panel keeps working.

## How it works

```
manifest.json   Extension config (Manifest V3)
background.js   Service worker: Raindrop API calls, ranking, caching, save/update/trash
content.js      Runs on Google: renders the panel and save buttons
content.css     Panel styling (light/dark)
options.html/js Settings page
```

- The content script sends your search to the background service worker. The service worker queries the [Raindrop REST API](https://developer.raindrop.io), ranks the results, and sends them back.
- Results and "already saved" checks are cached in session storage, for 5 minutes by default.
- Collection names are cached for an hour.
- Any change you make (save, edit, trash) clears the cache.

### Rate limits

Raindrop allows about 120 API requests per minute. A typical search uses 1 to 6 requests, plus about one request per Google result when some links are already saved. Caching keeps normal use well under the limit.

## Privacy

Everything runs in your browser. Your token and settings are stored in Chrome's extension storage. Data is sent only to `api.raindrop.io`. See [PRIVACY.md](PRIVACY.md).

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Add your Raindrop token" | Add a token in settings and save |
| `Raindrop error: HTTP 401` | Token is wrong or revoked; create a new one |
| `HTTP 429` | Rate limit reached; wait a minute or increase the cache duration |
| No panel appears | Nothing matched, or the panel is hidden (press `Alt+Shift+R`) |
| Panel is off-screen or oversized | **Reset panel position & size** in settings |
| Shortcut does nothing | Another extension may use it; change it at `chrome://extensions/shortcuts` |
| Save buttons missing or misplaced | Google may have changed its page layout; please open an issue |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Ideas and planned improvements are in [ROADMAP.md](ROADMAP.md).

## License

[MIT](LICENSE)

## Development

Parts of the code were written and validated with the assistance of generative AI tools, and reviewed by us before release.
