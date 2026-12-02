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
    await expect(page).toHaveTitle(/João Hélio/);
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

  test('renderiza a Tabula Romana 3D real no Canvas WebGL (?force3d=1) com malha completa', async ({
    page,
  }) => {
    await page.goto('/?force3d=1');

    const hasWebGL = await page.evaluate(() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') ?? c.getContext('webgl');
      if (!gl) return false;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    });
    test.skip(!hasWebGL, 'Ambiente headless sem suporte a WebGL/SwiftShader');

    await expect(page.locator('.sanctuary-stage canvas')).toBeVisible({ timeout: 15_000 });

    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const fn = (
              window as Window & {
                __CODEX_WEBGL_STATS__?: () => {
                  drawCalls: number;
                  triangles: number;
                  texturesReady: boolean;
                };
              }
            ).__CODEX_WEBGL_STATS__;
            const s = fn?.();
            return Boolean(s && s.triangles > 40_000 && s.drawCalls > 25 && s.texturesReady);
          }),
        { timeout: 15_000 }
      )
      .toBe(true);

    const stats = await page.evaluate(() => {
      const fn = (
        window as Window & {
          __CODEX_WEBGL_STATS__?: () => {
            drawCalls: number;
            triangles: number;
            tier: number;
            texturesReady: boolean;
          };
        }
      ).__CODEX_WEBGL_STATS__;
      return fn ? fn() : { drawCalls: 0, triangles: 0, tier: 0, texturesReady: false };
    });

    expect(stats.drawCalls).toBeGreaterThan(25);
    expect(stats.triangles).toBeGreaterThan(40_000);
    expect(stats.texturesReady).toBe(true);
  });
});
