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

Within one browser profile and origin (scheme, host and port), `whatsomap-index` keys photos by `[space,id]` and metadata by `space`. Neither key includes the DSM account. Signing out, switching users, revoking folder access or choosing Clear and disconnect can leave local metadata behind.

- Give each account its own browser profile. Verify visibility in Photos before scanning. Keep older indexes and snapshots away from users with narrower access.
- Skip a restore if the source is unclear. Cancel at the cursor prompt still imports metadata. Legacy snapshots may have no prompt.
- Read-only ID preview compares visible and local IDs without changing records or advancing sync. Reduced access can explain differences. Exported JSON contains sample IDs. Redact it before sharing.

### P1 open issue — DSM account switching and local index isolation

In an on-device test using the same browser profile and NAS address, account B signed out and account A signed in. The browser still displayed cached GPS clusters from account B. Filenames, capture times and some other indexed media attributes remained readable. B’s thumbnails failed to load in A’s session.

ChiZMAP’s IndexedDB keys use the space and photo ID without a DSM user identifier. Anyone switching accounts in a shared browser profile may see locations, filenames, capture times and other data cached by the previous account. The observation concerns browser storage. Synology Photos still authorizes media requests through the active session, and the test showed no access to B’s original photos from A.

**Workaround** — Use a separate browser profile for each DSM account. If you must share a profile, clear ChiZMAP’s local index and related site data for that NAS origin before switching accounts. See the cleanup steps below. Avoid alternating between DSM accounts in one browser profile until account isolation is available.

## Uninstall and optional cleanup

Skip cleanup when upgrading. Stop writes and keep a trusted copy of anything you need first. **Deleting the database removes both spaces for that origin.** Without a snapshot you will need to scan again.

1. Before uninstalling, open map settings and clear local keys. Manage provider-side keys separately.
2. Close other map tabs and standalone windows. In desktop Edge, open DevTools → Application → IndexedDB. Check the origin, select `whatsomap-index` and use Delete database. If blocked, close windows holding open connections and retry. See [Edge IndexedDB instructions](https://learn.microsoft.com/en-us/microsoft-edge/devtools/storage/indexeddb/).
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
