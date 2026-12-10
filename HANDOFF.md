# Handoff

Last update: 2026-12-10. Branch: `main`. Version: 0.1.0.

- Repo: https://github.com/capostoli/room-sense (public)
- Live site: https://capostoli.github.io/room-sense/

## Goal of the product

A customer knows the rooms in their home. They have photos and measurements. The product shows the room in 3D and shows how an audio device will sound there, before the customer buys the device. Vision devices can come later.

The three example cases:

- Dave: a Bluetooth speaker in a bathroom (JBL Clip 5, JBL Charge 6, Bose SoundLink Flex).
- Mary: TV sound (soundbar only, soundbar with subwoofer, soundbar with subwoofer and rear speakers; Sony and Insignia).
- Luis: desk sound (monitor speakers, then PC speakers).

## Done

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

## Verification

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

## Open decisions for a human

1. **Repo name.** `room-sense` is a working name. It includes sound and vision devices. The build uses relative paths, so the site continues to work after a change of the name. The link in `README.md` must then change.
2. **Device data source.** Measured data from review sites is not free to use. Options: a license, measurements of our own, or maker data only. This is more important now, because the repo and the site are public.
3. **Web search for devices.** The plan is a small server that uses a language model with web search to read the maker page and give the specification with its sources. This needs an API key and a cost limit.

## Suggested next tasks

1. Device search on the web (needs decisions 2 and 3).
2. Room scan from photos: use a vision model to find the surface finishes, windows, doors, and furniture in the photos, and fill the room setup.
3. Compare the model with measurements in one or two real rooms. Correct the level against distance in rooms with furniture.
4. Let the user hear the result: apply the calculated response to a sound sample in the browser.
5. Rooms that are not rectangular (L shape, open plan).
6. Split the JavaScript bundle (three.js is 1.25 MB).
7. Vision devices (cameras, projectors): field of view and coverage in the same 3D room.

## Notes for the next agent

- The acoustics engine has no UI code. Keep it that way. Each new physical effect needs a test against a known result.
- `SoundField.levelMap` sums the room modes one axis at a time. This makes the map fast. Do not change it to a loop over all modes for each cell.
- The Browser pane of the Claude desktop app gives no animation frames when the pane is hidden. The 3D view then stays black. Use Playwright to check the 3D view.
- The 3D labels are sprites (`TextSprite` in `src/ui/Scene3D.tsx`). The `Html` component of drei caused React errors ("Attempted to synchronously unmount a root") with React 19.
- Saved app state is in `localStorage` under `room-sense-v1`. Photos are in IndexedDB.
- The GitHub CLI (`gh`) is not installed on this computer. `git push` over HTTPS works with the stored Git credentials. The repo was made in the browser.
- Each push to `main` publishes the site. A push with a failed test does not publish.
- The GitHub API for a public repo needs no sign-in: `https://api.github.com/repos/capostoli/room-sense/actions/runs` gives the state of the workflow runs.
- All text in this repo uses short, direct sentences (Simplified Technical English), with no em dashes or en dashes.
