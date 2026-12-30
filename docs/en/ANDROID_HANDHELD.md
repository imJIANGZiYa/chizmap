# Testing ChiZMAP on a 2 GB Android handheld

[简体中文](../zh-CN/ANDROID_HANDHELD.md) | **English**

ChiZMAP loaded the full shared-space map on an AYANEO Pocket AIR Mini. After loading, the local index indicator showed **135,496 photos with GPS data**. Map clusters and photo thumbnails displayed successfully.

| Test item | Configuration or result |
| --- | --- |
| Device | AYANEO Pocket AIR Mini |
| Processor | MediaTek Helio G90T |
| RAM | 2 GB |
| Display | 4.2-inch, 4:3, landscape |
| Connection | Chrome on Android over LAN |
| Personal space | About 50,000 photos. The map could still be panned at world view. |
| Shared space | The full map loaded 135,496 geotagged photo records and displayed clusters and thumbnails. Zooming out to world view caused a crash. |
| Timeline | Opens. Some controls at the bottom are clipped in the short landscape view. |
| Long sessions | Untested |

![Shared-space map on the AYANEO handheld showing 135,496 photos with GPS data](../images/ayaneo-full-map.jpg)

The full map uses the selected space’s complete GPS index. The world-view test checks what happens when zooming out to see the whole globe. These results describe this handheld and test library.

![Timeline on the AYANEO handheld with some controls clipped at the bottom](../images/ayaneo-timeline.jpg)

The date and close button are visible when the timeline opens. Some lower controls are clipped, and the cause is still unconfirmed. The local network address and photo thumbnails are masked in both photos.
