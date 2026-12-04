/**
 * Leonida Planar Cartesian Coordinate Projection
 *
 * World Grid: 32,768 x 32,768 meters, centered at (0, 0).
 * - X increases East: [-16384, +16384] (playable ~ [-10400, 3200])
 * - Y increases North: [-16384, +16384] (playable ~ [-8200, 10400])
 * - Tile pyramid: 256x256 tiles across zoom levels 0..6
 *   - z=0 -> 4 x 4 tiles (1024 px total, 32 m/px)
 *   - z=5 -> 128 x 128 tiles (32768 px total, 1 m/px)
 *   - z=6 -> 256 x 256 tiles (65536 px total, 0.5 m/px)
 */

export const LEONIDA_GRID = {
  SIZE_METERS: 32_768,
  HALF_SIZE_METERS: 16_384,
  TILE_SIZE_PX: 256,
  BASE_TILES_AT_Z0: 4,
  MIN_ZOOM: 0,
  MAX_ZOOM: 6,
  PLAYABLE_BOUNDS: {
    minX: -10_400,
    maxX: 3_200,
    minY: -8_200,
    maxY: 10_400,
  },
} as const;

export interface WorldPoint {
  xMeters: number;
  yMeters: number;
}

export interface PixelPoint {
  px: number;
  py: number;
}

export interface TileCoord {
  z: number;
  x: number;
  y: number;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function assertValidZoom(z: number): void {
  if (!Number.isFinite(z) || z < LEONIDA_GRID.MIN_ZOOM || z > LEONIDA_GRID.MAX_ZOOM) {
    throw new RangeError(
      `Zoom level must be within [${LEONIDA_GRID.MIN_ZOOM}, ${LEONIDA_GRID.MAX_ZOOM}], received ${z}`,
    );
  }
}

export function assertValidWorldPoint(pt: WorldPoint): void {
  const half = LEONIDA_GRID.HALF_SIZE_METERS;
  if (
    !Number.isFinite(pt.xMeters) ||
    !Number.isFinite(pt.yMeters) ||
    pt.xMeters < -half ||
    pt.xMeters > half ||
    pt.yMeters < -half ||
    pt.yMeters > half
  ) {
    throw new RangeError(
      `World coordinates must lie in [-${half}, ${half}], received (${pt.xMeters}, ${pt.yMeters})`,
    );
  }
}

/**
 * Meters per pixel at zoom level z.
 * Exact formula: 32768 / (4 * 2^z * 256).
 * At z=5 -> 32768 / (4 * 32 * 256) = 1.0 m/px.
 */
export function metersPerPixel(z: number): number {
  assertValidZoom(z);
  return (
    LEONIDA_GRID.SIZE_METERS /
    (LEONIDA_GRID.BASE_TILES_AT_Z0 * Math.pow(2, z) * LEONIDA_GRID.TILE_SIZE_PX)
  );
}

export function tilesPerAxis(z: number): number {
  assertValidZoom(z);
  return LEONIDA_GRID.BASE_TILES_AT_Z0 * Math.pow(2, z);
}

/**
 * Converts Leonida world meters (origin 0,0, +Y North) to top-left tile-space pixels (+py South).
 */
export function worldToPixels(pt: WorldPoint, z: number): PixelPoint {
  assertValidWorldPoint(pt);
  const mpp = metersPerPixel(z);
  return {
    px: (pt.xMeters + LEONIDA_GRID.HALF_SIZE_METERS) / mpp,
    py: (LEONIDA_GRID.HALF_SIZE_METERS - pt.yMeters) / mpp,
  };
}

/**
 * Converts top-left tile-space pixels at zoom z back to Leonida world meters.
 */
export function pixelsToWorld(pixel: PixelPoint, z: number): WorldPoint {
  const mpp = metersPerPixel(z);
  return {
    xMeters: pixel.px * mpp - LEONIDA_GRID.HALF_SIZE_METERS,
    yMeters: LEONIDA_GRID.HALF_SIZE_METERS - pixel.py * mpp,
  };
}

/**
 * Converts Leonida world meters to XYZ tile indices at integer zoom z.
 */
export function worldToTile(pt: WorldPoint, z: number): TileCoord {
  if (!Number.isInteger(z)) {
    throw new RangeError(`Tile zoom must be an integer, received ${z}`);
  }
  const { px, py } = worldToPixels(pt, z);
  const maxTileIdx = tilesPerAxis(z) - 1;
  const tx = Math.min(
    maxTileIdx,
    Math.max(0, Math.floor(px / LEONIDA_GRID.TILE_SIZE_PX)),
  );
  const ty = Math.min(
    maxTileIdx,
    Math.max(0, Math.floor(py / LEONIDA_GRID.TILE_SIZE_PX)),
  );
  return { z, x: tx, y: ty };
}

/**
 * Computes the Leonida world bounding box (in meters) covered by tile (z, x, y).
 */
export function tileToWorldBounds(tile: TileCoord): WorldBounds {
  if (!Number.isInteger(tile.z)) {
    throw new RangeError(`Tile zoom must be an integer, received ${tile.z}`);
  }
  const axisCount = tilesPerAxis(tile.z);
  if (
    !Number.isInteger(tile.x) ||
    !Number.isInteger(tile.y) ||
    tile.x < 0 ||
    tile.y < 0 ||
    tile.x >= axisCount ||
    tile.y >= axisCount
  ) {
    throw new RangeError(
      `Tile (${tile.z}, ${tile.x}, ${tile.y}) out of range [0, ${axisCount - 1}]`,
    );
  }
  const tileSizeMeters = LEONIDA_GRID.SIZE_METERS / axisCount;
  const minX = -LEONIDA_GRID.HALF_SIZE_METERS + tile.x * tileSizeMeters;
  const maxX = minX + tileSizeMeters;
  const maxY = LEONIDA_GRID.HALF_SIZE_METERS - tile.y * tileSizeMeters;
  const minY = maxY - tileSizeMeters;
  return { minX, maxX, minY, maxY };
}

export function isWithinPlayableLeonida(pt: WorldPoint): boolean {
  const b = LEONIDA_GRID.PLAYABLE_BOUNDS;
  return (
    pt.xMeters >= b.minX &&
    pt.xMeters <= b.maxX &&
    pt.yMeters >= b.minY &&
    pt.yMeters <= b.maxY
  );
}

/**
 * Pseudo-Mercator normalization onto [-180, 180] x [-85.05112878, 85.05112878]
 * for planar MapLibre GL JS rendering without spherical distortion across Leonida's bounds.
 */
const MAPLIBRE_MAX_LAT = 85.05112878;

export function worldToMapLibreLngLat(pt: WorldPoint): [number, number] {
  assertValidWorldPoint(pt);
  const lng = (pt.xMeters / LEONIDA_GRID.HALF_SIZE_METERS) * 180;
  const normY = pt.yMeters / LEONIDA_GRID.HALF_SIZE_METERS;
  const mercY = normY * Math.PI;
  const lat =
    (Math.atan(Math.sinh(mercY)) * 180) / Math.PI;
  const clampedLat = Math.max(-MAPLIBRE_MAX_LAT, Math.min(MAPLIBRE_MAX_LAT, lat));
  return [lng, clampedLat];
}

export function mapLibreLngLatToWorld(lng: number, lat: number): WorldPoint {
  const xMeters = (lng / 180) * LEONIDA_GRID.HALF_SIZE_METERS;
  const latRad = (lat * Math.PI) / 180;
  const mercY = Math.asinh(Math.tan(latRad));
  const yMeters = (mercY / Math.PI) * LEONIDA_GRID.HALF_SIZE_METERS;
  return { xMeters, yMeters };
}

export function distanceMeters(a: WorldPoint, b: WorldPoint): number {
  return Math.hypot(a.xMeters - b.xMeters, a.yMeters - b.yMeters);
}
