import { expect, test } from '@playwright/test';
import { bootToMenu, waitForMenu } from './support';

async function waitForFreeRoam(page: import('@playwright/test').Page): Promise<void> {
  await expect(page.locator('#freeroam-ui')).toHaveClass(/visible/, { timeout: 60_000 });
  await page.waitForFunction(() => window.__nightshift?.freeRoamState()?.started === true, null, {
    timeout: 60_000,
  });
}

test.describe('THE AFTERMATH', () => {
  test('Explore Mode is available immediately, safe, and remembers discoveries', async ({ page }) => {
    await bootToMenu(page);
    const explore = page.getByRole('button', { name: /Explore Mode/ });
    await expect(explore).toBeEnabled();
    await explore.click();
    await waitForFreeRoam(page);

    const state = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(state).toMatchObject({
      mode: 'explore',
      hunters: 0,
      dead: false,
      ending: false,
      paused: false,
    });
    await expect(page.locator('.fr-objective-text')).toContainText(/Explore the diner/i);
    await expect(page.locator('.fr-evidence-count')).toContainText('SECRETS');

    // W must travel in the direction the camera is pointing, not backwards.
    expect(state?.inputEnabled).toBe(true);
    await page.keyboard.down('w');
    await page.waitForTimeout(150);
    expect(
      (await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null))?.heldKeys,
    ).toContain('KeyW');
    await page
      .waitForFunction(
        (start) => {
          const now = window.__nightshift?.freeRoamState();
          if (!now || !start) return false;
          const dx = now.x - start.x;
          const dz = now.z - start.z;
          return dx * start.viewX + dz * start.viewZ > 0.15;
        },
        state,
        { timeout: 8_000 },
      )
      .catch(() => undefined);
    await page.keyboard.up('w');
    const moved = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    const dx = (moved?.x ?? 0) - (state?.x ?? 0);
    const dz = (moved?.z ?? 0) - (state?.z ?? 0);
    expect(dx * (state?.viewX ?? 0) + dz * (state?.viewZ ?? 0)).toBeGreaterThan(0.15);

    // Strafe must match the screen: D right, A left.
    const strafeStart = moved;
    const screenRight = { x: -(strafeStart?.viewZ ?? 0), z: strafeStart?.viewX ?? 0 };
    await page.keyboard.down('d');
    await page
      .waitForFunction(
        ({ start, right }) => {
          const now = window.__nightshift?.freeRoamState();
          if (!now || !start) return false;
          return (now.x - start.x) * right.x + (now.z - start.z) * right.z > 0.12;
        },
        { start: strafeStart, right: screenRight },
        { timeout: 8_000 },
      )
      .catch(() => undefined);
    await page.keyboard.up('d');
    const afterD = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(
      ((afterD?.x ?? 0) - (strafeStart?.x ?? 0)) * screenRight.x +
        ((afterD?.z ?? 0) - (strafeStart?.z ?? 0)) * screenRight.z,
    ).toBeGreaterThan(0.12);

    await page.keyboard.down('a');
    await page
      .waitForFunction(
        ({ start, right }) => {
          const now = window.__nightshift?.freeRoamState();
          if (!now || !start) return false;
          return (now.x - start.x) * right.x + (now.z - start.z) * right.z < -0.12;
        },
        { start: afterD, right: screenRight },
        { timeout: 8_000 },
      )
      .catch(() => undefined);
    await page.keyboard.up('a');
    const afterA = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(
      ((afterA?.x ?? 0) - (afterD?.x ?? 0)) * screenRight.x +
        ((afterA?.z ?? 0) - (afterD?.z ?? 0)) * screenRight.z,
    ).toBeLessThan(-0.12);

    await page.evaluate(() => window.__nightshift?.freeRoamUse('ex_note_package'));
    await expect(page.locator('.fr-modal')).toBeVisible();
    await expect(page.locator('.fr-modal-title')).toContainText('The Anonymous Note');
    await page.locator('.fr-modal-close').click();
    await expect(page.locator('.fr-modal')).toBeHidden();

    await page.keyboard.press('Escape');
    await expect(page.locator('.fr-pause')).toBeVisible();
    await page.getByRole('button', { name: 'RESUME' }).click();
    await expect(page.locator('.fr-pause')).toBeHidden();

    expect((await page.evaluate(() => window.__nightshift?.freeRoamState()?.secrets)) ?? 0).toBe(1);
    await page.evaluate(() => window.__nightshift?.exitFreeRoam());
    await expect(page.locator('.menu-screen.is-visible')).toBeVisible({ timeout: 30_000 });

    // A reload must not lose the collected secret.
    await page.reload();
    await waitForMenu(page);
    await page.getByRole('button', { name: /Explore Mode/ }).click();
    await waitForFreeRoam(page);
    const resumed = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(resumed?.secrets).toBeGreaterThanOrEqual(1);
    expect(resumed?.usedInteractions).toContain('ex_note_package');
    await page.evaluate(() => window.__nightshift?.freeRoamUse('ex_note_package'));
    await page.waitForTimeout(250);
    await expect(page.locator('.fr-modal')).toBeHidden();
  });

  test('Story Mode is locked until Night 6, then offers three ordered chapters and a cinematic', async ({ page }) => {
    await bootToMenu(page);
    const story = page.getByRole('button', { name: /Story Mode/ });
    await expect(story).toBeDisabled();
    await page.evaluate(() => window.__nightshift?.unlockStory());
    await expect(story).toBeEnabled();

    await story.click();
    await expect(page.locator('.freeroam-select-screen.is-visible')).toBeVisible();
    await expect(page.locator('.frselect-card')).toHaveCount(3);
    await expect(page.locator('.frselect-card').nth(0).getByRole('button', { name: /BEGIN CHAPTER/ })).toBeVisible();
    await expect(page.locator('.frselect-card').nth(1)).toHaveClass(/locked/);
    await expect(page.locator('.frselect-card').nth(2)).toHaveClass(/locked/);

    await page.locator('.frselect-card').nth(0).getByRole('button', { name: /BEGIN CHAPTER/ }).click();
    await expect(page.locator('.fr-cinematic')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.fr-skip-button')).toBeVisible();
    await page.locator('.fr-skip-button').click();
    await waitForFreeRoam(page);
    expect(await page.evaluate(() => window.__nightshift?.freeRoamState()?.chapter)).toBe(1);

    // Interaction prompts must appear for whatever is in front of the camera,
    // and the E key must use it rather than requiring debug shortcuts.
    await page.evaluate(() => window.__nightshift?.freeRoamTeleport(0, 26.4));
    await expect(page.locator('.fr-prompt')).toBeVisible({ timeout: 8_000 });
    await expect(page.locator('.fr-prompt')).toContainText(/Force the front doors/i);
    await page.keyboard.press('e');

    // Complete an early objective and verify the free-roam checkpoint survives a reload.
    await page.waitForFunction(() =>
      window.__nightshift?.freeRoamState()?.flags.includes('c1_front_open') === true,
    );
    await page.evaluate(() => window.__nightshift?.exitFreeRoam());
    await expect(page.locator('.menu-screen.is-visible')).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => window.__nightshift?.freeRoamState());

    await page.getByRole('button', { name: /Story Mode/ }).click();
    await expect(page.locator('.frselect-card').nth(0).getByRole('button', { name: /CONTINUE/ })).toBeVisible();
    await page.locator('.frselect-card').nth(0).getByRole('button', { name: /CONTINUE/ }).click();
    await waitForFreeRoam(page);
    const state = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(state?.flags).toContain('c1_front_open');
    expect(state?.cinematic).toBe(false);
  });

  test('runs the three-chapter objective chain through to the truth ending', async ({ page }) => {
    test.setTimeout(150_000);
    await bootToMenu(page);
    await page.evaluate(() => window.__nightshift?.unlockStory());
    await page.evaluate(() => window.__nightshift?.startStory(1, false));
    await expect(page.locator('.fr-cinematic')).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => window.__nightshift?.freeRoamSkip());
    await waitForFreeRoam(page);

    const use = async (id: string): Promise<void> => {
      await page.evaluate((interactionId) => window.__nightshift?.freeRoamUse(interactionId), id);
    };
    const visit = async (roomId: string): Promise<void> => {
      await page.evaluate((id) => window.__nightshift?.freeRoamVisit(id), roomId);
    };
    const waitForChapter = async (chapter: number): Promise<void> => {
      await page.waitForFunction(
        (expected) => {
          const state = window.__nightshift?.freeRoamState();
          return state?.chapter === expected && state.started === true && state.loading === false;
        },
        chapter,
        { timeout: 20_000 },
      );
    };

    // Chapter I — entrance, fuses, office, stage evidence and the elevator.
    await use('c1_front_door');
    await visit('c1_lobby');
    await visit('c1_dining');
    await visit('c1_stage');
    await use('c1_office_keypad');
    await use('c1_fuse_arcade');
    await use('c1_fuse_kitchen');
    await use('c1_fuse_parts');
    await use('c1_fusebox');
    await use('c1_stage_console');
    await use('c1_backstage_tape');
    await use('c1_manager_drawer');
    await use('c1_report');
    await use('c1_shelf_panel');
    await use('c1_boiler_breaker');
    await use('c1_hidden_photo');
    await use('c1_elevator');
    await waitForChapter(2);

    // Chapter II — security, power, records, keycard, testing and the alarm.
    await visit('c2_central');
    await use('c2_security_terminal');
    await use('c2_breaker_a');
    await use('c2_breaker_b');
    await use('c2_breaker_c');
    await use('c2_main_breaker');
    await use('c2_archive_terminal');
    await use('c2_lab_memo');
    await use('c2_keycard');
    await use('c2_keypad');
    await visit('c2_testing');
    await use('c2_testing_recording');
    await use('c2_ivo_log');
    await use('c2_original_manifest');
    await use('c2_hidden_wall');
    await use('c2_alarm');
    await use('c2_exit');
    await waitForChapter(3);

    // Chapter III — records, sender, archive, survival and the final choice.
    await visit('c3_yard');
    await use('c3_gate_keypad');
    await use('c3_checkpoint_terminal');
    await use('c3_power_breaker');
    await visit('c3_offices');
    await use('c3_records');
    await visit('c3_workshop');
    await use('c3_incident');
    await use('c3_sender');
    await use('c3_final_recording');
    await use('c3_missing');
    await visit('c3_central');
    await use('c3_valve_a');
    await use('c3_valve_b');
    await use('c3_valve_c');
    await use('c3_shutdown');
    await page.evaluate(() => window.__nightshift?.freeRoamFlag('c3_survived'));
    await use('c3_hidden_letter');
    await use('c3_hidden_tag');
    await use('c3_hidden_seed');
    await use('c3_final_choice');

    await expect(page.locator('.fr-choice-list')).toBeVisible();
    await expect(page.getByRole('button', { name: /SEND EVERYTHING/ })).toBeEnabled();
    await expect(page.getByRole('button', { name: /FOLLOW THE ERASED NAME/ })).toBeVisible();
    await page.getByRole('button', { name: /SEND EVERYTHING/ }).click();
    await expect(page.locator('.fr-modal-title')).toContainText(/TRUTH|SEND|RECORD/i);
    const state = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(state?.endings).toContain('truth');
  });

  test('re-arms the final shutdown after a death mid-sequence', async ({ page }) => {
    test.setTimeout(150_000);
    await bootToMenu(page);
    await page.evaluate(() => window.__nightshift?.unlockStory());
    await page.evaluate(() => window.__nightshift?.freeRoamUnlockAll());
    await page.evaluate(() => window.__nightshift?.startStory(3, false));
    await waitForFreeRoam(page);

    await page.evaluate(() => window.__nightshift?.freeRoamUse('c3_shutdown'));
    const running = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(running?.survival).toBeGreaterThan(40);
    await expect(page.locator('.fr-countdown')).toBeVisible();
    await expect(page.locator('.fr-countdown')).toContainText(/SHUTDOWN/i);

    await page.evaluate(() => window.__nightshift?.freeRoamKill());
    await page.waitForFunction(() => window.__nightshift?.freeRoamState()?.dead === true, null, {
      timeout: 15_000,
    });
    // Rebuilding the chapter on checkpoint retry can block the main thread on a
    // loaded CI machine, so give the click more room than an ordinary button.
    await page.getByRole('button', { name: /RETURN TO CHECKPOINT/ }).click({ timeout: 60_000 });
    await page.waitForFunction(
      () => {
        const state = window.__nightshift?.freeRoamState();
        return state?.started === true && state.loading === false && state.dead === false;
      },
      null,
      { timeout: 20_000 },
    );

    const resumed = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(resumed?.survival).toBeGreaterThan(40);
    expect(resumed?.flags).toContain('c3_shutdown_ready');
    expect(resumed?.flags).not.toContain('c3_survived');
  });

  test('survives the full natural 48-second shutdown and unlocks the final choice', async ({ page }) => {
    test.setTimeout(110_000);
    await bootToMenu(page);
    await page.evaluate(() => window.__nightshift?.unlockStory());
    await page.evaluate(() => window.__nightshift?.freeRoamUnlockAll());
    await page.evaluate(() => window.__nightshift?.startStory(3, false));
    await waitForFreeRoam(page);
    await page.evaluate(() => window.__nightshift?.freeRoamFreezeHunters());
    await page.evaluate(() => window.__nightshift?.freeRoamUse('c3_shutdown'));
    await expect(page.locator('.fr-modal-close')).toBeVisible();
    await page.locator('.fr-modal-close').click();
    await expect(page.locator('.fr-countdown')).toContainText(/SHUTDOWN/i);

    await page.waitForFunction(
      () => window.__nightshift?.freeRoamState()?.flags.includes('c3_survived') === true,
      null,
      { timeout: 70_000 },
    );
    await expect(page.locator('.fr-countdown')).toBeHidden();
    const survived = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(survived?.dead).toBe(false);

    await page.evaluate(() => window.__nightshift?.freeRoamTeleport(32, 72));
    await expect(page.locator('.fr-prompt')).toContainText(/Leave the facility/i, { timeout: 8_000 });
  });

  test('releases pointer lock for documents, keypads and the case file', async ({ page }) => {
    test.setTimeout(120_000);
    await bootToMenu(page);
    await page.evaluate(() => window.__nightshift?.unlockStory());
    await page.evaluate(() => window.__nightshift?.freeRoamUnlockAll());
    await page.evaluate(() => window.__nightshift?.startStory(2, false));
    await waitForFreeRoam(page);
    await page.evaluate(() => window.__nightshift?.freeRoamUse('c2_keycard'));
    await expect(page.locator('.fr-modal-close')).toBeVisible();
    await page.locator('.fr-modal-close').click();
    await expect(page.locator('.fr-modal')).toBeHidden();

    // Lock the pointer from the safe spawn, then move to the keypad and interact
    // immediately; waiting beside a live hunter would open the death panel first.
    await page.locator('#game-canvas').click({ position: { x: 420, y: 260 } });
    await expect.poll(() => page.evaluate(() => Boolean(document.pointerLockElement)), { timeout: 8_000 }).toBe(true);
    await page.evaluate(() => window.__nightshift?.freeRoamTeleport(23.4, 28));
    await expect(page.locator('.fr-prompt')).toContainText(/keypad/i, { timeout: 8_000 });
    await page.keyboard.press('e');
    await expect(page.locator('.fr-keypad')).toBeVisible();
    await expect.poll(() => page.evaluate(() => Boolean(document.pointerLockElement))).toBe(false);
    for (const digit of ['0', '3', '1', '7']) {
      await page.locator('.fr-keypad-key', { hasText: digit }).first().click();
    }
    await page.getByRole('button', { name: 'ENTER', exact: true }).click();
    await expect(page.locator('.fr-keypad')).toBeHidden();
    const keypadState = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(keypadState?.flags).toContain('c2_restricted_open');

    await page.evaluate(() => window.__nightshift?.freeRoamTeleport(33.4, 46.4));
    await expect(page.locator('.fr-prompt')).toContainText(/archive logbook/i, { timeout: 8_000 });
    const relocked = await page.evaluate(() => Boolean(document.pointerLockElement));
    if (!relocked) {
      await page.locator('#game-canvas').click({ position: { x: 420, y: 260 } });
      await expect.poll(() => page.evaluate(() => Boolean(document.pointerLockElement))).toBe(true);
    }
    await page.keyboard.press('e');
    await expect(page.locator('.fr-modal-close')).toBeVisible();
    await expect.poll(() => page.evaluate(() => Boolean(document.pointerLockElement))).toBe(false);
    await page.locator('.fr-modal-close').click();
    await expect(page.locator('.fr-modal')).toBeHidden();

    await page.keyboard.press('Escape');
    await expect(page.locator('.fr-pause')).toBeVisible();
    await page.getByRole('button', { name: 'CASE FILE' }).click();
    await expect(page.locator('.fr-modal-title')).toContainText(/WHAT YOU CARRY/i);
    await expect(page.locator('.fr-modal-body')).toContainText(/CARRIED EQUIPMENT/i);
    await page.locator('.fr-modal-close').click();
    await page.getByRole('button', { name: 'RESUME' }).click();
    await expect(page.locator('.fr-pause')).toBeHidden();
  });

  test('the final choice survives Escape and is clickable after pointer lock', async ({ page }) => {
    test.setTimeout(120_000);
    await bootToMenu(page);
    await page.evaluate(() => window.__nightshift?.unlockStory());
    await page.evaluate(() => window.__nightshift?.freeRoamUnlockAll());
    await page.evaluate(() => window.__nightshift?.startStory(3, false));
    await waitForFreeRoam(page);
    await page.evaluate(() => window.__nightshift?.freeRoamFlag('c3_survived'));
    await page.evaluate(() => window.__nightshift?.freeRoamTeleport(32, 72));
    await expect(page.locator('.fr-prompt')).toContainText(/Leave the facility/i, { timeout: 8_000 });
    await page.locator('#game-canvas').click({ position: { x: 420, y: 260 } });
    await expect.poll(() => page.evaluate(() => Boolean(document.pointerLockElement))).toBe(true);
    await page.keyboard.press('e');
    await expect(page.locator('.fr-choice-list')).toBeVisible();
    await expect.poll(() => page.evaluate(() => Boolean(document.pointerLockElement))).toBe(false);

    await page.keyboard.press('Escape');
    await expect(page.locator('.fr-choice-list')).toBeVisible();
    await page.getByRole('button', { name: /LEAVE WITH WHAT YOU HAVE/ }).click();
    await expect(page.locator('.fr-modal-title')).toContainText(/ESCAPE|LEAVE/i);
    const state = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(state?.endings).toContain('escape');
  });

  test('crouches under a low bulkhead but cannot walk through standing', async ({ page }) => {
    test.setTimeout(90_000);
    await bootToMenu(page);
    await page.evaluate(() => window.__nightshift?.unlockStory());
    await page.evaluate(() => window.__nightshift?.freeRoamUnlockAll());
    await page.evaluate(() => window.__nightshift?.startStory(2, false));
    await waitForFreeRoam(page);

    await page.evaluate(() => window.__nightshift?.freeRoamTeleport(32, 41.4));
    await expect(page.locator('.fr-prompt')).toContainText(/Crouch to pass/i, { timeout: 8_000 });

    await page.keyboard.down('w');
    await page.waitForTimeout(1300);
    await page.keyboard.up('w');
    const standing = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(standing?.z ?? 0).toBeGreaterThan(40.2);

    await page.keyboard.down('c');
    await page.waitForTimeout(120);
    await page.keyboard.up('c');
    await page.waitForTimeout(250);
    await page.waitForFunction(
      () => window.__nightshift?.freeRoamState()?.crouched === true,
      null,
      { timeout: 8_000 },
    );
    await page.keyboard.down('w');
    await page
      .waitForFunction(
        () => (window.__nightshift?.freeRoamState()?.z ?? 99) < 39.95,
        null,
        { timeout: 20_000 },
      )
      .catch(() => undefined);
    await page.keyboard.up('w');
    const crouched = await page.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
    expect(crouched?.z ?? 99).toBeLessThan(39.95);
  });

  test('records all four endings and keeps earlier endings in the save', async ({ page }) => {
    test.setTimeout(120_000);
    await bootToMenu(page);
    await page.evaluate(() => window.__nightshift?.unlockStory());
    await page.getByRole('button', { name: /Story Mode/ }).click();
    await page.locator('.frselect-card').nth(0).getByRole('button', { name: /BEGIN CHAPTER/ }).click();
    await expect(page.locator('.fr-cinematic')).toBeVisible({ timeout: 30_000 });
    await page.locator('.fr-skip-button').click();
    await waitForFreeRoam(page);

    const endings: { id: 'escape' | 'coverup' | 'truth' | 'hidden'; title: RegExp }[] = [
      { id: 'escape', title: /^ESCAPE$/ },
      { id: 'coverup', title: /COVER-UP/i },
      { id: 'hidden', title: /HIDDEN RECORD/i },
      { id: 'truth', title: /^THE TRUTH$/ },
    ];
    for (const [index, ending] of endings.entries()) {
      if (index > 0) {
        await page.locator('.frselect-card').nth(0).locator('button').first().click();
        await waitForFreeRoam(page);
      }
      await page.evaluate((id) => window.__nightshift?.freeRoamEnding(id), ending.id);
      await expect(page.locator('.fr-modal-title')).toHaveText(ending.title);
      const saved = await page.evaluate(() => window.__nightshift?.freeRoamState()?.endings ?? []);
      expect(saved).toContain(ending.id);
      await page.getByRole('button', { name: /REPLAY THE AFTERMATH/ }).click();
    }

    await page.locator('.frselect-card').nth(0).locator('button').first().click();
    await waitForFreeRoam(page);
    const all = await page.evaluate(() => window.__nightshift?.freeRoamState()?.endings ?? []);
    expect(new Set(all)).toEqual(new Set(['escape', 'coverup', 'truth', 'hidden']));
  });

  test('records a selected ending and exposes the mobile control layer', async ({ page, browser }) => {
    await bootToMenu(page);
    await page.evaluate(() => window.__nightshift?.unlockStory());
    await page.getByRole('button', { name: /Story Mode/ }).click();
    await page.locator('.frselect-card').nth(0).getByRole('button', { name: /BEGIN CHAPTER/ }).click();
    await expect(page.locator('.fr-cinematic')).toBeVisible({ timeout: 30_000 });
    await page.locator('.fr-skip-button').click();
    await waitForFreeRoam(page);

    await page.evaluate(() => window.__nightshift?.freeRoamEnding('escape'));
    await expect(page.locator('.fr-modal-title')).toBeVisible();
    await expect(page.locator('.fr-modal')).toContainText('EVIDENCE');
    expect(await page.evaluate(() => window.__nightshift?.freeRoamState()?.endings)).toContain('escape');

    // Stop the first WebGL scene before booting a second one; two live game
    // loops in the same test slow mobile startup past the test timeout.
    await page.close();

    const mobileContext = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    const mobile = await mobileContext.newPage();
    try {
      await bootToMenu(mobile);
      await mobile.getByRole('button', { name: /Explore Mode/ }).click();
      await waitForFreeRoam(mobile);
      await expect(mobile.locator('#freeroam-ui')).toHaveClass(/touch/);
      await expect(mobile.locator('.fr-joystick')).toBeVisible();
      await expect(mobile.locator('.fr-look-zone')).toBeVisible();
      await expect(mobile.locator('.fr-touch-button.flashlight')).toBeVisible();
      await expect(mobile.locator('.fr-touch-button.interact')).toBeVisible();
      await expect(mobile.locator('.fr-rotate')).toBeHidden();

      const before = await mobile.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
      const stick = await mobile.locator('.fr-joystick').boundingBox();
      if (!stick || !before) throw new Error('mobile controls unavailable');
      const cdp = await mobileContext.newCDPSession(mobile);
      const stickX = stick.x + stick.width / 2;
      const stickY = stick.y + stick.height / 2;
      // Move and look at the same time with two independent touch points.
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [
          { x: stickX, y: stickY, id: 1 },
          { x: 560, y: 180, id: 2 },
        ],
      });
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          { x: stickX, y: stickY - 46, id: 1 },
          { x: 470, y: 180, id: 2 },
        ],
      });
      await mobile.waitForTimeout(750);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const after = await mobile.evaluate(() => window.__nightshift?.freeRoamState() ?? null);
      const dx = (after?.x ?? 0) - before.x;
      const dz = (after?.z ?? 0) - before.z;
      expect(dx * before.viewX + dz * before.viewZ).toBeGreaterThan(0.08);
      expect(
        Math.hypot((after?.viewX ?? 0) - before.viewX, (after?.viewZ ?? 0) - before.viewZ),
      ).toBeGreaterThan(0.05);
    } finally {
      await mobileContext.close();
    }
  });
});
