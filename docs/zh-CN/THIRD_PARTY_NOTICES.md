[首页](../../README.md) · **简体中文** | [English](../en/THIRD_PARTY_NOTICES.md)

# 第三方软件、地图数据与服务

[ChiZMAP 许可](LICENSE.md)仅涵盖项目自身授权的材料。以下说明区分随包分发的软件与运行时访问的在线服务。服务商的具体协议、账户权限和最新署名要求优先。

## 随包分发的软件

地图由 MapLibre GL JS 5.6.1 渲染。主程序、CSP Worker 和样式表位于 `ui/`。MapLibre 使用 BSD 3-Clause 许可。分发源码或二进制时须按许可保留版权、许可条件和免责声明。未经书面许可，不得借项目或贡献者名义背书。

[随附的第三方许可证原文](../../ui/LICENSE.txt)还收录了 Mapbox GL JS 1.13 及更早版本、glfx.js 和 d3-color 的许可与版权声明。请完整保留该文件。以下中文说明不替代原文。

## 在线底图

| 图层 | 认证 | 署名与数据来源 |
| --- | --- | --- |
| OpenFreeMap Liberty (`ofm`) | 当前公共入口无需 Key | OpenFreeMap © OpenMapTiles Data from OpenStreetMap |
| ArcGIS OSM 矢量 (`av`) | ArcGIS Key | Powered by Esri · © OpenStreetMap contributors，另保留样式与数据源署名 |
| ArcGIS OSM 栅格 (`ar`) | ArcGIS Key | Powered by Esri · © OpenStreetMap contributors，另保留瓦片服务署名 |
| ArcGIS World Imagery (`ai`) | 当前入口未配置 Key | Powered by Esri · Esri, Maxar, Earthstar Geographics and GIS User Community，具体以覆盖区域及服务元数据为准 |
| 天地图矢量、卫星影像及注记 (`tv`、`ti`) | 天地图浏览器 Key | © 天地图，另遵守实际服务节点与账号协议的标注要求 |

- **OpenStreetMap** 地理数据采用 ODbL。公开使用应标明来源并链接版权页，分发衍生数据库时还需核对相同方式共享义务。OpenFreeMap 托管服务、OpenMapTiles 组件及 OSM 数据分别适用各自条款。本项目不直接调用 OSM 基金会标准瓦片服务器。
- **Esri** 要求区分平台与数据提供方署名。使用 ArcGIS 样式、静态底图瓦片或影像服务时，请核对当前服务元数据、账户资格、用量计费和使用范围。静态署名可能无法覆盖每个缩放级别和地区。
- **天地图** 使用 `t0.tianditu.gov.cn` 的 WMTS 服务。请使用本人申请的 Key，并核对当前节点的授权、来源标注、配额和商业使用条件。下方广东节点声明仅作地区示例。

## 再分发检查

确保桌面和移动端署名可见，截图和导出也应按相应条款保留署名。公开可访问或无需 Key 不代表可以批量下载、超范围缓存、镜像或重新打包。未经许可，不要把在线瓦片、影像、字体或样式打入安装包。

ArcGIS 和天地图 Key 由使用者自行配置。请限制来源和权限，不要提交个人 Key。Synology Photos 和 DSM 是用户另行安装的外部产品，相关商标归各自权利人所有。ChiZMAP 为独立项目。

## 官方资料

- [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) · [OpenFreeMap](https://openfreemap.org/) · [OpenMapTiles](https://openmaptiles.org/)
- [OpenStreetMap](https://www.openstreetmap.org/copyright) · [OSMF attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)
- [Esri attribution](https://developers.arcgis.com/terms/attribution/) · [Esri terms](https://www.esri.com/en-us/legal/terms/full-master-agreement) · [ArcGIS Basemap Styles](https://developers.arcgis.com/rest/basemap-styles/)
- [Tianditu 天地图](https://www.tianditu.gov.cn/) · [Developer console](https://console.tianditu.gov.cn/api/key) · [Guangdong node copyright notice](https://guangdong.tianditu.gov.cn/index/page/copyrightNotice.html)
