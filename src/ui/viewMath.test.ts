import { describe, expect, it } from 'vitest';
import { clampViewTarget, defaultView, toThree } from './viewMath';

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
