import { expect, test } from '@playwright/test';
import { bootToMenu, waitForMenu } from './support';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});

test.describe('Nightshift mobile', () => {
  test('supports touch look, tablet controls and performance mode', async ({ page }) => {
    test.setTimeout(240_000);
    await bootToMenu(page);
    const quality = () => page.evaluate(() => window.__nightshift?.quality() ?? null);
    const atMenu = await quality();
    expect(atMenu?.preset).toBe('LOW');
    expect(atMenu?.performanceMode).toBe(true);
    expect(atMenu?.composer).toBe(false);

    await page.getByRole('button', { name: 'New Game' }).tap();
    await page.getByRole('button', { name: 'Clock In' }).tap();
    await expect(page.locator('.hud-screen.is-visible')).toBeVisible({ timeout: 20_000 });
    // The preset must survive the start-of-shift reset, not fall back to MEDIUM.
    await expect.poll(async () => (await quality())?.preset).toBe('LOW');

    // The floating pause control must sit in the scene, not on top of a door/light.
    const pauseLayout = await page.evaluate(() => {
      const pause = document.querySelector('.office-pause')?.getBoundingClientRect();
      if (!pause) return null;
      const intersects = (a: DOMRect, b: DOMRect) =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      const targets = [...document.querySelectorAll('.office-door, .office-light, .office-tablet')].map(
        (element) => element.getBoundingClientRect(),
      );
      return {
        width: pause.width,
        bottom: pause.bottom,
        viewport: innerHeight,
        overlaps: targets.some((target) => intersects(pause, target)),
      };
    });
    expect(pauseLayout?.width).toBeGreaterThanOrEqual(44);
    expect(pauseLayout?.bottom).toBeLessThanOrEqual(pauseLayout?.viewport ?? 0);
    expect(pauseLayout?.overlaps).toBe(false);

    // A touch drag rotates the office camera.
    const before = await page.evaluate(() => window.__nightshift?.view() ?? { yaw: 0, pitch: 0 });
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
      if (!canvas) throw new Error('canvas missing');
      const send = (type: string, x: number, y: number) => {
        canvas.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 77,
            pointerType: 'touch',
            isPrimary: true,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            buttons: type === 'pointerup' ? 0 : 1,
          }),
        );
      };
      send('pointerdown', 230, 430);
      for (let step = 1; step <= 8; step += 1) send('pointermove', 230 - step * 12, 430);
      send('pointerup', 134, 430);
    });
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => window.__nightshift?.view() ?? { yaw: 0, pitch: 0 });
    expect(Math.abs(after.yaw - before.yaw)).toBeGreaterThan(0.05);

    // Tablet opens, cameras are selectable, and the dedicated close control works.
    await page.locator('.office-tablet').tap();
    await expect(page.locator('.camera-screen')).toBeVisible();
    await expect(page.locator('.cam-item')).toHaveCount(14);
    await page.locator('.cam-item').nth(2).tap();
    await expect(page.locator('.cam-item.selected')).toHaveCount(1);
    await expect(page.locator('.cam-selected-label')).not.toHaveText('MAIN STAGE');
    await page.locator('.cam-cycle').last().tap();
    await expect(page.locator('.camera-screen')).toBeVisible();
    await page.locator('.cam-close').tap();
    await expect(page.locator('.camera-screen')).toBeHidden();

    // The floating pause control opens the same menu as Escape.
    await page.locator('.office-pause').tap();
    await expect(page.locator('.pause-screen')).toBeVisible();
    await page.getByRole('button', { name: 'Settings' }).tap();
    const performanceToggle = page
      .locator('.settings-row')
      .filter({ hasText: 'Performance mode' })
      .locator('input[type="checkbox"]');
    await expect(performanceToggle).toBeChecked();
    await performanceToggle.uncheck();
    await expect
      .poll(() => page.evaluate(() => document.body.dataset.performance))
      .toBe('off');
    await expect.poll(async () => (await quality())?.preset).toBe('MEDIUM');
    const normalQuality = await quality();
    expect(normalQuality?.pixelRatio).toBeGreaterThan(atMenu?.pixelRatio ?? 0);
    expect(normalQuality?.composer).toBe(true);
    await page.getByRole('button', { name: 'Done' }).tap();
    await page.getByRole('button', { name: 'Resume' }).tap();
    await expect(page.locator('.hud-screen.is-visible')).toBeVisible();

    // Reload with the mode off and confirm the choice, not just the default, persisted.
    await page.reload();
    await waitForMenu(page);
    await page.getByRole('button', { name: 'Settings' }).tap();
    await expect(
      page
        .locator('.settings-row')
        .filter({ hasText: 'Performance mode' })
        .locator('input[type="checkbox"]'),
    ).not.toBeChecked();
    await expect
      .poll(() => page.evaluate(() => document.body.dataset.performance))
      .toBe('off');
    await expect.poll(async () => (await quality())?.preset).toBe('MEDIUM');
    await expect(page.locator('.settings-shell')).toBeInViewport();
    await page
      .locator('.settings-row')
      .filter({ hasText: 'Performance mode' })
      .locator('input[type="checkbox"]')
      .check();
    await expect
      .poll(() => page.evaluate(() => document.body.dataset.performance))
      .toBe('on');
    await expect.poll(async () => (await quality())?.preset).toBe('LOW');
    await page.getByRole('button', { name: 'Done' }).tap();
    await expect(page.locator('.menu-screen.is-visible')).toBeVisible();
  });
});

test.describe('Nightshift narrow landscape', () => {
  test.use({ viewport: { width: 667, height: 375 } });

  test('keeps readable tap targets at the 720px breakpoint', async ({ page }) => {
    test.setTimeout(240_000);
    await bootToMenu(page);
    await expect(page.locator('.menu-screen.is-visible')).toBeVisible();
    await expect(page.locator('.menu-nav')).toBeInViewport();
    await page.getByRole('button', { name: 'Settings' }).tap();
    await expect(page.locator('.settings-shell')).toBeInViewport();
    await page.getByRole('button', { name: 'Done' }).tap();

    await page.getByRole('button', { name: 'New Game' }).tap();
    await expect(page.getByRole('button', { name: 'Clock In' })).toBeInViewport();
    await page.getByRole('button', { name: 'Clock In' }).tap();
    await expect(page.locator('.hud-screen.is-visible')).toBeVisible({ timeout: 20_000 });

    const layout = await page.evaluate(() => {
      const rect = (selector: string) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return {
          selector,
          width: box.width,
          top: box.top,
          bottom: box.bottom,
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
        };
      };
      return {
        width: innerWidth,
        height: innerHeight,
        documentWidth: document.documentElement.scrollWidth,
        controls: ['.office-door', '.office-light', '.office-tablet', '.office-pause'].map(rect),
        labels: [...document.querySelectorAll('.office-control-name, .office-control-state')].map(
          (element) => getComputedStyle(element).whiteSpace,
        ),
        leftSide: rect('.office-side'),
      };
    });
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.width + 1);
    const minimumWidths: Record<string, number> = {
      '.office-door': 84,
      '.office-light': 84,
      '.office-tablet': 100,
      '.office-pause': 44,
    };
    for (const control of layout.controls) {
      expect(control, 'control exists').not.toBeNull();
      expect(control!.width).toBeGreaterThanOrEqual(minimumWidths[control!.selector] ?? 44);
      expect(control!.scrollWidth).toBeLessThanOrEqual(control!.clientWidth + 1);
      expect(control!.top).toBeGreaterThanOrEqual(0);
      expect(control!.bottom).toBeLessThanOrEqual(layout.height + 1);
    }
    expect(layout.labels.every((whiteSpace) => whiteSpace === 'nowrap')).toBe(true);
    expect(layout.leftSide?.width ?? 0).toBeLessThan(layout.width * 0.5);

    await page.locator('.office-tablet').tap();
    await expect(page.locator('.camera-screen')).toBeVisible();
    await expect(page.locator('.cam-directory')).toBeInViewport();
    await expect(page.locator('.cam-close')).toBeInViewport();
    await page.locator('.cam-close').tap();
  });
});

test.describe('Nightshift wide touch tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test('keeps a visible close control on the camera overlay', async ({ page }) => {
    test.setTimeout(240_000);
    await bootToMenu(page);
    await page.getByRole('button', { name: 'New Game' }).tap();
    await page.getByRole('button', { name: 'Clock In' }).tap();
    await expect(page.locator('.hud-screen.is-visible')).toBeVisible({ timeout: 20_000 });
    await page.locator('.office-tablet').tap();
    await expect(page.locator('.camera-screen')).toBeVisible();
    await expect(page.locator('.cam-close')).toBeVisible();
    await expect(page.locator('.cam-close')).toBeInViewport();
    await page.locator('.cam-close').tap();
    await expect(page.locator('.camera-screen')).toBeHidden();
  });
});

test.describe('Nightshift device defaults', () => {
  test('enables performance mode automatically on a touch device', async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto('/');
    await waitForMenu(page);
    await page.getByRole('button', { name: 'Settings' }).tap();
    const toggle = page
      .locator('.settings-row')
      .filter({ hasText: 'Performance mode' })
      .locator('input[type="checkbox"]');
    await expect(toggle).toBeChecked();
    const quality = await page.evaluate(() => window.__nightshift?.quality() ?? null);
    expect(quality?.preset).toBe('LOW');
    expect(quality?.composer).toBe(false);
    await page.getByRole('button', { name: 'Done' }).tap();
  });
});

test.describe('Nightshift mobile landscape', () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test('keeps menu, briefing, office and tablet controls inside a landscape phone', async ({ page }) => {
    test.setTimeout(240_000);
    await bootToMenu(page);
    await expect(page.locator('.menu-screen.is-visible')).toBeVisible();
    await expect(page.locator('.menu-nav')).toBeInViewport();
    await page.getByRole('button', { name: 'Settings' }).tap();
    await expect(page.locator('.settings-shell')).toBeInViewport();
    await page.getByRole('button', { name: 'Done' }).tap();

    await page.getByRole('button', { name: 'New Game' }).tap();
    await expect(page.locator('.intro-screen')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clock In' })).toBeInViewport();
    await page.getByRole('button', { name: 'Clock In' }).tap();
    await expect(page.locator('.hud-screen.is-visible')).toBeVisible({ timeout: 20_000 });

    const layout = await page.evaluate(() => {
      const selectors = ['.office-tablet', '.office-door', '.office-light', '.office-pause'];
      const rects = selectors.map((selector) => {
        const rect = document.querySelector(selector)?.getBoundingClientRect();
        return rect ? { selector, top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right } : null;
      });
      return { width: innerWidth, height: innerHeight, rects };
    });
    for (const rect of layout.rects) {
      expect(rect, 'office control exists').not.toBeNull();
      expect(rect!.left).toBeGreaterThanOrEqual(0);
      expect(rect!.right).toBeLessThanOrEqual(layout.width + 1);
      expect(rect!.top).toBeGreaterThanOrEqual(0);
      expect(rect!.bottom).toBeLessThanOrEqual(layout.height + 1);
    }

    await page.locator('.office-tablet').tap();
    await expect(page.locator('.camera-screen')).toBeVisible();
    await expect(page.locator('.cam-directory')).toBeInViewport();
    await expect(page.locator('.cam-close')).toBeInViewport();
    await page.locator('.cam-close').tap();
    await expect(page.locator('.camera-screen')).toBeHidden();

    await page.locator('.office-pause').tap();
    await expect(page.locator('.pause-screen')).toBeVisible();
    await page.getByRole('button', { name: 'Settings' }).tap();
    await expect(page.locator('.settings-shell')).toBeInViewport();
    await expect(
      page.locator('.settings-row').filter({ hasText: 'Performance mode' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).tap();
    await expect(page.locator('.pause-screen')).toBeVisible();
    await page.getByRole('button', { name: 'Resume' }).tap();
    await expect(page.locator('.hud-screen.is-visible')).toBeVisible();
  });
});
