# ChiZMAP · 芝士地图

![ChiZMAP 芝士地图 · 产品示意图](https://raw.githubusercontent.com/imJIANGZiYa/chizmap/main/docs/images/cover.jpg)

**简体中文** | [English](docs/README.en.md)

[项目主页](https://github.com/imJIANGZiYa/chizmap) · [下载 1.0.1-0005 SPK](https://github.com/imJIANGZiYa/chizmap/releases/download/v1.0.1-0005/ChiZMAP-1.0.1-0005.spk) · [源码 ZIP](https://github.com/imJIANGZiYa/chizmap/releases/download/v1.0.1-0005/ChiZMAP-1.0.1-0005-source.zip) · [SHA-256 校验](https://github.com/imJIANGZiYa/chizmap/releases/download/v1.0.1-0005/SHA256SUMS.txt) · [发布说明](https://github.com/imJIANGZiYa/chizmap/releases/tag/v1.0.1-0005)

**1.0.1-0005 用户手册（PDF）**　[简体中文](https://github.com/imJIANGZiYa/chizmap/blob/main/docs/manuals/ChiZMAP-1.0.1-0005-zh-CN.pdf) · [English](https://github.com/imJIANGZiYa/chizmap/blob/main/docs/manuals/ChiZMAP-1.0.1-0005-en.pdf)

[更新记录与迁移](CHANGELOG.md) · [共用设备与卸载清理](docs/zh-CN/PRIVACY.md)

[开发随笔 · 我为什么做芝士地图](docs/zh-CN/PROJECT_STORY.md)

**1.0.1-0005** · Synology Photos · DSM 7 · [GPL-3.0-only](docs/zh-CN/LICENSE.md)

**imJIANGZiYa&城芝士** · [项目署名](NOTICE)

在地图上找回拍摄地点，沿着时间线浏览旅行和日常。ChiZMAP 沿用当前 Synology Photos 会话向 NAS 请求媒体，不修改原始照片。

**DSM 7.2 和 7.3 均已通过实机测试**，覆盖 7.2.1、7.2.2 和 7.3.2 Update 6。用个人空间与共享空间合计 **466,503 条媒体记录（约 47 万条）** 的图库验证过全量加载。在中国大陆，可选用与照片 GPS 一致的 WGS84 底图，避免坐标系不一致造成的点位偏移。

[手机实测](#iphone-大图库实测) · [安卓实测](#低配安卓掌机实测) · [DSM 兼容性](#dsm-兼容性) · [安装](#安装) · [底图与密钥](#底图与密钥) · [开发与封装](#开发与封装) · [隐私](docs/zh-CN/PRIVACY.md) · [安全](docs/zh-CN/SECURITY_REVIEW.md) · [第三方声明](docs/zh-CN/THIRD_PARTY_NOTICES.md)

## 功能

- 个人空间与共享空间的照片地图浏览。
- GPS 点位、地图聚合、时间线与照片详情。
- 多种底图及坐标显示适配。
- 全量扫描、轻量索引迁移与 Browse.Diff 增量更新（新增、删除、修改、移动）。
- IndexedDB 本地索引及 NAS Manifest/Chunk 快照备份恢复。
- 手机、桌面浏览器及添加到主屏幕的 PWA 快捷入口。

## 实机截图

**按时间找照片**　选定起止日期后，地图只显示这段时间内的拍摄点。

![地图聚合点和右上角的日期筛选器](https://raw.githubusercontent.com/imJIANGZiYa/chizmap/main/docs/images/time-filter.jpg)

**按地点浏览**　点开聚合点，左侧按日期列出该地点的照片。

![地点照片列表和对应的地图位置](https://raw.githubusercontent.com/imJIANGZiYa/chizmap/main/docs/images/place-gallery.jpg)

| 手机地图 · 切换个人或共享空间 | 底图设置 · 选择地图服务并填写 Key |
|:---:|:---:|
| ![手机上的共享空间地图](https://raw.githubusercontent.com/imJIANGZiYa/chizmap/main/docs/images/mobile-map.jpg) | ![手机上的本地缓存和底图设置](https://raw.githubusercontent.com/imJIANGZiYa/chizmap/main/docs/images/mobile-settings.jpg) |

截图来自 1.0.0，部分缩略图已打码。地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright) · © [天地图](https://www.tianditu.gov.cn/)。

## iPhone 大图库实测

作者用近 47 万条媒体记录的图库实测，**iPhone 16 Pro Max 和 iPhone 13 标准版均能全量加载当前空间的地图**。个人空间有 82,969 条记录，共享空间有 383,534 条，合计 466,503 条。两个空间分别加载，只有带有效 GPS 的记录会显示在地图上，无需下载全部原图。

**5 万条是提示阈值，不是加载上限。** 当前空间超过 50,000 条 GPS 记录时，手机会暂停自动加载。点击「仍然加载完整地图」即可继续。其他设备的表现取决于可用内存和浏览器。

**首次全量扫描并建立索引**时，个人空间（82,969 条）用时 **8 分钟**，共享空间（383,534 条）用时**约 30 分钟**。这是 DS920+（4 GB，DSM 7.2.1）上的实测结果。旧索引迁移和日常更新的耗时见手册第 23 页。

## 低配安卓掌机实测

AYANEO Pocket AIR Mini（Helio G90T、2 GB 内存、4.2 英寸 4:3 屏幕）通过 Android Chrome 在局域网访问。个人空间约 5 万张照片，缩到全球视野后仍可拖动地图。共享空间全量加载了 **135,496 条 GPS 照片记录**，聚合和缩略图正常显示，缩到全球视野时崩溃。小屏横屏下，时间线底部控件也出现裁切。[完整实测与脱敏照片](docs/zh-CN/ANDROID_HANDHELD.md)

## DSM 兼容性

| DSM 版本 | 实测设备 | ChiZMAP 版本 | 实测结果 |
| --- | --- | --- | --- |
| 7.2.1 | DS920+（4 GB） | 1.0.0、1.0.1 | 两版均通过实机测试。 |
| 7.2.2 | DS923+（4 GB） | 1.0.0、1.0.1 | 两版均通过实机测试。 |
| 7.3.2 Update 6 | DS923+（4 GB） | 1.0.0、1.0.1（SPK 构建 0005） | 两版均通过实机测试。构建 0005 的全部功能通过，与 DSM 7.2 相比暂未发现功能表现差异。 |

欢迎使用其他 DSM 7.3 构建或 DSM 7.4 的用户试用，并到 [GitHub Issues](https://github.com/imJIANGZiYa/chizmap/issues) 分享 NAS 型号、DSM 版本和测试结果。安装、登录、扫描、缩略图和索引更新的成功反馈也欢迎提交。

请注明 NAS 型号、DSM 完整版本号、Synology Photos 版本、浏览器和实际测试的功能。遇到异常时，请附上复现步骤和错误提示，分享前遮盖 NAS 地址、QuickConnect ID、账号、令牌和私人照片。

## 安装

1.0.1-0005 的中英文 PDF 手册由仓库单独提供。第 21–25 页依次介绍升级、权限、实测、排错和卸载。

1.0.1 的 DSM 内部版本为 `1.0.1-0005`。套件 ID 和地图访问路径沿用 1.0.0。

1. **确认 Synology Photos 正常运行。** 在套件中心安装并启动 Synology Photos，确认当前账号能够正常浏览所需的个人空间或共享空间。
2. **设置 Photos 的 `/photo` 别名。** DSM「控制面板 → 登录门户 → 应用程序 → Synology Photos」中启用自定义别名，填写 `photo` 并保存。`/photo` 是 Synology Photos 原生服务入口，不是 ChiZMAP 地图页面地址。
3. **（通过 QuickConnect 访问时）启用 QuickConnect。** 确认 QuickConnect 已启用，并在外部访问高级设置中允许 Synology Photos 通过 QuickConnect 访问。LAN 局域网访问不依赖 QuickConnect。
4. **手动安装 ChiZMAP SPK。** 在 DSM 套件中心选择「手动安装」，上传本页提供的 `ChiZMAP-1.0.1-0005.spk`，并按提示完成安装。
5. **打开 ChiZMAP。** 在局域网安装 1.0.1 后，从 DSM 套件中心点击「打开」即可进入当前 NAS 的完整 ChiZMAP 地址。也可以直接访问下方对应的完整网址。首次使用先在同一浏览器打开 Synology Photos 并完成登录，再回到 ChiZMAP 检查会话。

**ChiZMAP 的完整网址后缀**是 `/webman/3rdparty/PhotoMapBeta/index.html`。以下是三种连接状态的示例网址。

- **LAN 局域网：** `http://192.0.2.10:5000/webman/3rdparty/PhotoMapBeta/index.html`
- **QC Direct：** `https://your-id.direct.quickconnect.cn/webman/3rdparty/PhotoMapBeta/index.html`
- **QC Relay：** `https://your-id.cn4.quickconnect.cn/webman/3rdparty/PhotoMapBeta/index.html`

QC Relay 示例中的 `cn4` 仅用于说明区域节点形式，不代表所有用户都会使用该节点。QuickConnect 实际域名及节点可能因区域、账号和连接协商而不同，请以实际进入 DSM / ChiZMAP 时地址栏显示的域名为准。外网访问建议使用可信 HTTPS 入口，不要为 ChiZMAP 额外开放公网端口或启用 UPnP。

### 历史情况 页面不存在

如果使用旧版 1.0.0 的 DSM 菜单入口时出现「抱歉，您所指定的页面不存在」，请按当前连接方式直接访问上方的完整网址，使用实际的 NAS 地址或 QuickConnect 域名。报错画面见[中文手册第 8 页](docs/manuals/ChiZMAP-1.0.1-0005-zh-CN.pdf#page=8)。

## 首次建立索引

第一次使用建议先试扫 1,000 条，确认账号和空间后，再选全量并点「重新扫描」。之后使用「更新索引」执行增量更新。升级或恢复没有游标的旧索引后，首次更新会校正基础字段并建立游标。

### DSM 多账号切换与本地索引隔离

1.0.1-0002 及更早版本在同一浏览器配置和 NAS 地址下共用本地索引。实测切换 DSM 账号后，后一账号仍可看见前一账号缓存的 GPS 聚合点、文件名和拍摄时间。Synology Photos 仍按当前会话授权原片访问。使用这些版本时，请为每个 DSM 账号使用独立的浏览器配置。

已通过实机测试的 1.0.1-0005 构建在确认当前 DSM 账号后才加载该账号的本地索引。升级会保留旧库，无需清理。首次使用请为当前账号重新扫描。桌面 Edge 若刷新后仍闪烁，见[升级排查步骤](docs/zh-CN/PRIVACY.md#升级与桌面-edge-排查)。

### 换账号或设备前

共用设备时，独立浏览器配置可以进一步隔离站点数据。对同一账号缩小照片访问权限后，已有索引可能仍含此前可见的记录，需要在当前权限下重新扫描。

恢复前先核对 NAS、账号、空间和可见范围。不一致或不确定时不要开始恢复。**游标确认框的「取消」仍会导入照片索引**，仅放弃同步位置。只读 ID 对账发现缺失，可能是权限变化，不能据此断定照片已删除。

## 增量更新

- 每个空间分别建立游标。日常只同步变更，零变化不重载地图；旧快照首次更新可能耗时较长。
- 遇到无法明确处理的事件可选择直接完整重建，旧索引在新任务成功前保留。
- GPS 单独变更、GPS 清空不作为本轮支持范围；普通刷新仍保留有效坐标。
- 收到变更通知时，Synology Photos 返回的详情仍可能是旧值。

## 底图与密钥

无需申请 Key 即可使用 OpenFreeMap 和当前接入的 ArcGIS World Imagery 公开卫星影像端点；公开访问不代表无限免费或可自由再分发。以下可选底图需自行申请 Key：

### ArcGIS OSM 矢量与栅格

在「配置地图 Key」中填入自己的 ArcGIS Key 并保存，即可选择这两种底图。

### 天地图矢量与卫星影像

1. 前往 [国家天地图官网](https://www.tianditu.gov.cn/) 注册个人账户并登录，按提示完成个人开发者认证。
2. 进入 [天地图控制台](https://console.tianditu.gov.cn/api/key)，在应用管理中创建新应用。
3. 应用名称可填写 ChiZMAP，行业类别按实际用途选择，应用类型选择 **浏览器端**，按实际访问域名设置白名单（以平台支持规则为准）。
4. 同意服务协议并提交，复制应用密钥（Key / tk）。
5. 在 ChiZMAP 菜单的「配置地图 Key」中填入天地图 Key 并保存，再切换天地图矢量或卫星影像。无需另行申请服务器端 Key。

个人开发者可申请免费 Key，实际认证条件、免费配额和服务限制以控制台为准。申请流程参考：[天地图密钥申请说明](https://help.supermap.com/iDesktopx/zh/tutorial/DataProcessing/DataManagement/MapWorldKey.html)。

### 使用注意事项

- Key 保存在当前浏览器 localStorage 中，不随 NAS 索引快照同步；不同设备或 LAN/QC 来源可能需要分别填写。
- 不公开自己的 Key，不授予无关权限；若底图加载失败，检查 Key 有效期、服务权限、配额、来源限制和网络。不要为了加载地图关闭 ChiZMAP 的安全策略。
- 地图服务各自遵循原有协议，详见 [THIRD_PARTY_NOTICES.md](docs/zh-CN/THIRD_PARTY_NOTICES.md)。

## 添加到主屏幕

已安装的 PWA 可能需要重新添加才能刷新图标，请勿为此清除网站数据。

在支持的浏览器中使用「添加到主屏幕」/「安装应用」。iOS 主屏幕图标通过 `apple-touch-icon` 提供；支持 Web App Manifest 的浏览器使用 `ui/manifest.webmanifest` 中的 192/512 图标。PWA 只是安装入口和独立窗口体验，不是原生 iOS App，不保证后台持续同步或离线地图/离线照片能力；浏览器可能按自身存储策略回收站点数据，IndexedDB 是可重建的本地索引，不是 NAS 原件备份。

## 数据与兼容约束

- 旧版使用 `whatsomap-index`。启用账号隔离的版本使用 `whatsomap-index-account-…`，同一 NAS 地址下每个账号单独建库，各库仍区分个人和共享空间。
- NAS 快照目录：`/home/PhotoMap`。
- NAS 快照采用 Manifest + 64 Shards；不因品牌或 UI 更新改变路径及格式。
- 本地索引是可重建副本；NAS 快照由用户主动保存或恢复，不自动同步。
- 同一空间同一时间只允许一台设备执行扫描、增量更新、恢复或快照写入。当前没有跨设备分布式锁；多设备同时浏览没有问题，但不要并发执行写入类操作。
- 安装、升级不应清理浏览器 IndexedDB 或 NAS 快照。不要为了升级清除网站数据。

## QuickConnect 连接与恢复

- Direct 连接连续探测失败时，ChiZMAP 只显示提示，不会自动跳转；如需重新协商，请在「连接与恢复」中手动点击重新通过 QC 入口连接。重新协商不保证一定进入 Relay。
- 首次 QuickConnect 入口按 QC ID 分别保存，避免同一浏览器访问不同 NAS 时互相覆盖。首次经 Relay 进入时可自动记录；若首次直接进入 Direct 且没有可用记录，请手动填写原始 QC 地址。
- QC Direct 表示 QuickConnect 建立了直连，不等同于局域网连接；实际连接方式以当前入口及 NAS/客户端状态为准。

## 已知限制

- **P2 已恢复：ArcGIS 底图认证异常。** 更换 API Key 后，桌面浏览器和 iPhone 的底图及照片点位恢复显示。旧 Key 被拒绝的原因尚未确认。[脱敏实测记录](docs/zh-CN/ARCGIS-KEY-RECOVERY-QA.md)

- 1.0.0 未完成独立的全面安全审计。升级 DSM 或 Photos 后先核对可见范围，用独立配置试扫并测试缩略图、日期和增量更新。遇到异常先暂停写入，保留快照。

- 部分缩略图需要先在原生 Synology Photos 中打开对应文件夹或图片，Photos 会话加载缩略图后，ChiZMAP 才能取得可用缩略图。
- Photos 可能在 GPS 清空后继续返回旧坐标；在服务端索引未更新前，ChiZMAP 无法可靠确认清空。
- Photos API 的分页、游标保留时间及 DSM 不同版本兼容性仍需按实际 NAS 环境验证。
- 首次扫描后应保留手动全量扫描作为一致性兜底；增量更新不替代全量核查。

## 开发与封装

构建需要 Python 3.9+，运行测试需要 Node.js。在源码根目录运行：

```bash
python3 build-spk.py --check
python3 build-spk.py ./ChiZMAP-1.0.1-0005.spk
node tests/smoke.cjs
node tests/connection-mode.test.cjs
node tests/map-security.test.cjs
```

构建脚本会验证套件身份、权限、入口、图标尺寸和归档内容。构建脚本不会覆盖已有的同名 SPK。SPK 生成后仍应解包核对，并在目标 DSM 上进行安装验收。

## 隐私与配置安全

- ArcGIS 和天地图 Key 由使用者填写，保存在当前浏览器的 localStorage 中，并随相应的地图请求发送给服务商。
- 反馈问题前，请遮盖截图和日志中的 NAS 地址、QuickConnect ID、账号、Cookie、SID、SynoToken 和地图 Key。索引快照和对账报告可能含照片 ID、文件名或位置等个人信息，请勿直接公开。
- 详见 [隐私说明](docs/zh-CN/PRIVACY.md)。
- [安全审查记录](docs/zh-CN/SECURITY_REVIEW.md)列出地图域名限制、署名渲染和 QuickConnect 入口验证的检查范围。

## 许可与致谢

原创代码按 [GNU GPL 第 3 版](LICENSE)（仅此版本）发布，另有[第 7(b) 条署名条件](NOTICE)。分发修改版时请保留作者与原项目来源，标明改动和日期，并向接收者提供对应源码。详见[许可与再分发](docs/zh-CN/LICENSE.md)。

感谢 MapLibre GL JS 和地图数据贡献者。请保留[第三方许可证原文](ui/LICENSE.txt)，并遵守[各底图服务的条款](docs/zh-CN/THIRD_PARTY_NOTICES.md)。
