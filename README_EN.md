# DakkuPet

[Download](https://etc.mo-zang.kr/#download) · [Releases](https://github.com/Mo-zang/Pipnori/releases)

Pipnori is now DakkuPet. Pip is still your starter friend. Back up from Settings, disable launch at login in the old version if enabled, and quit fully from the tray or menu bar. Open DakkuPet with the same OS account, check your desk and re-enable startup if desired. Keep the Pipnori data folder in place. Your notes, tasks, pets and .pip packs need no conversion.

[한국어](README.md) · [Guide](site/public/manual.html) · [Developer notes](CONTRIBUTING.md)

A local desktop companion for Windows 10/11 x64 and macOS (Apple Silicon, Intel and Universal). Open notes, tasks or focus sessions directly from a friend. Supports transparent PNG, APNG, GIF, WebP and sprite sheets. Import only art you have permission to use.

![Pip](site/public/motion.gif)
![Desktop](site/public/screen.png)

Use Releases when available. Check SHA256SUMS.txt and the release notes. These builds do not carry Windows publisher signatures or Mac notarization. Do not turn off OS protections. Choose a portable EXE or ZIP on Windows; DMG or ZIP on Mac. No account or telemetry. GitHub version checks are opt-in; no executable is silently fetched or replaced.

## Installation warnings

Use only official GitHub Releases. Check the filename and SHA-256 first; a match does not prove safety. Windows: only for an unknown-app reputation warning from SmartScreen, if you trust the source, select More info and check the file before choosing Run anyway if offered. Mac: move the app to Applications and try opening once. Only for an unidentified-developer warning, use System Settings → Privacy & Security → Open Anyway for this app and authenticate. Stop on malware, damage, checksum mismatch, enforced policy or no allow option. Check the download, ask your administrator or wait for a signed release. Never turn protections off.

[Apple](https://support.apple.com/ko-kr/102445) · [Microsoft](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation)

## Import via URL

Select URL in the editor, paste a public HTTPS image link, then Fetch. Preview and add a new friend or replace the selected motion and Apply. This sends your IP and the requested path to that image host once. Only the file is stored; the original URL is not retained. Use a local file for redirects or login-only links.

Requires Node 22.22.3 for development: `npm ci` then `npm start`. App and packs are local; backups are unencrypted. Independent Electron windows trade memory for native positioning. Fullscreen detection and edge interactions are scoped to our windows, not other apps. [MIT code](LICENSE), [CC0 artwork](ART-LICENSE.md), [notices](THIRD_PARTY_NOTICES.md).
