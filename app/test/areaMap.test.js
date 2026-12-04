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
  const small = [{ x: 40, y: 40 }, { x: 60, y: 40 }, { x: 50, y: 60 }];
  const dots = [...big, ...small];
  const shapes = areaShapes(dots, [{ indexes: big.map((_, i) => i) }, { indexes: [10, 11, 12] }]);
  assert.equal(areaAt(shapes, 50, 46), 1);
  assert.equal(areaAt(shapes, 20, 80), 0);
  assert.equal(areaAt(shapes, 300, 300), -1);
});

test('dots are placed in the box and found by tap and by arrow key', () => {
  const dots = placeDots(Float32Array.from([0, 0, 1, 0, 0.5, 0.5]), 120, 100, 10);
  assert.deepEqual(dots[0], { x: 20, y: 10 });
  assert.equal(dotAt(dots, 22, 12), 0);
  assert.equal(dotAt(dots, 60, 100), -1);
  assert.equal(dotTowards(dots, 0, 'right'), 2, 'the nearest dot within 60 degrees of right');
  assert.equal(dotTowards(dots, 0, 'up'), -1);
});
