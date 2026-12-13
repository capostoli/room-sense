# Handoff

Last update: 2026-12-13.

- Repo: https://github.com/capostoli/room-sense (public)
- Live site: https://capostoli.github.io/room-sense/

State of the code:

- The work of 2026-12-13 (first section below) is the commit `4a22691`, "Turn the photo scan off in production and label the estimates". The owner said on 2026-12-13 to commit it and to push `main`. It was pushed on 2026-12-13. `origin/main` was then at `4a22691`.
- The deploy run 49165979320 for `4a22691` had the result `success`. The live site has this work: the photo scan is off there. See "Check of the deploy and of the live site" below.
- The commit after `4a22691` changes only this file and the status line of `docs/recommendation-plan.md`. It records the push and the check.
- Before that, `origin/main` was at `6749b1f`, pushed on 2026-12-10, with the photo scan on. The deploy run 48660461578 for `6749b1f` had the result `success`.

## Work on the recommendation plan, 2026-12-13

The owner asked for the implementation of `docs/recommendation-plan.md`. This section records what was done, what was not done, and why.

| Plan item | State | Where |
|---|---|---|
| P0.1 Hide the scan in production builds (option A) | Done and verified in a production build | `src/features.ts`, `src/ui/PhotoStep.tsx`, `src/state/scan.ts` |
| P0.2 One live photo scan | NOT done. It needs the API key and the room photos of the owner. | See "How to do the live scan" below |
| P0.3 API key for the session only, storage as an opt-in | Done and verified | `src/state/keyStorage.ts`, `src/state/scan.ts`, `src/ui/PhotoStep.tsx` |
| P0.4 Values that are not verified | Done as labels in all builds. The values stay in the sound model. | `src/data/devices.ts`, `src/ui/DevicePanel.tsx` |
| P0.5 The word "estimate" in each result view | Done and verified | `src/App.tsx`, `src/ui/DevicePanel.tsx`, `src/ui/SceneOverlay.tsx`, `src/ui/Scene3D.tsx`, `src/ui/RoomPanel.tsx`, `src/ui/insights.ts` |
| P0.6 Deploy workflow and live console after each change | Done for the push of `4a22691` | See "Check of the deploy and of the live site" below |
| P1 Validation in real rooms | NOT done. It needs measurements with a microphone. | |
| P2 Real RoomPlan file, scan fixture from a live scan | NOT done. It needs a LiDAR device and the live scan. | |
| P3 Room size from video | NOT done. It is an experiment that needs room videos. | |
| P4 Bundle | Done. The 3D view is a separate part of the build. | `src/App.tsx` |
| P4 Desk model | Done and verified | `src/ui/deskSupport.ts`, `src/ui/deviceModels/furniture.tsx`, `src/ui/Scene3D.tsx` |
| P4 Repeated object types | Done | `applyProposal` in `src/scan/proposal.ts` |
| P4 Rooms that are not rectangular | No change. The warning of the RoomPlan import stays. | |

What each change does:

- **Scan switch.** `PHOTO_SCAN_ENABLED` is true in a development build. In a production build it is true only if the build step has `VITE_PHOTO_SCAN=on`. With the scan off, the photo step shows no key field and no scan button, and `scanPhotos` does nothing. The import of a RoomPlan file stays. The workflow `deploy.yml` did not change: the next deploy has the scan off.
- **Key storage.** The key is in the memory of the page by default. "Remember the key on this computer" keeps the key and a mark in `localStorage`. A key with no mark (from the version of 2026-12-10) is deleted when the page loads. A build with the scan off deletes each kept key, because the user then has no button to remove it.
- **Scan cost.** After a scan, the photo step shows the input and output tokens from `response.usage` and an estimate of the cost at the list price of `claude-opus-5-5` ($4 and $20 for each million tokens, recorded 2026-11-03). It shows no cost if a fallback model gave the answer. This part was added to make the cost record of P0.2 possible. It was not in the plan as an item. No estimate shows before a scan: no measured number is available for that.
- **Labels for values that are not verified.** A value with `verified: false` has a "Not verified" label. The device data has a notice with the names of these values. Each device in the comparison shows their quantity. The comparison table shows "(not verified)" on the maximum level. This applies to all values with `verified: false`, not only to the RTINGS values: for example the maker values of the JBL Clip 5 and the Edifier R1280T.
- **Bundle.** `App.tsx` loads `Scene3D` with a dynamic import. The download starts with the page. A message shows in the place of the 3D view until the code is ready, and a different message shows if the code does not load.
- **Desk.** For a device of the category `pc-speakers` or `monitor`, the 3D view draws a desk below the components with the roles `main`, `left`, and `right`. The desk top is at the lowest bottom of these components. The desk has a minimum size of 1.2 m x 0.6 m and a maximum size of 2.4 m x 1.0 m, and it stays in the room. There is no desk if the top is lower than 0.3 m. The desk has no saved state and no effect on the sound model.
- **Repeated object types.** When the user keeps the present people and furniture, `applyProposal` adds the quantity of a scan to the line of the same type. The quantity stays at or below `MAX_OBJECT_COUNT`.
- **Page height.** The hidden labels of the compact fields made the page longer than the window (2026 px at a window height of 1000 px), and the page could scroll away from the header. `.column` now has `position: relative`. This was not in the plan. It was found during the browser check.

### Verification of the work of 2026-12-13

Commands, run in the repo folder on 2026-12-13 on the final code:

| Command | Result |
|---|---|
| `npm ci` | `added 114 packages`, `found 0 vulnerabilities`. The folder `node_modules` was absent at the start. |
| `npx tsc --noEmit` | exit 0 |
| `npx vitest run` | `Test Files 10 passed (10)`, `Tests 130 passed (130)`. Before the work: 7 files, 106 tests. |
| `npm run build` | exit 0. Main part 313.26 kB (before: 1,295.72 kB). 3D view 984.44 kB. Scan code 446.83 kB. The size warning stays for the 3D view. |
| Search of `dist/assets/index-*.js` for "Scan the photos", "Anthropic API key", `claudeVision`, `VITE_PHOTO_SCAN` | 0 results each. The main part of the production build has no scan UI and does not refer to the scan code. The build still writes the file `claudeVision-*.js` to `dist/assets`. No page loads it. It has the public Anthropic SDK and the scan request, and no key. |

Browser checks in the Browser pane of the Claude desktop app, development server on port 5173 and production preview on port 5174. The key was the text `sk-test-not-a-real-key`.

| Check | Result |
|---|---|
| Development build, a key in `localStorage` with no mark, then page load | The key was deleted. The key field was empty. |
| Development build, type a key | `localStorage` and `sessionStorage` had no key. |
| Select "Remember the key on this computer" | `localStorage` had the key and the mark `room-sense-anthropic-key-remember`. The help text changed to the text about the browser storage. |
| Page load with the kept key | The key field had the key. The mark was on. |
| "Remove the key" | Key field empty, mark off, no key in `localStorage`. |
| Bathroom room, device panel | "Uses 5 values that are not verified" (Clip 5), 2 (Charge 6), 4 (SoundLink Flex). Table row: "83.8 dB (not verified)", "89.1 dB (not verified)", "84.5 dB (not verified)". Notice for the Clip 5 with the five value names. Five "Not verified" labels. |
| Wording | Header: "All results are model estimates, not measurements." Table: "Estimate at maximum volume". Heading: "Estimate of what you hear with A: JBL Clip 5". Map legend: "Estimate of the level in dB SPL at ear height, at maximum volume." Chart title: "Estimate of the reverberation time for each octave band". |
| Desk room, setups A, B, and C (screenshots) | A desk shows below the monitor, the Pebble speakers, and the Z407 satellites. The monitor stand is on the desk top. The setup marks are on the desk top. The Z407 subwoofer is on the floor below the desk. |
| Page height at 1600 x 1000 | `scrollHeight` 1000 after the change (2026 before). |
| Production build, a kept key with its mark, then page load | The key and the mark were deleted. |
| Production build, photo step | No key field and no scan button. Text: "The scan of photos is not available on this site at this time." Heading "Import a room scan file". |
| Production build, loaded files | `index`, `rolldown-runtime`, `Scene3D`. The scan code did not load. No `window.roomSense`. The 3D view showed the room. |
| Console | 0 errors in both builds. 1 warning from three.js (`THREE.Clock` deprecated), as before. |

Not verified in this work:

- **A live scan with the Anthropic API** (P0.2). The token and cost text of a scan was tested only as a function (`src/scan/scanCost.test.ts`), not with a live answer.
- **The scan review in the browser after the change to `applyProposal`.** The tests cover the function. No scan result was applied in the browser in this work.
- **The narrow viewport (390 x 844).** The checks ran at 800 x 600 and at 1600 x 1000.

### Check of the deploy and of the live site

Done on 2026-12-13, after the push of `4a22691`.

| Check | Result |
|---|---|
| `git push origin main` | `6749b1f..4a22691  main -> main`. After `git fetch origin`, local `main` and `origin/main` were at `4a22691`. |
| Workflow "Test and deploy to GitHub Pages", run 49165979320 (GitHub API, no `gh`) | `completed`, `success`, for `4a22691`. About 70 seconds. |
| Live site, files that the page loads | `index-DtcOgLSV.js`, `rolldown-runtime-BLXQ4ufn.js`, `Scene3D-D9ZnoGw9.js`. These are the names of the local build. The scan code did not load. |
| Live site, photo step | No key field and no scan button. Text: "The scan of photos is not available on this site at this time." Heading "Import a room scan file". |
| Live site, other | Header text "All results are model estimates, not measurements." One canvas, and the 3D view showed the room. No `window.roomSense`. No key in `localStorage`. The page was as high as the window. |
| Live site, console | 0 errors. 1 warning from three.js (`THREE.Clock` deprecated), as before. |

The Browser pane had no kept key for the live site, so the delete of a kept key was not seen on the live site. It was verified in the local production build (table above).

One test expectation changed, because the behavior changed on purpose: `src/scan/proposal.test.ts`, "keeps the present items when the user does not replace them", expected five object lines (two of the room and three of the scan). It now expects four lines, with two seated persons in one line. One new test in `src/ui/deskSupport.test.ts` first failed on a rounding difference (0.5999999999999999 against 0.6). The test now has a tolerance of 1e-9. The code did not change for this.

### How to do the live scan (P0.2)

1. Run `npm run dev` and open http://localhost:5173. A development build has the scan.
2. Add 3 to 5 photos of a real room and give each photo its surface.
3. Type an Anthropic API key and select "Scan the photos".
4. Record: an error message if there is one, the quality of the proposals, and the token and cost line below the scan button.
5. If the API rejects the `fallbacks` beta, remove the lines `betas` and `fallbacks` in `src/scan/claudeVision.ts`.
6. After a correct result: add `VITE_PHOTO_SCAN: on` as an environment variable of the build step in `.github/workflows/deploy.yml`, and change the limits in `README.md`.

## Work on the branch `claude/scan-step-height-pan-models-9a95a3`

The owner asked for the merge into `main` on 2026-12-10. Local `main` was a fast-forward to this branch. The push of `main` was done on 2026-12-10, after this section was written (see "State of the code" above).

Merge, run in the main checkout on 2026-12-10:

| Command | Result |
|---|---|
| `git fetch origin`, then a comparison of `main` and `origin/main` | Both at `30af91f`. The main checkout was clean. |
| `git merge --ff-only claude/scan-step-height-pan-models-9a95a3` | Fast-forward from `30af91f` to `c8eba5f`. No merge commit. |
| `npm install` | `found 0 vulnerabilities`. `package-lock.json` did not change. |
| `npx tsc --noEmit` | exit 0 |
| `npm test` | `Test Files 7 passed (7)`, `Tests 106 passed (106)` |
| `npm run build` | `built in 949ms`, exit 0 |

| Item | State | Commit |
|---|---|---|
| 3. Camera pan, drag mode control, view reset | Done and verified | `18cbeac` |
| Research: room scans from photos (`docs/room-scan-research.md`) | Done | `8580ae5` |
| 1. Height change by drag | Done and verified | `0330fd2` |
| 4. Devices look like their physical equivalents | Done and verified | `97d7774` |
| 2. "Add photos of your room" as the first step, with a scan | Done. Verified with fixed sample results. The live scan and a real RoomPlan file were NOT verified. | `2630498` and the last commit of the branch |

What item 2 has:

- The first card of the left panel is "1. Add photos of your room": add photos, thumbnails, one surface for each photo. The example rooms are below it, as "Living room", "Bathroom", "Desk".
- Photo scan with the Claude API from the browser, with a key that the user types (`src/scan/claudeVision.ts`).
- Import of an Apple RoomPlan scan file (`src/scan/roomPlan.ts`).
- A review of the proposals: the user changes them and applies them (`src/ui/ScanReview.tsx`).
- The manual path stays: all steps work with no scan and no key.
- The owner answered the scan question with "give me all the options". For this reason the branch has the photo scan, the file import, and the manual path.

### Final verification of the branch

Commands, run in the worktree on 2026-12-10 on the final code:

| Command | Result |
|---|---|
| `npx tsc --noEmit` | exit 0, no messages |
| `npx vitest run` | `Test Files 7 passed (7)`, `Tests 106 passed (106)` |
| `npm run build` | `built in 776ms`, exit 0. Main chunk 1,295.72 kB. The scan code is a separate chunk of 446.45 kB that loads when a scan starts. The size warning stays. |

The browser checks for items 3 and 1 ran again on the final code at 1600 x 1000, with 0 console errors:

| Check | Result |
|---|---|
| Rotate mode: left drag, right drag | Left: target moved 0, camera moved 9.84 m. Right: target moved 1.50 m. |
| Pan mode: left drag, right drag | Left: target moved 1.59 m. Right: target moved 0.001 m, camera moved 7.79 m. |
| "Reset view", two times | Target error 0, camera error 0. |
| Pan limit | Target stopped at (1.981, 0, -2.438), a corner of the living room box. |
| Object drags | Normal drags changed only `x` and `y`. Handle drags and Shift drags changed only `z`. Limits 2.388 and 0.05. Camera moved 0. |

### Verification of item 2

Browser checks with Playwright, dev server on port 5183, at 1600 x 1000 and at 390 x 844. The scan request did not go to the network: Playwright answered it with a fixed sample result. The key was the text `sk-test-not-a-real-key`. The photos were three drawings that a script made.

| Check | Result |
|---|---|
| Headings of the left panel | "1. Add photos of your room", "Or start with an example room", "2. Measurements", "3. Surfaces". Right panel: "4. Choose devices to compare", "5. Put the device in the room". |
| Example rooms | Buttons "Living room", "Bathroom", "Desk" in that sequence. Each button loaded its room and its three devices. |
| Add three photos | Three thumbnails loaded. |
| Surfaces | Photo 1 to the floor, photo 2 to the front wall, then photo 3 to the front wall: photo 2 got "No surface". One surface has one photo. |
| Page reload | The photos and their surfaces stayed (floor, left wall, front wall). The 3D view showed them on the surfaces (screenshot). |
| Scan button | Disabled with no photos and with no key. The hint text says what is absent. |
| Text before a scan | "A scan sends your photos to the Anthropic API. It uses your Anthropic API key, and Anthropic bills the scan to that key. The key stays in this browser. If you do not start a scan, your photos stay in this browser." |
| Scan request | `POST https://api.anthropic.com/v1/messages`, model `claude-opus-5-5`, `max_tokens` 16000, `output_config.effort` "medium", `output_config.format.type` "json_schema" with 21 finish ids, `fallbacks` "default" with the beta header `server-side-fallback-2026-07-01`, header `anthropic-dangerous-direct-browser-access: true`, three base64 JPEG images, one caption for each photo with its surface. The key was in the `Authorization` header (the SDK does this). No `thinking` field and no `tool_choice`. |
| Review of the sample result | 6 finishes, 4 items, 2 object lines. 2 corrections: the item with the finish "gold-leaf" and the quantity of -1 were removed. The mark on the room size was off. The room did not change before "Apply". |
| Changes by the user, then "Apply to the room" | Floor changed to tile, the door line removed, the rug set to 100 sq ft, the size confirmed. Stored room: size 4.1 x 5.2 x 2.5 m, floor `tile-glazed`, left wall `brick`, items Window 2.42 m², Curtains 0.97 m², Rug 9.29 m², objects 3 seats and 2 pieces of wood furniture. Message "The scan results are in the room." |
| Import of a sample RoomPlan file, present items kept, size confirmed | Stored room: size 4 x 5 x 2.4 m, 6 items (3 from before, 2 windows, 1 door), 4 object lines. The listener and all devices were in the new room. |
| A JSON file that is not a scan | "The file is not a RoomPlan scan: it has less than two walls." No "Apply" button. |
| A file that is not JSON | "The file "floor.jpg" is not a JSON file." |
| Status 401 from the API | "Anthropic did not accept the API key. Make sure that the key is correct." |
| Key storage | The key was in `localStorage` under `room-sense-anthropic-key`, and not in `room-sense-v1`. "Remove the key from this browser" deleted it. |
| Photos of version 0.1.0 | Two photos with the old keys (`room-sense-photo-front`, `room-sense-photo-floor`) loaded with their surfaces. After the load, storage had two `room-sense-photo-v2-<id>` entries and the index `room-sense-photos-v2`. The old keys were gone. |
| Console | 0 errors, but for one line that the browser writes for the status 401 of that check. |
| Narrow viewport | No horizontal page scroll. |
| Production build (`npm run preview`, port 5184) | First heading "1. Add photos of your room". No `window.roomSense`. The scan chunk loaded when the scan started. The sample scan filled the review and "Apply" changed the room. 0 console errors. |

Not verified:

- **A live scan with the Anthropic API.** `ANTHROPIC_API_KEY` is not set on this computer, and the owner gave no key and no room photo. The request form comes from the documentation of the SDK and was type-checked against SDK 1.20.0. It is possible that the live API rejects a part of the request (for example the `fallbacks` beta) or that the browser call fails for a reason that a fixed answer cannot show.
- **A RoomPlan file from a real scan.** No LiDAR device and no real file were available.

### First verification of items 3 and 1

Commands, run in the worktree on 2026-12-10 after item 1:

| Command | Result |
|---|---|
| `npx tsc --noEmit` | exit 0, no messages |
| `npx vitest run` | `Test Files 3 passed (3)`, `Tests 65 passed (65)` |
| `npm run build` | `built in 1.36s`, exit 0. The warning for the 1.25 MB bundle stays. |

Browser checks with Playwright, dev server on port 5183, at 1600 x 1000 and at 390 x 844. 0 console errors in each run. The check scripts are not in the repo.

| Check (item 3) | Result at 1600 x 1000 |
|---|---|
| Rotate mode, left drag | Camera moved 4.74 m. Target moved 0. |
| Rotate mode, right drag | Target moved 0.82 m. |
| "Reset view" | Target error 0. Camera error 0. |
| Pan mode, left drag | Target moved 0.87 m. |
| Pan mode, right drag | Camera moved 3.89 m. Target moved 0. |
| Pan limit, six long drags to one side | Target stopped at (0.762, 0, -1.219), a corner of the room box. |
| Pan mode, left drag on the listener | Listener moved from (0.76, 1.90) to (1.10, 2.08). Camera moved 0. |
| Right drag that starts on the listener | Listener moved 0. Camera moved 2.99 m. |
| Arrow keys with the focus on the 3D view | Left, two times: target moved 0.55 m. Up: 0.28 m. |
| Pointer across the floor, and room width 5 ft to 6 ft | Target moved 0 (a pan stays). |
| 390 x 844 | Pan left drag 0.64 m. Rotate right drag 0.42 m. Reset error 0. No horizontal page scroll. |

| Check (item 1) | Result at 1600 x 1000 |
|---|---|
| Listener, normal drag | (0.76, 1.90, 1.60) to (0.961, 1.994, 1.60). `z` did not change. |
| Listener, drag on the handle | `z` 1.60 to 1.257. `x` and `y` did not change. |
| Listener, Shift and drag on the body | `z` 1.257 to 1.525. `x` and `y` did not change. |
| Listener, handle drag far up, then far down | `z` 2.388 (room height 2.438 less 0.05), then 0.05. |
| Soundbar, normal drag | (1.98, 0.20, 0.60) to (2.873, 0.802, 0.60). `z` did not change. |
| Soundbar, drag on the handle | `z` 0.60 to 1.458. `x` and `y` did not change. |
| Soundbar, Shift and drag on the body | `z` 1.458 to 0.812. `x` and `y` did not change. |
| Cursor | `ns-resize` on the handle and in a height drag. `grab` on the body. |
| Label in a height drag (screenshot) | "Soundbar, height 4.78 ft". |
| Height field in the panel after the drags | 2.66 ft. Stored value 0.812 m = 2.66 ft. |
| Camera during the object drags | Moved 0. |
| 390 x 844 | The same checks passed. |

### Verification of item 4

Commands, run in the worktree on 2026-12-10 after item 4:

| Command | Result |
|---|---|
| `npx tsc --noEmit` | exit 0, no messages |
| `npx vitest run` | `Test Files 4 passed (4)`, `Tests 68 passed (68)` |
| `npm run build` | `built in 639ms`, exit 0. The warning for the bundle size stays (1.27 MB). |
| Search of `dist/assets/*.js` for `roomSense` and `modelBoxes` | 0 results. The production build does not have the development hook. |

Browser checks with Playwright, dev server on port 5183, 0 console errors in each run:

| Check | Result |
|---|---|
| Screenshots of the three example rooms at 1600 x 1000, each with setups A, B, and C | Each device shows its own form: Clip 5 with the loop, Charge 6 cylinder, SoundLink Flex slab, the three Sony bars, the two Sony subwoofers with grille and port, the rear speakers, the Dell monitor on its stand, the Pebble spheres with the face up, the Z407 satellites and subwoofer. |
| Close screenshots of all 13 catalog devices (19 components) | Each form agrees with the product page of the maker. The Go 4, the Bar 8, the Insignia bar, and the Edifier speakers are not in an example room. They were selected in setup A. |
| Direction | The Pebble speakers in the desk room have directions of 33 and 327 degrees. Their driver faces and the floor arrows point to the listener. |
| Setup identity | The floor mark and the label marker are blue for A, orange for B, and green for C. |
| Size of each model against `sizeM` (measured from the vertices of the model in the browser) | 21 components measured. All are in the `sizeM` box with a maximum of 0.8 mm outside, but for the parts in deviation 13. |
| Drags of item 1 with the new models, 1600 x 1000 and 390 x 844 | Normal drags changed only `x` and `y`. Handle drags and Shift drags changed only `z`. Limits 2.388 and 0.05. Camera moved 0. |

Measured model sizes that are not equal to `sizeM` (millimetres):

| Component | Model | `sizeM` | Cause |
|---|---|---|---|
| JBL Charge 6 | 228.8 x 114.3 x 94 | 228.8 x 98.5 x 94 | The strap is 15.8 mm above the box. |
| Dell S2725H | 609.6 x 450 x 170 | 609.6 x 360 x 50 | The stand: 90 mm below, 90 mm behind, and 30 mm in front of the panel box. |
| Edifier R1280T, right speaker | 149 x 234 x 196 | 146 x 234 x 196 | The knobs are 3 mm out of the side panel. |
| Creative Pebble V3 | 118 x 117.9 x 117.9 | 123 x 120 x 118 | The body is a sphere with the smallest dimension as its diameter. |

### Notes from this work

- The first version of the handle covered the centre of a thin object when the camera was far away. A normal drag on the soundbar then changed the height. The handle is now fully above the object.
- After "Reset view", the damping of the camera controls continued the last motion. The reset now clears that motion first.
- The 3D view element (`.scene`) has the attributes `data-view-target` and `data-view-camera`. Browser checks read the camera state from them.
- The Playwright browser is a window on the desktop. When another window covers it, the page gets no animation frames and a check gives wrong numbers. A check must wait on `requestAnimationFrame`, and it must call `page.bringToFront()` first.
- Port 5173 was in use by another session. This worktree used port 5183 (`npm run dev -- --port 5183`).
- The first scan in the dev server loaded the page again: Vite found the Anthropic SDK late. `optimizeDeps.include` in `vite.config.ts` prevents this.
- React runs the start effect two times in a development build. The first version of the photo migration then made each photo two times. `usePhotos.load` now runs one time for each page.
- The SDK sends the API key in the `Authorization` header, not in `x-api-key`. The first version of the check script looked at the wrong header.

Changes to the browser check scripts during the work. The scripts are not in the repo and are not the Vitest tests. A reviewer must know about these changes, because each one changed what a check looked at:

- Item 1, handle position: the script first looked for the handle 12 px above its anchor. After the handle moved fully above the object (a change of the app), the script uses 20 px.
- Item 1, cursor on the body: the first test point was 21 px from the centre of a grab area with a radius of 24 px, and the cursor was not "grab" there. The point moved to 9 px from the centre. The cause at the first point was not examined more.
- Item 2, key header: the expected header changed from `x-api-key` to `Authorization`, after a look at the SDK source (`client.js`, `apiKeyAuth`).
- Items 3 and 1: the first runs used fixed waits and gave wrong numbers when the browser window had no animation frames. The scripts now wait on animation frames. The numbers in this file come from the runs with that wait.
- The device models are in `src/ui/deviceModels/`. They use three.js primitives only. No 3D file and no product photo is in the repo. The colors are approximate and were selected by eye from the maker pages.
- A development build has `window.roomSense` (`src/ui/devTools.tsx`): `setView(position, lookAt)` sets the camera, and `modelBoxes()` gives the size of each device model. A production build does not have it.
- The camera can now come as near as 0.25 m to its target (before: 0.8 m). A small speaker was too small to see at 0.8 m.
- A light now stays at the camera (`Headlight` in `Scene3D.tsx`), so that black devices show on the dark walls.

## Goal of the product

A customer knows the rooms in their home. They have photos and measurements. The product shows the room in 3D and shows how an audio device will sound there, before the customer buys the device. Vision devices can come later.

The three example cases:

- Dave: a Bluetooth speaker in a bathroom (JBL Clip 5, JBL Charge 6, Bose SoundLink Flex).
- Mary: TV sound (soundbar only, soundbar with subwoofer, soundbar with subwoofer and rear speakers; Sony and Insignia).
- Luis: desk sound (monitor speakers, then PC speakers).

## Done in version 0.1.0

1. Repo and tools: Vite 8, React 19, TypeScript 7, three.js with react-three-fiber, zustand, Vitest 5.
2. Acoustics engine in `src/acoustics/`, with no UI code:
   - reverberation time (Eyring and Sabine), Schroeder frequency, room constant, critical distance
   - room mode sum for the bass range
   - direct plus reverberant level (Hopkins-Stryker) above the transition frequency
   - image source reflections
   - device model: maximum level, frequency limits, directivity from driver size
   - listener metrics: level, bass reach, bass level, direct-to-reverberant ratio, clarity C50
3. Data in `src/data/`: 21 surface materials, 5 object types, 13 devices, 3 example rooms. Each value has its source.
4. UI: room setup, photo on each surface, 3D view with a sound map (bass, voice, treble) and reflection paths, device comparison (maximum of three), frequency chart with table view, findings in plain language, device data with sources.
5. GitHub: public repo, and a workflow (`.github/workflows/deploy.yml`) that runs the tests and the build on each push to `main` and then publishes `dist/` to GitHub Pages. The Pages source of the repo is "GitHub Actions".

## Verification of version 0.1.0

All commands were run in the repo folder on 2026-12-10.

| Command | Result |
|---|---|
| `npx tsc --noEmit` | exit 0, no messages |
| `npx vitest run` | `Test Files 2 passed (2)`, `Tests 50 passed (50)` |
| `npm run build` | `built in 530ms`, exit 0. One warning: the JavaScript bundle is 1.25 MB (three.js). |

Browser checks with Playwright at 1600 x 1000, dev server on port 5173:

| Check | Result |
|---|---|
| Console after page load | 0 errors. 1 warning from the three.js library (`THREE.Clock` deprecated). |
| 3D view | Room, sound map, device, listener, labels, and reflection paths are visible in the three example rooms. |
| Drag the listener in the 3D view | Stored position changed from (1.98, 3.40) to (3.43, 3.94). Height did not change. |
| Photo upload on the front wall | The photo showed on the wall. It was there after a page reload. "Remove photo" removed it. |
| Units | Width showed 3.0 m, then 10.0 ft. |
| Room width 10 ft to 14 ft | Reverberation time changed from 0.38 s to 0.41 s. |
| Floor finish carpet to tile | Reverberation time changed from 0.38 s to 1.25 s. |
| Chart table view | 10 rows. |
| Chart keyboard use | Arrow key showed the tooltip with one value for each device. |
| Remove a setup, then "Add a device" | 2 setups, then 3 setups with a device that was not in the comparison. |
| Height field and "Aim at listener" | Stored height 1.524 m for 5 ft. Stored direction 9 degrees. |
| Level readout on the floor | "Level at the pointer: 94 dB SPL". |

GitHub and deploy checks on 2026-12-10:

| Check | Result |
|---|---|
| Build served from a sub-folder (`http://127.0.0.1:5180/room-sense/`) | Page loaded with 0 console errors. Canvas, 3 setups, 3 chart lines, and the favicon were present. |
| `git push -u origin main` | exit 0, `[new branch] main -> main` |
| Workflow run 48607459215 for commit `bb3ef4f` | `completed`, `success`. All steps of the jobs `build` and `deploy` passed, `npm test` and `npm run build` included. |
| Live site https://capostoli.github.io/room-sense/ | Title "Room Sense", 0 console errors. The example rooms loaded. In the 3D canvas, 26 % of the pixels were scene content and 12 % were sound map colors. |
| GitHub API, repo data | `visibility: public`, `default_branch: main`, `has_pages: true` |
| GitHub API, commit emails | 2 commits. All author and committer emails are the private address that the user selected. No commit has the work address. |

Model numbers for the example rooms (from a temporary report, not in the repo):

| Room | Volume | Reverberation time (mid) | Transition frequency |
|---|---|---|---|
| Bathroom | 9.1 m³ | 1.12 s | 703 Hz |
| Living room | 47.1 m³ | 0.54 s | 214 Hz |
| Home office | 24.9 m³ | 0.38 s | 248 Hz |

## Deviations

1. **No web search for devices.** The catalog is a fixed file. A search feature needs a server, an API key, and a decision about the data source (see "Open decisions").
2. **No 3D model from photos.** A photo shows flat on the surface that the user selects.
3. **RTINGS values are not verified.** The RTINGS pages show the values only to members. The values in the catalog come from search result text. The app shows this on each value.
4. **Six maximum levels are estimates.** No measured value was found for the Sony HT-S40R, Insignia NS-HSB318, Dell S2725H, Creative Pebble V3, Logitech Z407, and Edifier R1280T. The estimate comes from the rated power (`src/data/splEstimate.ts`). The typical error of the fit is 2.1 dB.
5. **Assumed values.** Frequency range of the Dell monitor speakers (200 Hz to 15 kHz), crossover frequency of systems with a subwoofer (150 Hz), low limit of the Sony HT-S40R (same as the HT-S400), level of the rear speakers, some driver sizes. The app shows each one as "Assumed".
6. **One test expectation was wrong and I corrected it.** In `src/data/data.test.ts` I first expected the level difference between the JBL Charge 6 and the JBL Clip 5 in the bathroom to be equal to the difference of their maximum levels (5.3 dB). The model gives 6.3 dB. The cause is the directivity model: the smaller tweeter of the Charge 6 sends more sound to the sides, and that sound adds to the reverberant level. The test now expects a difference between 5.3 dB and 8.3 dB. The engine code did not change for this.
7. **The bass reach metric changed during the work.** The first version stopped at the first dip between room modes and gave 190 Hz for all speakers in the bathroom. The metric is now the lowest frequency where the level is not more than 10 dB below the mid-range level. A second metric, bass level from 40 to 160 Hz, was added.
8. **The Insignia NS-SBAR21F20 (2.1) is not in the catalog.** No frequency range and no measured level were found for it.
9. **The model was not compared with measurements.** See the limits in `README.md`.
10. **The first commit was rewritten before the push.** The user selected a private email address for the commits in this public repo. The commit was not pushed at that time. Its hash changed from `750e329` to `affea6f`. The Git email is set in the config of this repo only, not in the global config.

11. **Items 3, 1, and 4 came before item 2, and research came before the scan.** The owner did not select scan approach (a) or (b). The owner asked for research on 3D scans from photos first. The result is in `docs/room-scan-research.md`.
12. **The 3D view has attributes and a hook for browser checks.** `data-view-target` and `data-view-camera` are in all builds. `window.roomSense` is in development builds only. The brief did not ask for them.
13. **Some model parts are outside `sizeM`.** The brief says that `sizeM` stays the bounding box. `sizeM` is the body of the device. The strap of the JBL Charge 6 (15.8 mm), the stand of the Dell monitor, and the knobs of the Edifier R1280T (3 mm) are outside it. The size of the monitor stand is an assumption: the catalog source gives no stand dimensions.
14. **The Insignia NS-HSB318 model did not come from a product page.** Insignia no longer lists this model, and Best Buy showed only accessories for it. The model is a plain bar with a cloth front at the size from the user guide.
15. **Product colors.** Each model uses the first color that the maker page showed on 2026-12-10: white for the JBL Clip 5 and Go 4, black for the JBL Charge 6 and the Bose SoundLink Flex. "Black" in the models is dark grey, so that the form shows on the dark view.
16. **Two changes to the 3D view that the brief did not ask for.** The smallest camera distance changed from 0.8 m to 0.25 m, and a light at the camera was added. Both make the small and the black devices visible.

17. **The scan has three ways, not one of the two in the brief.** The brief asked for approach (a) or (b). The owner answered "give me all the options". The branch has the photo scan with the Claude API (approach a), the manual path (the base of approach b), and an import of Apple RoomPlan scan files. The RoomPlan import was not in the brief. It comes from the research.
18. **The live scan was not verified.** See "Not verified" above.
19. **The RoomPlan reader was not tested with a real file.** It was written from the Apple documentation. It has three assumptions: one sofa place for each 0.6 m of sofa width, each door is a hollow-core wood door, and the longer room dimension is the depth. Openings with no door and objects with no equivalent (for example a bed) are ignored, and the review says so.
20. **The scan uses the Anthropic SDK, the model `claude-opus-5-5`, and the `fallbacks` beta.** The `claude-api` skill gives these as the defaults. The package `@anthropic-ai/sdk` is a new dependency. It loads in a separate chunk only when a scan starts.
21. **The example rooms have new names and a new sequence.** "Living room", "Bathroom", "Desk". The living room is now the room that a new user sees. The ids did not change.
22. **The photo storage changed.** Version 0.1.0 kept one photo for each surface. Now there is a list of a maximum of 12 photos, each with a surface or no surface. Old photos migrate at the first load. The shape of the saved app state (`room-sense-v1`) did not change. The API key has its own storage key.
23. **Small changes outside the four items.** `src/data/limits.ts` has the room limits that the store and the scan check share. `vite.config.ts` has `optimizeDeps`. `SURFACE_LABELS` moved to `src/ui/surfaceLabels.ts`.

## Open decisions for a human

1. **Repo name.** `room-sense` is a working name. It includes sound and vision devices. The build uses relative paths, so the site continues to work after a change of the name. The link in `README.md` must then change.
2. **Device data source.** Measured data from review sites is not free to use. Options: a license, measurements of our own, or maker data only. This is more important now, because the repo and the site are public.
3. **Web search for devices.** The plan is a small server that uses a language model with web search to read the maker page and give the specification with its sources. This needs an API key and a cost limit.

4. **Push of `main`.** Decided on 2026-12-13: the owner said to commit the work of 2026-12-13 and to push `main`. The push of 2026-12-10 had published the photo scan before a live scan was verified. The work of 2026-12-13 turns the scan off in a production build.
5. **The scan on the public site.** The scan asks each visitor for an Anthropic API key. This is good for a demo and for the owner. For the public, a small server that holds the key is the usual design. It needs a cost limit. After the work of 2026-12-13 the scan is off in a production build until `VITE_PHOTO_SCAN=on`.
6. **The model and the cost of a scan.** The scan uses `claude-opus-5-5` at medium effort. A cheaper model is possible. No cost was measured, because no live scan was done. The app now shows the tokens and an estimate of the cost after each scan.
7. **Where the key stays.** Decided by the plan of 2026-12-13: the memory of the page by default, `localStorage` as an opt-in.
8. **Device values that are not verified.** The plan recommends to remove the RTINGS values until they are licensed or checked. The work of 2026-12-13 gave them labels and did not remove them. Without them, the JBL Clip 5, the JBL Charge 6, and the Sony BRAVIA Theater Bar 8 get a level estimate from the rated power, and the Bose SoundLink Flex has no level source, because Bose publishes no rated power. The fit in `src/data/splEstimate.ts` also loses three of its six points. This changes the results of the bathroom room. The owner must decide.
9. **The `fallbacks` beta.** The request has `fallbacks: "default"` with a beta header. If the live check shows a problem with it, remove the two lines in `src/scan/claudeVision.ts`.

## Suggested next tasks

1. Do one live photo scan with a real key and a real room photo. Record the result and the cost.
2. Test the RoomPlan import with a file from a real scan (a LiDAR iPhone or iPad and an app that exports the `CapturedRoom` JSON). Add the USDZ format if the apps export only that.
3. Device search on the web (needs open decisions 2 and 3).
4. Compare the model with measurements in one or two real rooms. Correct the level against distance in rooms with furniture.
5. Let the user hear the result: apply the calculated response to a sound sample in the browser.
6. Other scan options from `docs/room-scan-research.md`: the upload of a Gaussian splat for a realistic look, and tap to measure with WebXR on Android.
7. Rooms that are not rectangular (L shape, open plan). The RoomPlan import now uses the rectangle around all walls.
8. Show more furniture in the 3D view. The desk devices have a desk since 2026-12-13. A soundbar and a portable speaker still float: the room has no TV stand and no shelf.
9. Done on 2026-12-13: a scan adds to the line of an object type that the room has already.
10. Done on 2026-12-13: the 3D view is a separate part of the build. The main part is 313 kB. The 3D part (three.js) is 984 kB.
11. Vision devices (cameras, projectors): field of view and coverage in the same 3D room.

## Notes for the next agent

- The acoustics engine has no UI code. Keep it that way. Each new physical effect needs a test against a known result.
- `SoundField.levelMap` sums the room modes one axis at a time. This makes the map fast. Do not change it to a loop over all modes for each cell.
- The Browser pane of the Claude desktop app gives no animation frames when the pane is hidden. The 3D view then stays black. Use Playwright to check the 3D view, or keep the pane visible. On 2026-12-13 the 3D view showed correctly in the visible pane.
- `.claude/launch.json` has two servers: `room-sense` (development, port 5173) and `room-sense-production` (`npm run preview` on port 5174). Run `npm run build` before the second one.
- The photo scan is on only in a development build, or with `VITE_PHOTO_SCAN=on` (see `src/features.ts`). A check of the scan in a production preview needs that variable at build time.
- The 3D labels are sprites (`TextSprite` in `src/ui/Scene3D.tsx`). The `Html` component of drei caused React errors ("Attempted to synchronously unmount a root") with React 19.
- Saved app state is in `localStorage` under `room-sense-v1`. The API key for the scan is in the memory of the page. It is in `localStorage` under `room-sense-anthropic-key` only if the mark `room-sense-anthropic-key-remember` is there too (see `src/state/keyStorage.ts`). Photos are in IndexedDB: the index `room-sense-photos-v2` and one `room-sense-photo-v2-<id>` entry for each photo.
- `src/scan/` has no UI code. Only `claudeVision.ts` has network code. `src/acoustics/` has no UI code and no network code.
- A scan result is not trusted. Each new scan source must give a raw result to `buildProposal`. Do not write to the room state from a scan source.
- The GitHub CLI (`gh`) is not installed on this computer. `git push` over HTTPS works with the stored Git credentials. The repo was made in the browser.
- Each push to `main` publishes the site. A push with a failed test does not publish.
- The GitHub API for a public repo needs no sign-in: `https://api.github.com/repos/capostoli/room-sense/actions/runs` gives the state of the workflow runs.
- All text in this repo uses short, direct sentences (Simplified Technical English), with no em dashes or en dashes.
