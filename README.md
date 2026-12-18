# VOLNA — 3D-лендинг газировки

Одностраничный лендинг с 3D-банкой, которая летает по сцене при прокрутке.
Банка процедурная (Three.js): металл с отражениями, этикетка на canvas, капли конденсата с преломлением.

Сайт: https://artemshaulskii.github.io/gazirovka-shop/ (обновляется автоматически при пуше в `main`)

## Запуск

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # сборка в dist/
npm run lint     # ESLint
npm run format   # Prettier (format:check — только проверка)
npm test         # Playwright smoke-тесты (первый раз: npx playwright install chromium)
```

## Локальное превью PR

```bash
npm run preview:pr -- --list     # открытые PR
npm run preview:pr -- 5          # собрать и запустить PR #5 → http://127.0.0.1:4205
npm run preview:pr -- 5 --open   # то же и открыть в браузере
npm run preview:pr -- --clean    # удалить все превью
```

Код PR забирается в отдельный git worktree `.preview/pr-N` — ваша рабочая ветка не затрагивается.
Нужен авторизованный `gh`. Для PR из форков скрипт спросит подтверждение: сборка запускает чужой код.

## CI/CD

| Что | Где |
|-----|-----|
| Проверки на PR и в ветках: lint + prettier, сборка + лимит размера бандла, Playwright smoke, `npm audit` | `.github/workflows/ci.yml` |
| Деплой на GitHub Pages при пуше в `main` | `.github/workflows/deploy.yml` |
| Еженедельные обновления зависимостей и экшенов | `.github/dependabot.yml` |

`main` защищена: слить PR можно только когда зелёные проверки `Lint & format`, `Build` и `E2E smoke (Playwright)`.
Откат: `git revert <коммит>` и пуш — деплой пересоберётся сам.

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
