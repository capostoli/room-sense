import { Line, OrbitControls } from '@react-three/drei';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import * as THREE from 'three';
import type { LevelMap, ReflectionInfo } from '../acoustics/analysis';
import type { SurfaceId, Vec3 } from '../acoustics/types';
import { usePhotos } from '../state/photos';
import { useStore, type Movable } from '../state/store';
import { formatLength } from '../state/units';
import type { Analysis, MapRange } from '../state/useAnalysis';
import { levelColor, SERIES_COLORS } from './colors';
import { clampViewTarget, defaultView, heightFromRay, toThree } from './viewMath';

/**
 * The 3D view. Room coordinates (x = width, y = depth, z = height) change to
 * three.js coordinates (x, height, depth) with the centre of the floor at the origin.
 * See `toThree` in viewMath.ts.
 */

/** The surfaces have no shading. Each surface has a different grey so that the room shape is clear. */
const SURFACE_COLORS: Record<SurfaceId, string> = {
  floor: '#1e1e1e',
  ceiling: '#2a2a2a',
  front: '#343434',
  back: '#343434',
  left: '#2a2a2a',
  right: '#2a2a2a',
};
const EDGE_COLOR = '#5c5c5c';
const LISTENER_COLOR = '#efefef';
const UP = new THREE.Vector3(0, 1, 0);

const LABEL_FONT = '500 12px system-ui, -apple-system, "Segoe UI", sans-serif';
const LABEL_HEIGHT_PX = 20;
const LABEL_PADDING_PX = 8;
const CAMERA_FOV_DEG = 45;
/** One push of an arrow key moves the view by this fraction of the camera distance. */
const KEY_PAN_FRACTION = 0.06;

/** The height handle is a round button with a double arrow. Sizes are in screen pixels. */
const HANDLE_SIZE_PX = 40;
const HANDLE_DISC_PX = 26;
/** Distance from the top of an object to the anchor of its handle and its label, in metres. */
const HANDLE_GAP_M = 0.03;
/**
 * Where the anchor is in the handle sprite and in the label sprite, in units of the sprite size.
 * The anchor is at the bottom edge of the handle. Thus the handle is fully above the object at all
 * camera distances, and it does not cover the centre of a small object.
 */
const HANDLE_CENTER: [number, number] = [0.5, 0];
const LABEL_ABOVE_HANDLE_CENTER: [number, number] = [0.5, -1.8];

/** With sizeAttenuation off, a sprite scale of 2 * tan(fov / 2) fills the height of the view. */
function pixelScale(viewportHeight: number): number {
  return (2 * Math.tan((CAMERA_FOV_DEG * Math.PI) / 360)) / viewportHeight;
}

interface TextSpriteProps {
  text: string;
  position: [number, number, number];
  /** pill: light text on a dark background. plain: grey text with no background. */
  variant: 'pill' | 'plain';
  /** The place in the label that is at `position`, in units of the label size. Default: the centre. */
  center?: [number, number];
}

/** A text label in the 3D scene. The label has the same size on the screen at all distances. */
function TextSprite({ text, position, variant, center }: TextSpriteProps) {
  const viewportHeight = useThree((s) => s.size.height);
  const label = useMemo(() => {
    const ratio = Math.max(2, window.devicePixelRatio || 1);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.font = LABEL_FONT;
    const width = Math.ceil(context.measureText(text).width) + 2 * LABEL_PADDING_PX;
    canvas.width = width * ratio;
    canvas.height = LABEL_HEIGHT_PX * ratio;
    context.scale(ratio, ratio);
    if (variant === 'pill') {
      context.beginPath();
      context.roundRect(0.5, 0.5, width - 1, LABEL_HEIGHT_PX - 1, LABEL_HEIGHT_PX / 2);
      context.fillStyle = 'rgba(11, 11, 11, 0.85)';
      context.fill();
      context.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      context.lineWidth = 1;
      context.stroke();
    }
    context.font = LABEL_FONT;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = variant === 'pill' ? '#efefef' : '#9c9c9c';
    context.fillText(text, width / 2, LABEL_HEIGHT_PX / 2 + 0.5);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { texture, width };
  }, [text, variant]);

  useEffect(() => () => label?.texture.dispose(), [label]);
  if (!label) return null;

  const pixel = pixelScale(viewportHeight);
  return (
    <sprite
      position={position}
      center={center ?? [0.5, 0.5]}
      scale={[label.width * pixel, LABEL_HEIGHT_PX * pixel, 1]}
      renderOrder={10}
      raycast={() => null}
    >
      <spriteMaterial
        map={label.texture}
        sizeAttenuation={false}
        depthTest={false}
        transparent
        toneMapped={false}
      />
    </sprite>
  );
}

function usePhotoTexture(url: string | undefined): THREE.Texture | null {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!url) {
      setTexture(null);
      return;
    }
    let cancelled = false;
    let loaded: THREE.Texture | null = null;
    new THREE.TextureLoader().load(url, (t) => {
      if (cancelled) {
        t.dispose();
        return;
      }
      t.colorSpace = THREE.SRGBColorSpace;
      loaded = t;
      setTexture(t);
    });
    return () => {
      cancelled = true;
      loaded?.dispose();
    };
  }, [url]);
  return texture;
}

function useHeatTexture(map: LevelMap | null, range: MapRange): THREE.DataTexture | null {
  const texture = useMemo(() => {
    if (!map) return null;
    const data = new Uint8Array(map.nx * map.ny * 4);
    for (let iy = 0; iy < map.ny; iy++) {
      // Texture row 0 is at the back wall of the room.
      const row = map.ny - 1 - iy;
      for (let ix = 0; ix < map.nx; ix++) {
        const level = map.levels[iy * map.nx + ix];
        const [r, g, b] = levelColor((level - range.min) / (range.max - range.min));
        const offset = (row * map.nx + ix) * 4;
        data[offset] = r;
        data[offset + 1] = g;
        data[offset + 2] = b;
        data[offset + 3] = 255;
      }
    }
    const t = new THREE.DataTexture(data, map.nx, map.ny, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }, [map, range.min, range.max]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

interface WallProps {
  surface: SurfaceId;
  width: number;
  height: number;
  position: [number, number, number];
  rotation: [number, number, number];
  label?: string;
}

function Wall({ surface, width, height, position, rotation, label }: WallProps) {
  const url = usePhotos((s) => s.urls[surface]);
  const texture = usePhotoTexture(url);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial
        key={texture ? 'photo' : 'plain'}
        color={texture ? '#ffffff' : SURFACE_COLORS[surface]}
        map={texture}
        toneMapped={false}
      />
      {label && <TextSprite text={label} position={[0, height / 2 - 0.12, 0.01]} variant="plain" />}
    </mesh>
  );
}

interface FloorProps {
  size: Vec3;
  map: LevelMap | null;
  range: MapRange;
  onProbe: (level: number | null) => void;
}

function Floor({ size, map, range, onProbe }: FloorProps) {
  const url = usePhotos((s) => s.urls.floor);
  const photo = usePhotoTexture(url);
  const heat = useHeatTexture(map, range);

  const probe = (e: ThreeEvent<PointerEvent>) => {
    if (!map) return;
    const x = e.point.x + size.x / 2;
    const y = e.point.z + size.y / 2;
    const ix = Math.min(map.nx - 1, Math.max(0, Math.floor((x / size.x) * map.nx)));
    const iy = Math.min(map.ny - 1, Math.max(0, Math.floor((y / size.y) * map.ny)));
    onProbe(map.levels[iy * map.nx + ix]);
  };

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerMove={probe}
      onPointerOut={() => onProbe(null)}
    >
      <planeGeometry args={[size.x, size.y]} />
      {heat ? (
        <meshBasicMaterial key="heat" map={heat} toneMapped={false} />
      ) : (
        <meshBasicMaterial
          key={photo ? 'photo' : 'plain'}
          color={photo ? '#ffffff' : SURFACE_COLORS.floor}
          map={photo}
          toneMapped={false}
        />
      )}
    </mesh>
  );
}

function RoomShell({ size }: { size: Vec3 }) {
  const edges = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.z, size.y)),
    [size.x, size.y, size.z],
  );
  useEffect(() => () => edges.dispose(), [edges]);
  const half = Math.PI / 2;
  return (
    <group>
      {/* Each wall has one side only. A wall between the camera and the room is not visible. */}
      <Wall surface="front" label="Front wall" width={size.x} height={size.z} position={[0, size.z / 2, -size.y / 2]} rotation={[0, 0, 0]} />
      <Wall surface="back" label="Back wall" width={size.x} height={size.z} position={[0, size.z / 2, size.y / 2]} rotation={[0, Math.PI, 0]} />
      <Wall surface="left" label="Left wall" width={size.y} height={size.z} position={[-size.x / 2, size.z / 2, 0]} rotation={[0, half, 0]} />
      <Wall surface="right" label="Right wall" width={size.y} height={size.z} position={[size.x / 2, size.z / 2, 0]} rotation={[0, -half, 0]} />
      <Wall surface="ceiling" width={size.x} height={size.y} position={[0, size.z, 0]} rotation={[half, 0, 0]} />
      <lineSegments geometry={edges} position={[0, size.z / 2, 0]}>
        <lineBasicMaterial color={EDGE_COLOR} />
      </lineSegments>
    </group>
  );
}

type DragKind = 'move' | 'height';

type HandleState = 'idle' | 'hover' | 'active';

/** Draw the height handle: a disc with an arrow that points up and down. */
function drawHandle(state: HandleState): THREE.CanvasTexture | null {
  const ratio = Math.max(2, window.devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  canvas.width = HANDLE_SIZE_PX * ratio;
  canvas.height = HANDLE_SIZE_PX * ratio;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(ratio, ratio);
  const c = HANDLE_SIZE_PX / 2;
  context.beginPath();
  context.arc(c, c, HANDLE_DISC_PX / 2 - 0.5, 0, 2 * Math.PI);
  context.fillStyle = state === 'active' ? '#338ced' : 'rgba(11, 11, 11, 0.85)';
  context.fill();
  context.strokeStyle = state === 'idle' ? 'rgba(255, 255, 255, 0.45)' : '#efefef';
  context.lineWidth = state === 'idle' ? 1 : 1.5;
  context.stroke();
  // The arrow: a line with a head at each end.
  const ink = state === 'active' ? '#0b0b0b' : '#efefef';
  context.strokeStyle = ink;
  context.fillStyle = ink;
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(c, c - 4);
  context.lineTo(c, c + 4);
  context.stroke();
  for (const sign of [-1, 1]) {
    context.beginPath();
    context.moveTo(c, c + sign * 9);
    context.lineTo(c - 4.5, c + sign * 3.5);
    context.lineTo(c + 4.5, c + sign * 3.5);
    context.closePath();
    context.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface DraggableProps {
  item: Movable;
  /** The name on the label. */
  label: string;
  position: Vec3;
  size: Vec3;
  /** Radius of the area that the pointer can take hold of, in metres. */
  grabRadius: number;
  /** Distance from the position of the object to its top, in metres. */
  top: number;
  children: ReactNode;
}

/**
 * An object that the user can move with the pointer.
 * - A drag on the object moves it in a horizontal plane.
 * - A drag on the handle above the object, or a drag with the Shift key, changes its height only.
 * The store keeps the object in the room.
 */
function Draggable({ item, label, position, size, grabRadius, top, children }: DraggableProps) {
  const moveItem = useStore((s) => s.moveItem);
  const units = useStore((s) => s.units);
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const viewportHeight = useThree((s) => s.size.height);
  const plane = useMemo(() => new THREE.Plane(), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const handleRef = useRef<THREE.Sprite>(null);
  const drag = useRef<{ kind: 'move'; x: number; z: number } | { kind: 'height'; offset: number } | null>(
    null,
  );
  const [hover, setHover] = useState<DragKind | null>(null);
  const [active, setActive] = useState<DragKind | null>(null);
  const three = toThree(position, size);

  const handleState: HandleState = active === 'height' ? 'active' : hover === 'height' ? 'hover' : 'idle';
  const handleTexture = useMemo(() => drawHandle(handleState), [handleState]);
  useEffect(() => () => handleTexture?.dispose(), [handleTexture]);

  useEffect(() => {
    const kind = active ?? hover;
    document.body.style.cursor =
      kind === 'height' ? 'ns-resize' : kind === 'move' ? (active ? 'grabbing' : 'grab') : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hover, active]);

  /** The handle and the Shift key change the height. All other drags move the object on its level. */
  const kindOf = (e: ThreeEvent<PointerEvent>): DragKind =>
    e.nativeEvent.shiftKey || e.intersections.some((i) => i.object === handleRef.current)
      ? 'height'
      : 'move';

  const heightAt = (e: ThreeEvent<PointerEvent>): number | null =>
    heightFromRay({ origin: e.ray.origin.toArray(), direction: e.ray.direction.toArray() }, three);

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    // Only the primary button moves an object. The other buttons move the camera.
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    const kind = kindOf(e);
    if (kind === 'height') {
      const height = heightAt(e);
      drag.current = { kind, offset: height === null ? 0 : height - three[1] };
    } else {
      plane.set(UP, -three[1]);
      const found = e.ray.intersectPlane(plane, hit);
      drag.current = { kind, x: found ? hit.x - three[0] : 0, z: found ? hit.z - three[2] : 0 };
    }
    setActive(kind);
    if (controls) controls.enabled = false;
  };

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    const current = drag.current;
    if (!current) {
      setHover(kindOf(e));
      return;
    }
    e.stopPropagation();
    if (current.kind === 'height') {
      const height = heightAt(e);
      if (height !== null) moveItem(item, { z: height - current.offset });
    } else if (e.ray.intersectPlane(plane, hit)) {
      moveItem(item, {
        x: hit.x - current.x + size.x / 2,
        y: hit.z - current.z + size.y / 2,
      });
    }
  };

  const onPointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!drag.current) return;
    e.stopPropagation();
    (e.target as Element).releasePointerCapture(e.pointerId);
    drag.current = null;
    setActive(null);
    if (controls) controls.enabled = true;
  };

  const pointerHandlers = {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: onPointerUp,
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHover(kindOf(e));
    },
    onPointerOut: () => setHover(null),
  };

  const anchor: [number, number, number] = [0, top + HANDLE_GAP_M, 0];
  const pixel = pixelScale(viewportHeight);
  const showArea = active === 'move' || (!active && hover === 'move');

  return (
    <group position={three}>
      {children}
      {/* A line to the floor shows the height of the object. */}
      <Line points={[[0, 0, 0], [0, -three[1], 0]]} color={EDGE_COLOR} lineWidth={1} />
      <mesh {...pointerHandlers}>
        <sphereGeometry args={[grabRadius, 16, 12]} />
        <meshBasicMaterial transparent opacity={showArea ? 0.12 : 0} depthWrite={false} color="#ffffff" />
      </mesh>
      {handleTexture && (
        <sprite
          ref={handleRef}
          position={anchor}
          center={HANDLE_CENTER}
          scale={[HANDLE_SIZE_PX * pixel, HANDLE_SIZE_PX * pixel, 1]}
          renderOrder={11}
          {...pointerHandlers}
        >
          <spriteMaterial
            map={handleTexture}
            sizeAttenuation={false}
            depthTest={false}
            transparent
            toneMapped={false}
          />
        </sprite>
      )}
      <TextSprite
        text={active === 'height' ? `${label}, height ${formatLength(position.z, units, 2)}` : label}
        position={anchor}
        center={LABEL_ABOVE_HANDLE_CENTER}
        variant="pill"
      />
    </group>
  );
}

/** Radius of the head of the listener figure, in metres. The listener position is the centre of the head. */
const LISTENER_HEAD_M = 0.1;

function ListenerMarker({ position, size }: { position: Vec3; size: Vec3 }) {
  return (
    <Draggable
      item="listener"
      label="Listener"
      position={position}
      size={size}
      grabRadius={0.28}
      top={LISTENER_HEAD_M}
    >
      <mesh>
        <sphereGeometry args={[LISTENER_HEAD_M, 24, 16]} />
        <meshStandardMaterial color={LISTENER_COLOR} roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.27, 0]}>
        <cylinderGeometry args={[0.17, 0.13, 0.3, 24]} />
        <meshStandardMaterial color={LISTENER_COLOR} roughness={0.7} />
      </mesh>
    </Draggable>
  );
}

function DeviceMarkers({ analysis, size }: { analysis: Analysis; size: Vec3 }) {
  const setups = useStore((s) => s.setups);
  const active = analysis.active;
  const color = SERIES_COLORS[setups.findIndex((s) => s.id === active.setup.id)] ?? SERIES_COLORS[0];
  return (
    <>
      {active.field.sources.map((source) => {
        const { w, h, d } = source.component.sizeM;
        return (
          <Draggable
            key={source.component.role}
            item={source.component.role}
            label={source.component.label}
            position={source.position}
            size={size}
            grabRadius={Math.max(0.16, Math.min(0.3, Math.max(w, h, d) * 0.6))}
            top={h / 2}
          >
            <group rotation={[0, source.yawRad, 0]}>
              <mesh>
                <boxGeometry args={[w, h, d]} />
                <meshStandardMaterial color={color} roughness={0.6} />
              </mesh>
              {/* The dark face is the front of the component. */}
              <mesh position={[0, 0, d / 2 + 0.002]}>
                <boxGeometry args={[w * 0.86, h * 0.72, 0.004]} />
                <meshStandardMaterial color="#0b0b0b" roughness={0.9} />
              </mesh>
            </group>
          </Draggable>
        );
      })}
    </>
  );
}

function ReflectionLines({
  analysis,
  reflections,
  listener,
  size,
}: {
  analysis: Analysis;
  reflections: ReflectionInfo[];
  listener: Vec3;
  size: Vec3;
}) {
  if (reflections.length === 0) return null;
  const sources = analysis.active.field.sources;
  return (
    <group>
      {sources.map((source) =>
        source.component.role === 'subwoofer' ? null : (
          <Line
            key={`direct-${source.component.role}`}
            points={[toThree(source.position, size), toThree(listener, size)]}
            color="#efefef"
            lineWidth={2}
          />
        ),
      )}
      {reflections.map((reflection, i) => {
        // 0 dB gives a strong line, -20 dB or less gives a weak line.
        const opacity = Math.min(0.9, Math.max(0.12, 1 + reflection.levelDb / 20));
        return (
          <group key={i}>
            <Line
              points={reflection.path.points.map((p) => toThree(p, size))}
              color="#9dc8f7"
              lineWidth={1.5}
              transparent
              opacity={opacity}
            />
            {reflection.path.points.slice(1, -1).map((p, j) => (
              <mesh key={j} position={toThree(p, size)}>
                <sphereGeometry args={[0.025, 12, 8]} />
                <meshBasicMaterial color="#9dc8f7" transparent opacity={opacity} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

export function Scene3D({ analysis }: { analysis: Analysis }) {
  const size = useStore((s) => s.room.size);
  const listener = useStore((s) => s.listener);
  const presetId = useStore((s) => s.presetId);
  const dragMode = useStore((s) => s.dragMode);
  const viewResetCount = useStore((s) => s.viewResetCount);
  const [probe, setProbe] = useState<number | null>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);

  const view = useMemo(() => defaultView(size), [size]);

  // The second button, and a second finger, always give the other camera action.
  const mouseButtons = useMemo(
    () => ({
      LEFT: dragMode === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: dragMode === 'pan' ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
    }),
    [dragMode],
  );
  const touches = useMemo(
    () => ({
      ONE: dragMode === 'pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    }),
    [dragMode],
  );

  /** Keep the camera target in the room, and show the camera state to tests. */
  const onViewChange = useCallback(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const camera = controls.object;
    const target = controls.target;
    const [x, y, z] = clampViewTarget([target.x, target.y, target.z], size);
    if (x !== target.x || y !== target.y || z !== target.z) {
      // Move the camera by the same distance, so that the direction of the view does not change.
      camera.position.x += x - target.x;
      camera.position.y += y - target.y;
      camera.position.z += z - target.z;
      target.set(x, y, z);
    }
    const element = sceneRef.current;
    if (element) {
      element.dataset.viewTarget = target.toArray().map((v) => v.toFixed(3)).join(',');
      element.dataset.viewCamera = camera.position.toArray().map((v) => v.toFixed(3)).join(',');
    }
  }, [size]);

  const lastReset = useRef(viewResetCount);
  useEffect(() => {
    if (lastReset.current === viewResetCount) return;
    lastReset.current = viewResetCount;
    const controls = controlsRef.current;
    if (!controls) return;
    // An update with no damping applies the remaining motion of the last drag and then clears it.
    // Without this step, the view continues to move after the reset.
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damping;
    controls.object.position.set(...view.position);
    controls.target.set(...view.target);
    controls.update();
  }, [viewResetCount, view]);

  /** The arrow keys move the view when the 3D view has the keyboard focus. */
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const controls = controlsRef.current;
    if (!controls || e.altKey || e.ctrlKey || e.metaKey) return;
    let right = 0;
    let up = 0;
    if (e.key === 'ArrowLeft') right = -1;
    else if (e.key === 'ArrowRight') right = 1;
    else if (e.key === 'ArrowUp') up = 1;
    else if (e.key === 'ArrowDown') up = -1;
    else return;
    e.preventDefault();
    const camera = controls.object;
    const step = camera.position.distanceTo(controls.target) * KEY_PAN_FRACTION;
    const move = new THREE.Vector3()
      .setFromMatrixColumn(camera.matrix, 0)
      .multiplyScalar(right * step)
      .add(new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1).multiplyScalar(up * step));
    controls.target.add(move);
    camera.position.add(move);
    controls.update();
  };

  return (
    <div
      ref={sceneRef}
      className="scene"
      role="application"
      tabIndex={0}
      aria-label="3D view of the room"
      aria-describedby="view-help"
      onKeyDown={onKeyDown}
    >
      <Canvas
        key={presetId}
        dpr={[1, 2]}
        camera={{ position: view.position, fov: CAMERA_FOV_DEG, near: 0.05, far: 200 }}
      >
        <color attach="background" args={['#0b0b0b']} />
        <ambientLight intensity={1.7} />
        <directionalLight position={[3, 8, 5]} intensity={1.6} />
        <RoomShell size={size} />
        <Floor size={size} map={analysis.map} range={analysis.mapRange} onProbe={setProbe} />
        <DeviceMarkers analysis={analysis} size={size} />
        <ListenerMarker position={listener} size={size} />
        <ReflectionLines
          analysis={analysis}
          reflections={analysis.reflections}
          listener={listener}
          size={size}
        />
        <OrbitControls
          ref={controlsRef}
          makeDefault
          target={view.target}
          mouseButtons={mouseButtons}
          touches={touches}
          maxPolarAngle={Math.PI / 2 - 0.03}
          minDistance={0.8}
          maxDistance={40}
          onChange={onViewChange}
        />
      </Canvas>
      {analysis.map && (
        <div className="scene-probe" aria-live="polite">
          {probe === null
            ? 'Move the pointer across the floor to read the level.'
            : `Level at the pointer: ${probe.toFixed(0)} dB SPL`}
        </div>
      )}
    </div>
  );
}
