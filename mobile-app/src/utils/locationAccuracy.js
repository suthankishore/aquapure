import { Capacitor, registerPlugin } from '@capacitor/core';

const NativeLocationAccuracy = registerPlugin('LocationAccuracy');

/**
 * Capacitor-native LocationAccuracy wrapper matching the LocationAccuracy API
 * (canRequest / request / REQUEST_PRIORITY_HIGH_ACCURACY) for Android GPS enablement.
 */
export const LocationAccuracy = {
  REQUEST_PRIORITY_NO_POWER: 0,
  REQUEST_PRIORITY_LOW_POWER: 1,
  REQUEST_PRIORITY_BALANCED_POWER_ACCURACY: 2,
  REQUEST_PRIORITY_HIGH_ACCURACY: 4,

  async canRequest() {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }
    const res = await NativeLocationAccuracy.canRequest();
    return Boolean(res?.canRequest);
  },

  async request(priority = 4) {
    if (!Capacitor.isNativePlatform()) {
      return { success: false };
    }
    return NativeLocationAccuracy.request({ priority });
  },
};
