# Contributing

DakkuPet retains the Pipnori app ID, profile, startup entry and GitHub repository for compatibility. Do not rename those keys or the .pip v1 format when updating public branding.

Use Node 22.22.3, npm ci, then npm start. Keep the exact lockfile and inspect license changes. No private art or credentials. Keep OS integration in src/platform.ts, IPC validation in src/main.ts and src/model.ts, and rendering in the sandbox. Never enable nodeIntegration in a window.

1. Run `npm run check`, `npm run lint`, `npm test`, `npm audit`, `npm run build` and `npm run smoke`. Smoke uses a temporary profile and actual GUI. Run `npm run smoke -- --screens` to refresh public screenshots using the public starter. Inspect them before committing. `npm run art` regenerates the original sprite sheets, app icons, demo GIF and .pip file.
2. On Windows use `npm run pack -- --win --x64 --publish never`. On Mac use `npm run pack -- --mac --arm64 --x64 --universal --publish never`. Test sign-in with both choices on a clean Windows account and check quitting, monitor changes, restore, resource usage and native launch. Inspect the entire public tree, metadata and archives; `node scripts/review.mjs --history` is an additional heuristic only. Never commit release/.
3. For a new release update package.json and lock, screenshots, notes and tests. Protect main, version tags and the public-release environment; configure required reviewers before the first tag. Only an approved maintainer may push a matching vX.Y.Z tag after public approval. The workflow builds with read-only permissions and only the release job gets contents:write. No tag should be published until signing limitations are accepted. Check downloads and hashes on both platforms. All public metadata is read from Releases, not a file mirror.

## Pack v1

A ZIP with manifest.json and images/<sha256>.<png|gif|webp>. Use type pack, version 1 and pets (see src/model.ts and scripts/art.mjs). APNG uses the PNG container. The mandatory idle clip suffices; action keys are allowlisted. Grid cells are read left to right then top to bottom. Repeat 0 uses the source repetition count; sheets loop. Limit: eight pets, 8 MiB per image, 4,194,304 pixels, 48 MiB uncompressed total and at most 129 entries. No executables, external links or filesystem extraction.

## Site

See [site/OPERATIONS.md](site/OPERATIONS.md). This is a separate service. Never add production credentials or home network details to a pull request.
