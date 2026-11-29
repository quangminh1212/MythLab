import { describe, expect, it } from 'vitest';
import { apkUrl } from './app-download';

describe('apkUrl', () => {
  it('points at the stable APK on the server', () => {
    expect(apkUrl('https://myth.xlabrnd.com')).toBe('https://myth.xlabrnd.com/android/MythLab.apk');
    expect(apkUrl('https://myth.xlabrnd.com///')).toBe('https://myth.xlabrnd.com/android/MythLab.apk');
  });
  it('is same-origin when there is no server base', () => {
    expect(apkUrl('')).toBe('android/MythLab.apk');
    expect(apkUrl(null)).toBe('android/MythLab.apk');
  });
});
