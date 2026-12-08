import { Capacitor } from '@capacitor/core';
import type { Game } from './game';

/**
 * Android/iOS (Capacitor) glue. The plugins are imported lazily so the plain
 * web build carries none of them and a missing plugin can never stop booting.
 */
export async function initNative(game: Game): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const [{ App }, { StatusBar }] = await Promise.all([
      import('@capacitor/app'),
      import('@capacitor/status-bar'),
    ]);

    // MainActivity already hides the bars; calling the plugin as well keeps
    // this correct if the shell is ever rebuilt without that Java code.
    await StatusBar.hide().catch(() => undefined);

    App.addListener('backButton', () => {
      if (!game.handleBack()) void App.exitApp();
    });

    App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) game.pauseIfPlaying();
    });
  } catch (err) {
    // Native extras are a bonus: never let them block the game.
    console.warn('Native shell unavailable:', err);
  }
}
