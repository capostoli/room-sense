import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';

/**
 * Functions for browser checks. Only a development build has them.
 * A check can set the camera and can measure the device models in the 3D view.
 */

/** The 3D object of each device model has this prefix and the role of the component in its name. */
export const MODEL_NAME_PREFIX = 'device-model:';

type Triple = [number, number, number];

interface ModelBox {
  role: string;
  /** The smallest and the largest coordinates of the model in its local frame, in metres. */
  min: Triple;
  max: Triple;
}

interface RoomSenseDevTools {
  setView: (position: Triple, lookAt: Triple) => void;
  modelBoxes: () => ModelBox[];
}

interface ViewControls {
  object: THREE.Camera;
  target: THREE.Vector3;
  update: () => void;
}

export function DevTools() {
  const scene = useThree((s) => s.scene);
  const controls = useThree((s) => s.controls) as unknown as ViewControls | null;

  useEffect(() => {
    const host = window as unknown as { roomSense?: RoomSenseDevTools };
    host.roomSense = {
      setView(position, lookAt) {
        if (!controls) return;
        controls.object.position.set(...position);
        controls.target.set(...lookAt);
        controls.update();
      },
      modelBoxes() {
        const result: ModelBox[] = [];
        scene.updateMatrixWorld(true);
        scene.traverse((object) => {
          if (!object.name.startsWith(MODEL_NAME_PREFIX)) return;
          const toLocal = new THREE.Matrix4().copy(object.matrixWorld).invert();
          const box = new THREE.Box3();
          const point = new THREE.Vector3();
          const matrix = new THREE.Matrix4();
          object.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh) return;
            const positions = mesh.geometry.attributes.position;
            matrix.multiplyMatrices(toLocal, mesh.matrixWorld);
            for (let i = 0; i < positions.count; i++) {
              box.expandByPoint(point.fromBufferAttribute(positions, i).applyMatrix4(matrix));
            }
          });
          result.push({
            role: object.name.slice(MODEL_NAME_PREFIX.length),
            min: box.min.toArray(),
            max: box.max.toArray(),
          });
        });
        return result;
      },
    };
    return () => {
      delete host.roomSense;
    };
  }, [scene, controls]);

  return null;
}
