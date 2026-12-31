# Changelog

## 1.2.1
### Changed
- Your Raindrop token is now stored only on this device instead of being synced. Existing tokens move over automatically.
- Requires Chrome 105 or later.
### Fixed
- Open Google tabs no longer log errors after the extension is reloaded or updated.

## 1.2.0
### Added
- Add extra Google country domains from Settings, with a permission prompt and no file editing.

## 1.1.0
### Added
- Expanded settings page:
  - search mode, cache duration
  - default save collection, save-button toggle
  - start minimised, auto-hide, thumbnails, theme
  - default size, and resetting the panel's position and size
- Test connection button in settings.
- Resizable panel, a hide button, and a keyboard shortcut (`Alt+Shift+R`).
- More Google domains (.ie, .ca, .com.au, .de, .fr, .es, .it, .nl).

### Fixed
- The panel no longer grows by itself; long titles now wrap.

## 1.0.0
- Panel of matching Raindrop bookmarks on Google search results.
- Smart search: filler words removed, all-word then any-word matching, and local ranking combined with Raindrop's relevance.
- Search operators: quoted phrases and exclusions.
- Thumbnails, collection names, important marker, highlights and notes, and collection filters.
- Save to Raindrop from Google results; edit tags, the important marker, or move to Trash from the panel.
- Floating, draggable, minimisable panel that hides while Google popups are open.
- Result caching.