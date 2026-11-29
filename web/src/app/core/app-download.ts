/**
 * Where people get the native apps. Android: a stable APK link next to `latest.json` on the server
 * (publish-update.ps1 keeps `MythLab.apk` pointing at the newest build). iPhone/iPad: there is no store build yet,
 * so the way in is Safari > Share > "Thêm vào Màn hình chính" (the PWA).
 */
export const APK_NAME = 'MythLab.apk';

/** Absolute APK link for a server base (`https://myth.xlabrnd.com`); relative when the base is not an http(s) URL (same origin). */
export function apkUrl(base: string | null | undefined): string {
  const b = (base ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(b) ? `${b}/android/${APK_NAME}` : `android/${APK_NAME}`;
}
