import { harmonyCall, harmonyNotify } from './harmony-bridge.ts';
import { harmony, mapsDisabled } from './distribution.ts';
import { Capacitor, registerPlugin } from '@capacitor/core';

const privacy = registerPlugin<{
  showPolicy(options: { language: string }): Promise<void>;
  requestVehicleAccess(options: {
    language?: string;
  }): Promise<{ allowed: boolean }>;
}>('XiaomiPrivacy');

export const hasNativePrivacy = () =>
  mapsDisabled || Capacitor.isPluginAvailable('XiaomiPrivacy');

export async function allowVehicleAccess(language?: string) {
  if (!hasNativePrivacy()) return true;
  try {
    if (harmony) return await harmonyCall<boolean>('vehicle', { language });
    return (await privacy.requestVehicleAccess({ language })).allowed === true;
  } catch {
    return false;
  }
}

export async function showNativePolicy(language: string) {
  try {
    if (harmony) return harmonyNotify('policy', { language });
    await privacy.showPolicy({ language });
  } catch {
    // The native dialog reports load failures in the selected language.
  }
}
