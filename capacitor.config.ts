import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Native shell for the exact same web build in `dist/`.
 * The web version stays the source of truth; Android/iOS only package it.
 */
const config: CapacitorConfig = {
  appId: 'io.github.punkrockpat617.shardfall',
  appName: 'Shardfall',
  webDir: 'dist',
  backgroundColor: '#05070f',
  android: {
    backgroundColor: '#05070f',
  },
};

export default config;
