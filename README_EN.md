# Pipnori

[한국어](README.md) · [Guide](site/public/manual.html) · [Developer notes](CONTRIBUTING.md)

A local desktop companion for Windows 10/11 x64 and macOS (Apple Silicon, Intel and Universal). Open notes, tasks or focus sessions directly from a friend. Supports transparent PNG, APNG, GIF, WebP and sprite sheets. Import only art you have permission to use.

![Pip](site/public/motion.gif)
![Desktop](site/public/screen.png)

Use Releases when available. Check SHA256SUMS.txt and the release notes. These builds do not carry Windows publisher signatures or Mac notarization. Do not turn off OS protections. Choose a portable EXE or ZIP on Windows; DMG or ZIP on Mac. No account or telemetry. GitHub version checks are opt-in; no executable is silently fetched or replaced.

Requires Node 22.22.3 for development: `npm ci` then `npm start`. App and packs are local; backups are unencrypted. Independent Electron windows trade memory for native positioning. Fullscreen detection and edge interactions are scoped to our windows, not other apps. [MIT code](LICENSE), [CC0 artwork](ART-LICENSE.md), [notices](THIRD_PARTY_NOTICES.md).
