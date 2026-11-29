# ✅ TODOs - `obsidian-interface-toolkit`

## ➕ Additions

## ✏️ Planned Changes

## 🔍 Unverified

- [ ] The folder context menu on mobile, where the file explorer opens menus as sheets. The headless checks open it on desktop only.

- [ ] The `e2e` job of the Testing workflow has not run on GitHub yet; it has only been run locally.
- [ ] Restoring notes on startup under phone emulation: the harness skips it, see `docs/CONTRIBUTING.md`.

Behavior that is implemented but has not been checked in a real Obsidian installation. The checks so far ran on Obsidian 1.15.1 for Linux, driven headless, with the default theme and Minimal 9.1.4.

- [ ] Properties folding on Obsidian releases older than 1.15.1. The internals it relies on are checked by shape, so an older release should fail harmlessly, but no older release has been run.
- [ ] Properties folding and banners on real iOS and Android devices. Both pass under Obsidian's phone emulation (`app.emulateMobile`) on desktop, which exercises the mobile layout but not the mobile WebKit and Android WebView engines.
- [ ] Properties folding in popout windows.
- [ ] Notes arriving through Obsidian Sync while the app is open are treated as new notes by **Keep new notes expanded**; whether that is the better behavior for synced notes is open.
- [ ] Properties folding and banners with Minimal Theme Settings and Style Settings installed. Minimal 9.1.4 alone has been checked.
- [ ] Banners in popout windows and on Obsidian releases older than 1.15.1.
- [ ] `minAppVersion` 1.4.10 is the newest `@since` among the APIs used (`AbstractInputSuggest`); `HTMLElement.setCssProps` carries no `@since` in the typings, so its availability on 1.4.10 is assumed, not confirmed.
- [ ] Banners for notes shown in hover previews, embeds and Canvas cards. Only Markdown tabs get banners; whether the others should is open.

## 💡 Ideas

- A per-note banner position override. It would need a second property; folder-level positioning may be enough in practice.
- Using the banner property as the cover image of Bases card views, so one property serves both. To be confirmed against Bases.

## 🔗 Links

- [Obsidian plugin guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines)
- [Obsidian developer policies](https://docs.obsidian.md/Developer+policies)
