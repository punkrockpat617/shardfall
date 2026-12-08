import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';

/**
 * The service worker makes an installed copy playable offline. Updates are
 * applied immediately, but a page reload would destroy a live run, so the
 * reload waits until the player is back on the title screen.
 */
let runActive = false;
let reloadPending = false;

export function setRunActive(active: boolean): void {
  runActive = active;
  if (!active && reloadPending) {
    reloadPending = false;
    window.location.reload();
  }
}

export function initOffline(): void {
  if (!import.meta.env.PROD) return;
  if (!('serviceWorker' in navigator)) return;
  // The Android/iOS shell ships its assets inside the app; a service worker
  // there could only serve the previous version after an app update.
  if (Capacitor.isNativePlatform()) return;

  registerSW({
    immediate: true,
    onNeedReload() {
      if (runActive) reloadPending = true;
      else window.location.reload();
    },
    onRegisterError(err) {
      // Offline support is a bonus; never let it block the game.
      console.warn('Offline cache unavailable:', err);
    },
  });
}
