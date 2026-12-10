import * as THREE from 'three';
import {
  Block,
  Grille,
  METRE_TILES,
  Pebble,
  Plastic,
  Plate,
  tiles,
  TONE,
  useDisposable,
  type ModelProps,
} from './parts';

/**
 * Portable speakers. The forms come from the product pages of the makers,
 * seen on 2026-12-10. The models have no logos and no brand marks.
 *
 * - JBL Clip 5: https://www.jbl.com/bluetooth-speakers/CLIP-5.html
 * - JBL Go 4: https://www.jbl.com/bluetooth-speakers/GO-4.html
 * - JBL Charge 6: https://www.jbl.com/bluetooth-speakers/CHARGE-6.html
 * - Bose SoundLink Flex (2nd Gen):
 *   https://www.bose.com/p/speakers/bose-soundlink-flex-portable-speaker-2nd-gen/SLFLXII-SPEAKERWIRELESS.html
 */

const HALF_PI = Math.PI / 2;

/** JBL Clip 5, white: an oval body with a fabric cover and a carabiner loop at the top. */
export function JblClip5({ size }: ModelProps) {
  const { w, h, d } = size;
  const bodyH = h * 0.72;
  const bodyY = -h / 2 + bodyH / 2;
  const tube = w * 0.065;
  const loopR = w * 0.36;
  const loopY = h / 2 - loopR - tube;
  // The legs of the loop go down into the body.
  const legH = bodyH * 0.3;
  return (
    <group>
      <Pebble size={[w, bodyH, d]} roundness={0.75} position={[0, bodyY, 0]}>
        <Grille color={TONE.whiteFabric} repeat={METRE_TILES} />
      </Pebble>
      <mesh position={[0, loopY, 0]} scale={[1, 1, 1.5]}>
        <torusGeometry args={[loopR, tube, 12, 32, Math.PI]} />
        <Plastic color={TONE.white} roughness={0.4} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * loopR, loopY - legH / 2, 0]} scale={[1, 1, 1.5]}>
          <cylinderGeometry args={[tube, tube, legH, 16]} />
          {/* The gate of the carabiner is metal. */}
          <Plastic
            color={side === 1 ? TONE.silver : TONE.white}
            roughness={0.4}
            metalness={side === 1 ? 0.6 : 0}
          />
        </mesh>
      ))}
    </group>
  );
}

/** JBL Go 4, white: a small rounded block with a fabric cover and a strap loop at one top corner. */
export function JblGo4({ size }: ModelProps) {
  const { w, h, d } = size;
  const bodyW = w * 0.9;
  const bodyH = h * 0.82;
  const bodyX = -(w - bodyW) / 2;
  const bodyY = -(h - bodyH) / 2;
  const tube = w * 0.03;
  const loopR = w * 0.11;
  return (
    <group>
      <Pebble size={[bodyW, bodyH, d]} roundness={0.42} position={[bodyX, bodyY, 0]}>
        <Grille color={TONE.whiteFabric} repeat={METRE_TILES} />
      </Pebble>
      {/* Rubber end caps. */}
      {[-1, 1].map((side) => (
        <Block
          key={side}
          size={[bodyW * 0.05, bodyH * 0.6, d * 0.62]}
          radius={0.004}
          position={[bodyX + side * bodyW * 0.47, bodyY, 0]}
        >
          <Plastic color={TONE.white} roughness={0.5} />
        </Block>
      ))}
      <mesh position={[w / 2 - loopR - tube, h / 2 - loopR - tube, 0]} scale={[1, 1, 2.4]}>
        <torusGeometry args={[loopR, tube, 10, 28]} />
        <Grille color={TONE.whiteFabric} repeat={[24, 4]} />
      </mesh>
    </group>
  );
}

/**
 * JBL Charge 6, black: a horizontal cylinder with a fabric cover, a rubber bumper and a
 * passive radiator at each end, and a carry strap. The strap goes above the box `size`.
 */
export function JblCharge6({ size }: ModelProps) {
  const { w, h, d } = size;
  const radius = d / 2;
  const centreY = h / 2 - radius;
  const bumper = radius * 0.19;
  const bodyL = w - 2 * bumper;
  const strap = useDisposable(() => {
    const top = centreY + radius;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-w * 0.3, top - 0.004, 0),
      new THREE.Vector3(0, top + 0.03, 0),
      new THREE.Vector3(w * 0.3, top - 0.004, 0),
    );
    return new THREE.TubeGeometry(curve, 24, 0.0028, 8, false);
  }, [w, centreY, radius]);
  return (
    <group>
      <mesh position={[0, centreY, 0]} rotation={[0, 0, HALF_PI]}>
        <cylinderGeometry args={[radius * 0.97, radius * 0.97, bodyL, 48, 1, false]} />
        <Grille color={TONE.blackFabric} repeat={tiles(2 * Math.PI * radius, bodyL)} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (w / 2 - bumper), centreY, 0]} rotation={[0, side * HALF_PI, 0]}>
          <mesh>
            <torusGeometry args={[radius - bumper, bumper, 12, 40]} />
            <Plastic color={TONE.rubber} roughness={0.8} />
          </mesh>
          {/* The passive radiator: a disc with a metal ring. */}
          <mesh position={[0, 0, bumper * 0.3]}>
            <circleGeometry args={[radius - bumper, 40]} />
            <Plastic color={TONE.black} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, bumper * 0.3 + 0.0006]}>
            <ringGeometry args={[(radius - bumper) * 0.5, (radius - bumper) * 0.66, 40]} />
            <Plastic color={TONE.silver} roughness={0.35} metalness={0.6} />
          </mesh>
        </group>
      ))}
      {/* The flat base keeps the cylinder in position. */}
      <Block size={[bodyL * 0.55, h - 2 * radius + 0.004, d * 0.36]} radius={0.002} position={[0, -h / 2 + (h - 2 * radius + 0.004) / 2, 0]}>
        <Plastic color={TONE.rubber} roughness={0.8} />
      </Block>
      <mesh geometry={strap} scale={[1, 1, 4]}>
        <Plastic color={TONE.black} roughness={0.9} />
      </mesh>
    </group>
  );
}

/** Bose SoundLink Flex (2nd Gen), black: a flat slab with rounded corners, a grille front, and a strap loop. */
export function BoseSoundLinkFlex({ size }: ModelProps) {
  const { w, h, d } = size;
  const bodyW = w * 0.9;
  const bodyX = -(w - bodyW) / 2;
  const corner = Math.min(h, d) * 0.42;
  const tube = w * 0.014;
  const loopR = w * 0.05;
  return (
    <group>
      <Block size={[bodyW, h, d]} radius={corner} position={[bodyX, 0, 0]}>
        <Plastic color={TONE.black} roughness={0.7} />
      </Block>
      <Plate
        w={bodyW - 0.03}
        h={h - 0.028}
        radius={corner * 0.7}
        position={[bodyX, 0, d / 2 + 0.0004]}
      >
        <Grille color={TONE.blackGrille} repeat={METRE_TILES} />
      </Plate>
      <mesh position={[w / 2 - loopR - tube, 0, 0]} scale={[1, 1, 3]}>
        <torusGeometry args={[loopR, tube, 10, 28]} />
        <Plastic color={TONE.blackFabric} roughness={0.95} />
      </mesh>
    </group>
  );
}

/** A portable speaker that is not in the catalog: a rounded block with a grille front. */
export function GenericPortable({ size }: ModelProps) {
  const { w, h, d } = size;
  const corner = Math.min(w, h, d) * 0.3;
  return (
    <group>
      <Block size={[w, h, d]} radius={corner}>
        <Plastic color={TONE.black} roughness={0.7} />
      </Block>
      <Plate w={w * 0.82} h={h * 0.76} radius={corner * 0.6} position={[0, 0, d / 2 + 0.0004]}>
        <Grille color={TONE.blackGrille} repeat={METRE_TILES} />
      </Plate>
    </group>
  );
}
