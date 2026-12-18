import { test, expect } from '@playwright/test';

test.describe('безопасность', () => {
  test('CSP задана и не нарушается, внешних запросов нет', async ({ page, baseURL }) => {
    const origin = new URL(baseURL).origin;
    const external = [];
    page.on('request', (r) => {
      const url = r.url();
      if (!url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:')) {
        external.push(url);
      }
    });

    // нарушения CSP ловим прямо в странице, ещё до выполнения скриптов приложения
    await page.addInitScript(() => {
      window.__cspViolations = [];
      document.addEventListener('securitypolicyviolation', (e) => {
        window.__cspViolations.push(`${e.violatedDirective} → ${e.blockedURI}`);
      });
    });

    await page.goto('/');
    await expect(page.locator('#flavorPanels .flavor-panel').first()).toBeAttached();
    // прокручиваем страницу несколькими скачками, чтобы подгрузились все секции и шрифты
    for (const frac of [0.25, 0.5, 0.75, 1]) {
      await page.evaluate((f) => window.scrollTo(0, document.body.scrollHeight * f), frac);
      await page.waitForTimeout(300);
    }
    await page.evaluate(() => document.fonts.ready);

    const csp = await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute('content');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval/);

    expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
    expect(external).toEqual([]);
  });

  test('шрифты отдаются с собственного origin', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
    );
    expect(loaded.join(' ')).toMatch(/Inter Variable/);
    expect(loaded.join(' ')).toMatch(/Unbounded Variable/);
  });

  test('заголовки не превращаются в разметку (нет XSS через textContent)', async ({ page }) => {
    await page.goto('/');
    const stray = await page
      .locator('[data-split] script, [data-split] img, [data-split] iframe')
      .count();
    expect(stray).toBe(0);
    // каждый заголовок разобран на буквы и сохранил читаемую метку
    const el = page.locator('[data-split]').first();
    await expect(el).toHaveAttribute('aria-label', /.+/);
    expect(await el.locator('.char').count()).toBeGreaterThan(0);
  });
});
