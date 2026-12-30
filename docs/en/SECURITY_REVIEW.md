[Home](../README.en.md) · [简体中文](../zh-CN/SECURITY_REVIEW.md) | **English**

# Security review notes

The original review covered authenticated DSM sessions in 0.4.0-0011. These notes preserve its scope for maintainers. They do not certify release 1.0.0.

## Controls

- **Map attribution** — The default MapLibre HTML control is disabled. Remote labels use text nodes and links use fixed destinations. Remote styles have limited source types. The `photos-local` source is reserved for local photos.
- **Network access** — Map requests use approved HTTPS hosts and omit cross-origin credentials. The content security policy limits connections, images and fonts while allowing same-origin Photos, workers and media. Check both host lists when adding a service.
- **QuickConnect** — Entry checks cover HTTPS, path and current ID before saving, reading or opening. Entries with credentials, queries, fragments or non-default ports are rejected. On a LAN, the app cannot independently verify a manually entered ID. Check the destination. The provider controls subsequent portal redirects.

## Verification and limits

Run `node tests/map-security.test.cjs` and `node tests/connection-mode.test.cjs`. On mobile and desktop, switch through the basemaps and check attribution, thumbnails, downloads and manual recovery. Investigate specific missing dependencies before expanding the host list.

The original review did not include NAS access, live attack testing, browser acceptance, upstream MapLibre integrity checks or a CVE review. Redirects, same-origin resources and map parsers need separate assessment. Read the [privacy notes](PRIVACY.md) before reporting issues to avoid exposing session data.
