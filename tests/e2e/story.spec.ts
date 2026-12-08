import { expect, test } from '@playwright/test';
import { finishShift, startNightOne } from './support';

test.describe('Nightshift story and payroll', () => {
  test('prints a complete payroll receipt and continues to the next night', async ({ page }) => {
    test.setTimeout(240_000);
    await startNightOne(page);
    await finishShift(page);

    await expect(page.locator('.paycheck-company')).toContainText('STARLIGHT FAMILY DINER');
    await expect(page.locator('.paycheck-department')).toContainText('PAYROLL');
    await expect(
      page.locator('.paycheck-meta-row').filter({ hasText: 'EMPLOYEE' }),
    ).toContainText('NO. 0614');
    await expect(
      page.locator('.paycheck-meta-row').filter({ hasText: 'POSITION' }),
    ).toContainText('NIGHT SECURITY GUARD');
    await expect(
      page.locator('.paycheck-meta-row').filter({ hasText: 'SHIFT DURATION' }),
    ).toContainText('6.00 HOURS');
    await expect(page.locator('.paycheck-shift')).toContainText('NIGHT 01');
    await expect(
      page.locator('.paycheck-row').filter({ hasText: 'BASE RATE' }),
    ).toContainText('SC 15.00');
    await expect(
      page.locator('.paycheck-row').filter({ hasText: 'HOURS WORKED' }),
    ).toContainText('6.00');
    await expect(page.locator('.paycheck-stamp-main')).toHaveText('APPROVED');
    await expect(page.locator('.paycheck-signature-label').first()).toContainText(
      'EMPLOYEE SIGNATURE',
    );

    const receipt = await page.evaluate(() => window.__nightshift?.receipt() ?? null);
    expect(receipt).not.toBeNull();
    expect(receipt?.shiftLabel).toContain('NIGHT 01');
    expect(receipt?.net).toBeGreaterThan(80);
    expect(receipt?.net).toBeLessThan(receipt?.gross ?? 0);

    // Space finishes the print (already instant here) and continues the campaign.
    await page.keyboard.press('Space');
    await expect(page.locator('.intro-screen')).toBeVisible();
    await expect(page.locator('.intro-label')).toContainText('NIGHT 02');
  });

  test('recovers office evidence, derives a secret and files it in Extras', async ({ page }) => {
    test.setTimeout(300_000);
    await startNightOne(page);
    await page.evaluate(async () => {
      await window.__nightshift?.unlock();
      window.__nightshift?.startNight(2);
    });
    await expect(page.locator('.hud-night')).toHaveText('NIGHT 2');
    await expect
      .poll(async () =>
        (await page.evaluate(() => window.__nightshift?.archiveIds() ?? [])).includes(
          'orientation_2',
        ),
      )
      .toBe(true);

    await page.evaluate(() => window.__nightshift?.secret('file_work_order'));
    await expect(
      page.locator('.hud-toast').filter({ hasText: 'ARCHIVE UPDATED' }).first(),
    ).toBeVisible({ timeout: 15_000 });
    await expect
      .poll(async () =>
        (await page.evaluate(() => window.__nightshift?.archiveIds() ?? [])).includes(
          'file_work_order',
        ),
      )
      .toBe(true);

    await finishShift(page);
    await expect
      .poll(async () =>
        (await page.evaluate(() => window.__nightshift?.archiveIds() ?? [])).includes(
          'file_insurance',
        ),
      )
      .toBe(true);
    const story = await page.evaluate(() => window.__nightshift?.storyState() ?? null);
    expect(story?.counts.files).toBeGreaterThanOrEqual(5);
    expect(story?.counts.tapes).toBeGreaterThanOrEqual(2);
    expect(story?.secretEndingReady).toBe(false);

    await page.getByRole('button', { name: 'Main Menu' }).click();
    await page.getByRole('button', { name: 'Extras' }).click();

    await page.getByRole('tab', { name: /FILES/ }).click();
    await expect(
      page.locator('.archive-card.found').filter({ hasText: 'Work Order 6-B' }),
    ).toBeVisible();

    await page.getByRole('tab', { name: /TAPES/ }).click();
    const tape = page.locator('.archive-card.found').filter({ hasText: 'Directive to Night Staff' });
    await expect(tape).toBeVisible();
    await tape.click();
    await expect(page.locator('.reader-title')).toContainText('Directive to Night Staff');
    await expect(page.locator('.reader-line')).toHaveCount(5);
    await page.getByRole('button', { name: 'Play tape' }).click();
    await expect(page.locator('.reader-line.active')).toHaveCount(1);
    await page.getByRole('button', { name: 'Stop tape' }).click();
    await page.getByRole('button', { name: 'Close File' }).click();

    await page.getByRole('tab', { name: /SECRETS/ }).click();
    await expect(
      page.locator('.secret-entry.found').filter({ hasText: 'The Room That Is Not There' }),
    ).toBeVisible();
  });
});
