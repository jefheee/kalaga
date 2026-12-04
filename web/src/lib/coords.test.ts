import assert from 'node:assert/strict';
import {
  LEONIDA_GRID,
  distanceMeters,
  isWithinPlayableLeonida,
  mapLibreLngLatToWorld,
  metersPerPixel,
  pixelsToWorld,
  tileToWorldBounds,
  tilesPerAxis,
  worldToMapLibreLngLat,
  worldToPixels,
  worldToTile,
} from './coords.ts';

// 1. Zoom scale calibration: z=5 must be exactly 1 pixel per meter
assert.equal(metersPerPixel(5), 1);
assert.equal(metersPerPixel(6), 0.5);
assert.equal(metersPerPixel(0), 32);
assert.equal(tilesPerAxis(0), 4);
assert.equal(tilesPerAxis(5), 128);

// 2. Origin (0, 0) maps to exact center pixel and center tile corner
const originPxZ5 = worldToPixels({ xMeters: 0, yMeters: 0 }, 5);
assert.equal(originPxZ5.px, 16384);
assert.equal(originPxZ5.py, 16384);

const roundTripOrigin = pixelsToWorld(originPxZ5, 5);
assert.equal(roundTripOrigin.xMeters, 0);
assert.equal(roundTripOrigin.yMeters, 0);

// 3. Round-trip arbitrary Leonida coordinates
const viceCityPoint = { xMeters: 1850.5, yMeters: -1420.25 };
const pxZ6 = worldToPixels(viceCityPoint, 6);
const backZ6 = pixelsToWorld(pxZ6, 6);
assert.ok(Math.abs(backZ6.xMeters - viceCityPoint.xMeters) < 1e-9);
assert.ok(Math.abs(backZ6.yMeters - viceCityPoint.yMeters) < 1e-9);

// 4. Tile bounds containment check
const tile = worldToTile(viceCityPoint, 5);
const bounds = tileToWorldBounds(tile);
assert.ok(viceCityPoint.xMeters >= bounds.minX && viceCityPoint.xMeters <= bounds.maxX);
assert.ok(viceCityPoint.yMeters >= bounds.minY && viceCityPoint.yMeters <= bounds.maxY);

// 5. Playable Leonida bounds check
assert.equal(isWithinPlayableLeonida({ xMeters: 0, yMeters: 0 }), true);
assert.equal(
  isWithinPlayableLeonida({
    xMeters: LEONIDA_GRID.PLAYABLE_BOUNDS.minX - 1,
    yMeters: 0,
  }),
  false,
);

// 6. MapLibre LngLat round-trip check
const [lng, lat] = worldToMapLibreLngLat(viceCityPoint);
const backFromLngLat = mapLibreLngLatToWorld(lng, lat);
assert.ok(distanceMeters(viceCityPoint, backFromLngLat) < 1e-6);

console.log('coords.test.ts: ALL ASSERTIONS PASSED');
