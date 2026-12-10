import { RoundedBox } from '@react-three/drei';
import { useEffect, useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
import type { ComponentRole } from '../../acoustics/types';

/**
 * Shared parts for the device models.
 *
 * Each model is in a local frame with its centre at the origin:
 * x = width, y = height, z = depth. The front of the device points to +z.
 * The body of a model fills the box `size` (width, height, depth in metres).
 */

export interface ModelSize {
  w: number;
  h: number;
  d: number;
}

export interface ModelProps {
  size: ModelSize;
  role: ComponentRole;
}

export type Triple = [number, number, number];

/**
 * Colors of the models. These are approximate product colors, selected by eye
 * from the product pages of the makers on 2026-12-10. "Black" plastic is
 * lighter here than on the product, so that the form shows on the dark view.
 */
export const TONE = {
  black: '#3a3a40',
  blackFabric: '#303036',
  blackGrille: '#202024',
  rubber: '#242427',
  hole: '#070708',
  white: '#e2e2de',
  whiteFabric: '#d2d2cd',
  graphite: '#4a4c52',
  silver: '#b9bbbf',
  cone: '#3b3b40',
  glass: '#0f1622',
  ashWhite: '#d7d7d2',
  wood: '#a5672f',
  baffle: '#4c4c50',
} as const;

const HALF_PI = Math.PI / 2;

/** Size of one tile of the grille pattern, in metres. One tile has two holes. */
const TILE_M = 0.003;

/** Texture repeat for a surface with texture coordinates from 0 to 1. */
export function tiles(width: number, height: number): [number, number] {
  return [width / TILE_M, height / TILE_M];
}

/** Texture repeat for a surface with texture coordinates in metres (extruded shapes). */
export const METRE_TILES: [number, number] = [1 / TILE_M, 1 / TILE_M];

let dotCanvas: HTMLCanvasElement | null = null;

/** A white tile with two grey dots. The material color makes the final color. */
function getDotCanvas(): HTMLCanvasElement {
  if (dotCanvas) return dotCanvas;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 32, 32);
    context.fillStyle = '#8a8a8a';
    for (const [x, y] of [
      [8, 8],
      [24, 24],
    ]) {
      context.beginPath();
      context.arc(x, y, 4.5, 0, 2 * Math.PI);
      context.fill();
    }
  }
  dotCanvas = canvas;
  return canvas;
}

/** Make an object for the life of the component, and dispose it after that. */
export function useDisposable<T extends { dispose: () => void }>(make: () => T, deps: unknown[]): T {
  const value = useMemo(make, deps);
  useEffect(() => () => value.dispose(), [value]);
  return value;
}

/** Hard plastic, rubber, or metal. */
export function Plastic({
  color,
  roughness = 0.55,
  metalness = 0,
}: {
  color: string;
  roughness?: number;
  metalness?: number;
}) {
  return <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />;
}

/** A grille or a fabric cover: the color with a pattern of small holes. */
export function Grille({ color, repeat }: { color: string; repeat: [number, number] }) {
  const map = useDisposable(() => {
    const texture = new THREE.CanvasTexture(getDotCanvas());
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, [repeat[0], repeat[1]]);
  return <meshStandardMaterial color={color} map={map} roughness={0.95} />;
}

interface Placed {
  position?: Triple;
  rotation?: Triple;
  children?: ReactNode;
}

/** A box with rounded edges. Texture coordinates are in metres. */
export function Block({ size, radius, position, rotation, children }: Placed & { size: Triple; radius: number }) {
  const limit = Math.min(size[0], size[1], size[2]) / 2 - 0.0002;
  return (
    <RoundedBox
      args={size}
      radius={Math.max(0.0003, Math.min(radius, limit))}
      smoothness={4}
      position={position}
      rotation={rotation}
    >
      {children}
    </RoundedBox>
  );
}

/** A flat plate with rounded corners that faces +z. Texture coordinates are in metres. */
export function Plate({ w, h, radius, position, rotation, children }: Placed & { w: number; h: number; radius: number }) {
  const geometry = useDisposable(() => {
    const r = Math.min(radius, w / 2, h / 2);
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 + r, -h / 2);
    shape.lineTo(w / 2 - r, -h / 2);
    shape.absarc(w / 2 - r, -h / 2 + r, r, -HALF_PI, 0, false);
    shape.lineTo(w / 2, h / 2 - r);
    shape.absarc(w / 2 - r, h / 2 - r, r, 0, HALF_PI, false);
    shape.lineTo(-w / 2 + r, h / 2);
    shape.absarc(-w / 2 + r, h / 2 - r, r, HALF_PI, Math.PI, false);
    shape.lineTo(-w / 2, -h / 2 + r);
    shape.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, 1.5 * Math.PI, false);
    return new THREE.ShapeGeometry(shape, 8);
  }, [w, h, radius]);
  return (
    <mesh geometry={geometry} position={position} rotation={rotation}>
      {children}
    </mesh>
  );
}

/**
 * A rounded body between an ellipsoid and a box (a superellipsoid).
 * roundness 1 gives an ellipsoid. A smaller value gives a body with more flat faces.
 * Texture coordinates are in metres, seen from the front.
 */
export function Pebble({
  size,
  roundness,
  position,
  rotation,
  children,
}: Placed & { size: Triple; roundness: number }) {
  const [w, h, d] = size;
  const geometry = useDisposable(() => {
    const result = new THREE.SphereGeometry(1, 48, 32);
    const positions = result.attributes.position;
    const normals = result.attributes.normal;
    const uvs = result.attributes.uv;
    const exponent = 2 / roundness;
    const half = [w / 2, h / 2, d / 2];
    const normal = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      const unit = [positions.getX(i), positions.getY(i), positions.getZ(i)];
      const point = unit.map((v) => Math.sign(v) * Math.pow(Math.abs(v), roundness));
      positions.setXYZ(i, point[0] * half[0], point[1] * half[1], point[2] * half[2]);
      // The normal is the gradient of |x/a|^n + |y/b|^n + |z/c|^n.
      normal
        .set(
          (Math.sign(point[0]) * Math.pow(Math.abs(point[0]), exponent - 1)) / half[0],
          (Math.sign(point[1]) * Math.pow(Math.abs(point[1]), exponent - 1)) / half[1],
          (Math.sign(point[2]) * Math.pow(Math.abs(point[2]), exponent - 1)) / half[2],
        )
        .normalize();
      normals.setXYZ(i, normal.x, normal.y, normal.z);
      // A flat projection from the front keeps the pattern even on the front and the rear.
      uvs.setXY(i, point[0] * half[0], point[1] * half[1]);
    }
    return result;
  }, [w, h, d, roundness]);
  return (
    <mesh geometry={geometry} position={position} rotation={rotation}>
      {children}
    </mesh>
  );
}

/** An upright body with a flat front and round ends at the top and the bottom. */
export function Stadium({
  w,
  h,
  depth,
  bevel,
  position,
  children,
}: Placed & { w: number; h: number; depth: number; bevel: number }) {
  const geometry = useDisposable(() => {
    const r = w / 2 - bevel;
    const straight = Math.max(0, h / 2 - bevel - r);
    const shape = new THREE.Shape();
    shape.absarc(0, straight, r, 0, Math.PI, false);
    shape.absarc(0, -straight, r, Math.PI, 2 * Math.PI, false);
    shape.closePath();
    const inner = depth - 2 * bevel;
    const result = new THREE.ExtrudeGeometry(shape, {
      depth: inner,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 4,
      curveSegments: 24,
    });
    result.translate(0, 0, -inner / 2);
    return result;
  }, [w, h, depth, bevel]);
  return (
    <mesh geometry={geometry} position={position}>
      {children}
    </mesh>
  );
}

/**
 * A speaker driver that faces +z: a trim ring, a rubber surround, a cone, and a dust cap.
 * The origin is at the front of the driver. No part of the driver is in front of z = 0.
 * The trim ring goes back by `depth` from the rubber surround.
 */
export function Driver({
  radius,
  position,
  rotation,
  depth = radius * 0.24,
  cone = TONE.cone,
  trim = TONE.black,
  metal = false,
}: Placed & { radius: number; depth?: number; cone?: string; trim?: string; metal?: boolean }) {
  const tube = radius * 0.11;
  return (
    <group position={position} rotation={rotation}>
      <group position={[0, 0, -tube]}>
        <mesh rotation={[HALF_PI, 0, 0]} position={[0, 0, -depth / 2]}>
          <cylinderGeometry args={[radius, radius, depth, 40, 1, true]} />
          <meshStandardMaterial color={trim} roughness={0.5} metalness={trim === TONE.silver ? 0.6 : 0} />
        </mesh>
        <mesh>
          <torusGeometry args={[radius * 0.89, tube, 10, 40]} />
          <Plastic color={TONE.rubber} roughness={0.85} />
        </mesh>
        <mesh rotation={[HALF_PI, 0, 0]} position={[0, 0, -depth / 2]}>
          <cylinderGeometry args={[radius * 0.8, radius * 0.28, depth, 40, 1, true]} />
          <meshStandardMaterial
            color={cone}
            roughness={metal ? 0.32 : 0.75}
            metalness={metal ? 0.75 : 0}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0, -depth]} scale={[1, 1, 0.55]}>
          <sphereGeometry args={[radius * 0.3, 20, 12]} />
          <meshStandardMaterial color={cone} roughness={metal ? 0.25 : 0.6} metalness={metal ? 0.8 : 0} />
        </mesh>
      </group>
    </group>
  );
}

/** A bass port that faces +z: a dark hole with a round lip. The origin is on the face of the body. */
export function Port({
  radius,
  position,
  rotation,
  lip = TONE.black,
}: Placed & { radius: number; lip?: string }) {
  const tube = radius * 0.16;
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, 0.0006]}>
        <circleGeometry args={[radius, 40]} />
        <Plastic color={TONE.hole} roughness={1} />
      </mesh>
      <mesh>
        <torusGeometry args={[radius, tube, 10, 40]} />
        <Plastic color={lip} roughness={0.45} />
      </mesh>
    </group>
  );
}

/** A flat disc that faces +z, for example a small light or a button. */
export function Disc({ radius, color, position, rotation }: Placed & { radius: number; color: string }) {
  return (
    <mesh position={position} rotation={rotation}>
      <circleGeometry args={[radius, 24]} />
      <Plastic color={color} roughness={0.4} />
    </mesh>
  );
}
