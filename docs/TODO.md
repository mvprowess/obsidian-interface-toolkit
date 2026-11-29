# ✅ TODOs - `obsidian-interface-toolkit`

## ➕ Additions

## ✏️ Planned Changes

- [ ] Decide the license. `LICENSE` is still the sample template's 0BSD text with the template author's copyright, and `eslint-plugin-obsidianmd` warns about it.
- [ ] Enable GitHub private vulnerability reporting for the repository, which `docs/SECURITY.md` names as the reporting channel.

## 🔍 Unverified

Behavior that is implemented but has not been checked in a real Obsidian installation. The checks so far ran on Obsidian 1.15.1 for Linux, driven headless, with the default theme.

- [ ] Properties folding on Obsidian releases older than 1.15.1. The internals it relies on are checked by shape, so an older release should fail harmlessly, but no older release has been run.
- [ ] Properties folding on iOS and Android.
- [ ] Properties folding in popout windows.
- [ ] Notes arriving through Obsidian Sync while the app is open are treated as new notes by **Keep new notes expanded**; whether that is the better behavior for synced notes is open.
- [ ] Properties folding and banners with Minimal Theme Settings and Style Settings installed. Minimal 9.1.4 alone has been checked.
- [ ] Banners on iOS and Android, in popout windows, and on Obsidian releases older than 1.15.1.
- [ ] `minAppVersion` 1.4.10 is the newest `@since` among the APIs used (`AbstractInputSuggest`); `HTMLElement.setCssProps` carries no `@since` in the typings, so its availability on 1.4.10 is assumed, not confirmed.
- [ ] Banners for notes shown in hover previews, embeds and Canvas cards. Only Markdown tabs get banners; whether the others should is open.

## 💡 Ideas

- A per-note banner position override. It would need a second property; folder-level positioning may be enough in practice.
- Using the banner property as the cover image of Bases card views, so one property serves both. To be confirmed against Bases.
- An option for full-width banners that ignore the readable line width.
- Committing the headless acceptance harness (official Obsidian build driven over the Chrome DevTools Protocol) as a `scripts/` tool, so the in-app checks can be repeated by anyone. It downloads Obsidian and needs NSS libraries on Linux, so it would stay outside CI at first.

## 🔗 Links

- [Obsidian plugin guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines)
- [Obsidian developer policies](https://docs.obsidian.md/Developer+policies)
