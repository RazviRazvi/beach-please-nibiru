/**
 * GPS → festival map. public/map/gps.json is produced by map/gps_calibrate.py: our map outline fitted
 * onto the real "Nibiru" venue outline from OpenStreetMap (median error ≈ 7 m).
 * lat/lon → local metres (equirectangular) → map metres (similarity) → pixel on the 8192 px app map (affine).
 */
export interface GpsCalibration {
  lat0: number
  lon0: number
  kx: number
  ky: number
  gpsToMap: { a: [[number, number], [number, number]]; b: [number, number] }
  mapToPx: [[number, number, number], [number, number, number]]
  fit: { medianErrM: number }
}

export function gpsToMapM(c: GpsCalibration, lat: number, lon: number): [number, number] {
  const x = (lon - c.lon0) * c.kx, y = (lat - c.lat0) * c.ky
  const { a, b } = c.gpsToMap
  return [a[0][0] * x + a[0][1] * y + b[0], a[1][0] * x + a[1][1] * y + b[1]]
}
export function mapMToPx(c: GpsCalibration, m: [number, number]): [number, number] {
  const M = c.mapToPx
  return [M[0][0] * m[0] + M[0][1] * m[1] + M[0][2], M[1][0] * m[0] + M[1][1] * m[1] + M[1][2]]
}
export function gpsToPx(c: GpsCalibration, lat: number, lon: number) {
  return mapMToPx(c, gpsToMapM(c, lat, lon))
}
/** Compass heading (degrees clockwise from north) → angle on the map image (the map is rotated). */
export function headingOnMap(c: GpsCalibration, deg: number) {
  const { a } = c.gpsToMap
  const rot = Math.atan2(a[1][0], a[0][0]) // rotation from real north to map metres
  return deg - (rot * 180) / Math.PI
}
