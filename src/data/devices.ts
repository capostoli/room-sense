import type {
  ComponentRole,
  Device,
  DeviceCategory,
  DeviceComponent,
  DeviceSpec,
  SpecKind,
} from '../acoustics/types';
import { estimateMaxSplDb } from './splEstimate';

/**
 * Device catalog.
 *
 * Each specification line has its source. The research for this catalog was
 * done on 2026-12-10. "verified: true" means that the value was read on the
 * source page or in the source PDF. "verified: false" means that the value
 * was seen only in search result text for that page.
 *
 * Model assumptions that apply to all devices:
 * - The model uses the maximum level as the level on the axis at 1 m.
 * - When the maker gives no tolerance for the frequency range, the model
 *   uses -6 dB at the low limit.
 * - The low-frequency roll-off is 24 dB per octave.
 * - A system with a subwoofer has a crossover at 150 Hz.
 */

/** Drop at the low limit that the model uses when the source gives no tolerance. */
const LOW_LIMIT_DROP_DB = 6;
const ROLLOFF_ORDER = 4;
const ASSUMED_CROSSOVER_HZ = 150;
const ASSUMED_HIGH_HZ = 20000;
/** Level of each speaker of a stereo pair, so that the pair has the system level. */
const PAIR_OFFSET_DB = -10 * Math.log10(2);
/** Level of one of three equal channels in a bar, relative to the bar. */
const ONE_OF_THREE_DB = -10 * Math.log10(3);

function spec(
  label: string,
  value: string,
  kind: SpecKind,
  sourceUrl?: string,
  verified?: boolean,
): DeviceSpec {
  return { label, value, kind, sourceUrl, verified };
}

interface ComponentInput {
  role: ComponentRole;
  label: string;
  lowHz: number;
  highHz: number;
  levelOffsetDb?: number;
  driverRadiusM: number | null;
  /** Width, height, depth in millimetres. */
  sizeMm: [number, number, number];
}

function component(input: ComponentInput): DeviceComponent {
  return {
    role: input.role,
    label: input.label,
    lowHz: input.lowHz,
    lowRefDb: LOW_LIMIT_DROP_DB,
    highHz: input.highHz,
    rolloffOrder: ROLLOFF_ORDER,
    levelOffsetDb: input.levelOffsetDb ?? 0,
    driverRadiusM: input.driverRadiusM,
    sizeM: { w: input.sizeMm[0] / 1000, h: input.sizeMm[1] / 1000, d: input.sizeMm[2] / 1000 },
  };
}

function estimatedLevelSpec(powerW: number, powerText: string): DeviceSpec {
  return spec(
    'Maximum level',
    `${estimateMaxSplDb(powerW).toFixed(1)} dB SPL. Estimate from the rated power (${powerText}). No measured value was found.`,
    'assumed',
  );
}

const CROSSOVER_SPEC = spec(
  'Crossover',
  `${ASSUMED_CROSSOVER_HZ} Hz between the subwoofer and the other speakers. Not published.`,
  'assumed',
);

const URL = {
  clip5: 'https://support.jbl.com/us/en/speakers/speakers-portable/CLIP-5.html',
  clip5Rtings: 'https://www.rtings.com/speaker/tools/compare/jbl-charge-5-jbl-clip-5/21575/49708',
  go4: 'https://support.jbl.com/ca/en/speakers/speakers-portable/GO-4.html',
  go4TechGearLab: 'https://www.techgearlab.com/reviews/audio/bluetooth-speaker/jbl-go-4',
  charge6: 'https://www.richersounds.com/content/product_files/JBLCharge6.pdf',
  charge6Rtings: 'https://www.rtings.com/speaker/tools/compare/jbl-flip-7-jbl-charge-6/93379/94880',
  charge6Price:
    'https://www.bhphotovideo.com/c/product/1875189-REG/jbl_jblcharge6blkam_charge_6_portable_bluetooth.html',
  flex: 'https://support.bose.com/s/article/product-specifications-bose-soundlink-flex-portable-speaker-2nd-gen',
  flexRtings:
    'https://www.rtings.com/speaker/tools/compare/bose-soundlink-flex-2nd-gen-jbl-flip-6/77098/30417',
  flexPrice: 'https://www.soundguys.com/product/bose-soundlink-flex-2nd-gen/',
  s100fManual: 'https://www.manualslib.com/manual/1499055/Sony-Ht-S100f.html?page=30',
  s100fSheet: 'https://cdn.adiglobaldistribution.us/adina/Upload_T7-HTS100F_ProductManual.pdf',
  s100fReview: 'https://www.gadgetreview.com/sony-ht-s100f-review',
  s400Manual: 'https://www.manualslib.com/manual/2993919/Sony-Ht-S400.html',
  s400Press:
    'https://sony.mediaroom.com/2022-01-25-Enjoy-Rich-Surround-Sound-and-Clear-Dialogue-with-Sony-Electronics-HT-S400-Soundbar-and-Powerful-Wireless-Subwoofer',
  s400Review: 'https://www.gadgetreview.com/sony-ht-s400-review',
  s40rManual: 'https://www.manualslib.com/manual/2070340/Sony-Ht-S40r.html?page=42',
  bar8: 'https://www.sony.jp/home-theater/products/HT-A8000/spec?view=plaintext',
  bar8Rtings:
    'https://rtings.com/soundbar/tools/compare/sonos-arc-sony-bravia-theater-bar-8/13760/59874',
  bar8Price:
    'https://www.slashgear.com/1563803/sony-bravia-home-audio-hardware-surround-sound-neckband-speakers/',
  hsb318:
    'https://manuals.plus/m/2c52291b8260c56ca53f8dfd34c490225d576523a084d246ae605ba0d6432e2f.pdf',
  hsb318Rtings:
    'https://www.rtings.com/soundbar/tools/compare/insignia-ns-hsb318-2-0-bose-solo-5/7215/843',
  dell: 'https://www.dell.com/en-us/shop/p/APD/210-BMGY/',
  pebble: 'https://www.oktabit.gr/media/products/pdf/193-26-CRSPEBV3B/193-26-CRSPEBV3B.pdf',
  z407: 'https://support.logi.com/hc/en-us/articles/360053564473-Z407-Bluetooth-Computer-Speakers-Technical-Specifications',
  z407Price:
    'https://www.logitech.com/en-us/products/speakers/z407-bluetooth-computer-speakers.980-001347.html',
  edifier: 'https://www.farnell.com/datasheets/2707889.pdf',
  edifierPower: 'https://www.edifier.com/us/p/bookshelf-speakers/r1280t',
  edifierAsr: 'https://www.spinorama.org/speakers/Edifier%20R1280T/ASR/index_asr.html',
};

const DEVICE_LIST: Device[] = [
  {
    id: 'jbl-clip-5',
    brand: 'JBL',
    model: 'Clip 5',
    category: 'portable',
    channels: '1.0',
    priceUsd: 79.95,
    maxSplDb: 83.8,
    maxSplKind: 'third-party',
    components: [
      component({
        role: 'main',
        label: 'Speaker',
        lowHz: 95,
        highHz: 20000,
        driverRadiusM: 0.0225,
        sizeMm: [86.3, 134.5, 46],
      }),
    ],
    specs: [
      spec('Maximum level', '83.8 dB SPL (RTINGS, older test method)', 'third-party', URL.clip5Rtings, false),
      spec('Frequency range', '95 Hz to 20 kHz, tolerance not stated', 'manufacturer', URL.clip5, false),
      spec('Rated power', '7 W RMS', 'manufacturer', URL.clip5, false),
      spec('Driver', '45 mm full range', 'manufacturer', URL.clip5, false),
      spec('Size', '86.3 x 134.5 x 46 mm', 'manufacturer', URL.clip5, false),
    ],
  },
  {
    id: 'jbl-go-4',
    brand: 'JBL',
    model: 'Go 4',
    category: 'portable',
    channels: '1.0',
    priceUsd: 49.95,
    maxSplDb: 83.9,
    maxSplKind: 'third-party',
    components: [
      component({
        role: 'main',
        label: 'Speaker',
        lowHz: 90,
        highHz: 20000,
        driverRadiusM: 0.0225,
        sizeMm: [94.3, 75.7, 42.2],
      }),
    ],
    specs: [
      spec('Maximum level', '83.9 dB (TechGearLab, distance not stated)', 'third-party', URL.go4TechGearLab, true),
      spec('Frequency range', '90 Hz to 20 kHz, tolerance not stated', 'manufacturer', URL.go4, false),
      spec('Rated power', '4.2 W RMS', 'manufacturer', URL.go4, false),
      spec('Driver', '45 mm full range', 'manufacturer', URL.go4, false),
      spec('Size', '94.3 x 75.7 x 42.2 mm', 'manufacturer', URL.go4, false),
    ],
  },
  {
    id: 'jbl-charge-6',
    brand: 'JBL',
    model: 'Charge 6',
    category: 'portable',
    channels: '1.0',
    priceUsd: 199.95,
    maxSplDb: 89.1,
    maxSplKind: 'third-party',
    components: [
      component({
        role: 'main',
        label: 'Speaker',
        lowHz: 56,
        highHz: 20000,
        driverRadiusM: 0.01,
        sizeMm: [228.8, 98.5, 94],
      }),
    ],
    specs: [
      spec('Maximum level', '89.1 dB SPL at 1 m (RTINGS)', 'third-party', URL.charge6Rtings, false),
      spec('Frequency range', '56 Hz to 20 kHz (-6 dB)', 'manufacturer', URL.charge6, true),
      spec('Rated power', '45 W RMS (30 W woofer, 15 W tweeter)', 'manufacturer', URL.charge6, true),
      spec('Drivers', '53 x 93 mm woofer, 20 mm tweeter', 'manufacturer', URL.charge6, true),
      spec('Size', '228.8 x 98.5 x 94 mm', 'manufacturer', URL.charge6, true),
      spec('Price', '$199.95 (B&H)', 'third-party', URL.charge6Price, false),
    ],
  },
  {
    id: 'bose-soundlink-flex-2',
    brand: 'Bose',
    model: 'SoundLink Flex (2nd Gen)',
    category: 'portable',
    channels: '1.0',
    priceUsd: 149,
    maxSplDb: 84.5,
    maxSplKind: 'third-party',
    components: [
      component({
        role: 'main',
        label: 'Speaker',
        lowHz: 64.4,
        highHz: ASSUMED_HIGH_HZ,
        driverRadiusM: 0.027,
        sizeMm: [201.4, 90.4, 52.3],
      }),
    ],
    specs: [
      spec('Maximum level', '84.5 dB SPL (RTINGS)', 'third-party', URL.flexRtings, false),
      spec('Low limit', '64.4 Hz at -6 dB from the target (RTINGS)', 'third-party', URL.flexRtings, false),
      spec('High limit', '20 kHz. Bose publishes no frequency range.', 'assumed'),
      spec('Driver', 'One driver and two passive radiators. Size not published. The model uses 54 mm.', 'assumed'),
      spec('Size', '201 x 90 x 52 mm (7.93 x 3.56 x 2.06 in)', 'manufacturer', URL.flex, false),
      spec('Price', '$149 (SoundGuys)', 'third-party', URL.flexPrice, false),
    ],
  },
  {
    id: 'sony-ht-s100f',
    brand: 'Sony',
    model: 'HT-S100F',
    category: 'soundbar',
    channels: '2.0',
    priceUsd: null,
    maxSplDb: 95.9,
    maxSplKind: 'third-party',
    components: [
      component({
        role: 'main',
        label: 'Soundbar',
        lowHz: 93.8,
        highHz: ASSUMED_HIGH_HZ,
        driverRadiusM: 0.0125,
        sizeMm: [900, 64, 90],
      }),
    ],
    specs: [
      spec('Maximum level', '95.9 dB (GadgetReview, test method not stated)', 'third-party', URL.s100fReview, true),
      spec('Low limit', '93.8 Hz (GadgetReview, "low end roll off")', 'third-party', URL.s100fReview, true),
      spec('High limit', '20 kHz. Sony publishes no frequency range.', 'assumed'),
      spec('Rated power', '120 W total', 'manufacturer', URL.s100fSheet, true),
      spec('Drivers', 'Two 48 x 90 mm woofers, two 25 mm tweeters', 'manufacturer', URL.s100fManual, true),
      spec('Size', '900 x 64 x 90 mm', 'manufacturer', URL.s100fManual, true),
      spec('Price', 'Not confirmed. Reviews reported $99 to $160.', 'assumed'),
    ],
  },
  {
    id: 'sony-ht-s400',
    brand: 'Sony',
    model: 'HT-S400',
    category: 'soundbar',
    channels: '2.1',
    priceUsd: 299.99,
    maxSplDb: 92.8,
    maxSplKind: 'third-party',
    components: [
      component({
        role: 'main',
        label: 'Soundbar',
        lowHz: ASSUMED_CROSSOVER_HZ,
        highHz: ASSUMED_HIGH_HZ,
        driverRadiusM: 0.026,
        sizeMm: [900, 64, 88],
      }),
      component({
        role: 'subwoofer',
        label: 'Subwoofer',
        lowHz: 44.3,
        highHz: ASSUMED_CROSSOVER_HZ,
        driverRadiusM: null,
        sizeMm: [192, 387, 400],
      }),
    ],
    specs: [
      spec('Maximum level', '92.8 dB (GadgetReview, test method not stated)', 'third-party', URL.s400Review, true),
      spec('Low limit', '44.3 Hz (GadgetReview, "low end roll off")', 'third-party', URL.s400Review, true),
      spec('High limit', '20 kHz. Sony publishes no frequency range.', 'assumed'),
      CROSSOVER_SPEC,
      spec('Rated power', '330 W total', 'manufacturer', URL.s400Press, true),
      spec('Drivers', 'Bar: two 52 x 100 mm. Subwoofer: 160 mm.', 'manufacturer', URL.s400Manual, true),
      spec('Size', 'Bar 900 x 64 x 88 mm. Subwoofer 192 x 387 x 400 mm.', 'manufacturer', URL.s400Manual, true),
      spec('Price', '$299.99 suggested retail price', 'manufacturer', URL.s400Press, true),
    ],
  },
  {
    id: 'sony-ht-s40r',
    brand: 'Sony',
    model: 'HT-S40R',
    category: 'soundbar',
    channels: '5.1',
    priceUsd: null,
    maxSplDb: estimateMaxSplDb(600),
    maxSplKind: 'assumed',
    components: [
      component({
        role: 'main',
        label: 'Soundbar',
        lowHz: ASSUMED_CROSSOVER_HZ,
        highHz: ASSUMED_HIGH_HZ,
        driverRadiusM: 0.021,
        sizeMm: [900, 52, 74.5],
      }),
      component({
        role: 'subwoofer',
        label: 'Subwoofer',
        lowHz: 44.3,
        highHz: ASSUMED_CROSSOVER_HZ,
        driverRadiusM: null,
        sizeMm: [192, 387, 366],
      }),
      component({
        role: 'rear-left',
        label: 'Rear left',
        lowHz: ASSUMED_CROSSOVER_HZ,
        highHz: ASSUMED_HIGH_HZ,
        levelOffsetDb: ONE_OF_THREE_DB,
        driverRadiusM: 0.0325,
        sizeMm: [83, 180, 74.5],
      }),
      component({
        role: 'rear-right',
        label: 'Rear right',
        lowHz: ASSUMED_CROSSOVER_HZ,
        highHz: ASSUMED_HIGH_HZ,
        levelOffsetDb: ONE_OF_THREE_DB,
        driverRadiusM: 0.0325,
        sizeMm: [83, 180, 74.5],
      }),
    ],
    specs: [
      estimatedLevelSpec(600, '600 W total'),
      spec('Low limit', '44.3 Hz. Not published. The model uses the HT-S400 value: the subwoofer driver has the same size (160 mm).', 'assumed'),
      spec('High limit', '20 kHz. Sony publishes no frequency range.', 'assumed'),
      CROSSOVER_SPEC,
      spec('Rear speakers', 'Each rear speaker plays at the level of one of the three bar channels.', 'assumed'),
      spec('Rated power', '600 W total: three front channels at 90 W, two rear channels at 75 W, subwoofer 180 W', 'manufacturer', URL.s40rManual, true),
      spec('Drivers', 'Bar: 42 x 100 mm. Subwoofer: 160 mm. Rear speakers: 65 mm.', 'manufacturer', URL.s40rManual, true),
      spec('Size', 'Bar 900 x 52 x 74.5 mm. Subwoofer 192 x 387 x 366 mm. Rear speakers 83 x 180 x 74.5 mm.', 'manufacturer', URL.s40rManual, true),
      spec('Price', 'Not confirmed. No US list price was found.', 'assumed'),
    ],
  },
  {
    id: 'sony-bravia-theater-bar-8',
    brand: 'Sony',
    model: 'BRAVIA Theater Bar 8',
    category: 'soundbar',
    channels: '5.0.2',
    priceUsd: 999.99,
    maxSplDb: 92.9,
    maxSplKind: 'third-party',
    components: [
      component({
        role: 'main',
        label: 'Soundbar',
        lowHz: 52.6,
        highHz: 19300,
        driverRadiusM: 0.005,
        sizeMm: [1100, 64, 113],
      }),
    ],
    specs: [
      spec('Maximum level', '92.9 dB SPL, stereo (RTINGS)', 'third-party', URL.bar8Rtings, false),
      spec('Frequency range', '52.6 Hz to 19.3 kHz at -6 dB from the target (RTINGS)', 'third-party', URL.bar8Rtings, false),
      spec('Rated power', '495 W total (JEITA)', 'manufacturer', URL.bar8, true),
      spec('Drivers', '11 units. Front tweeters: 10 mm.', 'manufacturer', URL.bar8, true),
      spec('Size', '1100 x 64 x 113 mm', 'manufacturer', URL.bar8, true),
      spec('Price', '$999.99 at launch (SlashGear)', 'third-party', URL.bar8Price, false),
      spec('Height and side channels', 'The model uses the bar as one source at the front. It does not model the up-firing and side-firing drivers.', 'assumed'),
    ],
  },
  {
    id: 'insignia-ns-hsb318',
    brand: 'Insignia',
    model: 'NS-HSB318',
    category: 'soundbar',
    channels: '2.0',
    priceUsd: null,
    maxSplDb: estimateMaxSplDb(20),
    maxSplKind: 'assumed',
    components: [
      component({
        role: 'main',
        label: 'Soundbar',
        lowHz: 150,
        highHz: 15000,
        driverRadiusM: 0.025,
        sizeMm: [800, 65, 81],
      }),
    ],
    specs: [
      estimatedLevelSpec(20, '20 W'),
      spec('Frequency range', '150 Hz to 15 kHz, tolerance not stated', 'manufacturer', URL.hsb318, true),
      spec('Low limit, second source', '73.4 Hz at -6 dB from the target (RTINGS, older test method). The model does not use this value.', 'third-party', URL.hsb318Rtings, false),
      spec('Rated power', '20 W at 10 % distortion', 'manufacturer', URL.hsb318, true),
      spec('Driver', 'Size not published. The model uses 50 mm.', 'assumed'),
      spec('Size', '800 x 65 x 81 mm', 'manufacturer', URL.hsb318, true),
      spec('Price', 'Not confirmed. Best Buy no longer sells this model new.', 'assumed'),
    ],
  },
  {
    id: 'dell-s2725h',
    brand: 'Dell',
    model: 'S2725H monitor speakers',
    category: 'monitor',
    channels: '2.0',
    priceUsd: 169.99,
    maxSplDb: estimateMaxSplDb(10),
    maxSplKind: 'assumed',
    components: [
      component({
        role: 'main',
        label: 'Monitor',
        lowHz: 200,
        highHz: 15000,
        driverRadiusM: null,
        sizeMm: [609.6, 360, 50],
      }),
    ],
    specs: [
      estimatedLevelSpec(10, '2 x 5 W'),
      spec('Frequency range', '200 Hz to 15 kHz. Dell publishes no frequency range, and no measurement was found.', 'assumed'),
      spec('Speakers', 'Integrated 2 x 5 W speakers', 'manufacturer', URL.dell, true),
      spec('Direction', 'The model uses a source that radiates equally in all directions. The driver size is not published.', 'assumed'),
      spec('Price', '$169.99 for the monitor', 'manufacturer', URL.dell, true),
    ],
  },
  {
    id: 'creative-pebble-v3',
    brand: 'Creative',
    model: 'Pebble V3',
    category: 'pc-speakers',
    channels: '2.0',
    priceUsd: null,
    maxSplDb: estimateMaxSplDb(8),
    maxSplKind: 'assumed',
    components: (['left', 'right'] as const).map((role) =>
      component({
        role,
        label: role === 'left' ? 'Left speaker' : 'Right speaker',
        lowHz: 100,
        highHz: 17000,
        levelOffsetDb: PAIR_OFFSET_DB,
        driverRadiusM: 0.0286,
        sizeMm: [123, 120, 118],
      }),
    ),
    specs: [
      estimatedLevelSpec(8, '8 W RMS'),
      spec('Frequency range', '100 Hz to 17 kHz, tolerance not stated', 'manufacturer', URL.pebble, true),
      spec('Rated power', '8 W RMS total (2 x 4 W)', 'manufacturer', URL.pebble, true),
      spec('Drivers', '2.25 in full range with a passive radiator, one in each speaker', 'manufacturer', URL.pebble, true),
      spec('Size', '123 x 120 x 118 mm for each speaker', 'manufacturer', URL.pebble, true),
      spec('Price', 'Not confirmed. Reviews reported approximately $40.', 'assumed'),
    ],
  },
  {
    id: 'logitech-z407',
    brand: 'Logitech',
    model: 'Z407',
    category: 'pc-speakers',
    channels: '2.1',
    priceUsd: 129.99,
    maxSplDb: estimateMaxSplDb(40),
    maxSplKind: 'assumed',
    components: [
      ...(['left', 'right'] as const).map((role) =>
        component({
          role,
          label: role === 'left' ? 'Left satellite' : 'Right satellite',
          lowHz: ASSUMED_CROSSOVER_HZ,
          highHz: 20000,
          levelOffsetDb: PAIR_OFFSET_DB,
          driverRadiusM: 0.03175,
          sizeMm: [93.9, 199.9, 85.2],
        }),
      ),
      component({
        role: 'subwoofer',
        label: 'Subwoofer',
        lowHz: 40,
        highHz: ASSUMED_CROSSOVER_HZ,
        driverRadiusM: null,
        sizeMm: [234, 240, 180],
      }),
    ],
    specs: [
      estimatedLevelSpec(40, '40 W RMS'),
      spec('Frequency range', '40 Hz to 20 kHz, tolerance not stated', 'manufacturer', URL.z407, true),
      CROSSOVER_SPEC,
      spec('Rated power', '40 W RMS total (subwoofer 20 W, satellites 20 W)', 'manufacturer', URL.z407, true),
      spec('Drivers', 'Subwoofer: 5.25 in. Satellites: 2.5 in full range.', 'manufacturer', URL.z407, true),
      spec('Size', 'Satellites 93.9 x 199.9 x 85.2 mm. Subwoofer 234 x 240 x 180 mm.', 'manufacturer', URL.z407, true),
      spec('Price', '$129.99', 'manufacturer', URL.z407Price, true),
    ],
  },
  {
    id: 'edifier-r1280t',
    brand: 'Edifier',
    model: 'R1280T',
    category: 'pc-speakers',
    channels: '2.0',
    priceUsd: null,
    maxSplDb: estimateMaxSplDb(42),
    maxSplKind: 'assumed',
    components: (['left', 'right'] as const).map((role) =>
      component({
        role,
        label: role === 'left' ? 'Left speaker' : 'Right speaker',
        lowHz: 58.6,
        highHz: 18000,
        levelOffsetDb: PAIR_OFFSET_DB,
        driverRadiusM: 0.0065,
        sizeMm: [146, 234, 196],
      }),
    ),
    specs: [
      estimatedLevelSpec(42, '42 W RMS'),
      spec('Low limit', '58.6 Hz at -6 dB (Audio Science Review data on spinorama.org)', 'third-party', URL.edifierAsr, true),
      spec('Frequency range from the maker', '75 Hz to 18 kHz', 'manufacturer', URL.edifier, false),
      spec('Rated power', '21 W + 21 W RMS', 'manufacturer', URL.edifierPower, false),
      spec('Drivers', '4 in woofer and 13 mm tweeter in each speaker', 'manufacturer', URL.edifier, false),
      spec('Size', '146 x 234 x 196 mm for each speaker', 'third-party', 'https://www.bhphotovideo.com/c/product/1503870-REG/edifier_4001345_r1280t_r1280t_bookshelf_speakers_wood.html', false),
      spec('Price', 'Not confirmed. Retail listings showed approximately $150.', 'assumed'),
    ],
  },
];

export const DEVICES: Record<string, Device> = Object.fromEntries(
  DEVICE_LIST.map((d) => [d.id, d]),
);

export const DEVICE_OPTIONS = DEVICE_LIST;

export const CATEGORY_LABELS: Record<DeviceCategory, string> = {
  portable: 'Portable speakers',
  soundbar: 'TV sound systems',
  'pc-speakers': 'Desk speakers',
  monitor: 'Monitor speakers',
};

export function deviceName(device: Device): string {
  return `${device.brand} ${device.model}`;
}

/**
 * The specification lines that were seen only in search result text, and not
 * on the source page. These values can be wrong. The UI must show this where
 * it shows a result for the device.
 */
export function unverifiedSpecs(device: Device): DeviceSpec[] {
  return device.specs.filter((spec) => spec.verified === false);
}

/** True if the maximum level of the device is a value that was not verified on its source page. */
export function isMaxLevelUnverified(device: Device): boolean {
  return unverifiedSpecs(device).some((spec) => spec.label === 'Maximum level');
}
