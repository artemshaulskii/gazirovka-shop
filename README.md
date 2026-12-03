# VOLNA — 3D-лендинг газировки

Одностраничный лендинг с 3D-банкой, которая летает по сцене при прокрутке.
Банка процедурная (Three.js): металл с отражениями, этикетка на canvas, капли конденсата с преломлением.

Сайт: https://artemshaulskii.github.io/gazirovka-shop/ (обновляется автоматически при пуше в `main`)

## Запуск

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # сборка в dist/
```

## Где что менять

| Что | Файл |
|-----|------|
| Название бренда, вкусы, цвета, цены наборов | `src/flavors.js` |
| Траектория банки по секциям (ключевые кадры) | `src/scrollTimeline.js` |
| Форма банки, крышка, открытие | `src/can.js` |
| Капли и роса | `src/droplets.js` |
| Рисунок этикетки | `src/labelTexture.js` |
| Фрукты вокруг банки в разделе «Вкусы» | `src/ingredients.js` |
| Тексты секций | `index.html` |

Стек: Vite, Three.js, GSAP ScrollTrigger, Lenis.
