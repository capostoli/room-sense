# Room Sense: recommendation plan

Date: 2026-12-13. Status: partly implemented on 2026-12-13, in the commit `4a22691` on `main`. It was pushed on 2026-12-13, and the deploy was checked (P0 item 6 for this change).

Implemented: P0 items 1, 3, 4, and 5, and the three code items of P4 (bundle, desk model, merge of object types). Item 4 gives the values a "Not verified" label. It does not remove them, so decision 2 of section 3 stays open. Not done: P0 item 2, P1, P2, and P3. They need a real API key, a measurement microphone, or an iPhone with LiDAR. `HANDOFF.md` has the details in the section "Work on the recommendation plan, 2026-12-13". Sections 1 to 5 below are the text of the proposal and did not change.

Basis: `HANDOFF.md`, `docs/room-scan-research.md`, `README.md`, the local checkout at commit `6749b1f`, and the GitHub Actions runs for the repo.

## 1. Where things stand

- The local checkout is on `main`, clean, at `6749b1f`. It matches `origin/main`.
- `origin/main` includes the photo scan. Commit `6749b1f` was pushed on 2026-12-10, and deploy run 48660461578 succeeded.
- The live site therefore serves the photo scan now. The "nothing is pushed" note in `HANDOFF.md` is out of date. The first draft of this plan repeated that note, and it was wrong.
- Not verified: a live Anthropic scan, a real RoomPlan file, and model accuracy against a measured room.
- The API key is stored in `localStorage`. Any script on the public page can read it.

The most urgent work is on the public site, not on new features.

## 2. Priorities

### P0: Public site (this week)

1. **Decide whether the scan stays visible.** Option A: hide the scan button in production builds until item 2 passes. Option B: keep it visible and run item 2 the same day. Recommendation: Option A.
2. **Run one live photo scan** with a real key and 3 to 5 real room photos. Record the errors, the result quality, and the cost per scan. If the `fallbacks` beta fails, remove those two lines, as the handoff describes.
3. **Store the API key for the session only, by default.** Make "Remember on this computer" an opt-in.
4. **Hide the unverified device values** in the public build, or label them clearly. These values come from search snippets, not from the pages: RTINGS values for the JBL Clip 5, JBL Charge 6, Bose SoundLink Flex, and Sony BRAVIA Theater Bar 8.
5. **Check the wording.** Every result view should say "estimate," in line with the README's limits.
6. **After each change,** check the deploy workflow and the live site's console.

### P1: Validate the acoustic model (next 2 to 4 weeks)

- Measure two real rooms. The bathroom and the living room match the example rooms.
- Use REW (Room EQ Wizard, free) and a calibrated measurement microphone.
- Measure the reverberation time per octave band, and the bass response at the listener position.
- Compare the results with the model for the same room size and materials.
- Proposed success criteria, for the owner to confirm:
  - Mid-band reverberation time within 20% of the measured value.
  - Bass reach within one octave, using the app's own metric: the lowest frequency where the level is no more than 10 dB below the mid-range level.
- Write the results to `docs/validation-<room>.md`, and update the limits in `README.md`.
- Measure one furnished room as well. The README says the model overstates the level at distance in furnished rooms. This test shows the size of that error.

### P2: Make the two input paths real

- Typed dimensions and photos stay the default. Most customers have no LiDAR.
- **RoomPlan:** Scan one room with a LiDAR iPhone or iPad. Export the JSON with an app such as RoomTrace (the research doc lists it as free, with JSON and USDZ export). Check the importer's three assumptions: one sofa place per 0.6 m of sofa width, hollow-core doors, and the longer side as the depth. Save the real file as an anonymized test fixture.
- **Photo scan:** After P0, run a second live scan in a different room. Save the scrubbed response as a test fixture, so the tests don't need the live API.

### P3: Optional dimension path from video (experiment)

- `video-to-3d` (MIT) estimates room size from a 10 to 30 second walk video. It reports a range and a confidence score.
- If it's built, its output goes into the review step as a proposal. The user confirms it, as with the other scan sources.
- Test it in three rooms against a tape measure. Build the import only if the true values fall inside the reported ranges.
- The project doesn't claim Windows support. Run it under WSL2 or on a Mac.
- Skip splat viewers for now. They add large files and give no acoustic data. If a realistic look is requested later, OOOSplat (Apache-2.0, Windows) is the easiest starting point.

### P4: Product and code polish

- **Bundle:** The main chunk is 1.3 MB. Find out which parts can load later.
- **Desk room:** The desk devices float in the air. Add a simple desk model.
- **Repeated object types:** Merge them when a scan adds furniture the room already has.
- **Non-rectangular rooms:** Keep the existing warning. Don't build geometry for them yet.

### Defer

- **Device web search:** Needs a server, a key, a cost cap, and a data licence.
- **Vision devices (cameras, projectors):** Needs a new model. Wait until the room model is validated.
- **Server-held API key for public scans:** Build it only with a cost cap, when a server is justified.

## 3. Decisions for the owner

| # | Decision | Recommendation |
|---|---|---|
| 1 | Repo name | Keep `room-sense` unless branding matters. Renaming is cheap, but the README link must change. |
| 2 | Device data source | Use maker data and your own measurements. Drop the RTINGS values until they're licensed or checked. |
| 3 | Device web search | Defer. |
| 4 | Scan on the public site | Already live since 2026-12-10. Hide it until the live test passes (P0 item 1). |
| 5 | Long-term scan design | Keep the user-key demo for now. Plan a server with a cost cap before a wide release. |
| 6 | Model and cost | Measure the cost in P0 item 2. Compare a cheaper Claude model on the same photos, once you've confirmed it accepts images. |
| 7 | Key storage | Session only by default (P0 item 3). |
| 8 | `fallbacks` beta | Keep it only if the live test works. |

## 4. Risks

| Risk | Effect | Mitigation |
|---|---|---|
| Scan is live before it's verified | Visitors get unverified results, and their keys sit in browser storage | P0 items 1 to 3 |
| Model is far off in real rooms | Customers buy the wrong device | P1 validation, ranges, "estimate" labels |
| Unverified specs are published | Wrong data, possible licence problems | P0 item 4 |
| API key in the browser on a public page | Key theft through page scripts | Session-only storage, a cost cap, later a server |
| Photos are sent to Anthropic | Privacy | Keep the existing notice |
| Scan cost surprises users | Unexpected bills | Show the estimated cost before a scan |
| API format changes | Scan breaks | Fixture tests, plus a live smoke test before each release |
| Copyleft or non-commercial dependencies | Blocks commercial use | Ship only Apache, MIT, or BSD code, and check model weights separately |

## 5. Milestones

- **M1 (P0 done):** Public site safe. The scan is hidden or verified. The key is session-only. Unverified device values are hidden or labeled. `HANDOFF.md` shows the pushed commit.
- **M2 (P1 done):** Validation report for two rooms. README limits updated with the results.
- **M3 (P2 done):** RoomPlan and scan fixtures from real files in the tests.
- **M4 (P3 decision):** Go or no-go on the video dimension import.

Each milestone must keep the tests passing (106 at the last recorded run), the build working, and the deploy green.
