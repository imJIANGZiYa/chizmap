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

## Before reporting an issue

Use synthetic examples. Redact NAS addresses, QuickConnect IDs, accounts, paths, coordinates and map keys. Keep indexes, snapshots, session cookies, SID, SynoToken and raw screenshots private. Revoke or rotate exposed credentials with the relevant service.

城芝士 is the public author credit. The test hosts `nas-a` and `nas-b` are fictional.
