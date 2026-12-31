# Roadmap

Ideas and considerations for future versions. Nothing here is committed to; it's a list of things worth doing if they turn out to be useful.

## Robustness

### Shadow DOM for injected UI
Render the panel and the "Save to Raindrop" buttons inside a Shadow DOM, so Google's styles can't affect them, and vice versa. This is what [Chrome's extension guidance](https://github.com/GoogleChrome/modern-web-guidance/blob/main/skills/chrome-extensions/SKILL.md) recommends for UI injected into pages. It would have prevented the upside-down save button bug.

- **Scope:**
  - move the panel's markup into a shadow root
  - load `content.css` into it, either as an extension resource listed in `web_accessible_resources` or as an inline stylesheet
  - update the panel's selectors and event handlers to work inside the shadow root
- **Risk:** this touches all of the panel's rendering, so test it on live Google pages straight away.

## Features

### Other search engines
Show the panel on other search sites. The floating panel already works on any page; each site mainly needs:
- **Reading the query:** usually from the `q` parameter in the page address.
- **Result selectors:** for the "Save to Raindrop" buttons, which differ per site.

Candidates:
- Bing (makes the extension useful in Edge)
- DuckDuckGo
- Brave Search
- Ecosia
- Startpage
- Kagi

Suggested design:
- a small definition per site (address patterns, how to read the query, a result-link selector)
- an on/off switch for each site in Settings, using the same permission prompt as extra Google domains

### Firefox version
Firefox supports Manifest V3. Likely changes:
- add `browser_specific_settings.gecko.id` to the manifest
- use `background.scripts` instead of `background.service_worker`
- check that `chrome.storage.session` and `chrome.scripting.registerContentScripts` behave the same

### Smaller ideas
- Let users adjust the ranking (how much tag, title, domain and recency matches count) from Settings.
- Show more matches than the panel's limit with a "Show more" link inside the panel.

## Making the GitHub repository public

### Upload the social preview image
GitHub only lets you set a social preview image on public repositories, so this waits until the repository goes public. The image is ready at [`docs/images/social-preview.png`](docs/images/social-preview.png): 1280×640 pixels and under 1 MB.

To upload it: on GitHub, open **Settings → General → Social preview → Edit → Upload an image...**. See [GitHub's guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview).
## Publishing (only if listing on the Chrome Web Store)

### Narrower optional host permission
The extra-domains feature declares `"optional_host_permissions": ["https://*/*"]` but only requests access to the specific Google domains a user adds. Broad permission declarations attract extra review scrutiny. To narrow it, list the Google country domains explicitly (both `www.` and bare forms), and keep the Settings validation in sync.

### CHROMEWEBSTORE.md
Add a `CHROMEWEBSTORE.md` holding:
- the listing text
- a plain-English justification for each permission (`storage`, `scripting`, the Google and Raindrop hosts, the optional hosts)
- privacy disclosures (can reuse [PRIVACY.md](PRIVACY.md))
- screenshots and version history

The template is in [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance/tree/main/skills/chrome-extensions).

### Store assets
- 1280×800 screenshots
- a 440×280 promotional tile
- a short listing description

## Testing
- Test the extension against live Google pages with [Chrome DevTools for agents](https://developer.chrome.com/docs/extensions/ai/build-with-ai), if a coding agent that supports it becomes available.
- Add a small test page with sample results (like the one used to verify dragging) to check panel behaviour without a Raindrop account.