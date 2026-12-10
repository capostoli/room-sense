import type { SourceRef } from '../acoustics/types';

/**
 * Reverberation time range for a reference listening room.
 * EBU Tech 3276 (2nd edition, 1998), section 2.3: "The nominal reverberation
 * time, Tm, should lie in the range: 0.2 < Tm < 0.4 s".
 */
export const EBU_RT_MIN_S = 0.2;
export const EBU_RT_MAX_S = 0.4;

/** The references for the equations and the limits that the model uses. */
export const MODEL_REFERENCES: Array<SourceRef & { topic: string }> = [
  {
    topic: 'Reverberation time (Sabine and Eyring equations)',
    label: 'Wikipedia, Reverberation',
    url: 'https://en.wikipedia.org/wiki/Reverberation',
  },
  {
    topic: 'Room mode frequencies and the Schroeder frequency',
    label: 'Wikipedia, Room modes',
    url: 'https://en.wikipedia.org/wiki/Room_modes',
  },
  {
    topic: 'Direct and reverberant level in a room, room constant, critical distance',
    label: 'Z. R. Jensen, thesis, Brigham Young University, 2016, equations 2.5, 2.11, 2.29',
    url: 'https://physics.byu.edu/docs/thesis/1305',
  },
  {
    topic: 'Image source method for reflections',
    label: 'J. B. Allen and D. A. Berkley, J. Acoust. Soc. Am. 65(4), 1979, pages 943 to 950',
    url: 'https://jontalle.web.engr.illinois.edu/Public/Allen-pdf/AllenBerkley79.pdf',
  },
  {
    topic: 'Clarity index C50',
    label: 'I-Simpa documentation, room acoustics parameters (ISO 3382-1)',
    url: 'https://i-simpa-wiki.readthedocs.io/fr/latest/room_acoustics_parameters.html',
  },
  {
    topic: 'Reverberation time range for a reference listening room',
    label: 'EBU Tech 3276, 2nd edition, 1998, section 2.3',
    url: 'https://tech.ebu.ch/docs/tech/tech3276.pdf',
  },
  {
    topic: 'Speed of sound in air at 20 degrees C',
    label: 'Wikipedia, Speed of sound',
    url: 'https://en.wikipedia.org/wiki/Speed_of_sound',
  },
];
