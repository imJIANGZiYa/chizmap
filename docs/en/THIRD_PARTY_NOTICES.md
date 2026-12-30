[Home](../README.en.md) · [简体中文](../zh-CN/THIRD_PARTY_NOTICES.md) | **English**

# Third-party software, map data and services

The [ChiZMAP license](LICENSE.md) covers the project's own licensed material. This guide separates bundled software from services contacted at runtime. Check the relevant provider agreement, account rights and current attribution requirements.

## Bundled software

MapLibre GL JS 5.6.1 renders the map. Its main script, CSP worker and stylesheet are in `ui/`. MapLibre uses BSD 3-Clause. Retain copyright, terms and disclaimers in source and binary distributions as specified by the license. Do not imply endorsement by the project or its contributors without written permission.

The [bundled third-party license texts](../../ui/LICENSE.txt) also include notices for Mapbox GL JS 1.13 and earlier, glfx.js and d3-color. Preserve the complete file. This guide summarizes the original terms.

## Online basemaps

| Layer | Authentication | Attribution and sources |
| --- | --- | --- |
| OpenFreeMap Liberty (`ofm`) | Current public endpoint requires no key | OpenFreeMap © OpenMapTiles Data from OpenStreetMap |
| ArcGIS OSM vector (`av`) | ArcGIS key | Powered by Esri · © OpenStreetMap contributors, plus style and data credits |
| ArcGIS OSM raster (`ar`) | ArcGIS key | Powered by Esri · © OpenStreetMap contributors, plus tile service credits |
| ArcGIS World Imagery (`ai`) | No key configured for the current endpoint | Powered by Esri · Esri, Maxar, Earthstar Geographics and GIS User Community. Check credits for the actual region and service metadata. |
| Tianditu vector, imagery and labels (`tv`, `ti`) | Tianditu browser key | © 天地图 and any additional credits required by the active service and account |

- **OpenStreetMap** geographic data uses the ODbL. Credit the source and link the copyright page for public use. Review share-alike obligations when distributing derived databases. OpenFreeMap hosting, OpenMapTiles components and OSM data have separate terms. ChiZMAP does not directly use the OSM Foundation's standard tile server.
- **Esri** distinguishes platform and data attribution. For styles, static basemap tiles and imagery, check service metadata, account eligibility, metering and permitted uses. Fixed credits may miss providers at certain zoom levels or locations.
- **Tianditu** provides WMTS layers through `t0.tianditu.gov.cn`. Use your own key and check applicable permissions, credits, quotas and commercial terms. The Guangdong notice below is a regional example only.

## Redistribution checklist

Keep credits visible on desktop and mobile. Follow provider rules for screenshots and exports. Public access or keyless requests do not imply rights to bulk download, cache beyond permitted limits, mirror or repackage content. Obtain permission before bundling hosted tiles, imagery, fonts or styles.

Users supply their own ArcGIS and Tianditu keys. Restrict origins and privileges and keep personal keys out of releases. Synology Photos and DSM are separately installed products. Trademarks belong to their respective owners. ChiZMAP is an independent project.

## Official references

- [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) · [OpenFreeMap](https://openfreemap.org/) · [OpenMapTiles](https://openmaptiles.org/)
- [OpenStreetMap](https://www.openstreetmap.org/copyright) · [OSMF attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)
- [Esri attribution](https://developers.arcgis.com/terms/attribution/) · [Esri terms](https://www.esri.com/en-us/legal/terms/full-master-agreement) · [ArcGIS Basemap Styles](https://developers.arcgis.com/rest/basemap-styles/)
- [Tianditu 天地图](https://www.tianditu.gov.cn/) · [Developer console](https://console.tianditu.gov.cn/api/key) · [Guangdong node copyright notice](https://guangdong.tianditu.gov.cn/index/page/copyrightNotice.html)
