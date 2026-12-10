import {
  Block,
  Disc,
  Driver,
  Grille,
  METRE_TILES,
  Plastic,
  Plate,
  Port,
  TONE,
  type ModelProps,
  type ModelSize,
} from './parts';

/**
 * TV sound systems. The forms come from the product pages of the makers,
 * seen on 2026-12-10. The models have no logos and no brand marks.
 *
 * - Sony HT-S100F: https://electronics.sony.com/audio/soundbars/all-soundbars/p/hts100f
 * - Sony HT-S400: https://electronics.sony.com/audio/soundbars/all-soundbars/p/hts400
 * - Sony HT-S40R: https://electronics.sony.com/audio/soundbars/all-soundbars/p/hts40r
 * - Sony BRAVIA Theater Bar 8: https://electronics.sony.com/audio/soundbars/all-soundbars/p/hta8000
 * - Insignia NS-HSB318: no product page was found (the model is no longer for sale).
 *   The form is a plain bar with a cloth front, at the size from the user guide.
 */

interface BarOptions {
  size: ModelSize;
  /** Radius of the body edges, in metres. */
  corner: number;
  /** Width of each grille section as a fraction of the bar width, from left to right. */
  sections: number[];
  /** Width of the plain part between the grille sections, as a fraction of the bar width. */
  gap: number;
}

/** A long, low bar with a grille front. */
function Bar({ size, corner, sections, gap }: BarOptions) {
  const { w, h, d } = size;
  const total = sections.reduce((sum, s) => sum + s, 0) + gap * (sections.length - 1);
  let x = (-total * w) / 2;
  const panels = sections.map((section, i) => {
    const centre = x + (section * w) / 2;
    x += (section + gap) * w;
    return (
      <Plate
        key={i}
        w={section * w}
        h={h * 0.74}
        radius={h * 0.12}
        position={[centre, 0, d / 2 + 0.0004]}
      >
        <Grille color={TONE.blackGrille} repeat={METRE_TILES} />
      </Plate>
    );
  });
  return (
    <group>
      <Block size={[w, h, d]} radius={corner}>
        <Plastic color={TONE.black} roughness={0.6} />
      </Block>
      {panels}
    </group>
  );
}

/** Sony HT-S100F: a slim black bar. The grille covers the full front. Touch keys are on the top. */
export function SonyHtS100f({ size }: ModelProps) {
  const { h, d } = size;
  return (
    <group>
      <Bar size={size} corner={0.012} sections={[0.96]} gap={0} />
      {[-1.5, -0.5, 0.5, 1.5].map((i) => (
        <Disc
          key={i}
          radius={0.004}
          color={TONE.silver}
          position={[i * 0.022, h / 2 + 0.0004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      ))}
      <Disc radius={0.0025} color="#f2f2f2" position={[0, 0, d / 2 + 0.0008]} />
    </group>
  );
}

/** A tall subwoofer box: a grille or a driver in the top part of the front, and a large port below it. */
function SonySubwoofer({ size, showDriver }: { size: ModelSize; showDriver: boolean }) {
  const { w, h, d } = size;
  // The front face is behind the front of the box, so that the lip of the port stays in the box.
  const inset = 0.008;
  const face = d / 2 - inset;
  const square = w * 0.8;
  const topY = h / 2 - 0.016 - square / 2;
  const portR = w * 0.25;
  const portY = -h / 2 + 0.03 + portR * 1.16;
  return (
    <group>
      <Block size={[w, h, d - inset]} radius={0.006} position={[0, 0, -inset / 2]}>
        <Plastic color={TONE.black} roughness={0.6} />
      </Block>
      <Plate w={square} h={square} radius={square * 0.2} position={[0, topY, face + 0.0004]}>
        <Grille color={TONE.blackGrille} repeat={METRE_TILES} />
      </Plate>
      {showDriver && (
        <Driver
          radius={square * 0.4}
          depth={0.006}
          position={[0, topY, face + 0.0064]}
          cone={TONE.cone}
          trim={TONE.rubber}
        />
      )}
      <Port radius={portR} position={[0, portY, face]} lip={TONE.black} />
    </group>
  );
}

/** Sony HT-S400: a bar with a grille at each side of a plain centre part, and a wireless subwoofer. */
export function SonyHtS400({ size, role }: ModelProps) {
  if (role === 'subwoofer') return <SonySubwoofer size={size} showDriver={false} />;
  const { h, d } = size;
  return (
    <group>
      <Bar size={size} corner={0.016} sections={[0.4, 0.4]} gap={0.14} />
      {/* The display window in the centre. */}
      <Plate w={size.w * 0.1} h={h * 0.4} radius={0.003} position={[0, 0, d / 2 + 0.0004]}>
        <Plastic color={TONE.hole} roughness={0.2} />
      </Plate>
    </group>
  );
}

/** A small upright rear speaker with a grille front. */
function SonyRearSpeaker({ size }: { size: ModelSize }) {
  const { w, h, d } = size;
  return (
    <group>
      <Block size={[w, h, d]} radius={w * 0.16}>
        <Plastic color={TONE.black} roughness={0.6} />
      </Block>
      <Plate w={w * 0.84} h={h * 0.92} radius={w * 0.12} position={[0, 0, d / 2 + 0.0004]}>
        <Grille color={TONE.blackGrille} repeat={METRE_TILES} />
      </Plate>
    </group>
  );
}

/** Sony HT-S40R: a bar with three grille sections, a subwoofer, and two rear speakers. */
export function SonyHtS40r({ size, role }: ModelProps) {
  if (role === 'subwoofer') return <SonySubwoofer size={size} showDriver />;
  if (role === 'rear-left' || role === 'rear-right') return <SonyRearSpeaker size={size} />;
  return <Bar size={size} corner={0.012} sections={[0.31, 0.31, 0.31]} gap={0.012} />;
}

/** Sony BRAVIA Theater Bar 8: a long bar with a fabric cover on the front and the top, and plastic ends. */
export function SonyTheaterBar8({ size }: ModelProps) {
  const { w, h, d } = size;
  const cap = w * 0.012;
  return (
    <group>
      <Block size={[w - 2 * cap, h, d]} radius={h * 0.3}>
        <Grille color={TONE.blackFabric} repeat={METRE_TILES} />
      </Block>
      {[-1, 1].map((side) => (
        <Block key={side} size={[cap * 2, h, d]} radius={0.006} position={[side * (w / 2 - cap), 0, 0]}>
          <Plastic color={TONE.black} roughness={0.5} />
        </Block>
      ))}
    </group>
  );
}

/** Insignia NS-HSB318: a plain black bar with a cloth front and a row of status lights. */
export function InsigniaNsHsb318({ size }: ModelProps) {
  const { h, d } = size;
  return (
    <group>
      <Bar size={size} corner={0.008} sections={[0.94]} gap={0} />
      {[-1, 0, 1].map((i) => (
        <Disc key={i} radius={0.002} color="#f2f2f2" position={[i * 0.012, -h * 0.26, d / 2 + 0.0008]} />
      ))}
    </group>
  );
}

/** A TV sound system that is not in the catalog. */
export function GenericSoundbar({ size, role }: ModelProps) {
  if (role === 'subwoofer') return <SonySubwoofer size={size} showDriver={false} />;
  if (role !== 'main') return <SonyRearSpeaker size={size} />;
  return <Bar size={size} corner={Math.min(size.h, size.d) * 0.15} sections={[0.94]} gap={0} />;
}
