// Compile-time flags keep channel behavior independent of runtime preferences.
declare const __TMATE_HARMONY__: boolean;
export const harmony =
  typeof __TMATE_HARMONY__ !== 'undefined' && __TMATE_HARMONY__;
declare const __TMATE_VIVO__: boolean;
export const vivo = typeof __TMATE_VIVO__ !== 'undefined' && __TMATE_VIVO__;

export const mapsDisabled = vivo || harmony;

export function clearLegacyMapSettings(storage: Pick<Storage, 'removeItem'>) {
  for (const key of [
    'tmate-map-provider',
    'tmate-osm-style',
    'tmate-amap-key',
    'tmate-amap-regeo-v1',
  ]) {
    storage.removeItem(key);
  }
}
