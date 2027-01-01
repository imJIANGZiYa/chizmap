# ChiZMAP · 芝士地图

![ChiZMAP · illustrated cover](https://raw.githubusercontent.com/imJIANGZiYa/chizmap/main/docs/images/cover.jpg)

[简体中文](../README.md) | **English**

[Repository](https://github.com/imJIANGZiYa/chizmap) · [Download 1.0.1-0005 SPK](https://github.com/imJIANGZiYa/chizmap/releases/download/v1.0.1-0005/ChiZMAP-1.0.1-0005.spk) · [Source ZIP](https://github.com/imJIANGZiYa/chizmap/releases/download/v1.0.1-0005/ChiZMAP-1.0.1-0005-source.zip) · [SHA-256 checksums](https://github.com/imJIANGZiYa/chizmap/releases/download/v1.0.1-0005/SHA256SUMS.txt) · [Release notes](https://github.com/imJIANGZiYa/chizmap/releases/tag/v1.0.1-0005)

**1.0.1-0005 user guide (PDF)**　[English](https://github.com/imJIANGZiYa/chizmap/blob/main/docs/manuals/ChiZMAP-1.0.1-0005-en.pdf) · [简体中文](https://github.com/imJIANGZiYa/chizmap/blob/main/docs/manuals/ChiZMAP-1.0.1-0005-zh-CN.pdf)

[Changelog and migration](en/CHANGELOG.md) · [Shared devices and cleanup](en/PRIVACY.md)

[Developer notes · Why I built ChiZMAP](en/PROJECT_STORY.md)

**1.0.1-0005** · Synology Photos · DSM 7 · [GPL-3.0-only](en/LICENSE.md)

**imJIANGZiYa&城芝士** · [Project attribution](../NOTICE)

Find photos by location and follow a trip through time. ChiZMAP uses your existing Synology Photos session, requests media using the active account’s permissions and leaves originals unchanged.

**DSM 7.2 and 7.3 passed on-device testing**, covering 7.2.1, 7.2.2 and 7.3.2 Update 6. Full map loading was tested with a library of **466,503 media records** across personal and shared spaces. In mainland China, you can choose a WGS84-compatible basemap to avoid the location offset caused by a mismatch with photo GPS coordinates.

[iPhone tests](#iphone-tests-with-a-large-library) · [Android test](#android-handheld-test) · [DSM compatibility](#dsm-compatibility) · [Installation](#installation) · [Basemaps and keys](#basemaps-and-keys) · [Build and test](#build-and-test) · [Privacy](en/PRIVACY.md) · [Security](en/SECURITY_REVIEW.md) · [Third parties](en/THIRD_PARTY_NOTICES.md)

## Features

- Explore personal and shared spaces on a map, with GPS points, clusters, a timeline and photo details.
- Switch basemaps and adapt coordinate display.
- Run a full scan, migrate an older index or sync additions, deletions, edits and moves through Browse.Diff.
- Keep a local IndexedDB index and manually save or restore snapshots on the NAS.
- Use a desktop or mobile browser, or add a PWA shortcut to the home screen.

## Screenshots

**Filter by date.** Select a start and end date to show only photos taken during that period.

![Photo clusters with the date filter open](https://raw.githubusercontent.com/imJIANGZiYa/chizmap/main/docs/images/time-filter.jpg)

**Explore a place.** Select a cluster to see photos from that location grouped by date.

![Location gallery alongside the map](https://raw.githubusercontent.com/imJIANGZiYa/chizmap/main/docs/images/place-gallery.jpg)

| Mobile map with space selector | Basemap and key settings |
|:---:|:---:|
| ![Shared space on mobile](https://raw.githubusercontent.com/imJIANGZiYa/chizmap/main/docs/images/mobile-map.jpg) | ![Local cache and basemap options](https://raw.githubusercontent.com/imJIANGZiYa/chizmap/main/docs/images/mobile-settings.jpg) |

Screenshots from 1.0.0. Some thumbnails are obscured for privacy. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · © [Tianditu](https://www.tianditu.gov.cn/).

## iPhone tests with a large library

**The author successfully loaded the full map for each space on both an iPhone 16 Pro Max and a standard iPhone 13.** The test library contained 466,503 media records across personal (82,969) and shared (383,534) spaces. Spaces load separately. The map plots items with valid GPS coordinates without downloading all the originals.

**50,000 GPS records is a warning threshold, not a limit.** Above that count in the selected space, automatic loading pauses on mobile. Tap **仍然加载完整地图** (Load full map anyway) to continue. Results can vary with available memory and browser.

**The first full scan and index build** took **8 minutes** for the personal space (82,969 items) and **about 30 minutes** for the shared space (383,534 items) on a DS920+ with 4 GB of RAM running DSM 7.2.1. See page 23 of the guide for migration and update timings.

## Android handheld test

We tested an AYANEO Pocket AIR Mini (Helio G90T, 2 GB RAM, 4.2-inch 4:3 display) using Chrome on Android over LAN. With about 50,000 photos in the personal space, the map remained pannable at world view. The shared-space map loaded **135,496 geotagged photo records** and displayed its clusters and thumbnails. Zooming out to world view caused a crash. Some timeline controls were also clipped in landscape. [Full results and redacted photos](en/ANDROID_HANDHELD.md)

## DSM compatibility

| DSM version | Test device | ChiZMAP version | Test result |
| --- | --- | --- | --- |
| 7.2.1 | DS920+ (4 GB RAM) | 1.0.0 and 1.0.1 | Both versions passed on-device testing. |
| 7.2.2 | DS923+ (4 GB RAM) | 1.0.0 and 1.0.1 | Both versions passed on-device testing. |
| 7.3.2 Update 6 | DS923+ (4 GB RAM) | 1.0.0 and 1.0.1 (SPK build 0005) | Both versions passed on-device testing. All features passed in build 0005, with no observed differences in behavior from DSM 7.2. |

If you run another DSM 7.3 build or DSM 7.4, please share your NAS model, DSM version and results in [GitHub Issues](https://github.com/imJIANGZiYa/chizmap/issues). Reports of successful installs, sign-ins, scans, thumbnail loading and index updates are welcome.

Include your NAS model, full DSM build number, Synology Photos version, browser and the features you tried. If something fails, include steps to reproduce it and the error message. Redact NAS addresses, QuickConnect IDs, account details, tokens and private photos before sharing.

## Installation

The repository provides separate English and Chinese PDF guides for 1.0.1-0005. Pages 21–25 cover upgrades, permissions, performance observations, troubleshooting and removal.

DSM build `1.0.1-0005` keeps the package ID and map path from 1.0.0. The Chinese labels below match the app.

1. **Start Synology Photos.** Install it in Package Center and verify that you can browse the personal or shared space you need.
2. **Configure the Photos alias.** In DSM, open Control Panel → Login Portal → Applications → Synology Photos. Enable the custom alias, enter `photo` and save. The `/photo` path opens Photos. ChiZMAP uses a separate path.
3. **For QuickConnect access**, enable QuickConnect and allow Synology Photos in the advanced external access settings. LAN access works without QuickConnect.
4. **Install the package.** In Package Center, choose Manual Install and upload `ChiZMAP-1.0.1-0005.spk` from the release.
5. **Open ChiZMAP.** On the LAN, the 1.0.1 Open button in DSM Package Center opens the complete map URL on the current NAS. You can also use the full URL below for your connection mode. Sign in to Photos in the same browser first, then return to ChiZMAP and check the session.

**The full ChiZMAP URL path** is `/webman/3rdparty/PhotoMapBeta/index.html`. Here are example URLs for three connection modes.

- **LAN** — `http://192.0.2.10:5000/webman/3rdparty/PhotoMapBeta/index.html`
- **QC Direct** — `https://your-id.direct.quickconnect.cn/webman/3rdparty/PhotoMapBeta/index.html`
- **QC Relay** — `https://your-id.cn4.quickconnect.cn/webman/3rdparty/PhotoMapBeta/index.html`

Replace the example host with the actual NAS address or QuickConnect hostname. The relay node `cn4` is illustrative. Actual nodes vary by account, region and negotiation. For remote access, use a trusted HTTPS entry. Avoid opening extra public ports or enabling UPnP for ChiZMAP.

### Earlier releases and Page not found

If the DSM menu in 1.0.0 opens a Page not found screen, use the complete URL above for your connection mode, with your actual NAS address or QuickConnect hostname. See the screenshot on [page 8 of the English guide](manuals/ChiZMAP-1.0.1-0005-en.pdf#page=8).

## First scan

Test 1,000 items first. Check the account and space, select the full scan size and choose **重新扫描** (Rescan). For subsequent updates, use **更新索引** (update index). After upgrading or restoring an index without a cursor, the first update reconciles basic fields and establishes a cursor.

### DSM account switching and local index isolation

Versions 1.0.1-0002 and earlier share one local index within a browser profile and NAS address. In a test, the next DSM account could still see the previous account’s cached GPS clusters, filenames and capture times. Synology Photos still authorizes access to originals through the active session. Use separate browser profiles with these versions.

Build 1.0.1-0005 passed on-device testing and loads the local index only after verifying the current DSM account. Upgrading preserves legacy databases and requires no cleanup. Scan again on first use to create the account’s index. If desktop Edge still flickers after reloading, see [upgrade troubleshooting](en/PRIVACY.md#upgrades-and-desktop-edge-troubleshooting).

### Before switching devices or accounts

Separate browser profiles provide additional separation on shared devices. If photo access narrows for the same account, the existing index can still contain previously visible records. Rescan using the current permissions.

Confirm the NAS, account, space and visibility scope before starting a restore. If unsure, skip it. **Cancel at the cursor prompt still imports the index.** It discards only the saved position. Missing IDs in read-only preview may indicate changed permissions rather than deleted photos.

## Incremental updates

- Each space has its own cursor. Routine updates fetch changes only. With no changes, the map stays loaded. The first update of an older snapshot can take longer.
- If an event cannot be resolved, you can rebuild. The old index remains until the new operation succeeds.
- GPS-only edits and GPS removal are unreliable. A change event can arrive before Photos returns fresh details. A normal refresh preserves valid coordinates.

## Basemaps and keys

OpenFreeMap and the current ArcGIS World Imagery endpoint work without entering a key. Access limits and redistribution terms still apply.

### ArcGIS OSM vector and raster

Open **配置地图 Key** (configure map keys), enter your ArcGIS key and save to enable these layers.

### Tianditu vector and satellite

1. Register at [Tianditu](https://www.tianditu.gov.cn/), sign in and complete the required developer verification.
2. Create an application in the [developer console](https://console.tianditu.gov.cn/api/key).
3. Choose a suitable category, select the browser application type and restrict origins to your deployment domains where supported.
4. Review the agreement, submit and copy the application key (`tk`).
5. Save the key in **配置地图 Key** and select a Tianditu layer. No separate server key is needed.

Check the console for current verification, free quotas and limits. See the [illustrated application guide in Chinese](https://help.supermap.com/iDesktopx/zh/tutorial/DataProcessing/DataManagement/MapWorldKey.html).

### Troubleshooting

Keys stay in localStorage and are excluded from NAS snapshots. Different devices or LAN and QuickConnect origins may need separate setup. Keep keys private and restrict privileges. If a map fails, check expiration, permissions, quotas, origin restrictions and connectivity before changing anything. Keep the security policy enabled. See [service terms](en/THIRD_PARTY_NOTICES.md).

## Add to home screen

Use Add to Home Screen or Install App where supported. Re-add the shortcut to refresh a stale icon without clearing site data. iOS uses `apple-touch-icon`. Manifest-aware browsers use the 192 and 512 px icons in `ui/manifest.webmanifest`.

The PWA provides a shortcut and standalone window. Background sync and offline photos or maps are not guaranteed. Browsers can reclaim local storage. Your local index cannot replace a backup of the originals.

## Data and compatibility

- Older builds use `whatsomap-index`. Builds with account isolation use `whatsomap-index-account-…`, with a database per account at each NAS address and separate records for personal and shared spaces.
- Snapshots use a manifest and 64 shards under `/home/PhotoMap`. Branding and UI changes preserve this format and path.
- You control saves and restores. Snapshots never sync automatically.
- Use one writer per space at a time for scans, updates, restores and snapshot saves. Multiple devices can browse concurrently, but there is no cross-device write lock.
- Preserve IndexedDB and NAS snapshots during installation and upgrades. Avoid clearing site data.

## QuickConnect recovery

Repeated Direct probe failures show a warning. To reconnect, open **连接与恢复** (connection and recovery) and manually retry through the original QuickConnect entry. This may still negotiate Direct. Direct does not necessarily mean LAN.

Entries are stored separately per QuickConnect ID. A first Relay visit can record the entry automatically. If you arrive through Direct without a saved entry, enter the original QuickConnect URL manually.

## Known limitations

- **P2 resolved in testing: ArcGIS basemap authentication failure.** Replacing the API key restored basemaps and photo locations in a desktop browser and on iPhone. The reason the old key was rejected remains unconfirmed. [Redacted test report](en/ARCGIS-KEY-RECOVERY-QA.md)

- Version 1.0.0 has not undergone a comprehensive independent security audit. After a DSM or Photos upgrade, check visibility and test a small scan, thumbnails, dates and an update in a separate profile. Pause writes and keep snapshots if results look wrong.

- Open the folder or image in Photos first if a thumbnail is unavailable.
- Photos may return stale coordinates after GPS removal until its index refreshes.
- Pagination, cursor retention and DSM compatibility need verification on your NAS.
- Keep a manual full scan available as a consistency check.

## Build and test

Use Python 3.9+ for packaging and Node.js for tests. Run from the repository root.

```bash
python3 build-spk.py --check
python3 build-spk.py ./ChiZMAP-1.0.1-0005.spk
node tests/smoke.cjs
node tests/connection-mode.test.cjs
node tests/map-security.test.cjs
```

The builder checks identity, privileges, entry paths, icon sizes and archive contents. It refuses to overwrite an existing SPK. Inspect the archive and test installation on the target DSM.

## Privacy and security

ArcGIS and Tianditu keys are stored in browser localStorage and sent to the relevant provider. Redact NAS addresses, QuickConnect IDs, accounts, cookies, SID, SynoToken and map keys before sharing diagnostics. Snapshots and reports can contain photo IDs, filenames or locations. Read the [privacy guide](en/PRIVACY.md) and [security review](en/SECURITY_REVIEW.md).

## License and credits

Original code uses [GNU GPL version 3 only](../LICENSE) with a [section 7(b) attribution term](../NOTICE). When distributing modifications, preserve the author and original project attribution, mark and date changes, and provide recipients with corresponding source. See [redistribution guidance](en/LICENSE.md).

Thanks to MapLibre GL JS and the map data contributors. Preserve the [bundled licenses](../ui/LICENSE.txt) and follow the [map service terms](en/THIRD_PARTY_NOTICES.md).
