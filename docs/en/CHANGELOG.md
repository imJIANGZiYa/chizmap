[Home](../README.en.md) · [简体中文](../../CHANGELOG.md) | **English**

# Changelog

## 1.0.1-0005 — P1 account isolation

- P2 ArcGIS basemap authentication recovered after replacing the API key. Desktop browser and iPhone retests passed. [Redacted test report](ARCGIS-KEY-RECOVERY-QA.md)

- Build `1.0.1-0005` passed an on-device test switching between two DSM accounts in the same browser at the same NAS address. ChiZMAP verifies the account before loading its index and preserves legacy databases on upgrade.
- In one desktop Edge test, flickering on reload stopped after the legacy database was removed. The iOS test showed no flicker. The cause remains unconfirmed, and cleanup is optional. [Troubleshooting steps](PRIVACY.md#upgrades-and-desktop-edge-troubleshooting)

## 1.0.1

- Open in DSM Package Center uses the complete site-root path `/webman/3rdparty/PhotoMapBeta/index.html` on the current LAN NAS origin.
- Restored the collapsible map attribution control and styles from the local 1.0.0-0001 package. ArcGIS layers display Powered by Esri in their credits.
- The package ID, app ID and index format carry over from 1.0.0. DSM build is `1.0.1-0002`.
- Local index isolation when switching DSM accounts is a near-term P1. The on-device result and workaround are documented. [Privacy and data](PRIVACY.md)
- P2 open issue: ArcGIS OSM vector and raster layers can fail to load on iPhone.

## Documentation revision for 1.0.0

- Pages 21–25 cover upgrades, permissions, one home library, troubleshooting and removal. Page 8 lists the full entry path, three connection examples and the Page not found exception. Page 10 explains what Cancel means at the cursor prompt.
- This update affects repository documentation only. The original package and tag retain their own copies. Read the [English guide](https://github.com/imJIANGZiYa/chizmap/blob/2177e801/docs/manuals/ChiZMAP-1.0.0-en.pdf) or [Chinese guide](https://github.com/imJIANGZiYa/chizmap/blob/2177e801/docs/manuals/ChiZMAP-1.0.0-zh-CN.pdf).

## 1.0.0 release

[Release and checksums](https://github.com/imJIANGZiYa/chizmap/releases/tag/v1.0.0) · DSM build `1.0.0-0001`

Based on 0.4.0-0021. The display name drops Beta and the DSM, PWA and browser icons have changed. Package ID `PhotoMapBeta`, app ID `com.photomap.Beta` and the entry path stay the same for compatibility.

### Reusing an existing index

1. Check the NAS, account, space and visibility scope. Reuse only a matching index. Stop other writers and save a trusted snapshot if needed.
2. Open the original address in the same browser profile and run Update index for each space. A compatible index usually needs no reset. The first update may check basic fields in pages.
3. If the index is missing, check the origin first. Restore a trusted snapshot or rescan. If the account or permissions changed, use a separate profile and rebuild within the new scope.

### Selected late 0.4.x changes

| Build | User impact |
| --- | --- |
| 0.4.0-0019 | Migrate old indexes to per-space incremental sync. Snapshots can include a cursor. Unclear change ranges can trigger a rebuild prompt. |
| 0.4.0-0020 | Recognize more QuickConnect relay nodes, store entries by ID and validate manual reconnect URLs. |
| 0.4.0-0021 | Fix horizontal overflow from long URLs in mobile settings. |

### Remaining checks

Photos may return stale GPS. If DSM shows Page not found, use the full URL for your connection mode on page 8. Recheck login, pagination, thumbnails and updates after DSM or Photos upgrades. Development observations cannot replace installation tests on each target version.
