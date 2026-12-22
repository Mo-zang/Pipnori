# Isolated download service

Preview: npm run site from the repo root. With PIP_RELEASES disabled no upstream request is sent. In production the container fetches only the fixed public project release list, accepts matching HTTPS assets with GitHub SHA-256 digests, caches for 10 minutes and serves the last validated response on errors. No GitHub token is required.

After approval only:

1. Confirm DNS ownership, current reverse proxy, free loopback binding, existing TLS setup, backups of proxy configuration and a working rollback. Snapshot any existing virtual host and previous image digest. Do not edit the main service.
2. Validate compose.yml with docker compose config in site/. Build only this service. Bind the host port exclusively to loopback. Check /, /manual.html and /api/releases locally.
3. Add an independent etc.mo-zang.kr virtual host through the existing HTTPS proxy, with a certificate covering this name. Proxy only to the download container. Test configuration before graceful reload. Never expose the container port externally. Verify HTTPS, security headers, mobile assets, main site's health and Release links.
4. Roll back by restoring the prior virtual host and DNS values, validating and reloading, then reverting the container image or stopping this project alone. Keep the cache volume and backup. No main-site migration or database changes.
