# Privacy

Raindrop in Google has no server of its own and collects no analytics.

## What is stored
- **Your Raindrop token** is stored only on this device, in local extension storage. It is never synced.
- **Your settings** are stored in Chrome's extension sync storage, so Chrome may sync them across your signed-in browsers.
- **Panel position, size and minimised state** are stored in local extension storage.
- **Cached search results, saved-link checks and collection names** are kept in session storage, which is cleared when the browser closes.

## What is sent, and where
Requests go only to `https://api.raindrop.io` and are authenticated with your token:
- your Google search query, to search your bookmarks
- the URLs of the Google results on the page, to check whether you've already saved them
- the link and title of a result you choose to save
- changes you make: tags, the important marker, or a move to Trash

Thumbnails load from the image addresses stored in your Raindrop bookmarks.

Nothing is sent to the extension's author or any other third party. Raindrop's handling of your data is covered by the [Raindrop.io privacy policy](https://help.raindrop.io/privacy).

## Permissions
- `storage`: saves your settings and cache.
- `scripting`: runs the panel on extra Google domains you add.
- Access to google.com and the other built-in Google domains, and to api.raindrop.io.
- Optional: access to each extra Google domain you add, only after you approve it.

## Removing your data
Remove the extension from `chrome://extensions` to delete all stored data. You can also revoke the token in [Raindrop Settings → Integrations](https://app.raindrop.io/settings/integrations).