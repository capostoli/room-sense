import { describe, expect, it } from 'vitest';
import { clampViewTarget, defaultView, heightFromRay, toThree, type Ray, type Triple } from './viewMath';

const SIZE = { x: 4, y: 5, z: 2.4 };

describe('toThree', () => {
  it('puts the centre of the floor at the origin', () => {
    expect(toThree({ x: 2, y: 2.5, z: 0 }, SIZE)).toEqual([0, 0, 0]);
  });

  it('uses the room height as the vertical axis', () => {
    expect(toThree({ x: 0, y: 0, z: 1.2 }, SIZE)).toEqual([-2, 1.2, -2.5]);
  });
});

describe('defaultView', () => {
  it('looks at a point on the vertical centre line of the room', () => {
    const view = defaultView(SIZE);
    expect(view.target).toEqual([0, 2.4 * 0.4, 0]);
  });

  it('puts the camera outside the room, behind the back wall and above the ceiling', () => {
    const view = defaultView(SIZE);
    expect(view.position[1]).toBeGreaterThan(SIZE.z);
    expect(view.position[2]).toBeGreaterThan(SIZE.y / 2);
  });
});

describe('clampViewTarget', () => {
  it('does not change a target in the room', () => {
    expect(clampViewTarget([1, 1, -2], SIZE)).toEqual([1, 1, -2]);
  });

  it('moves a target that is outside the room to the nearest point of the room', () => {
    expect(clampViewTarget([9, 1, 0], SIZE)).toEqual([2, 1, 0]);
    expect(clampViewTarget([-9, 1, 0], SIZE)).toEqual([-2, 1, 0]);
    expect(clampViewTarget([0, 1, 7], SIZE)).toEqual([0, 1, 2.5]);
    expect(clampViewTarget([0, 1, -7], SIZE)).toEqual([0, 1, -2.5]);
  });

  it('keeps the target between the floor and the ceiling', () => {
    expect(clampViewTarget([0, -3, 0], SIZE)).toEqual([0, 0, 0]);
    expect(clampViewTarget([0, 30, 0], SIZE)).toEqual([0, 2.4, 0]);
  });
});

/** A ray from `origin` that goes through `through`. */
function rayThrough(origin: Triple, through: Triple): Ray {
  const d: Triple = [through[0] - origin[0], through[1] - origin[1], through[2] - origin[2]];
  const length = Math.hypot(...d);
  return { origin, direction: [d[0] / length, d[1] / length, d[2] / length] };
}

describe('heightFromRay', () => {
  const camera: Triple = [0, 1, 5];
  const point: Triple = [0, 0.5, 0];

  it('gives the height of the point for a ray through the point', () => {
    expect(heightFromRay(rayThrough(camera, point), point)).toBeCloseTo(0.5, 10);
  });

  it('gives the camera height for a horizontal ray', () => {
    expect(heightFromRay({ origin: camera, direction: [0, 0, -1] }, point)).toBeCloseTo(1, 10);
  });

  it('gives the height of the place on the plane that the pointer is on', () => {
    // The plane is z = 0. These places are above, below, and to the side of the point.
    expect(heightFromRay(rayThrough(camera, [0, 2, 0]), point)).toBeCloseTo(2, 10);
    expect(heightFromRay(rayThrough(camera, [0, -0.4, 0]), point)).toBeCloseTo(-0.4, 10);
    expect(heightFromRay(rayThrough(camera, [1.3, 1.7, 0]), point)).toBeCloseTo(1.7, 10);
  });

  it('uses a plane that faces the camera for a camera at an angle', () => {
    const origin: Triple = [3, 2, 3];
    const base: Triple = [1, 0, 1];
    // The direction (1, 0, -1) is in the plane, because the normal is (1, 0, 1).
    expect(heightFromRay(rayThrough(origin, [1.6, 1.25, 0.4]), base)).toBeCloseTo(1.25, 10);
    expect(heightFromRay(rayThrough(origin, [0.2, 0.3, 1.8]), base)).toBeCloseTo(0.3, 10);
  });

  it('does not use the height of the point itself', () => {
    const ray = rayThrough(camera, [0, 1.4, 0]);
    expect(heightFromRay(ray, [0, 0, 0])).toBeCloseTo(1.4, 10);
    expect(heightFromRay(ray, [0, 9, 0])).toBeCloseTo(1.4, 10);
  });

  it('gives null when the camera is directly above the point', () => {
    expect(heightFromRay({ origin: [0, 4, 0], direction: [0, -1, 0] }, point)).toBeNull();
  });

  it('gives null when the ray goes away from the plane', () => {
    expect(heightFromRay({ origin: camera, direction: [0, 0, 1] }, point)).toBeNull();
  });

  it('gives null when the ray is parallel to the plane', () => {
    expect(heightFromRay({ origin: camera, direction: [1, 0, 0] }, point)).toBeNull();
    expect(heightFromRay({ origin: camera, direction: [0, 1, 0] }, point)).toBeNull();
  });
});
