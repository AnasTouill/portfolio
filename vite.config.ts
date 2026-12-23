import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' makes the build work from any folder or sub-path (GitHub Pages, Netlify, Vercel, a plain server).
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5180, strictPort: true },
  preview: { port: 4180, strictPort: true },
  build: {
    chunkSizeWarningLimit: 600, // three.js, loaded only with the 3D city
  },
});
