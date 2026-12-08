import { expect, test, type Page } from '@playwright/test';
import {
  bootToMenu,
  finishCustomShift,
  finishShift,
  startNightOne,
  waitForMenu,
} from './support';

async function setRange(page: Page, index: number, value: number): Promise<void> {
  await page.locator('.custom-range').nth(index).evaluate((element, next) => {
    const input = element as HTMLInputElement;
    input.value = String(next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

async function startIntroShift(page: Page): Promise<void> {
  await expect(page.locator('.intro-screen')).toBeVisible();
  await page.getByRole('button', { name: 'Clock In' }).click();
  await expect(page.locator('.hud-screen.is-visible')).toBeVisible({ timeout: 20_000 });
}

async function discover(page: Page, id: string): Promise<void> {
  await page.evaluate((secretId) => window.__nightshift?.secret(secretId), id);
  // A discovery also unlocks an achievement, so the newest toast may be the
  // achievement. Look for the recovery toast itself instead of the last one.
  await expect(
    page.locator('.hud-toast').filter({ hasText: 'SECRET RECOVERED' }).first(),
  ).toBeVisible({ timeout: 15_000 });
}

async function viewSecrets(page: Page): Promise<void> {
  await page.getByRole('tab', { name: /SECRETS/ }).click();
}

async function viewRecords(page: Page): Promise<void> {
  await page.getByRole('tab', { name: /RECORDS/ }).click();
}

test.describe('Nightshift campaign', () => {
  test('plays through Night 6 and Custom Night with persistent saves', async ({ page }) => {
    test.setTimeout(480_000);
    await startNightOne(page);
    await expect(page.locator('.hud-night')).toHaveText('NIGHT 1');
    await finishShift(page);
    await expect(page.locator('.paycheck-shift')).toContainText('NIGHT 01');
    await expect(page.locator('.paycheck-net')).toContainText('SC');
    await expect(page.locator('.paycheck-continue')).toHaveText('Night 2');

    // Save/reload checkpoint: Night 1 is recorded and Continue leads to Night 2.
    await page.reload();
    await waitForMenu(page);
    const continueButton = page.getByRole('button', { name: 'Continue' });
    await expect(continueButton).toBeEnabled();
    await continueButton.click();
    await expect(page.locator('.intro-label')).toContainText('NIGHT 02');
    await startIntroShift(page);
    await expect(page.locator('.hud-night')).toHaveText('NIGHT 2');
    await discover(page, 'clipping_1987');
    await finishShift(page);

    await page.getByRole('button', { name: 'Night 3' }).click();
    await startIntroShift(page);
    await discover(page, 'clipping_memo');
    await finishShift(page);

    await page.getByRole('button', { name: 'Night 4' }).click();
    await startIntroShift(page);
    await discover(page, 'clipping_photo');
    await finishShift(page);

    await page.getByRole('button', { name: 'Night 5' }).click();
    await startIntroShift(page);
    await finishShift(page);
    await expect(page.locator('.paycheck-shift')).toContainText('NIGHT 05');
    await expect(page.locator('.paycheck-story')).toContainText('FINAL SHIFT');
    await expect(page.getByRole('button', { name: 'Custom Night' })).toBeVisible();

    // Save/reload checkpoint: campaign, custom unlock and clippings persist.
    await page.getByRole('button', { name: 'Main Menu' }).click();
    await page.reload();
    await waitForMenu(page);
    await page.getByRole('button', { name: 'Extras' }).click();
    await expect(page.locator('.extras-night6-note')).toContainText('sixth shift is available');
    await viewSecrets(page);
    // Rare camera events can add further discoveries during a shift, so assert
    // the three clipping clues themselves rather than an exact total.
    for (const title of ['The 1987 Incident', 'Staff Memo: Overnight Rules', 'Missing: Four Performers']) {
      await expect(
        page.locator('.secret-entry.found').filter({ hasText: title }),
      ).toBeVisible();
    }
    await expect
      .poll(() => page.locator('.secret-entry.found').count())
      .toBeGreaterThanOrEqual(3);
    await page.getByRole('button', { name: 'Enter Night 6' }).click();
    await expect(page.locator('.intro-label')).toContainText('UNSCHEDULED SHIFT / 6');
    await startIntroShift(page);
    await expect(page.locator('.hud-night')).toHaveText('UNSCHEDULED');
    await finishShift(page);
    await expect(page.locator('.paycheck-ending-label')).toContainText('ALTERNATE ENDING RECORDED');
    await expect(page.locator('.paycheck-archive-count')).toContainText('EVIDENCE FILED');

    // Reload again: the alternate ending and sixth shift are stored.
    await page.getByRole('button', { name: 'Main Menu' }).click();
    await page.reload();
    await waitForMenu(page);
    await page.getByRole('button', { name: 'Extras' }).click();
    await viewSecrets(page);
    await expect(
      page.locator('.secret-entry.found').filter({ hasText: 'The After Hours Ending' }),
    ).toBeVisible();
    await expect
      .poll(() => page.locator('.secret-entry.found').count())
      .toBeGreaterThanOrEqual(4);
    await viewRecords(page);
    await expect(
      page.locator('.record-row').filter({ hasText: 'Endings recorded' }),
    ).toContainText('AFTERHOURS');
    await page.getByRole('button', { name: 'Close' }).click();

    // Custom Night with a known configuration and a scored victory.
    await page.getByRole('button', { name: 'Custom Night' }).click();
    await setRange(page, 0, 7);
    await setRange(page, 1, 5);
    await setRange(page, 2, 3);
    await setRange(page, 3, 1);
    await setRange(page, 4, 0);
    await expect(page.locator('.custom-total-value')).toHaveText('16');
    await page.getByRole('button', { name: 'Start Custom Night' }).click();
    await expect(page.locator('.hud-night')).toHaveText('CUSTOM');
    await finishCustomShift(page);
    await expect(page.locator('.win-kicker')).toContainText('CUSTOM NIGHT COMPLETE');
    const scoreRow = page.locator('.win-row').filter({ hasText: 'CUSTOM SCORE' });
    const score = Number((await scoreRow.locator('.win-row-value').textContent()) ?? '0');
    expect(score).toBeGreaterThan(1000);

    // Final reload: the custom run is on the persistent high-score board.
    await page.getByRole('button', { name: 'Main Menu' }).click();
    await page.reload();
    await waitForMenu(page);
    await page.getByRole('button', { name: 'Custom Night' }).click();
    await expect(page.locator('.custom-record')).toHaveCount(1);
    await expect(page.locator('.custom-record-levels').first()).toContainText('B7 M5 P3 V1 G0');
    await expect(page.locator('.custom-record-levels').first()).toContainText('SURVIVED');
  });
});
