import { expect, test } from '@playwright/test';

interface CspViolationEntry {
  violatedDirective: string;
  effectiveDirective: string;
  blockedURI: string;
}

declare global {
  interface Window {
    __CODEX_CSP_VIOLATIONS__?: CspViolationEntry[];
  }
}

test.describe('Codex Custodis — Layout Mobile, Interações, Tema e CSP', () => {
  test.describe.configure({ mode: 'serial' });

  test('viewport mobile 360px renderiza sem overflow horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');
    await expect(page.locator('section.prologus')).toBeVisible();

    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));

    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  test('Command Palette executa comando whoami via Ctrl+K e fecha com Escape', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('section.prologus')).toBeVisible();

    const dialog = page.locator('[role="dialog"]');
    const input = page.locator('.palette-input');
    const output = page.locator('.palette-output');

    await expect(dialog).toBeHidden();

    await page.keyboard.press('Control+KeyK');
    await expect(dialog).toBeVisible();
    await expect(input).toBeVisible();

    await input.fill('whoami');
    await input.press('Enter');

    await expect(output).toBeVisible();
    await expect(output).toContainText('João Hélio');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden({ timeout: 15_000 });
  });

  test('alterna tema Vigília ↔ Pergaminho com persistência após page.reload()', async ({
    page,
  }) => {
    await page.goto('/');
    const html = page.locator('html');
    const toggleButton = page.locator('button[title*="Vigília"]');

    await expect(html).toHaveAttribute('data-theme', 'dark');

    await toggleButton.click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    expect(await page.evaluate(() => localStorage.getItem('codex_theme'))).toBe('light');

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');
    expect(await page.evaluate(() => localStorage.getItem('codex_theme'))).toBe('light');

    await toggleButton.click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('codex_theme'))).toBe('dark');
  });

  test('executa navegação e interações sem erros inesperados de console nem violações de CSP', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.__CODEX_CSP_VIOLATIONS__ = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        window.__CODEX_CSP_VIOLATIONS__?.push({
          violatedDirective: event.violatedDirective,
          effectiveDirective: event.effectiveDirective,
          blockedURI: event.blockedURI,
        });
      });
    });

    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');
    await expect(page.locator('section.prologus')).toBeVisible();

    const toggleButton = page.locator('button[title*="Vigília"]');
    await toggleButton.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await toggleButton.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.keyboard.press('Control+KeyK');
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await page.locator('.palette-input').fill('whoami');
    await page.locator('.palette-input').press('Enter');
    await expect(page.locator('.palette-output')).toContainText('João Hélio');
    await page.keyboard.press('Escape');
    await expect(page.locator('[role="dialog"]')).toBeHidden({ timeout: 15_000 });

    const cspViolations = await page.evaluate(() => window.__CODEX_CSP_VIOLATIONS__ ?? []);
    const unexpectedConsoleErrors = consoleErrors.filter(
      (msg) =>
        !msg.includes('favicon.ico') &&
        !msg.includes('WebGL') &&
        !msg.includes('THREE.WebGLRenderer') &&
        !msg.includes('SwiftShader')
    );

    expect(cspViolations).toEqual([]);
    expect(unexpectedConsoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
