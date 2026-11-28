import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  // GitHub Pages serves this repo at https://<user>.github.io/abhyas/,
  // so every asset URL must be prefixed with /abhyas/.
  base: '/abhyas/',
  plugins: [preact()],
});
