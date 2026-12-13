# Room Sense

See how an audio device will sound in your room before you buy it.

Today, the only sure way to know how a speaker sounds in your home is to buy it and put it in the room. Room Sense gives an estimate first. You give your photos, the room measurements, and the surface finishes. A scan can propose the finishes and the contents of the room. The app shows the room in 3D and calculates how each device sounds at your listening position.

Live site: https://capostoli.github.io/room-sense/

## Status

Version 0.1.0, first version, 2026-12-10.

The results are model estimates. They were not compared with measurements in real rooms. Read the section "Limits" before you use the numbers. Each result view of the app says that its values are estimates.

The photo scan is off on the public site. See "Photo scan with the Claude API".

## Start

Node.js 22 or later is necessary.

```powershell
npm install
```

```powershell
npm run dev
```

Then open http://localhost:5173 in a browser.

Other commands:

| Command | Function |
|---|---|
| `npm test` | Run the tests (Vitest) |
| `npm run typecheck` | Run the TypeScript check |
| `npm run build` | Run the TypeScript check and make the production build in `dist/` |

## Deploy

Each push to `main` starts the workflow `.github/workflows/deploy.yml` on GitHub. The workflow runs the tests and the build. Then it publishes the `dist/` folder to GitHub Pages. If a test fails, the workflow does not publish.

The build uses relative asset paths (`base: './'` in `vite.config.ts`). Thus the site works in the sub-folder `/room-sense/` and continues to work if the repo name changes.

The build has three JavaScript parts. The page loads the main part first (panels, charts, sound model). The 3D view (three.js) is a second part that loads at the same time and shows when it is ready. The scan code (Anthropic SDK) is a third part that loads only when a scan starts.

To see the production build on your computer, run `npm run build` and then `npm run preview`.

## How to use the app

1. Add photos of your room. Select the surface that each photo shows: floor, ceiling, front wall, back wall, left wall, or right wall. The photo shows on that surface in the 3D view. This step is optional. As a second way to start, select an example room below the photo step: Living room, Bathroom, or Desk.
2. Change the width, depth, and height to the measurements of your room. Feet and metres are available.
3. Select the finish of each surface. Add windows, doors, rugs, people, and furniture. A scan can do this step for you (see "Room scan").
4. Choose a maximum of three devices to compare.
5. Put the device and the listener in the room, in the 3D view:
   - Drag an object to move it on its level.
   - Drag the round arrow handle above an object to change its height. A drag with the Shift key also changes the height. The label shows the height during the drag.
   - The number fields in the panel set the heights and the direction.

The 3D view:

- The control "Drag" selects what a drag with the left button or one finger does: Rotate or Pan.
- A drag with the right button, or with two fingers, gives the other action. The wheel, or a pinch, changes the zoom.
- The arrow keys move the view when the 3D view has the keyboard focus.
- "Reset view" puts the camera back. The camera target stays in the room, so the room cannot leave the view.
- Each device shows as a model of the real product at its real size. A mark on the floor and a marker on the label show the setup color (A, B, or C). The arrow of the floor mark shows the direction of the device.
- Desk speakers and a monitor stand on a desk. The desk is a drawing only. Its size and its position come from the positions of the devices, and it has no effect on the sound. The mark of a device on the desk is on the desk top.

The app shows:

- A sound map on the floor of the 3D view, for bass, voice range, or treble. The map shows the level at ear height.
- The paths of the first reflections from the walls, the floor, and the ceiling.
- A chart of the level against frequency at the listener position, with one line for each device.
- A comparison table: level, bass reach, bass level, direct-to-reverberant ratio, clarity, price.
- The reverberation time of the room for each octave band.
- Findings in plain language.
- The source of each device value.

## Room scan

A scan makes proposals for the room setup. You examine each proposal, change it if necessary, and apply it. Nothing changes in the room before you select "Apply to the room". The room measurements stay your input: if a scan gives a room size, the app uses it only after you put a mark on it.

There are two scan sources. Both are optional.

### Photo scan with the Claude API

A vision model reads your photos. It proposes the finish of each surface, the windows, doors, rugs, and curtains with an approximate area, and the people and furniture.

**The photo scan is off in a production build, and thus on the public site.** No scan with the live Anthropic API was done, and the site must not show a function that was not verified. A development build (`npm run dev`) has the scan. To turn the scan on in a production build, set the environment variable `VITE_PHOTO_SCAN` to `on` for the build step (see `src/features.ts`). Do this only after a live scan gave a correct result.

- The site has no server. Your browser calls the Anthropic API directly, with an Anthropic API key that you type into the app.
- **A scan sends your photos to the Anthropic API.** Anthropic bills the scan to your key.
- The app keeps the key only while the page is open. The key is gone when the page closes or loads again. It is not in the repo and not in the build.
- If you select "Remember the key on this computer", the key stays in the storage of your browser (`localStorage`, key `room-sense-anthropic-key`) until you remove it. A script on the page can read this storage. Do not use this on a shared computer, and use a key that you can revoke. "Remove the key" deletes the key from the page and from the storage.
- A key that an earlier version of the app kept with no question is deleted when the page loads. A build with no photo scan deletes each kept key.
- After a scan, the app shows the input tokens and the output tokens that the API counted, and an estimate of the cost at the list price (`src/scan/scanCost.ts`). The Anthropic Console shows the real cost.
- The model is `claude-opus-5-5`. The answer has a fixed JSON form (`src/scan/visionPrompt.ts`). If a safety check declines the request, the API tries the request again on a different model (`fallbacks: "default"`).
- A vision model is not a measuring tool. Published tests of such models show low scores for distances from images (see `docs/room-scan-research.md`, section C). For this reason the scan gives each area as a part of a surface, and the app calculates the area from the measurements that you typed.

### Import of a room scan file (Apple RoomPlan)

An iPhone or iPad with LiDAR can measure a room. An app that uses Apple RoomPlan can save the scan as a JSON file. "Import a RoomPlan file" reads the room size, the doors, the windows, and the furniture from that file. The file stays in your browser.

- Room Sense uses a rectangular room. The size is the rectangle that contains all walls of the scan.
- The scan does not show which wall is the front wall. The longer dimension becomes the depth.
- A RoomPlan scan has no finishes, no rugs, no curtains, and no people.
- The parser was written from the Apple documentation. It was tested with files that a person wrote. It was not tested with a file from a real scan.

### The check of a scan result

A scan result is not trusted. `buildProposal` in `src/scan/proposal.ts` checks each value before you see it. It removes a finish or an object type that is not in the lists of the app, a surface that does not exist, and a number that is not correct (for example a negative quantity). It decreases an area that is larger than its surface. The review shows each correction.

If you keep the people and furniture that the room has, a scan adds to the line of an object type that the room has already. It does not make a second line for the same type.

### Photos and privacy

The app keeps your photos in the browser database (IndexedDB). Photos leave your browser only when you start a photo scan: then the app sends them to the Anthropic API. If you do not start a scan, the photos stay in your browser.

## How the estimate works

| Part | Method | Reference |
|---|---|---|
| Reverberation time | Norris-Eyring equation, from the surface areas and absorption coefficients. The Sabine value shows in the chart tooltip. | [Wikipedia, Reverberation](https://en.wikipedia.org/wiki/Reverberation) |
| Transition frequency | Schroeder frequency, f = 2000 sqrt(T / V), with limits of 80 Hz and 800 Hz | [Wikipedia, Room modes](https://en.wikipedia.org/wiki/Room_modes) |
| Level above the transition frequency | Direct sound plus an even reverberant field (Hopkins-Stryker equation with the room constant) | [Z. R. Jensen, BYU thesis, 2016](https://physics.byu.edu/docs/thesis/1305) |
| Level below the transition frequency | Sum of the room modes of a rectangular room, with damping from the reverberation time | Kuttruff, Room Acoustics, chapter 3 (book, not checked online) |
| Reflections | Image source method, first order | [Allen and Berkley, J. Acoust. Soc. Am. 65(4), 1979](https://jontalle.web.engr.illinois.edu/Public/Allen-pdf/AllenBerkley79.pdf) |
| Clarity C50 | ISO 3382-1 definition, with an exponential decay of the reverberant sound | [I-Simpa documentation](https://i-simpa-wiki.readthedocs.io/fr/latest/room_acoustics_parameters.html) |
| Reference range for reverberation time | 0.2 s to 0.4 s for a reference listening room | [EBU Tech 3276, section 2.3](https://tech.ebu.ch/docs/tech/tech3276.pdf) |

The device model uses three values for each device component: the maximum level at 1 m, the low limit, and the high limit of the frequency range. The response is flat between the limits. The directivity comes from the driver size.

The two level models agree. A test compares the mean of the room mode model with the diffuse field equation, and the difference is less than 1 dB (`src/acoustics/engine.test.ts`).

## Data and evidence

### Surfaces and objects

The absorption coefficients are in `src/data/materials.ts`. Each material has its source. The primary source is the table of Acoustical Surfaces (Acoustics 101). Other sources are akustik.ua, sengpielaudio, and Montana State University (EELE 217).

### Devices

The catalog is in `src/data/devices.ts`. It has 13 devices. Each value has one of three labels in the app:

| Label | Meaning |
|---|---|
| Maker data | Published by the maker of the device |
| Third party | Measured or reported by a reviewer or a retailer |
| Assumed | An estimate or a model assumption. No published value was found. |

Each value that is not an assumption has a source link and a flag `verified`. `verified: true` means that the value was read on the source page or in the source PDF. `verified: false` means that the value was seen only in search result text for that page.

The app shows each value with `verified: false` as "Not verified":

- The value has a "Not verified" label in the device data.
- The device data has a notice with the names of all values of the device that are not verified.
- Each device in the comparison shows how many of its values are not verified.
- The comparison table shows "(not verified)" on a maximum level that is not verified.

The values stay in the sound model. The labels do not make them correct.

Important facts about the device data:

- RTINGS shows its measured values only to members. The RTINGS values in the catalog (JBL Clip 5, JBL Charge 6, Bose SoundLink Flex, Sony BRAVIA Theater Bar 8) come from search result text. They were not verified on the RTINGS pages.
- Six devices have no measured maximum level. For these devices the app estimates the level from the rated power. The estimate is a straight-line fit to the six catalog devices that have a third-party level. The typical error of the fit is 2.1 dB. See `src/data/splEstimate.ts`.
- Sony and Bose publish no frequency range. Dell publishes no data for the monitor speakers. The app shows the assumptions for these devices.

A commercial product needs a licensed source of measured device data, or its own measurements.

## Limits

- The results are estimates. They were not compared with measurements in real rooms.
- The room is a rectangular box. The model does not include alcoves, open doors, or sloped ceilings.
- Above the transition frequency, the model uses the direct sound and an even reverberant field. In a room with furniture, the level decreases more with distance than the model shows.
- Below the transition frequency, the model uses room modes with hard, airtight walls. Real walls move and leak. This decreases the bass gain at the lowest frequencies.
- The absorption data starts at 125 Hz. The model uses the 125 Hz values for lower frequencies.
- The device data gives a maximum level and the limits of the frequency range. The model uses a flat response between the limits. Real devices are not flat.
- All channels of a system play the same signal. A film soundtrack sends less sound to the rear speakers.
- The model does not include distortion or the automatic level limits of a device at maximum volume.
- A photo shows flat on its surface. The app does not make a 3D model from the photos. No tool was found that makes a room with correct dimensions from a small number of flat photos (see `docs/room-scan-research.md`).
- The photo scan was verified with fixed sample results only. No scan with the live Anthropic API was done. For this reason the scan is off in a production build.
- The desk in the 3D view is a drawing. The sound model does not use its position or its size.
- The RoomPlan import was not tested with a file from a real scan.
- The device models are drawings from simple 3D forms. Their colors are approximate.
- The device catalog is fixed. The app does not search the web for devices.

## Project structure

```
src/
  features.ts    Parts of the app that a build can turn off (the photo scan).
  acoustics/     Sound model. No UI code. Tests are in engine.test.ts.
    room.ts            surface areas and absorption
    reverb.ts          reverberation time, Schroeder frequency, critical distance
    modes.ts           room modes and the mode sum
    imageSource.ts     reflection paths
    directivity.ts     directivity model
    deviceResponse.ts  frequency response model of a device
    analysis.ts        sound field, level map, listener metrics
  data/          Materials, devices, example rooms, references. Tests are in data.test.ts.
  scan/          Room scan. No UI code.
    proposal.ts        check of a scan result, and the change that a proposal makes to the room
    roomPlan.ts        reader for an Apple RoomPlan scan file
    visionPrompt.ts    instructions and answer form for the photo scan
    claudeVision.ts    the call to the Claude API (the only network code of the scan)
    scanCost.ts        the scan model, its list price, and the estimate of the cost of a scan
    samples.ts         fixed sample results for the tests
  state/         App state (zustand), photo storage, scan state, the analysis hook
    keyStorage.ts      where the API key stays (memory by default, browser storage as an opt-in)
  ui/            3D view (three.js with react-three-fiber), panels, charts
    deviceModels/      one 3D model builder for each catalog device, general models, and the desk
    deskSupport.ts     position and size of the desk below desk devices, with tests
    viewMath.ts        camera and drag math, with tests
docs/
  room-scan-research.md   research on room scans from photos
  recommendation-plan.md  the plan of 2026-12-13 and its state
```

## Next steps

See `HANDOFF.md` for the current state and the task list.
