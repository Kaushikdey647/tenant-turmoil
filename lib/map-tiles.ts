/**
 * Map tile provider. Defaults to OpenStreetMap's own servers, which are best
 * effort; set both variables to move to a hosted provider.
 */
export const MAP_TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL ||
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

/** Credit shown on the map. Leaflet renders it as HTML. */
export const MAP_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
