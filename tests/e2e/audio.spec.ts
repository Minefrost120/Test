import { expect, test, type Page } from '@playwright/test';
import { E2E_SETTINGS, waitForMenu } from './support';

const AUDIBLE = {
  ...E2E_SETTINGS,
  masterVolume: 0.72,
  musicVolume: 0.55,
  effectsVolume: 0.7,
  ambientVolume: 0.62,
  voiceVolume: 0.92,
  muted: false,
  reducedMotion: false,
};

async function bootAudible(page: Page): Promise<void> {
  await page.addInitScript((settings) => {
    try {
      if (!sessionStorage.getItem('nightshift.e2e.audio-seeded')) {
        localStorage.setItem('nightshift.afterhours.settings.v1', JSON.stringify(settings));
        sessionStorage.setItem('nightshift.e2e.audio-seeded', '1');
      }
    } catch {
      // ignore storage restrictions
    }
  }, AUDIBLE);
  await page.goto('/');
  await waitForMenu(page);
  await page.keyboard.press('Shift');
  await page.waitForFunction(() => window.__nightshift?.audio().ready === true, undefined, {
    timeout: 60_000,
  });
}

async function startAudibleNight(page: Page, night = 1, mode = 'campaign'): Promise<void> {
  if (night === 1) {
    await page.getByRole('button', { name: 'New Game' }).click();
    await expect(page.locator('.intro-screen')).toBeVisible();
    await page.getByRole('button', { name: 'Clock In' }).click();
  } else {
    await page.evaluate(async ({ value, mode: nightMode }) => {
      await window.__nightshift?.unlock();
      window.__nightshift?.startNight(value, nightMode);
    }, { value: night, mode });
  }
  await expect(page.locator('.hud-screen.is-visible')).toBeVisible({ timeout: 20_000 });
}

async function log(page: Page): Promise<string[]> {
  return page.evaluate(() => window.__nightshift?.audio().log ?? []);
}

test.describe('audio production', () => {
  test('unlocks on a gesture and starts positional menu ambience', async ({ page }) => {
    await bootAudible(page);
    const diag = await page.evaluate(() => window.__nightshift?.audio());
    expect(diag?.contextState).toBe('running');
    expect(diag?.assetCount).toBeGreaterThan(80);
    expect(diag?.loops).toEqual(
      expect.arrayContaining(['menu-drone', 'menu-hum', 'menu-music', 'menu-vent']),
    );
    expect(diag?.settings.voiceVolume).toBe(0.92);
    expect(diag?.activeSources).toBeLessThan(24);
    await page.evaluate(() => window.__nightshift?.clearAudioLog());
    await page.getByRole('button', { name: 'Settings' }).first().hover();
    await page.waitForFunction(() => (window.__nightshift?.audio().log ?? []).includes('uiHover'));
  });

  test('gives every office interaction its own sound without clipping the mixer', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page);
    await page.evaluate(() => window.__nightshift?.clearAudioLog());

    await page.keyboard.press('KeyA');
    await page.waitForTimeout(220);
    await page.keyboard.press('KeyA');
    await page.keyboard.press('KeyQ');
    await page.waitForTimeout(160);
    await page.keyboard.press('KeyQ');
    await page.waitForTimeout(160);
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
    await page.locator('.cam-item').nth(1).click();
    await page.keyboard.press('Space');
    await page.waitForTimeout(250);

    const entries = await log(page);
    expect(entries).toEqual(expect.arrayContaining(['buttonPress', 'doorOpen', 'doorClose', 'lightOn', 'monitorOpen', 'cameraSwitch', 'monitorClose']));
    expect(entries).toContain('doorSlam');
    const diag = await page.evaluate(() => window.__nightshift?.audio());
    expect(diag?.activeSources).toBeLessThanOrEqual(24);
  });

  test('plays the authored phone performance for Night 1 instead of silence or a synth cue', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page);
    await page.waitForFunction(() => window.__nightshift?.phone().active === true);
    await page.waitForFunction(() => (window.__nightshift?.phone().progress ?? 0) > 0, undefined, {
      timeout: 55_000,
    });
    const diag = await page.evaluate(() => window.__nightshift?.audio());
    expect(diag?.lastVoice).toBe('night-1-0');
    expect(diag?.voiceLoaded).toBeGreaterThan(0);
    expect(diag?.voiceMissing).toHaveLength(0);
    expect(diag?.log).toEqual(expect.arrayContaining(['phoneRing', 'voice:night-1-0']));
    await expect(page.locator('.hud-subtitle')).toHaveCSS('opacity', '1');
    await expect(page.locator('.hud-subtitle-text')).not.toBeEmpty();
    await expect(page.locator('.hud-subtitle-speaker')).toContainText('K. VOSS');
    expect(await page.evaluate(() => window.__nightshift?.phone().label)).toContain('ORIENTATION');
  });

  test('plays the recorded unscheduled-shift call on Night 6', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page, 6, 'night6');
    await page.waitForFunction(() => window.__nightshift?.phone().active === true);
    await page.waitForFunction(() => (window.__nightshift?.phone().progress ?? 0) > 0, undefined, {
      timeout: 65_000,
    });
    const diag = await page.evaluate(() => window.__nightshift?.audio());
    expect(diag?.lastVoice).toMatch(/^night-6-/);
    expect(diag?.log).toEqual(expect.arrayContaining(['phoneRing']));
    await expect(page.locator('.hud-subtitle-speaker')).not.toBeEmpty();
  });

  test('freezes the phone with the game clock while paused and resumes it', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page);
    await page.waitForFunction(() => window.__nightshift?.phone().active === true);
    await page.waitForFunction(() => (window.__nightshift?.phone().progress ?? 0) > 0, undefined, {
      timeout: 55_000,
    });
    await page.keyboard.press('Escape');
    await expect(page.locator('.pause-screen.is-visible')).toBeVisible();
    await page.waitForFunction(() => window.__nightshift?.audio().contextState === 'suspended');
    const pausedProgress = await page.evaluate(() => window.__nightshift?.phone().progress ?? 0);
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => window.__nightshift?.phone().progress ?? 0)).toBeCloseTo(
      pausedProgress,
      2,
    );
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await page.waitForFunction(() => window.__nightshift?.audio().contextState === 'running');
    await page.waitForFunction(
      (previous) => (window.__nightshift?.phone().progress ?? 0) !== previous,
      pausedProgress,
      { timeout: 8_000 },
    );
  });

  test('raises the vent warning and positional vent layers as Grimble reaches the office', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page, 3);
    await page.evaluate(() => window.__nightshift?.clearAudioLog());
    // Force the approach but let the AI make the real approach -> grille move,
    // so this exercises the transition path rather than forceStage('grille').
    await page.evaluate(() => window.__nightshift?.ventStage('approach'));
    await page.waitForFunction(
      () => (window.__nightshift?.audio().log ?? []).includes('ventWarning'),
      undefined,
      { timeout: 15_000 },
    );
    const entries = await log(page);
    expect(entries).toEqual(expect.arrayContaining(['ventWarning', 'ventImpact']));
    const approachWarnings = entries.filter((entry) => entry === 'ventWarning').length;
    await page.evaluate(() => window.__nightshift?.ventAdvanceTo('grille'));
    await page.waitForFunction(() => window.__nightshift?.ventState()?.stage === 'grille');
    await page.waitForTimeout(150);
    const grilleWarnings = (await log(page)).filter((entry) => entry === 'ventWarning').length;
    expect(grilleWarnings).toBeGreaterThan(approachWarnings);
    await page.evaluate(() => window.__nightshift?.ventSeal(true));
    await page.waitForTimeout(200);
    expect(await log(page)).toContain('ventShutter');
    expect(await page.evaluate(() => window.__nightshift?.ventState())).toMatchObject({
      sealed: true,
      stage: 'grille',
    });

    const positional = await page.evaluate(() => window.__nightshift?.audio().positionalLevels ?? []);
    expect(positional.filter((layer) => layer.loop && layer.bus === 'effects').length).toBeGreaterThan(0);
    expect(positional.filter((layer) => layer.loop && layer.bus === 'ambient').length).toBeGreaterThan(0);
    expect(positional.some((layer) => layer.bus === 'effects' && layer.baseVolume > 0.1)).toBe(true);
  });

  test('applies effects and ambient sliders to positional vent layers, not just one-shots', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page, 3);
    await page.evaluate(() => window.__nightshift?.ventStage('grille'));
    await page.waitForFunction(
      () => (window.__nightshift?.audio().log ?? []).includes('ventWarning'),
      undefined,
      { timeout: 15_000 },
    );

    await page.keyboard.press('Escape');
    await expect(page.locator('.pause-screen.is-visible')).toBeVisible();
    await page.getByRole('button', { name: 'Settings' }).first().click();
    const setRange = async (label: string, value: number) => {
      await page.getByLabel(label).evaluate((element, next) => {
        const input = element as HTMLInputElement;
        input.value = String(next);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);
    };
    await setRange('Effects volume', 0.2);
    await setRange('Environmental volume', 0.3);
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('.pause-screen.is-visible')).toBeVisible();
    // While paused the AudioContext is frozen, so bus gains only render after
    // the resume gesture; then the new slider values must reach live loops.
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await page.waitForFunction(() => window.__nightshift?.audio().contextState === 'running');
    await page.waitForTimeout(450);

    const diag = await page.evaluate(() => window.__nightshift?.audio());
    const effectsLayers = (diag?.positionalLevels ?? []).filter(
      (layer) => layer.loop && layer.bus === 'effects',
    );
    const ambientLayers = (diag?.positionalLevels ?? []).filter(
      (layer) => layer.loop && layer.bus === 'ambient',
    );
    expect(effectsLayers.length).toBeGreaterThan(0);
    expect(ambientLayers.length).toBeGreaterThan(0);
    expect(diag?.settings.effectsVolume).toBe(0.2);
    expect(diag?.settings.ambientVolume).toBe(0.3);
    // A phone call may be ducking the ambient/effects buses at this point in
    // the night; compare against the live bus gains rather than the raw slider.
    for (const layer of [...effectsLayers, ...ambientLayers]) {
      const busGain = layer.bus === 'effects' ? diag?.buses.effects : diag?.buses.ambient;
      expect(Math.abs(layer.effectiveVolume - layer.baseVolume * (busGain ?? 0))).toBeLessThan(0.005);
      expect(Math.abs(layer.gain - layer.baseVolume)).toBeLessThan(0.01);
    }
    expect(diag?.buses.effects ?? 1).toBeLessThanOrEqual(0.2);
    expect(diag?.buses.ambient ?? 1).toBeLessThanOrEqual(0.3);
  });

  test('drops room beds and ventilation into a sparse blackout', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page);
    await page.evaluate(() => window.__nightshift?.clearAudioLog());
    await page.evaluate(() => window.__nightshift?.power(0));
    await page.waitForFunction(
      () => (window.__nightshift?.audio().log ?? []).includes('powerDown'),
      undefined,
      { timeout: 10_000 },
    );
    await page.waitForTimeout(1400);
    const diag = await page.evaluate(() => window.__nightshift?.audio());
    expect(diag?.log).toEqual(expect.arrayContaining(['powerDown', 'powerOut']));
    expect(diag?.loops).not.toEqual(
      expect.arrayContaining(['office-ventilation', 'office-fan', 'office-hum', 'office-ambience']),
    );
    expect(diag?.positionalLevels.filter((layer) => layer.bus === 'ambient' && layer.loop)).toHaveLength(0);
  });

  test('stops an active call and clears its ducking when the power dies', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page);
    await page.waitForFunction(() => window.__nightshift?.phone().active === true);
    await page.waitForFunction(() => (window.__nightshift?.phone().progress ?? 0) > 0, undefined, {
      timeout: 55_000,
    });
    await page.evaluate(() => window.__nightshift?.power(0));
    await page.waitForFunction(
      () => (window.__nightshift?.audio().log ?? []).includes('powerDown'),
      undefined,
      { timeout: 10_000 },
    );
    const diag = await page.evaluate(() => window.__nightshift?.audio());
    expect(await page.evaluate(() => window.__nightshift?.phone().active)).toBe(false);
    expect(diag?.loops).not.toContain('phone-line');
    expect(diag?.buses.effects ?? 0).toBeGreaterThan(0.5);
    expect(diag?.buses.ambient ?? 0).toBeGreaterThan(0.4);
  });

  test('layers a character jumpscare and leaves no gameplay loops behind', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page);
    await page.evaluate(() => {
      window.__nightshift?.clearAudioLog();
      window.__nightshift?.kill();
    });
    await expect(page.locator('.death-screen')).toBeVisible({ timeout: 60_000 });
    const diag = await page.evaluate(() => window.__nightshift?.audio());
    expect(diag?.log).toEqual(
      expect.arrayContaining(['jumpscareBarnaby', 'jumpscareImpact', 'static']),
    );
    expect(diag?.loops).not.toEqual(
      expect.arrayContaining(['office-ventilation', 'phone-line', 'jumpscare-static']),
    );
    expect(diag?.activeVoices).toBe(0);
    expect(diag?.positionalSources).toBe(0);
  });

  test('rings in 6 AM, prints the receipt and leaves no gameplay loops', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page);
    await page.evaluate(() => window.__nightshift?.clearAudioLog());
    await page.evaluate(() => window.__nightshift?.finishNight());
    await expect(page.locator('.paycheck-screen.is-visible')).toBeVisible({ timeout: 30_000 });
    await page.waitForFunction(
      () => {
        const entries = window.__nightshift?.audio().log ?? [];
        return entries.includes('receiptCut') && entries.includes('stampThud');
      },
      undefined,
      { timeout: 15_000 },
    );
    const diag = await page.evaluate(() => window.__nightshift?.audio());
    expect(diag?.log).toEqual(
      expect.arrayContaining(['sixAm', 'victory', 'receiptPrint', 'receiptCut', 'stampThud']),
    );
    expect(diag?.loops).not.toEqual(
      expect.arrayContaining(['office-ventilation', 'office-fan', 'phone-line', 'vent-feed']),
    );
    expect(diag?.activeVoices).toBe(0);
    expect(diag?.positionalSources).toBe(0);
  });

  test('plays a recovered orientation tape through the archive reader', async ({ page }) => {
    await bootAudible(page);
    await startAudibleNight(page);
    await page.evaluate(() => window.__nightshift?.finishNight());
    await expect(page.locator('.paycheck-screen.is-visible')).toBeVisible({ timeout: 30_000 });
    await page.reload();
    await waitForMenu(page);
    await page.getByRole('button', { name: 'Extras' }).click();
    await page.waitForFunction(() => window.__nightshift?.audio().ready === true, undefined, {
      timeout: 60_000,
    });
    await expect(page.locator('.extras-screen.is-visible')).toBeVisible();
    await page.locator('.extras-tabs button').filter({ hasText: 'TAPES' }).click();
    const card = page.locator('.archive-card[data-entry="orientation_1"]');
    await expect(card).toBeVisible();
    await card.click();
    const play = page.getByRole('button', { name: 'Play tape' });
    await expect(play).toBeVisible();
    await page.evaluate(() => window.__nightshift?.clearAudioLog());
    await play.click();
    await expect(page.getByRole('button', { name: 'Stop tape' })).toBeVisible({ timeout: 30_000 });
    await page.waitForFunction(
      () => (window.__nightshift?.audio().log ?? []).some((entry) => entry.startsWith('voice:night-1-')),
      undefined,
      { timeout: 30_000 },
    );
    expect(await page.evaluate(() => window.__nightshift?.audio().activeVoices)).toBeGreaterThan(0);
  });

  test('persists independent voice, music, effects, ambient and mute settings', async ({ page }) => {
    await bootAudible(page);
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await expect(page.locator('.settings-screen.is-visible')).toBeVisible();

    const setRange = async (label: string, value: number) => {
      await page.getByLabel(label).evaluate((element, next) => {
        const input = element as HTMLInputElement;
        input.value = String(next);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);
    };
    await setRange('Music volume', 0.21);
    await setRange('Effects volume', 0.34);
    await setRange('Environmental volume', 0.56);
    await setRange('Voice volume', 0.67);
    await page.getByLabel('Mute all audio').check();
    await page.getByRole('button', { name: 'Done' }).click();
    await page.waitForTimeout(900);

    const muted = await page.evaluate(() => window.__nightshift?.audio());
    expect(muted?.settings).toMatchObject({
      musicVolume: 0.21,
      effectsVolume: 0.34,
      ambientVolume: 0.56,
      voiceVolume: 0.67,
      muted: true,
    });
    expect(muted?.settings.masterVolume).not.toBe(muted?.settings.voiceVolume);
    expect(muted?.buses.music).toBeCloseTo(0.21, 1);
    expect(muted?.buses.voice).toBeCloseTo(0.67, 1);
    expect(muted?.buses.effects).toBeCloseTo(0.34, 1);
    expect(muted?.buses.ambient).toBeCloseTo(0.448, 1);
    expect(muted?.masterGain).toBeCloseTo(0, 2);
    // Returning from a submenu stops all loops; the cached menu beds must be
    // rebuilt rather than mistaken for live ones.
    await page.waitForFunction(() =>
      ['menu-drone', 'menu-hum', 'menu-music', 'menu-vent'].every((id) =>
        (window.__nightshift?.audio().loops ?? []).includes(id),
      ),
    );

    await page.reload();
    await waitForMenu(page);
    const persisted = await page.evaluate(() => window.__nightshift?.audio());
    expect(persisted?.settings).toMatchObject({
      voiceVolume: 0.67,
      ambientVolume: 0.56,
      muted: true,
    });
    expect(persisted?.muted).toBe(true);
  });
});
