import { MONITOR_STAND_DROP_M } from '../deskSupport';
import {
  Block,
  Disc,
  Driver,
  Grille,
  METRE_TILES,
  Plastic,
  Plate,
  Port,
  Stadium,
  TONE,
  type ModelProps,
  type ModelSize,
} from './parts';

/**
 * Desk speakers and the monitor. The forms come from the product pages of
 * the makers, seen on 2026-12-10. The models have no logos and no brand marks.
 *
 * - Dell S2725H: https://www.dell.com/en-us/shop/p/APD/210-BMGY/
 * - Creative Pebble V3: https://us.creative.com/p/speakers/creative-pebble-v3
 * - Logitech Z407:
 *   https://www.logitech.com/en-us/products/speakers/z407-bluetooth-computer-speakers.980-001347.html
 * - Edifier R1280T: https://www.edifier.com/us/p/bookshelf-speakers/r1280t
 */

const HALF_PI = Math.PI / 2;

/**
 * Assumed size of the monitor stand, in metres. Dell gives no stand dimensions
 * in the catalog source. The stand is outside the box `size`: `size` is the panel.
 * The desk in the 3D view uses the same drop, so that the stand is on the desk top.
 */
const STAND_DROP_M = MONITOR_STAND_DROP_M;
const STAND_BASE_M: [number, number, number] = [0.22, 0.008, 0.17];

/** A thin monitor panel on a stand. The speakers are in the bottom edge of the panel. */
function Monitor({ size }: { size: ModelSize }) {
  const { w, h, d } = size;
  const panel = 0.012;
  const front = d / 2;
  const backDepth = d - panel;
  const neckTop = -h * 0.05;
  const neckBottom = -h / 2 - STAND_DROP_M;
  return (
    <group>
      {/* The front frame and the screen. */}
      <Block size={[w, h, panel]} radius={0.003} position={[0, 0, front - panel / 2]}>
        <Plastic color={TONE.black} roughness={0.5} />
      </Block>
      <Plate w={w - 0.008} h={h - 0.022} radius={0.002} position={[0, 0.007, front + 0.0004]}>
        <Plastic color={TONE.glass} roughness={0.15} />
      </Plate>
      {/* The rear cover. */}
      <Block
        size={[w * 0.98, h * 0.97, 0.004]}
        radius={0.002}
        position={[0, 0, front - panel - 0.0015]}
      >
        <Plastic color={TONE.ashWhite} roughness={0.6} />
      </Block>
      <Block
        size={[w * 0.55, h * 0.6, backDepth]}
        radius={0.012}
        position={[0, -h * 0.08, front - panel - backDepth / 2]}
      >
        <Plastic color={TONE.ashWhite} roughness={0.6} />
      </Block>
      {/* The stand. */}
      <Block
        size={[0.055, neckTop - neckBottom, 0.014]}
        radius={0.004}
        position={[0, (neckTop + neckBottom) / 2, -d / 2 - 0.004]}
      >
        <Plastic color={TONE.ashWhite} roughness={0.6} />
      </Block>
      <Block
        size={STAND_BASE_M}
        radius={0.003}
        position={[0, neckBottom + STAND_BASE_M[1] / 2, -d / 2 + STAND_BASE_M[2] / 2 - 0.09]}
      >
        <Plastic color={TONE.ashWhite} roughness={0.6} />
      </Block>
    </group>
  );
}

/** Dell S2725H: a 27 in monitor with a thin black frame and an ash white rear cover and stand. */
export function DellS2725h({ size }: ModelProps) {
  return <Monitor size={size} />;
}

/** Part of the sphere that the angled face removes, as an angle from the axis of the face, in radians. */
const PEBBLE_FACE_ANGLE = 0.85;

/**
 * Creative Pebble V3, black: a sphere with a flat face at 45 degrees up.
 * The driver is in the face. The right speaker has the volume knob.
 */
export function CreativePebbleV3({ size, role }: ModelProps) {
  const { w, h, d } = size;
  const radius = Math.min(w, h, d) / 2;
  const centreY = -h / 2 + radius;
  const faceR = radius * Math.sin(PEBBLE_FACE_ANGLE);
  const faceAt = radius * Math.cos(PEBBLE_FACE_ANGLE);
  const driverR = faceR * 0.66;
  return (
    <group position={[0, centreY, 0]}>
      {/* A rotation of 45 degrees about the x axis points the open end of the sphere up and to the front. */}
      <group rotation={[Math.PI / 4, 0, 0]}>
        <mesh>
          <sphereGeometry args={[radius, 48, 32, 0, 2 * Math.PI, PEBBLE_FACE_ANGLE, Math.PI - PEBBLE_FACE_ANGLE]} />
          <Plastic color={TONE.black} roughness={0.45} />
        </mesh>
        <group position={[0, faceAt, 0]} rotation={[-HALF_PI, 0, 0]}>
          <mesh>
            <circleGeometry args={[faceR, 48]} />
            <Plastic color={TONE.blackGrille} roughness={0.6} />
          </mesh>
          <Driver
            radius={driverR}
            depth={driverR * 0.1}
            position={[0, faceR * 0.08, driverR * 0.1]}
            cone="#c2bcae"
            trim={TONE.rubber}
            metal
          />
          {role === 'right' && (
            <mesh position={[0, -faceR * 0.78, 0.003]} rotation={[HALF_PI, 0, 0]}>
              <cylinderGeometry args={[faceR * 0.13, faceR * 0.13, 0.006, 20]} />
              <Plastic color={TONE.silver} roughness={0.35} metalness={0.6} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  );
}

/** A box subwoofer on feet with a round port in the front. */
function BoxSubwoofer({ size, color }: { size: ModelSize; color: string }) {
  const { w, h, d } = size;
  const feet = 0.012;
  const inset = 0.008;
  const bodyH = h - feet;
  const face = d / 2 - inset;
  const portR = Math.min(w, bodyH) * 0.19;
  return (
    <group>
      <Block size={[w, bodyH, d - inset]} radius={0.01} position={[0, feet / 2, -inset / 2]}>
        <Plastic color={color} roughness={0.6} />
      </Block>
      <Port radius={portR} position={[0, feet / 2 + bodyH * 0.14, face]} lip={color} />
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh key={`${x}${z}`} position={[x * w * 0.36, -h / 2 + feet / 2, z * d * 0.34]}>
            <cylinderGeometry args={[0.012, 0.012, feet, 16]} />
            <Plastic color={TONE.rubber} roughness={0.8} />
          </mesh>
        )),
      )}
    </group>
  );
}

/**
 * Logitech Z407, graphite: each satellite is an upright body with round ends and a flat front.
 * A metal driver is in the top part of the front. The subwoofer is a box with a round port.
 */
export function LogitechZ407({ size, role }: ModelProps) {
  if (role === 'subwoofer') return <BoxSubwoofer size={size} color={TONE.graphite} />;
  const { w, h, d } = size;
  const foot = 0.006;
  const protrusion = 0.004;
  const bodyH = h - foot;
  const depth = d - protrusion;
  const face = d / 2 - protrusion;
  const driverR = w * 0.34;
  return (
    <group>
      <Stadium w={w} h={bodyH} depth={depth} bevel={0.006} position={[0, foot / 2, -protrusion / 2]}>
        <Plastic color={TONE.graphite} roughness={0.6} />
      </Stadium>
      <Driver
        radius={driverR}
        depth={protrusion}
        position={[0, foot / 2 + bodyH / 2 - w / 2, face + protrusion]}
        cone={TONE.silver}
        trim={TONE.rubber}
        metal
      />
      {/* The foot of the stand. */}
      <Block size={[w * 0.62, foot, d * 0.7]} radius={0.002} position={[0, -h / 2 + foot / 2, 0]}>
        <Plastic color={TONE.rubber} roughness={0.8} />
      </Block>
    </group>
  );
}

/**
 * Edifier R1280T, brown: a bookshelf box with wood side panels and a grey front.
 * The front has a tweeter and a port at the top and a woofer below them.
 * The right speaker has the control knobs on its side panel.
 */
export function EdifierR1280t({ size, role }: ModelProps) {
  const { w, h, d } = size;
  const side = 0.012;
  const inset = 0.012;
  const coreW = w - 2 * side;
  const face = d / 2 - inset;
  const wooferR = coreW * 0.42;
  const wooferY = -h * 0.14;
  const topY = h * 0.3;
  return (
    <group>
      {[-1, 1].map((x) => (
        <Block key={x} size={[side, h, d]} radius={0.003} position={[x * (w / 2 - side / 2), 0, 0]}>
          <Plastic color={TONE.wood} roughness={0.7} />
        </Block>
      ))}
      <Block size={[coreW, h * 0.985, d - inset]} radius={0.002} position={[0, 0, -inset / 2]}>
        <Plastic color={TONE.baffle} roughness={0.75} />
      </Block>
      <Driver
        radius={wooferR}
        depth={0.01}
        position={[0, wooferY, face + 0.01]}
        cone={TONE.cone}
        trim={TONE.silver}
      />
      <Driver
        radius={coreW * 0.16}
        depth={0.006}
        position={[coreW * 0.2, topY, face + 0.006]}
        cone={TONE.blackGrille}
        trim={TONE.silver}
      />
      <Port radius={coreW * 0.11} position={[-coreW * 0.24, topY, face]} lip={TONE.black} />
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((y) => (
          <Disc
            key={`${x}${y}`}
            radius={0.003}
            color={TONE.silver}
            position={[x * coreW * 0.43, y * h * 0.455, face + 0.0006]}
          />
        )),
      )}
      {role === 'right' &&
        [0, 1, 2].map((i) => (
          <mesh
            key={i}
            position={[w / 2 - 0.001, h * 0.3 - i * 0.035, d * 0.12]}
            rotation={[0, 0, HALF_PI]}
          >
            <cylinderGeometry args={[0.009, 0.009, 0.008, 20]} />
            <Plastic color={TONE.black} roughness={0.4} />
          </mesh>
        ))}
    </group>
  );
}

/** A desk speaker that is not in the catalog. */
export function GenericDeskSpeaker({ size, role }: ModelProps) {
  if (role === 'subwoofer') return <BoxSubwoofer size={size} color={TONE.black} />;
  const { w, h, d } = size;
  const inset = 0.006;
  const face = d / 2 - inset;
  const driverR = Math.min(w, h) * 0.34;
  return (
    <group>
      <Block size={[w, h, d - inset]} radius={Math.min(w, h, d) * 0.08} position={[0, 0, -inset / 2]}>
        <Plastic color={TONE.black} roughness={0.6} />
      </Block>
      <Driver radius={driverR} depth={inset} position={[0, h * 0.1, face + inset]} trim={TONE.rubber} />
      <Plate w={w * 0.5} h={h * 0.1} radius={0.003} position={[0, -h * 0.36, face + 0.0004]}>
        <Grille color={TONE.blackGrille} repeat={METRE_TILES} />
      </Plate>
    </group>
  );
}

/** A monitor that is not in the catalog. */
export function GenericMonitor({ size }: ModelProps) {
  return <Monitor size={size} />;
}
