/**
 * Limits for the room and its contents. The app state and the check of a
 * scan result use the same values. These are design limits of the app, not
 * measured data.
 */

/** Smallest and largest room dimension, in metres. */
export const MIN_ROOM_M = 1;
export const MAX_ROOM_M = 15;

/** Largest quantity of one type of object (people, furniture). */
export const MAX_OBJECT_COUNT = 50;
