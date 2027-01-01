[Home](../README.en.md) · [简体中文](../zh-CN/ARCGIS-KEY-RECOVERY-QA.md) | **English**

# P2 test report: ArcGIS basemaps recovered after API key replacement

**Test build** ChiZMAP 1.0.1-0005

**Result** With a replacement key, ArcGIS basemaps and photo locations displayed again in a desktop browser and on iPhone. The reason the old key was rejected remains unconfirmed.

## Isolating the failure

The ArcGIS OSM vector style request included Bearer authentication and returned HTTP 401 with ArcGIS error 498 (`Token Invalid.`). REST Info returned HTTP 200, and TCP port 443 was reachable. The browser's OPTIONS preflight returned HTTP 200, but the GET request returned 401/498. The problem reproduced in both a regular and an InPrivate window.

| Independent client test | Result |
| --- | --- |
| Old key, with and without a proxy | Both returned HTTP 401 / ArcGIS 498 |
| Old key, removed `echoToken` or switched vector style | Both returned HTTP 401 / ArcGIS 498 |
| Old key, passed as a query parameter or used with the raster service | Both returned HTTP 401 / ArcGIS 498 |
| New key, same OSM vector style and Bearer authentication | HTTP 200 with a parseable MapLibre v8 style |

The independent requests used PowerShell and .NET HttpClient. Earlier version rollbacks and PWA reinstalls are historical context. This test isolated the failure to authentication with the old key.

## Verifying recovery

| Check | Result |
| --- | --- |
| Style JSON | HTTP 200, parseable as a v8 style |
| Glyphs | HTTP 200, matching PBF structure |
| Sprite JSON and PNG | HTTP 200, valid icon index and PNG signature |
| Vector tiles | HTTP 200, matching MVT PBF structure |
| Desktop browser and iPhone | ArcGIS basemaps and photo locations displayed again |

Resource checks used samples. One vector source metadata request returned HTTP 200 with ArcGIS error 499 in the body. The renderer still used the tile templates embedded in the style under this condition, and the on-device display worked.

## If HTTP 401 / ArcGIS 498 recurs

Check that the key can access the ArcGIS style service. Compare the same request in an independent client, then update the key in ArcGIS Location Platform and save it under **Configure map keys** in ChiZMAP. Reload the basemap and verify the map and photo locations on desktop and mobile. Public reports should include only the version, request type and status codes. Keep keys, request headers, full URLs and network captures private.

Replacing the key restored service on the existing code and SPK. The reason the old key stopped working is still unknown.
