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
- [ ] Properties folding with the Minimal theme and Minimal Theme Settings.

## 💡 Ideas

## 🔗 Links

- [Obsidian plugin guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines)
- [Obsidian developer policies](https://docs.obsidian.md/Developer+policies)
