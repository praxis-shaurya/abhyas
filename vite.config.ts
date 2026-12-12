import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // GitHub Pages serves this repo at https://<user>.github.io/abhyas/,
  // so every asset URL must be prefixed with /abhyas/.
  base: '/abhyas/',
  plugins: [
    preact(),
    // Makes the app installable and work offline: a service worker caches
    // every built file, so after the first visit nothing needs the network.
    VitePWA({
      // Ask before switching to a new version instead of reloading on our
      // own, which could throw away a half-filled mistake form.
      registerType: 'prompt',
      // We register from UpdatePrompt.tsx so we can show that prompt.
      injectRegister: false,
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Abhyas',
        short_name: 'Abhyas',
        description: 'Local-first study companion for JEE aspirants.',
        lang: 'en',
        display: 'standalone',
        background_color: '#0a0a0a',
        theme_color: '#0a0a0a',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
      },
    }),
  ],
});
