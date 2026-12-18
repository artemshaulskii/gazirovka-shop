# Security Policy

## Сообщить об уязвимости

Пожалуйста, **не** создавайте публичный issue. Используйте приватное сообщение:
https://github.com/artemshaulskii/gazirovka-shop/security/advisories/new

## Модель безопасности

Сайт — статический лендинг: нет бэкенда, форм, авторизации и пользовательских данных.
Корзина — только счётчик в памяти страницы, ничего не отправляется и не сохраняется.

Что защищено:

- **CSP** (`<meta http-equiv="Content-Security-Policy">`, добавляется при `vite build`): только собственный
  origin, без `unsafe-inline` и `unsafe-eval`, `object-src 'none'`, `base-uri 'self'`.
- **Нет сторонних запросов:** шрифты (Inter, Unbounded) отдаются самим сайтом через `@fontsource-variable/*`,
  `Referrer-Policy: no-referrer` через `<meta name="referrer">`.
- **Нет небезопасного DOM:** значения вставляются через `textContent`/`createElement`, строки из конфига
  экранируются перед `innerHTML`. Цвета задаются через CSSOM, а не `style=""`.
- **Цепочка поставок:** GitHub Actions закреплены по SHA, `npm ci --ignore-scripts`, Dependabot,
  `npm audit`, Dependency Review на PR, CodeQL, secret scanning с push protection.

Ограничения GitHub Pages: нельзя задавать HTTP-заголовки, поэтому `frame-ancestors`, `X-Content-Type-Options`,
`Permissions-Policy` недоступны. Чтобы получить их, нужен прокси/CDN (например, Cloudflare) или другой хостинг.
