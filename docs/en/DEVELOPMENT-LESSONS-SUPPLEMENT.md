# ChiZMAP development lessons supplement

[简体中文](../zh-CN/DEVELOPMENT-LESSONS-SUPPLEMENT.md) | **English**

> A companion to the original development notes that can also be read on its own.

This supplement records historical experiments, trade-offs and conditions for retesting. Early findings come from historical reports. Current status was checked against the repository, published device tests and changelog. This review involved no new tests on real devices. The relevant findings from internal reports are summarized below.

## 1. Photos API exploration (supplement to the Photos API section)

| Attempt or issue | Findings and decisions | What to retest |
|---|---|---|
| An available API call still failed | Early calls returned 119 and 120. Investigation covered the session, API version, sort order, offset and Diff parameters. `RecentlyAdded.count` returned a count and `list` needed an offset. Missing Diff parameters once returned 120. The code alone cannot identify the cause. | Record redacted requests and responses by method, version and entry point. |
| API responsibilities | Browse.Item v7 served full reads, Thumbnail v2 served thumbnails, and Geocoding v1 and Index v1 were explored for related features. RecentlyAdded v6 served early additions-only sync. Browse.Diff v7 served change sync. The presence of an API does not establish which methods were tested. | Verify each method after a Photos upgrade. |

## 2. Indexing and Diff (supplement to section 3)

| Attempt or issue | Findings and decisions | What to retest |
|---|---|---|
| Page limit and event count differed | In the second shared-space test, `limit=2` and `limit=100` both returned four modify events, one delete event and `has_next=false`. The sample did not exercise pagination. | Obtain a real `has_next=true` response. Check continuity, repeats and omissions across pages. |
| Paired cursor | `get_version` returns `diff_version` and `version_time`. Use the matching pair for `list`. The difference between version numbers is not an event count. | Test expiry, long offline periods and server upgrades. |
| Space isolation and repeated events | Shared-space operations produced no shared IDs in personal space, but the personal cursor still advanced and repeated a prior GPS change. Each space has its own cursor and records keyed by space and ID. Reapplying an upsert should be idempotent. | Check both spaces, repeated events and IDs shared across spaces. |
| Missing item details | A missing `Item.get` result after a modify event can reflect permissions, indexing lag or request failure. Require explicit deletion evidence. Verify unclear changes or preserve the previous baseline. | Simulate failed and partial detail reads. Check for false deletes and premature cursor commits. |
| Replay and real recovery | Reusing the same old cursor once returned consistent results. Real outages, long offline periods and concurrent edits were outside that test. | Test disconnection, reloads, expiry and continuous writes separately. |
| Confounding factors in GPS removal | After removing EXIF GPS, Diff reported a modify event but 12 polls still returned old coordinates. Writing new GPS initially had no effect while the modification time remained in the same second. Updating the timestamp without changing the file content was followed by a fresh Photos result. Separate DJI XMP GPS remained and differed from the stale API coordinates. Total GPS removal and timestamp causality remain unproven. | Use copies. Check all location metadata, file hashes and timestamps, then record Diff and item details. |
| Commit order | Persist data changes before advancing the corresponding cursor. A cursor or completion flag alone cannot prove a write succeeded. | Check interrupted writes, retries and preservation of the old index. |

### From read-only reconciliation in 0018 to migration in 0019

| Attempt or issue | Findings and decisions | What to retest |
|---|---|---|
| Treating Recently Added as complete sync | An older personal index kept reporting 893 reads and zero changes while deleted photos remained. The personal index was incomplete and the shared index was complete, but neither had a cursor. Both used RecentlyAdded. Record count and former scan offset were stored separately, so a restored index of over 80,000 items could retain offset 500. | Check index state, cursor and the actual sync path separately. |
| Using a lightweight list as an inventory | Initial tests used overlapping reads of 30 items, followed by 500-item pages in two scoped directories, deep offsets, short tails and empty pages. Only one collapsed pair in personal space was confirmed to enumerate both items individually. Shared space had no similar items in the test. Build 0018 reported differences without writing and rejected unstable cursors or abnormal pagination. | Revalidate after account, visibility or Photos version changes. An empty page marks the end of that query. |
| Finding a cheap change marker | GPS edits could leave capture time, `indexed_time` and file size unchanged. An enriched list and item details agreed on 20 samples per space. Build 0019 used basic fields for migration, fetched sparse changes by ID and refreshed dense ranges. | Verify GPS and EXIF freshness separately when required. |
| Reconciling before every rebuild | Build 0019 uses Diff to identify routine changes and offers a confirmed full rebuild when events cannot be located. The first migration still performs a lightweight enumeration, checks details for missing items in batches and compares cursors before and after. | Identify the scope of new event shapes before choosing a refresh or rebuild. |
| Multi-page and move events | Build 0018 rejected non-empty move events and `has_next=true` in controlled responses. A temporary IndexedDB test in Edge covered single-page abort, reopening and retry. Build 0019 added support for advancing pages and identifiable moves and passed transaction-model tests. | Distinguish browser transactions, simulated events and real NAS pagination. Real multi-page validation and a separate mobile restore test remain gaps in the 0019 evidence. |

In the 0019 migration, the personal index went from 82,981 to 82,969 records after 13 confirmed deletions and one addition in about 30 seconds. Shared space remained at 383,534 records after 412 seconds and 772 requests. Its next update used one request and displayed 0 seconds at whole-second precision. These are separate measurements for migration and an update with no changes.

## 3. Snapshots and persistence (supplement to section 3)

| Attempt or issue | Findings and decisions | What to retest |
|---|---|---|
| Older snapshots could overwrite newer local work | The 0.3.17 device report treated this as P0. Build 0.3.18 added consistency and overwrite checks. The recorded restore and cancellation tests passed. Cancellation preserved counts, GPS counts, update time and map state. | Test age, completeness, trusted cursors and interruption together. |
| Restore feedback was unclear | LAN and QuickConnect once needed a manual sign-in check after refresh. A disabled button gave little progress feedback, and cancellation sometimes appeared as failure. | Distinguish authorization, progress, cancellation and errors. |
| Repeated saves and retention | One save with no changes reused all 64 chunks and added a manifest. Old chunks were retained. Check manifest references before removing chunks. | Test long-term storage, changed chunk volume, disk pressure and concurrent references. |
| SHA-256 availability | The 1.0.1 source uses Web Crypto where available and retains a fallback where the interface is absent. The check verifies chunk integrity. | Compare results across HTTP and HTTPS and check rejection of a corrupted chunk. |

- **A complete snapshot can shrink.** Early protection rejected legitimate deletions when counts dropped. With a complete index and a trusted cursor, 0019 can save a smaller snapshot after confirmation. The personal-space test uploaded 16 changed chunks, reused 48 and retained the old snapshot.
- **Cross-device cursor reuse.** Build 0019 exports records and metadata in one read-only transaction. A manifest can carry a cursor and coverage. Only start a restore after confirming the same NAS, account and visibility. When the source matches but the cursor cannot be reused, restore the index and establish a new baseline. Cancel at the cursor prompt skips the cursor and still imports the index. Saving was tested in personal space. Continuing sync after restore on a phone remained unverified.

## 4. Maps, mobile and media (supplement to sections 4 and 5)

| Attempt or issue | Findings and decisions | What to retest |
|---|---|---|
| Mobile loading prompt | In 1.0.1, mobile devices pause automatic loading above 50,000 GPS records per space. The full-map button continues loading. | Measure peak memory, cluster rendering and world-view performance on each device. |
| Layout and initialization | Early acceptance covered one-time map initialization. Zoom bounds in iPhone PWA, timeline height and large-screen layout saw fixes or adjustments. | Test rotation, zoom, refresh and repeated space switching on devices. |
| Space entry points | Early mobile builds defaulted to shared space and lacked a personal-space control. Later builds added the switch. | Check reachability and cache separation on switch. |
| Mixed map keys | A key for another service was once entered as an ArcGIS key, obscuring diagnosis. | Check provider, key, layer ID and actual resource response separately. |
| Live Photo filenames | Saving on an iPhone sometimes changed names and could disrupt HEIC/MOV pairing. Matching names alone do not guarantee automatic pairing. | Check pair metadata, filename, import path and OS without changing original media. |

- **ArcGIS authentication by resource.** Build 0015 tried a common authentication header. Build 0016 kept authentication for styles, adjusted resource token propagation and stopped forcing headers on fonts and sprites to avoid CORS preflight restrictions. Build 0017 used the raster service’s supported tile token parameter. Verify styles, tiles, fonts and sprites independently.
- **Clearing keys and restoring a saved layer.** Build 0017 applied key availability checks to settings, quick controls and startup. Clearing a key returns to an available default. Test adding, replacing and removing keys, then reload.
- **A full map load and world view are separate tests.** The iPhone 16 Pro Max and iPhone 13 loaded full maps by space in a library of 466,503 media records. On a 2 GB Android handheld, the personal space of roughly 50,000 photos could pan at world view. The shared space loaded 135,496 GPS records but crashed when zoomed out to world view. Landscape timeline controls were clipped, with the cause still unknown. [iPhone results](../README.en.md#iphone-tests-with-a-large-library) · [Android handheld results](ANDROID_HANDHELD.md)
- **P2 iPhone ArcGIS issue.** Loading problems were reported after the upgrade over LAN and QuickConnect. Restoring collapsible credits and styles did not resolve the report. The documented scope is ArcGIS OSM vector and raster on iPhone. The cause remains open. Retest on the same device, entry and layer, recording basemap and local photo-index status separately. [1.0.1 changelog](CHANGELOG.md)

## 5. Permissions, releases and metrics (supplement to sections 6 and 7)

- An ordinary account signed in and created the PhotoMap snapshot directory in a historical test. Account isolation and other DSM permission combinations were outside that test.
- Total media, records with valid GPS, clusters and rendered objects are separate metrics. A scan count does not measure the number of objects rendered at once.
- Early discussions considered noncommercial licensing. Published original code uses GPL-3.0-only, allowing commercial use subject to the license and attribution terms on redistribution. Third-party components and map services have their own terms. [License](../../LICENSE) · [Attribution notice](../../NOTICE)
- **P1 account cache isolation.** Switching accounts under one browser profile and NAS origin left prior GPS clusters, filenames and capture dates visible in a device test. Thumbnail requests failed, and the test showed no access to the previous account’s originals. Version 1.0.1 lists this issue as open. Use separate profiles or clear relevant local data before switching. [Privacy and data](PRIVACY.md)
- **Package entry and build identity.** An early relative DSM menu path led to a Page not found screen in testing. Version 1.0.1 uses the full path from the site root. A local 1.0.0 SPK and the GitHub SPK once shared a filename with different contents, leading to an incorrect comparison baseline. Use the installed artifact and compare versions, hashes, package inventories and runtime files. [Release assets and checksums](https://github.com/imJIANGZiYa/chizmap/releases/tag/v1.0.1)

## 6. Version history (appendix to the original version notes)

| Stage | What was explored or verified |
|---|---|
| 0.2.0 | Standalone static page, Photos API and QuickConnect feasibility |
| 0.3.17 | IndexedDB, 64 NAS chunks, repeated saves and RecentlyAdded |
| 0.3.18 | Pre-restore consistency and cancellation protection |
| 0.3.21-0002 | Early stable baseline, both spaces, PWA and snapshots |
| 0.4.0 | Diff engine, trusted cursors and safeguards for abnormal batches |
| 0.4.0-0018 to 0019 | Read-only preview, then lightweight migration and routine Diff, tested with both spaces |
| 1.0.0 | Based on 0.4.0-0021, including the 0019 sync design, 0020 QuickConnect changes and 0021 small-screen layout changes |
| 1.0.1 | Full DSM menu path and collapsible map credits. The published DSM build is 1.0.1-0002 |

## 7. Historical evidence and limits

- `DIFF_ROUND2_TEST_REPORT(1).md` and `DIFF_GPS_CLEAR_RESTORE_REPORT(1).md` cover pagination, paired cursors, isolation, replay and the EXIF, XMP and timestamp experiment.
- `whatsomap_0.3.17-0.3.18_真机测试记录.md` and `USER_CONTRIBUTIONS.md` cover snapshot overwrite protection, cancellation and early API parameter testing.
- `ID_RECONCILIATION_VALIDATION_REPORT.md` and `ID_RECONCILIATION_0018_SPEC.md` cover pagination, collapsed items, basic fields and read-only verification.
- `ChiZMAP-0018-Diff-Engine-Acceptance.md`, `SYNC_PLAN_0.4.0-0019.md` and the developer logs record controlled events, browser transactions, migration design and measurements.
- Changelogs for 0.4.0-0015 through 0017 cover ArcGIS authentication and layer selection. Other early mobile, hash compatibility and version notes come from handoffs and conversation summaries and were not verified build by build.

The public record includes technical details needed for retesting. Device addresses, accounts, credentials, private locations and authentication logs from the original reports remain local.
