import { expect, test, type Page } from '@playwright/test';
import { bootToMenu } from './support';

test.use({
  viewport: { width: 844, height: 390 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});

async function waitForFreeRoam(page: Page): Promise<void> {
  await expect(page.locator('#freeroam-ui')).toHaveClass(/visible/, { timeout: 60_000 });
  await page.waitForFunction(() => window.__nightshift?.freeRoamState()?.started === true, null, {
    timeout: 60_000,
  });
}

test.describe('THE AFTERMATH mobile', () => {
  test('supports multitouch movement and look, touch buttons, pause and rotation', async ({ page }) => {
    test.setTimeout(150_000);
    await bootToMenu(page);
    await page.getByRole('button', { name: /Explore Mode/ }).tap();
    await waitForFreeRoam(page);

    const touch = page.locator('.fr-touch');
    await expect(touch).toBeVisible();
    await expect(page.locator('.fr-joystick')).toBeVisible();
    await expect(page.locator('.fr-look-zone')).toBeVisible();
    await expect(page.locator('.fr-touch-button')).toHaveCount(4);

    const sizes = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.fr-touch-button, .fr-icon-button')].map((element) => {
        const box = element.getBoundingClientRect();
        return { width: box.width, height: box.height };
      }),
    );
    for (const size of sizes) {
      expect(size.width).toBeGreaterThanOrEqual(38);
      expect(size.height).toBeGreaterThanOrEqual(38);
    }

    const before = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    const joystick = await page.locator('.fr-joystick').boundingBox();
    const look = await page.locator('.fr-look-zone').boundingBox();
    if (!joystick || !look) throw new Error('mobile controls missing');

    const cdp = await page.context().newCDPSession(page);
    const joyX = joystick.x + joystick.width / 2;
    const joyY = joystick.y + joystick.height / 2;
    const lookX = look.x + look.width * 0.72;
    const lookY = look.y + look.height * 0.4;
    const touchId = 11;
    const lookId = 12;

    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [
        { x: joyX, y: joyY, id: touchId },
        { x: lookX, y: lookY, id: lookId },
      ],
    });
    for (let step = 1; step <= 6; step += 1) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          { x: joyX, y: joyY - step * 7, id: touchId },
          { x: lookX - step * 12, y: lookY, id: lookId },
        ],
      });
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(700);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

    const after = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    const moved = Math.hypot((after?.x ?? 0) - (before?.x ?? 0), (after?.z ?? 0) - (before?.z ?? 0));
    expect(moved).toBeGreaterThan(0.05);
    expect(Math.abs((after?.yaw ?? 0) - (before?.yaw ?? 0))).toBeGreaterThan(0.02);

    await page.locator('.fr-touch-button.flashlight').tap();
    await expect
      .poll(async () => (await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null))?.flashlightOn)
      .toBe(before?.flashlightOn === false);
    await page.locator('.fr-touch-button.crouch').tap();
    await expect
      .poll(async () => (await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null))?.crouched)
      .toBe(true);
    // Mixing keyboard and touch must not leave the player pinned down.
    await page.keyboard.press('c');
    await expect
      .poll(async () => (await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null))?.crouched)
      .toBe(false);

    await page.locator('.fr-icon-button[aria-label="Pause"]').tap();
    await expect(page.locator('.fr-pause')).toBeVisible();
    await page.getByRole('button', { name: 'RESUME' }).tap();
    await expect(page.locator('.fr-pause')).toBeHidden();

    await page.setViewportSize({ width: 390, height: 760 });
    await expect(page.locator('.fr-rotate')).toBeVisible();
    await page.getByRole('button', { name: 'CONTINUE IN PORTRAIT' }).tap();
    await expect(page.locator('.fr-rotate')).toBeHidden();
  });
});
