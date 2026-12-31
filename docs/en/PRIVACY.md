[Home](../README.en.md) · [简体中文](../zh-CN/PRIVACY.md) | **English**

# Privacy and data

ChiZMAP uses the Synology Photos session in the same browser. Use a trusted device. Other people using your browser profile may be able to access stored data.

## Where data lives

| Location | Data and handling |
| --- | --- |
| Synology Photos on the NAS | Reads metadata, thumbnails and media within the current account’s permissions. ChiZMAP leaves originals and EXIF intact. |
| Browser IndexedDB | Rebuildable index that may include photo IDs, filenames, timestamps, GPS and thumbnail metadata. Personal and shared spaces are stored separately. |
| `/home/PhotoMap` on the NAS | Index snapshots that you explicitly save or restore. Restrict folder access as carefully as you restrict the photo library. |
| Browser storage and cookies | Basemap preferences, configured map keys and connection entries by QuickConnect ID. Entries may identify a device. |

## Network requests

- The browser requests data from the NAS using your session. Some request URLs include SynoToken. Keep full URLs, network traces and HAR files private.
- Online map providers can see your IP address, requested tiles and zoom levels. These can reveal the area you are viewing. Relevant requests to ArcGIS and Tianditu also include your configured key. For sensitive locations, select **无底图** (no basemap).
- Local users can read browser keys. Restrict origins, privileges and quotas. Removing a local key does not revoke it with the provider.

## Shared devices and access changes

Each origin (scheme, host and port) has separate site data within a browser profile. The 1.0.1-0005 local test build verifies the current DSM account before opening its `whatsomap-index-account-…` database for that origin. The legacy `whatsomap-index` stays on disk. Snapshot restore checks the account binding, and older unbound snapshots remain on the NAS.

- Separate browser profiles provide additional separation on shared devices. If access narrows for the same account, verify what is visible in Photos and complete a fresh full scan. Older indexes and snapshots may contain previously visible data.
- Skip a restore if the source is unclear. Cancel at the cursor prompt still imports metadata. Legacy snapshots may have no prompt.
- Read-only ID preview compares visible and local IDs without changing records or advancing sync. Reduced access can explain differences. Exported JSON contains sample IDs. Redact it before sharing.

### Account switching observations in older builds

In an on-device test using the same browser profile and NAS address, account B signed out and account A signed in. The browser still displayed cached GPS clusters from account B. Filenames, capture times and some other indexed media attributes remained readable. B’s thumbnails failed to load in A’s session.

In releases 1.0.1-0002 and earlier, `whatsomap-index` separates records by space and photo ID. Synology Photos still authorizes media requests through the active session, and A could not load B’s thumbnails during the test.

**Workaround for older builds**. Use separate browser profiles. If you must share one, follow the cleanup steps below for ChiZMAP’s local index at the affected NAS origin before switching accounts.

## Upgrades and desktop Edge troubleshooting

Keep legacy ChiZMAP and PhotoMap indexes during a normal upgrade. Reopen ChiZMAP and scan again to create the current account’s index. In one desktop Edge test, the page flickered repeatedly on reload after an upgrade and recovered after the legacy index was deleted. The iOS test showed no flicker. The cause remains unconfirmed.

Close other ChiZMAP tabs and installed app windows at the same NAS address, then press `Ctrl+F5` in the remaining window. If it still flickers, open the **same address** in an Edge InPrivate window, sign in to Photos, and check again. If only the regular window flickers and you no longer need the legacy index for rollback, follow these steps in the regular window.

### Delete only the legacy index in Edge

1. Use the **regular Edge window** where you saw the flicker and verify the ChiZMAP address. HTTP and HTTPS, different ports, and LAN and QuickConnect entries have separate site data.
2. Press `Ctrl+Shift+I` to open DevTools and select **Application**. If you do not see it, select it from **More tools** in the toolbar.
3. Under **Storage**, expand **IndexedDB** and select the database named **exactly** `whatsomap-index`. Check that the origin shown for the database matches the page’s scheme, host and port.
4. Click **Delete database** on that database’s page. If Edge asks for confirmation, check the name before confirming. Keep all `whatsomap-index-account-…` databases and any other database names. Leave **Clear site data** unused. If the deletion is blocked, close any older tabs or app windows still using that address and retry.
5. Verify that the legacy database has disappeared from the list. Close DevTools and press `Ctrl+F5` again. Check that ChiZMAP connects to Photos and loads the existing index for the current account. If the legacy database was already absent or the flicker persists, keep the account databases and note the Edge version and connection method when reporting the issue.

Deleting `whatsomap-index` removes the old local index for both spaces in that browser profile and origin. The steps preserve the new account indexes, DSM login cookies, map keys, original photos and `/home/PhotoMap` snapshots. [Microsoft Edge IndexedDB instructions](https://learn.microsoft.com/en-us/microsoft-edge/devtools/storage/indexeddb#delete-an-indexeddb-database)

## Uninstall and optional cleanup

Skip cleanup when upgrading. Stop writes and keep a trusted copy of anything you need first. **Deleting the database removes both spaces for that origin.** Without a snapshot you will need to scan again.

1. Before uninstalling, open map settings and clear local keys. Manage provider-side keys separately.
2. Close other map tabs and standalone windows. In desktop Edge, check the origin under DevTools → Application → IndexedDB. For a full uninstall, you can delete the legacy `whatsomap-index` and each `whatsomap-index-account-…` database as needed. If blocked, close windows holding open connections and retry.
3. Remove only `whatsomap-key-a`, `whatsomap-key-t`, `photomap-basemap` and `whatsomap.connection.v2` from local storage as needed. On relevant QuickConnect domains, remove the matching ID's `whatsomap_qc_entry_` cookie and the legacy `whatsomap_qc_entry` if present. Avoid clearing the entire DSM site.
4. Check each device, profile and LAN or QC origin. Remove shortcuts and downloaded preview reports. Site-wide mobile cleanup can affect other apps and sessions on that origin.
5. Uninstall ChiZMAP in DSM Package Center. Its hooks leave local and NAS data alone. To remove snapshots, inspect this user's `/home/PhotoMap` in File Station. Identify files by space and leave unrelated files alone.

| Personal space filename | Purpose |
| --- | --- |
| `personal-manifest-v1-…json` | Snapshot manifest |
| `personal-chunk-v1-…json` | Chunk that multiple manifests may share |
| `personal-index-v2-…json` | Legacy full index |

Shared files start with `shared-`. Never prune chunks by date if keeping snapshots. Leave originals, home folders and other users' files alone. To roll back, restore a complete matching manifest and chunk set before importing it under the same account and space.

## Before reporting an issue

Use synthetic examples. Redact NAS addresses, QuickConnect IDs, accounts, paths, coordinates and map keys. Keep indexes, snapshots, session cookies, SID, SynoToken and raw screenshots private. Revoke or rotate exposed credentials with the relevant service.

城芝士 is the public author credit. The test hosts `nas-a` and `nas-b` are fictional.
