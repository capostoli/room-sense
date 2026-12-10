# Room scan research: from photos to a 3D room

Date: 2026-12-10. Status: research only. No code in the repo uses these results yet.

Question from the owner: "Research how we can turn these photos into a 3D scan. Look how others are doing this, especially with house tours."

How to read this document:

- The findings come from one research pass with web search. The pages were read on 2026-12-10.
- "nv" means "not verified on the page". The claim was seen only in search result text.
- Prices and product features change. Read the source page before you use a value.

## Main finding

No product and no browser-ready model builds a metric room from a small number of flat wall photos. House tour products get the scale from one of three sources: LiDAR, a 360 camera on a tripod, or a cloud step with a human drafter.

What the acoustics model needs from a scan:

1. Room dimensions, correct to approximately 5 to 10 percent.
2. The finish of each surface.
3. Windows, doors, rugs, and curtains with an approximate area.
4. Counts of soft furniture and people.
5. Optional: a realistic 3D look of the room.

## A. Products

| Name | Input | Output and accuracy claim | LiDAR necessary | API or export for third parties | Price | Source |
|---|---|---|---|---|---|---|
| Matterport | Pro2 or Pro3 camera, supported 360 cameras, iOS and Android phones. Cortex AI builds the 3D result (nv) | Hosted 3D tour and mesh. Add-ons: schematic floor plan, MatterPak, E57 (pro cameras only), OBJ. Pro3: ±20 mm at 10 m. Phone LiDAR: ±100 to 200 mm | No. The Pro3 has LiDAR | SDK and APIs. On the Professional plan the API and SDK are "Sold separately". No public API price | Free: 1 active space. Pro3 package $1,995 plus subscription | https://matterport.com/plans , https://matterport.com/developers , https://matterport.com/blog/lidar-accuracy |
| Zillow 3D Home | Phone panoramas (tour only), or a supported 360 camera | Virtual tour. Interactive floor plan only with a 360 camera | No | None found | Free | https://apps.apple.com/us/app/zillow-3d-home/id1265223425 |
| CubiCasa | Phone walk-through scan, 5 to 10 minutes | 2D plan with room labels and dimensions, 3D plan, CAD files. "average accuracy has been tested to be 95-97%". Delivery in less than 24 hours | No. LiDAR gives "higher precision" | API documentation link, order integration. No public API price | First 2D plan free | https://www.cubi.casa/ |
| iGUIDE PLANIX | Dedicated camera: time-of-flight lidar plus Ricoh THETA Z1 | Floor plans and 3D tour. Lidar uncertainty ±1 cm. DWG, DXF, ESX exports (nv) | Built in | No public API found (nv) | Hardware, price not checked | https://goiguide.com/planix-specs |
| Giraffe360 | Dedicated camera on subscription | Photos, floor plans, virtual tour, point cloud. "98%" accuracy (nv) | Built in (nv) | Project data by API keys on the camera plan | No price on the US page | https://www.giraffe360.com/us/price |
| Ricoh360 Tours | 360 camera photos | 360 tour. Floor plan generator "$20/each" | No | Not on the pricing page | Free $0. Pro $39 each month | https://ricoh360.com/tours/pricing/ |
| Asteroom | Phone on a rotator kit with a fisheye lens, or a 360 camera | 360 tour, 3D dollhouse, 2D floor plan, made as a paid service | No | None found | Kit $109.99. $59 for each tour | https://shop.asteroom.com/ |
| Apple RoomPlan | Live scan with a LiDAR iPhone or iPad, iOS 16 or later | Parametric room: walls, doors, windows, openings, floors, objects. USDZ export. The room data can be written as JSON. Apple paper: 95 % precision and recall for walls and windows, 90 % for doors | Yes | Native framework only. A web app gets the data as an exported file | Free | https://developer.apple.com/documentation/roomplan/capturedroom , https://machinelearning.apple.com/research/roomplan |
| Polycam | LiDAR capture, or photos and video (free: 150 images for each capture) | Mesh, Gaussian splat, measurements. Floor plans on the Business plan | No | Free plan exports GLTF only. Content API on Enterprise | Free. Basic $150 each year | https://poly.cam/pricing |
| Scaniverse (Niantic Spatial) | Phone scan, iOS 16.6 or later | Gaussian splat or mesh, processed on the device | No | Export in SPZ, PLY, GLB, FBX, USDZ | Free tier for personal scans | https://apps.apple.com/us/app/scaniverse-3d-scanner/id1541433223 |
| Luma 3D Capture | Video from an iPhone 11 or newer | NeRF and Gaussian splat scenes, meshes. Cloud processing | No | Export to Unreal, Unity, USDZ | Free | https://apps.apple.com/us/app/id1615849914 |
| magicplan | LiDAR scan on iOS Pro devices, or manual and laser entry | Floor plan, PDF reports | Optional | "API access for custom integrations" | Price for each project | https://www.magicplan.app/pricing |
| Canvas, now Twindo (Occipital) | iPhone or iPad LiDAR scan | CAD and BIM files from a service with human review. "Up to 99% accuracy" | Yes | No public SDK or API on the page | $0.22 to $0.26 for each sq ft | https://www.twindo.com/pricing/ |
| IKEA Kreativ | LiDAR "Full Room Scan", or photo methods on other phones | Room model, usable only in IKEA | No | None | Free | https://www.ikea.com/us/en/customer-service/knowledge/articles/e86d70g6-3673-4306-b373-20f7cg7fd5ed.html |
| Amazon View in Your Room, Wayfair View in Room | Live camera or one saved room photo | AR product overlay. No room model (nv) | No | None (nv) | Free | https://techcrunch.com/2023/07/25/wayfairs-new-app-uses-generative-ai-to-transform-your-space/ |

## B. Methods from research and open source

| Name | Input | Metric scale | Licence | Size | Runs in a browser | Source |
|---|---|---|---|---|---|---|
| HorizonNet | One aligned 360 panorama | No | MIT | Not stated | No port found | https://github.com/sunset1995/HorizonNet |
| LGT-Net | One 360 panorama | No (nv) | MIT | Not stated | No port found | https://github.com/zhigangjiang/LGT-Net |
| RoomFormer | Top-down density map of a point cloud, not photos | Only if the point cloud is metric | MIT | Not stated | No | https://github.com/ywyue/RoomFormer |
| Plane-DUSt3R | A small number of normal photos with no camera positions | Not verified | Built on DUSt3R, non-commercial (nv) | nv | No | https://arxiv.org/abs/2502.16779 |
| SpatialLM | Point cloud, for example from video | Follows the point cloud | Weights CC BY-NC 4.0 (nv) | nv | No | https://github.com/manycore-research/SpatialLM |
| Depth Anything V2 | One image | Relative depth (nv) | Small: Apache 2.0. Base and Large: CC BY-NC 4.0 (nv) | Small ONNX 19 to 99 MB | Yes, with transformers.js | https://huggingface.co/onnx-community/depth-anything-v2-small |
| Depth Anything 3 | One image, many views, or video | Only the metric and nested models | Small, Base, Metric, Mono: Apache 2.0. Large, Giant, Nested: CC BY-NC 4.0 | 0.08 to 1.40 billion parameters | No official port | https://github.com/ByteDance-Seed/Depth-Anything-3 |
| Apple Depth Pro | One image | Yes, with focal length | Apple licence. It does not state commercial use | ONNX 600 MB to 3.8 GB | Partly. ONNX files exist, no demo found | https://huggingface.co/onnx-community/DepthPro-ONNX |
| Metric3D v2 | One image, focal length helps | Yes | BSD 2-clause code. Commercial use: contact the authors | ViT-S to giant | ONNX exists. No browser demo found | https://github.com/YvanYin/Metric3D |
| UniDepth V2 | One image | Yes | CC BY-NC 4.0 | ViT-S, B, L | No | https://github.com/lpiccinelli-eth/UniDepth |
| MoGe-2 | One image | Yes, metric point map | MIT | 35, 104, 326 million parameters | Partly. Official ONNX, no browser demo found | https://github.com/microsoft/MoGe |
| DUSt3R | Image pairs or sets | No (nv) | CC BY-NC-SA 4.0 (nv) | ViT-L | No | https://github.com/naver/dust3r |
| MASt3R | Image pairs or sets | Has a metric checkpoint | CC BY-NC-SA 4.0 | ViT-L encoder | No | https://github.com/naver/mast3r |
| VGGT | One to hundreds of views | Not stated on the page | A commercial variant exists | 1 billion parameters | No | https://huggingface.co/facebook/VGGT-1B-Commercial |
| MapAnything | Images plus optional poses, depth, intrinsics | Yes | Apache 2.0 variant | 1 billion parameters | No | https://huggingface.co/facebook/map-anything-apache |
| 3D Gaussian splatting (Inria) | Photos with camera positions | No | Research and evaluation only | Not applicable | No | https://github.com/graphdeco-inria/gaussian-splatting/blob/main/LICENSE.md |
| gsplat | Photos with camera positions | No | Apache 2.0 | Not applicable | No, CUDA | https://github.com/nerfstudio-project/gsplat |
| Brush | COLMAP or Nerfstudio data | No | Apache 2.0 | Not applicable | Yes, trains in Chrome and Edge | https://github.com/ArthurBrussee/brush |
| AnySplat | Photos with no camera positions | Not stated | MIT | 1 billion parameters | No | https://huggingface.co/lhjiang/anysplat |

## C. Other findings

### Show a scan in the browser

- Spark (`@sparkjsdev/spark`, MIT) loads PLY, SPZ, SPLAT, KSPLAT, and SOG files with WebGL2. It needs three.js r180 or later. Room Sense has three 0.187. Source: https://github.com/sparkjsdev/spark
- The drei `<Splat>` component reads only `.splat` files. Source: https://drei.docs.pmnd.rs/abstractions/splat
- `@mkkellogg/gaussian-splats-3d` is "no longer in active development". Source: https://github.com/mkkellogg/GaussianSplats3D
- The SPZ format is MIT and "around 10x smaller" than PLY. Source: https://github.com/nianticlabs/spz
- A user can make a scan in Scaniverse (free SPZ and PLY export) and upload the file to a static web app. The free Polycam plan exports GLTF only.

### Capture from the browser (WebXR)

- Depth sensing: Chrome on Android, Edge, Samsung Internet. Not Safari, not iOS. Source: https://caniuse.com/wf-webxr-depth-sensing
- The Meta Quest browser supports plane detection. The planes come from the Space Setup of the user. Source: https://developers.meta.com/horizon/documentation/web/webxr-mixed-reality/
- Safari on iOS has no WebXR (nv).
- Result: a page can read room rectangles on a Quest headset. On an ARCore Android phone the user can tap the room corners with a hit test. On an iPhone this is not possible.

### Import of an Apple RoomPlan scan

- `CapturedRoom` can be written as JSON. Each wall, door, window, and opening has `dimensions`, `transform`, and `category`. Source: https://developer.apple.com/documentation/roomplan/capturedroom/surface
- Free apps export the data. RoomTrace exports PDF, DXF, JSON, USDZ. Source: https://apps.apple.com/us/app/roomtrace/id6762636021
- The three.js `USDLoader` reads USDA, USDC, and USDZ files. Source: https://threejs.org/docs/pages/USDLoader.html
- Not tested: a real RoomPlan file in the three.js loader, and the JSON layout that each app writes.

### Vision language models for the semantic part

- VSI-Bench (indoor video), room size score: Gemini 1.5 Pro 43.6, GPT-4o 38.2, humans 45.9. Source: https://arxiv.org/html/2412.14171
- Q-Spatial Bench (one image): a prompt that makes the model use a reference object increased the success rate by 20 to 40 points. Source: https://arxiv.org/abs/2409.09788
- Anthropic says that coordinate and position outputs are approximate. Source: https://platform.claude.com/docs/en/build-with-claude/vision
- Conclusion: a vision model is a good tool for finishes, openings, and furniture counts. Do not use it as the source of metric room dimensions. Measured geometry plus a vision model is better than a vision model alone.
- A static site cannot hide an API key. The user must type a key of their own, or the app must have a small server.

## D. Options for Room Sense, in the sequence of value for effort

| # | Option | What the user does | What the app gets | What it needs | Effort | Main risk |
|---|---|---|---|---|---|---|
| 1 | Import a RoomPlan scan (USDZ or JSON) | Scans the room with a free LiDAR iPhone app and uploads the file | Metric sizes and positions of walls, doors, windows, openings. Furniture boxes by category | A LiDAR iPhone or iPad. No server, no key | Medium | Only Pro iPhones have LiDAR. Each app can write a different file layout. No finishes, rugs, or curtains |
| 2 | Vision model reads the photos (Claude API) | Adds photos, starts a scan, checks the proposals | Finish of each surface. Windows, doors, rugs, curtains as a part of each surface. Counts of soft furniture and people | An API key from the user, or a small server | Small | Key handling in a public app. Errors in the materials. Not for metric sizes |
| 3 | Splat upload for a realistic look | Scans in Scaniverse, exports SPZ, uploads, aligns the scan to the box | A realistic 3D view. No acoustic data | Spark. Files of tens of MB | Medium | Alignment and scale. Large files on phones |
| 4 | Tap to measure with WebXR | Opens AR mode on an Android phone and taps the room corners | Width, depth, height | Chrome on Android or the Quest browser | Medium | No iPhone support |
| 5 | Metric depth model in the browser | Nothing new | An approximate distance to each wall | WebGPU and a model download of 100 MB or more | Large | Accuracy on flat wall photos is not proven. Download size. Licences |

Not possible without a GPU server: VGGT, MapAnything, Depth Anything 3 Giant, MASt3R.

## E. Recommendation

1. Build options 1 and 2 together. The RoomPlan import gives measured geometry, openings, and furniture with no server. The vision model fills in the finishes, rugs, curtains, and people from the photos.
2. Keep the typed dimensions as the fallback for users who have no LiDAR device.
3. Add option 3 only if the realistic look is important. A splat gives no acoustic data.
4. Do not try to build the geometry from the flat photos in the browser.
5. Before the import is built, test one real RoomPlan USDZ file and one JSON file in the three.js `USDLoader`.

## F. What was not verified

- The Matterport API price and the details of Cortex AI.
- The units of RoomPlan `dimensions`, the JSON layout of each export app, and if `USDLoader` reads a RoomPlan USDZ file.
- A wall length error for RoomPlan. Apple publishes none.
- If Chrome shipped plane detection, and mesh detection on Quest.
- If Scaniverse splats are metric without LiDAR, and the typical splat size for one room.
- The CORS rules for direct browser calls to the Claude API.
- Each item with the mark "nv".
