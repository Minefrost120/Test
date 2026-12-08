import { expect, test } from '@playwright/test';
import { finishShift, startNightOne, waitForMenu } from './support';

test.describe('Nightshift: After Hours', () => {
  test('boots to the menu, starts a shift and supports the full office interface', async ({ page }) => {
    await startNightOne(page);
    const canvas = page.locator('#game-canvas');
    await expect(canvas).toBeVisible();

    // Tablet opens and closes, and switching cameras updates the live label.
    await page.keyboard.press('Space');
    await expect(page.locator('.camera-screen')).toBeVisible();
    await expect(page.locator('.camera-map-svg')).toBeVisible();
    const cameraItems = page.locator('.cam-item');
    await expect(cameraItems).toHaveCount(14);
    await cameraItems.nth(1).click();
    await expect(page.locator('.cam-selected-label')).toContainText('DINING ROOM');
    await page.keyboard.press('Space');
    await expect(page.locator('.camera-screen')).toBeHidden();

    // Keyboard and on-screen controls operate independent doors/lights.
    await page.keyboard.press('KeyA');
    await expect(page.locator('.office-door').first()).toHaveClass(/active/, { timeout: 5_000 });
    await page.keyboard.press('KeyQ');
    await expect(page.locator('.office-light').first()).toHaveClass(/active/, { timeout: 5_000 });
    await page.locator('.office-door').nth(1).click();
    await expect(page.locator('.office-door').nth(1)).toHaveClass(/active/, { timeout: 5_000 });

    // Pause, resume, and confirm the simulation is still alive.
    await page.keyboard.press('Escape');
    await expect(page.locator('.pause-screen')).toBeVisible();
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect(page.locator('.pause-screen')).toBeHidden();
    await expect(page.locator('.hud-screen.is-visible')).toBeVisible();
  });

  test('records a completed night, unlocks Night 2 and survives a reload', async ({ page }) => {
    await startNightOne(page);
    await page.waitForFunction(() => Boolean(window.__nightshift));
    await finishShift(page);
    await expect(page.locator('.paycheck-shift')).toContainText('NIGHT 01');
    await expect(page.locator('.paycheck-net-value')).toContainText('SC');
    await expect(page.locator('.paycheck-company')).toContainText('STARLIGHT');

    await page.reload();
    await waitForMenu(page);
    const continueButton = page.getByRole('button', { name: 'Continue' });
    await expect(continueButton).toBeEnabled();
    await continueButton.click();
    await expect(page.locator('.intro-screen')).toBeVisible();
    await expect(page.locator('.intro-label')).toContainText('NIGHT 02');
  });

  test('shows the vent network, seals the central shutter and survives retry', async ({ page }) => {
    await startNightOne(page);
    await page.evaluate(async () => {
      await window.__nightshift?.unlock();
      window.__nightshift?.startNight(3);
    });
    await expect(page.locator('.hud-night')).toHaveText('NIGHT 3');

    await page.evaluate(() => window.__nightshift?.ventStage('grille'));
    await expect(page.locator('.hud-vent')).toHaveClass(/alert/);
    await expect(page.locator('.office-vent')).toBeVisible();

    await page.keyboard.press('Space');
    await expect(page.locator('.cam-item')).toHaveCount(14);
    await page.locator('.cam-item[data-camera="CAM14"]').click();
    await expect(page.locator('.cam-selected-label')).toContainText('VENT 03');
    await page.keyboard.press('Space');

    await page.locator('.office-vent').click();
    await expect(page.locator('.office-vent')).toHaveClass(/active/);
    await expect(page.locator('.office-vent-badge')).toContainText('SEALED');
    await page.evaluate(() => window.__nightshift?.ventStage('kitchen'));
    await expect(page.locator('.hud-vent')).not.toHaveClass(/alert/);
    expect(
      await page.evaluate(() => window.__nightshift?.ventState()),
    ).toMatchObject({ sealed: true, stage: 'kitchen' });
  });

  test('can lose to Grimble through the ceiling vent', async ({ page }) => {
    await startNightOne(page);
    await page.evaluate(async () => {
      await window.__nightshift?.unlock();
      window.__nightshift?.startNight(5);
    });
    await expect(page.locator('.hud-night')).toHaveText('NIGHT 5');
    await page.evaluate(() => window.__nightshift?.ventStage('breach'));
    await expect(page.locator('.death-screen')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.death-enemy')).toContainText('GRIMBLE');
    await page.getByRole('button', { name: 'Retry Shift' }).click();
    await expect(page.locator('.hud-screen.is-visible')).toBeVisible();
  });

  test('can lose to a jumpscare and retry the same shift', async ({ page }) => {
    await startNightOne(page);
    await page.waitForFunction(() => Boolean(window.__nightshift));
    await page.evaluate(() => window.__nightshift?.kill());
    // Software WebGL renders the 1.85s jumpscare far slower than real time.
    await expect(page.locator('.death-screen')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.death-enemy')).toContainText('BARNABY');
    await page.getByRole('button', { name: 'Retry Shift' }).click();
    await expect(page.locator('.hud-screen.is-visible')).toBeVisible();
    await expect(page.locator('.death-screen')).toBeHidden();
  });
});
