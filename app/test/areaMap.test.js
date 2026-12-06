// Epic G4: the outlines for computer-made groups (view C, drawn for H8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hull, areaShapes, inside, areaAt, placeDots, dotAt, dotTowards } from '../src/map/mapCanvas.js';

const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 5, y: 5 }];

test('the hull leaves out inner points', () => {
  assert.equal(hull(square).length, 4);
});

test('an outline goes round the inner dots and leaves one stray out', () => {
  const dots = [...square, { x: 100, y: 100 }];
  const [shape] = areaShapes(dots, [{ indexes: [0, 1, 2, 3, 4, 5] }]);
  assert.equal(shape.count, 6);
  assert.ok(inside(shape, 5, 5), 'the middle is inside');
  assert.ok(!inside(shape, 100, 100), 'the stray dot is outside the outline');
});

test('where outlines overlap, the smaller one is chosen', () => {
  const big = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 50, y: 50 }, { x: 10, y: 10 }, { x: 90, y: 90 }, { x: 10, y: 90 }, { x: 90, y: 10 }, { x: 50, y: 10 }];
  const small = [{ x: 40, y: 40 }, { x: 60, y: 40 }, { x: 60, y: 60 }, { x: 40, y: 60 }, { x: 50, y: 50 }];
  const dots = [...big, ...small];
  const shapes = areaShapes(dots, [{ indexes: big.map((_, i) => i) }, { indexes: [10, 11, 12, 13, 14] }]);
  assert.equal(areaAt(shapes, 50, 46), 1);
  assert.equal(areaAt(shapes, 20, 80), 0);
  assert.equal(areaAt(shapes, 300, 300), -1);
});

test('a few dots, or dots in a line, get a ring each instead of a long thin outline (round 5, S11)', () => {
  const line = [{ x: 0, y: 0 }, { x: 50, y: 51 }, { x: 100, y: 100 }, { x: 150, y: 149 }, { x: 200, y: 200 }, { x: 250, y: 251 }];
  const [shape] = areaShapes(line, [{ indexes: line.map((_, i) => i) }]);
  assert.ok(shape.rings, 'a line of dots is not a region');
  assert.equal(areaAt([shape], 125, 125), -1, 'the empty middle of the band is not the cluster');
  assert.equal(areaAt([shape], 101, 101), 0);
});

test('dots are placed in the box and found by tap and by arrow key', () => {
  const dots = placeDots(Float32Array.from([0, 0, 1, 0, 0.5, 0.5]), 120, 100, 10);
  assert.deepEqual(dots[0], { x: 20, y: 10 });
  assert.equal(dotAt(dots, 22, 12), 0);
  assert.equal(dotAt(dots, 60, 100), -1);
  assert.equal(dotTowards(dots, 0, 'right'), 2, 'the nearest dot within 60 degrees of right');
  assert.equal(dotTowards(dots, 0, 'up'), -1);
});

test('one outline at a time: a press picks a count, else the cluster of the dot under it (S11, round 4)', async () => {
  const { pickArea } = await import('../src/map/mapCanvas.js');
  const dots = [{ x: 10, y: 10 }, { x: 100, y: 100 }];
  const shapes = [{ label: { x: 40, y: 40, w: 20, h: 18 } }, { label: { x: 200, y: 200, w: 20, h: 18 } }];
  const groupOf = (i) => [0, 1][i];
  assert.equal(pickArea(shapes, dots, groupOf, 45, 45), 0, 'the count');
  assert.equal(pickArea(shapes, dots, groupOf, 101, 101), 1, 'a dot');
  assert.equal(pickArea(shapes, dots, groupOf, 300, 10), -1);
});
