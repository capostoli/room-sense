/**
 * Parts of the app that a build can turn off.
 *
 * The photo scan is off in a production build. No scan with the live
 * Anthropic API was done (see HANDOFF.md), and the public site must not show
 * a function that was not verified. A development build (`npm run dev`) has
 * the scan, so that the live test can be done there.
 *
 * To turn the scan on in a production build, set the environment variable
 * VITE_PHOTO_SCAN to "on" for the build step. Do this only after a live scan
 * gave a correct result.
 */
export const PHOTO_SCAN_ENABLED: boolean =
  import.meta.env.DEV || import.meta.env.VITE_PHOTO_SCAN === 'on';
