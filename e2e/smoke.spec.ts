import { expect, test } from '@playwright/test';

test.describe('Codex Custodis — Smoke Tests', () => {
  test('carrega a página inicial sem exceções não tratadas', async ({ page }) => {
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
    await expect(page).toHaveTitle(/João Hélio — Codex Custodis/);
    await expect(page.locator('#root')).toBeVisible();
    await expect(page.locator('section.prologus')).toBeVisible();

    const unexpectedConsoleErrors = consoleErrors.filter(
      (msg) =>
        !msg.includes('favicon.ico') &&
        !msg.includes('WebGL') &&
        !msg.includes('THREE.WebGLRenderer')
    );
    expect(unexpectedConsoleErrors).toHaveLength(0);
    expect(pageErrors).toHaveLength(0);
  });

  test('abre e fecha a Command Palette via atalho Ctrl+K e Escape', async ({ page }) => {
    await page.goto('/');
    const backdrop = page.locator('.palette-backdrop');
    const dialog = page.locator('[role="dialog"]');

    await expect(backdrop).toBeHidden();
    await expect(dialog).toBeHidden();

    await page.keyboard.press('Control+KeyK');
    await expect(backdrop).toBeVisible();
    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(backdrop).toBeHidden();
    await expect(dialog).toBeHidden();
  });

  test('alterna entre os temas Vigília (dark) e Pergaminho (light) com persistência', async ({
    page,
  }) => {
    await page.goto('/');
    const html = page.locator('html');
    const toggleButton = page.locator('button[title*="Vigília"]');

    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(toggleButton).toHaveAttribute('aria-pressed', 'false');

    await toggleButton.click();

    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(toggleButton).toHaveAttribute('aria-pressed', 'true');
    const storedTheme = await page.evaluate(() => localStorage.getItem('codex_theme'));
    expect(storedTheme).toBe('light');
  });

  test('renderiza fallback gracioso quando WebGL está indisponível', async ({ browser }) => {
    const context = await browser.newContext();
    await context.addInitScript(() => {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext');
      const original = descriptor?.value as
        ((contextId: string, options?: unknown) => RenderingContext | null) | undefined;
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        writable: true,
        value(
          this: HTMLCanvasElement,
          contextId: string,
          options?: unknown
        ): RenderingContext | null {
          if (contextId.toLowerCase().includes('webgl')) {
            return null;
          }
          return original ? original.call(this, contextId, options) : null;
        },
      });
    });

    const page = await context.newPage();
    await page.goto('/');

    await expect(page.locator('.webgl-fallback')).toBeAttached();
    await expect(page.locator('section.prologus')).toBeVisible();
    await context.close();
  });
});
