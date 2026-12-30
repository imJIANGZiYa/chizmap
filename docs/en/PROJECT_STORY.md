# Why I built ChiZMAP

[简体中文](../zh-CN/PROJECT_STORY.md) | **English**

城芝士 · ChiZMAP developer notes

## It started with a lighthouse photo

My family keeps its photos in Synology Photos on our NAS. By the time I was testing the final 1.0 release, the personal and shared spaces held nearly 470,000 media records between them. I wanted to find one photo of a lighthouse. I remembered the island where I took it, but I had no idea what year it was. If I could just drag a map over to the island, open the photo and see what else I took that day, I could save myself a lot of scrolling.

I wanted to do that in a browser on both my computer and my phone. Photos already did a good job managing the images, GPS data and thumbnails. Why not use what it already had and build a map around it?

I gave myself one ground rule. **Leave the Synology Photos service, original images, EXIF and database intact, and let the existing package keep running as usual.** All I wanted was another way to browse my own library.

## After the first dots appeared

I started by looking into why a photo could land a few hundred meters away when I switched basemaps. I briefly considered rewriting GPS coordinates in bulk. In the end, I left the original coordinates alone and worked on the map side.

For the record, I blame ChatGPT for the API rabbit hole. There was plenty of API information online, but it still sent me off to open the web app, inspect the requests and try each one on my own NAS. Photo lists, thumbnails, GPS, personal space, shared space. Maybe I'd just burned through my quota and was stuck in Instant mode. Otherwise, this project would've shipped ten days earlier.

Of course, the testing turned up something. I removed the GPS data from a test photo. Photos reported a change, but when I looked up the details, I still got the old coordinates. The notification had arrived before the details caught up. Once the first map worked, I hit a more practical problem. A few new photos shouldn't mean scanning hundreds of thousands of records every time I open the map. I kept the index in the browser, made routine updates fetch changes, and added a way to save the index to the NAS in chunks so I could pick up on another device.

## What I took away

Looking back, I learned the most from the things I had to try for myself. When the first dot appeared on the map, I thought I was almost done. What I really wanted was to open it just as easily the next day and keep browsing when I switched devices. If you ask me what went into this project, I'd still put “typing and talking” ahead of JavaScript, MapLibre and IndexedDB.

If you've read this far and thought, “Well, that's all there is to it,” send this article or the project link to your AI assistant and ask it what it thinks the work was really worth. Hey, let me be a little proud of this one. [ChiZMAP project](https://github.com/imJIANGZiYa/chizmap)
