import { defineConfig } from 'vite';

// Content-Security-Policy. GitHub Pages не даёт ставить HTTP-заголовки, поэтому через <meta>.
// Всё грузится только с собственного origin: шрифты, скрипты и стили — локальные.
// `data:` / `blob:` для картинок нужны для canvas-текстур этикетки и SVG-шума в CSS.
// frame-ancestors, report-uri и sandbox в <meta> не поддерживаются браузерами.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

// в dev-режиме Vite (HMR, inline-стили) CSP не совместима, поэтому только для build
const cspPlugin = () => ({
  name: 'inject-csp',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      html.replace(
        /<meta charset="UTF-8" \/>/,
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      ),
  },
});

export default defineConfig({
  // сайт на GitHub Pages живёт в подпапке /gazirovka-shop/
  base: process.env.GITHUB_PAGES ? '/gazirovka-shop/' : '/',
  plugins: [cspPlugin()],
  build: {
    // three.js + gsap сами по себе ~700 КБ; это ожидаемо для 3D-лендинга
    chunkSizeWarningLimit: 900,
    // шрифты не встраиваем в CSS как data: — иначе пришлось бы ослаблять font-src в CSP
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
  },
});
