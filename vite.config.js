import { defineConfig } from 'vite';

export default defineConfig({
  // сайт на GitHub Pages живёт в подпапке /gazirovka-shop/
  base: process.env.GITHUB_PAGES ? '/gazirovka-shop/' : '/',
  build: {
    // three.js + gsap сами по себе ~700 КБ; это ожидаемо для 3D-лендинга
    chunkSizeWarningLimit: 900,
  },
});
