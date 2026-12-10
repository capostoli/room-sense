/** Speed of sound in air at 20 degrees C, in metres per second. */
export const SPEED_OF_SOUND = 343;

/** Octave band centre frequencies, in Hz, for the absorption data. */
export const OCTAVE_BANDS = [125, 250, 500, 1000, 2000, 4000] as const;

/** Index of the 500 Hz and 1 kHz bands. The mid-band reverberation time is their mean. */
export const MID_BAND_INDEXES = [2, 3] as const;
