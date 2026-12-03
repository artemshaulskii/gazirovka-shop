import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // three.js + gsap сами по себе ~700 КБ; это ожидаемо для 3D-лендинга
    chunkSizeWarningLimit: 900,
  },
});
