[首页](../../README.md) · **简体中文** | [English](../en/ARCGIS-KEY-RECOVERY-QA.md)

# P2 实测记录：更换 ArcGIS API Key 后恢复

**测试版本** ChiZMAP 1.0.1-0005

**结果** 切换到新 Key 后，桌面浏览器与 iPhone 上的 ArcGIS 底图和照片点位恢复显示。旧 Key 被拒绝的具体原因尚未确认。

## 如何定位

ArcGIS OSM 矢量样式请求已带上 Bearer 认证，但服务返回 HTTP 401、ArcGIS 错误码 498（`Token Invalid.`）。REST Info 返回 HTTP 200，TCP 443 可达。浏览器的 OPTIONS 预检返回 HTTP 200，正式 GET 仍返回 401／498。普通窗口与 InPrivate 窗口均可复现。

| 独立客户端对照 | 结果 |
| --- | --- |
| 旧 Key，代理与直连 | 均返回 HTTP 401／ArcGIS 498 |
| 旧 Key，移除 `echoToken`、更换矢量样式 | 均返回 HTTP 401／ArcGIS 498 |
| 旧 Key，改用查询参数传递凭证、请求栅格服务 | 均返回 HTTP 401／ArcGIS 498 |
| 新 Key，同一 OSM 矢量样式与 Bearer 认证方式 | HTTP 200，返回可解析的 MapLibre v8 样式 |

独立请求使用 PowerShell 与 .NET HttpClient。此前的版本回退和 PWA 重建记录仅供参考，本次复测将故障定位到旧凭证的认证环节。

## 如何验证恢复

| 检查项目 | 结果 |
| --- | --- |
| Style JSON | HTTP 200，可解析为 v8 样式 |
| Glyphs | HTTP 200，PBF 结构匹配 |
| Sprite JSON 与 PNG | HTTP 200，图标索引和 PNG 签名有效 |
| 矢量瓦片 | HTTP 200，MVT PBF 结构匹配 |
| 桌面浏览器与 iPhone | ArcGIS 底图和照片点位恢复显示 |

这些资源检查均为取样。另有一项矢量源元数据请求返回 HTTP 200，但正文含 ArcGIS 499。复核发现渲染器在该条件下仍使用样式内嵌的瓦片模板，实机显示正常。

## 再次遇到 401／498 时

先确认配置的 Key 可用于 ArcGIS 样式服务。用同一请求在独立客户端对照，再在 ArcGIS Location Platform 更新 Key，回到 ChiZMAP 的「配置地图 Key」保存并重新加载底图。确认桌面和手机上的地图、照片点位都能显示。公开反馈时只提供版本、请求类型和状态码，避免共享 Key、请求头、完整请求网址或网络抓包。

本次恢复通过更换 Key 完成，使用原有源码和 SPK。旧 Key 为什么失效仍待确认。
