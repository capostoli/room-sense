import type { Vec3 } from '../../acoustics/types';
import { DESK_TOP_THICKNESS_M, type Desk } from '../deskSupport';
import { toThree } from '../viewMath';
import { Plastic } from './parts';

/**
 * Furniture in the 3D view. Furniture is a drawing only: it has no effect on
 * the sound model. See deskSupport.ts for the position and the size of the desk.
 */

const DESK_TOP_COLOR = '#6f5f4e';
const DESK_LEG_COLOR = '#3a3a40';
const DESK_LEG_M = 0.04;
/** Distance from the edge of the desk top to the legs. */
const DESK_LEG_INSET_M = 0.05;

/** A plain desk: a top on four legs. The pointer goes through it to the floor and to the devices. */
export function DeskModel({ desk, size }: { desk: Desk; size: Vec3 }) {
  const legHeight = desk.topZ - DESK_TOP_THICKNESS_M;
  const legX = desk.width / 2 - DESK_LEG_INSET_M - DESK_LEG_M / 2;
  const legZ = desk.depth / 2 - DESK_LEG_INSET_M - DESK_LEG_M / 2;
  return (
    <group position={toThree({ x: desk.x, y: desk.y, z: 0 }, size)}>
      <mesh position={[0, desk.topZ - DESK_TOP_THICKNESS_M / 2, 0]} raycast={() => null}>
        <boxGeometry args={[desk.width, DESK_TOP_THICKNESS_M, desk.depth]} />
        <Plastic color={DESK_TOP_COLOR} roughness={0.75} />
      </mesh>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh key={`${x}${z}`} position={[x * legX, legHeight / 2, z * legZ]} raycast={() => null}>
            <boxGeometry args={[DESK_LEG_M, legHeight, DESK_LEG_M]} />
            <Plastic color={DESK_LEG_COLOR} roughness={0.6} />
          </mesh>
        )),
      )}
    </group>
  );
}
