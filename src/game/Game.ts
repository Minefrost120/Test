import * as THREE from 'three';
import { GAME_CONFIG } from './GameConfig';
import { GameEvents } from './GameEvents';
import { GameLoop } from './GameLoop';
import { patchUi } from './GameState';
import type {
  CustomLevels,
  DeathInfo,
  EnemyId,
  GrimbleStage,
  GameMode,
  GamePhase,
  GameSettings,
  GraphicsPreset,
  NightNumber,
  RoomId,
  Side,
  StoryEnding,
  VictoryInfo,
} from './types';
import {
  SaveManager,
  SettingsManager,
  addCustomScore,
  applyNightCompletion,
  isNightUnlocked,
  registerDeath,
} from './SaveManager';
import { AudioManager } from './AudioManager';
import { AmbienceDirector } from '../audio/AmbienceDirector';
import { getAnimatronicVoiceClipIds, getAnnouncementVoiceClipIds, getNightVoiceClipIds, getTapeVoiceClipIds } from '../audio/VoiceLibrary';
import { InputManager } from './InputManager';
import { AssetManager } from './AssetManager';
import { World } from '../world/World';
import { Office } from '../office/Office';
import { OfficeControls } from '../office/OfficeControls';
import { SecurityCameraManager } from '../cameras/SecurityCameraManager';
import { CameraEffects } from '../cameras/CameraEffects';
import { CameraFeedRenderer } from '../cameras/CameraFeedRenderer';
import { EnemyManager } from '../enemies/EnemyManager';
import { Grimble } from '../enemies/Grimble';
import { VentNetwork } from '../world/VentNetwork';
import { DifficultyManager } from '../systems/DifficultyManager';
import { PowerManager } from '../systems/PowerManager';
import { PowerFailureController } from '../systems/PowerFailureController';
import { NightManager } from '../systems/NightManager';
import { AttackManager } from '../systems/AttackManager';
import { InteractionManager } from '../systems/InteractionManager';
import { AchievementManager } from '../systems/AchievementManager';
import { SecretsManager, type RareEvent } from '../systems/SecretsManager';
import { ScoreManager, type ScoreBreakdown } from '../systems/ScoreManager';
import { PhoneCallManager } from '../systems/PhoneCallManager';
import { StoryManager } from '../systems/StoryManager';
import { buildPayroll, type PayrollReceipt } from '../systems/Payroll';
import type { StoryEntry } from '../story/Lore';
import { PostProcessing } from '../effects/PostProcessing';
import { StaticEffect } from '../effects/StaticEffect';
import { GlitchEffect } from '../effects/GlitchEffect';
import { JumpscareEffect, type JumpscareSubject } from '../effects/JumpscareEffect';
import { MainMenu } from '../ui/MainMenu';
import { NightIntro } from '../ui/NightIntro';
import { NightSelectUI } from '../ui/NightSelectUI';
import { CustomNightUI } from '../ui/CustomNightUI';
import { ExtrasUI } from '../ui/ExtrasUI';
import { FreeRoamMenu } from '../ui/FreeRoamMenu';
import { SettingsUI } from '../ui/SettingsUI';
import { FreeRoamSaveManager } from '../freeroam/FreeRoamSave';
import { FreeRoamSession } from '../freeroam/FreeRoamSession';
import { PauseMenu } from '../ui/PauseMenu';
import { GameOverScreen } from '../ui/GameOverScreen';
import { VictoryScreen } from '../ui/VictoryScreen';
import { PaycheckScreen } from '../ui/PaycheckScreen';
import { HUD, type HudState } from '../ui/HUD';
import { OfficeUI } from '../ui/OfficeUI';
import { CameraUI } from '../ui/CameraUI';
import { DebugOverlay } from '../ui/DebugOverlay';

interface Session {
  night: NightNumber;
  mode: GameMode;
  customLevels?: CustomLevels;
  blocked: number;
  blackoutSurvived: boolean;
}

/**
 * Central game orchestrator. It owns the renderer, scene, managers and screens;
 * every state transition goes through this class, and simulation only runs in
 * explicitly valid phases. The menu uses a separate cheap scene.
 */
export class Game {
  private readonly events = new GameEvents();
  private readonly input = new InputManager();
  private readonly saves = new SaveManager();
  private readonly freeRoamSave = new FreeRoamSaveManager();
  private readonly assets = new AssetManager();
  private settings: GameSettings = SettingsManager.defaults();
  private audio!: AudioManager;
  private ambience!: AmbienceDirector;
  private renderer!: THREE.WebGLRenderer;
  private world!: World;
  private office!: Office;
  private officeControls!: OfficeControls;
  private grimble!: Grimble;
  private ventNetwork!: VentNetwork;
  private cameras!: SecurityCameraManager;
  private cameraEffects!: CameraEffects;
  private feedRenderer!: CameraFeedRenderer;
  private enemies!: EnemyManager;
  private difficulty!: DifficultyManager;
  private power!: PowerManager;
  private powerFailure!: PowerFailureController;
  private night!: NightManager;
  private attack!: AttackManager;
  private interaction!: InteractionManager;
  private achievements!: AchievementManager;
  private secrets!: SecretsManager;
  private story!: StoryManager;
  private score!: ScoreManager;
  private phone!: PhoneCallManager;
  private post!: PostProcessing;
  private staticEffect!: StaticEffect;
  private glitch!: GlitchEffect;
  private jumpscare!: JumpscareEffect;

  private hud!: HUD;
  private officeUI!: OfficeUI;
  private cameraUI!: CameraUI;
  private mainMenu!: MainMenu;
  private nightIntro!: NightIntro;
  private nightSelect!: NightSelectUI;
  private customUI!: CustomNightUI;
  private extrasUI!: ExtrasUI;
  private freeRoamMenu!: FreeRoamMenu;
  private settingsUI!: SettingsUI;
  private freeRoam: FreeRoamSession | null = null;
  private pauseMenu!: PauseMenu;
  private gameOver!: GameOverScreen;
  private victory!: VictoryScreen;
  private paycheck!: PaycheckScreen;
  private lastPayroll: PayrollReceipt | null = null;
  private lastStoryUnlocks: StoryEntry[] = [];
  private debug: DebugOverlay | null = null;

  private loop!: GameLoop;
  private phase: GamePhase = 'boot';
  private session: Session | null = null;
  private pendingNight: NightNumber = 1;
  private pendingMode: GameMode = 'campaign';
  private pendingLevels: CustomLevels | undefined;
  private pausedFrom: 'playing' | 'blackout' = 'playing';
  private settingsOrigin: 'menu' | 'pause' = 'menu';
  private subtitle: { speaker: string | null; text: string } | null = null;
  private lastDeath: DeathInfo | null = null;
  private lastVictory: VictoryInfo | null = null;
  private finishing = false;
  private simElapsed = 0;
  private uiTimer = 0;
  private fpsTimer = 0;
  private receiptTimers: number[] = [];
  private mediaGestureBound = false;
  private frameCount = 0;
  private kitchenFeedActive = false;
  private fps = 60;
  private booted = false;
  private unlocking = false;

  async boot(): Promise<void> {
    if (this.booted) return;
    this.booted = true;
    try {
      if (!supportsWebGL2()) {
        throw new Error(
          'This browser cannot start WebGL 2. Enable hardware acceleration or try a current version of Chrome, Edge, Firefox or Safari.',
        );
      }
      this.setBoot('Reading the building plans\u2026', 0.06);
      await this.assets.boot((progress, label) => this.setBoot(label, 0.1 + progress * 0.68));
      if (!this.assets.materials) throw new Error('Material library failed to initialise.');
      this.settings = SettingsManager.load();
      await this.saves.load();
      this.freeRoamSave.load();
      this.freeRoamSave.syncStoryUnlock(this.saves.data.completedNights.includes(6));
      patchUi({ settings: this.settings, save: this.saves.data });

      this.setBoot('Wiring the security office\u2026', 0.84);
      await yieldFrame();
      this.createRenderer();
      this.world = new World(this.assets.materials, this.assets.textures);
      this.audio = new AudioManager();
      this.audio.applySettings(this.settings);
      this.createSystems();
      this.createUi();
      this.createJumpscare();
      this.bindEvents();
      this.applySettings(this.settings, false);
      this.loop = new GameLoop(
        (dt) => this.update(dt),
        (dt) => this.render(dt),
      );
      this.onResize();
      window.addEventListener('resize', this.onResize);
      document.addEventListener('fullscreenchange', this.onResize);
      document.addEventListener('visibilitychange', this.onVisibilityChange);
      window.addEventListener('keydown', this.onGlobalKeyDown);
      window.addEventListener('pointerdown', this.onFirstGesture, { capture: true });
      window.addEventListener('keydown', this.onFirstGesture, { capture: true });
      document.addEventListener('pointerdown', this.onUiPointerDown, { capture: true });
      document.addEventListener('pointerover', this.onUiPointerOver, { capture: true });
      this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);

      this.setBoot('Opening the doors\u2026', 1);
      await yieldFrame();
      this.loop.start();
      this.showMenu(true);
      this.hideBoot();
      this.exposeDevApi();
    } catch (error) {
      console.error('[nightshift] boot failed', error);
      this.showFatal(error);
    }
  }

  private createRenderer(): void {
    const stage = document.getElementById('stage');
    if (!stage) throw new Error('The stage element is missing from the document.');
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.settings.performanceMode,
      powerPreference: this.settings.performanceMode ? 'default' : 'high-performance',
      stencil: false,
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x020305, 1);
    this.renderer.domElement.id = 'game-canvas';
    this.renderer.domElement.tabIndex = 0;
    stage.appendChild(this.renderer.domElement);
  }

  private createSystems(): void {
    const materials = this.assets.materials;
    if (!materials) throw new Error('Materials unavailable');
    this.cameras = new SecurityCameraManager(this.events);
    this.cameraEffects = new CameraEffects();
    this.office = new Office({
      materials,
      events: this.events,
      audio: this.audio,
      screenMaterial: this.cameraEffects.material,
    });
    this.world.scene.add(this.office.group);
    this.world.scene.add(this.office.camera);
    this.ventNetwork = new VentNetwork(materials);
    this.world.scene.add(this.ventNetwork.group);
    this.feedRenderer = new CameraFeedRenderer(
      this.renderer,
      this.cameras,
      this.cameraEffects,
      GAME_CONFIG.tablet.feedWidth,
      GAME_CONFIG.tablet.feedHeight,
    );
    this.difficulty = new DifficultyManager();
    this.power = new PowerManager(this.events);
    this.attack = new AttackManager(
      this.office,
      this.events,
      () => this.phase === 'playing' || this.phase === 'blackout',
    );
    this.interaction = new InteractionManager(this.office, this.cameras, this.power, this.events);
    this.powerFailure = new PowerFailureController(this.events);
    this.night = new NightManager(this.events);
    this.phone = new PhoneCallManager(this.audio, this.events);
    this.achievements = new AchievementManager(this.saves, this.events);
    this.secrets = new SecretsManager(this.saves, this.events);
    this.story = new StoryManager(this.saves);
    this.score = new ScoreManager();
    this.enemies = new EnemyManager({
      scene: this.world.scene,
      materials,
      events: this.events,
      audio: this.audio,
      office: this.office,
      cameras: this.cameras,
      difficulty: this.difficulty,
      graph: this.world.graph,
    });
    this.grimble = new Grimble({
      scene: this.world.scene,
      materials,
      events: this.events,
      audio: this.audio,
      onAttack: () => {
        if (this.phase === 'playing' || this.phase === 'blackout') {
          this.startJumpscare(this.grimble);
        }
      },
    });
    this.ambience = new AmbienceDirector(this.audio, this.world.scene);
    this.post = new PostProcessing(this.renderer, this.world.scene, this.office.camera);
    this.officeControls = new OfficeControls(
      this.input,
      this.office,
      this.renderer.domElement,
      {
        toggleDoor: (side) => this.interaction.toggleDoor(side),
        toggleLight: (side) => this.interaction.toggleLight(side),
        toggleTablet: () => this.interaction.toggleTablet(),
        toggleVent: () => this.interaction.toggleVent(),
        discoverSecret: (id) => void this.handleSecret(id),
        nextCamera: () => this.interaction.nextCamera(1),
        prevCamera: () => this.interaction.nextCamera(-1),
      },
      () => this.settings,
    );
  }

  private createUi(): void {
    const root = document.getElementById('ui-root');
    if (!root) throw new Error('The UI root element is missing from the document.');
    this.hud = new HUD(root, this.input);
    this.officeUI = new OfficeUI(root, this.input, {
      door: (side) => this.interaction.toggleDoor(side),
      light: (side) => this.interaction.toggleLight(side),
      tablet: () => this.interaction.toggleTablet(),
      vent: () => this.interaction.toggleVent(),
      pause: () => this.pauseGame(),
    });
    this.cameraUI = new CameraUI(
      root,
      this.cameras,
      (id) => this.interaction.selectCamera(id),
      this.input,
      {
        next: () => this.interaction.nextCamera(1),
        prev: () => this.interaction.nextCamera(-1),
        close: () => this.interaction.toggleTablet(),
      },
    );
    this.mainMenu = new MainMenu(root, {
      newGame: () => this.openIntro(1, 'campaign'),
      continueGame: () => this.continueCampaign(),
      nightSelect: () => this.openNightSelect(),
      customNight: () => this.openCustomNight(),
      extras: () => this.openExtras(),
      settings: () => this.openSettings('menu'),
      explore: () => this.startFreeRoam('explore', 1, false),
      aftermath: () => this.openFreeRoamStory(),
    });
    this.freeRoamMenu = new FreeRoamMenu(root, {
      start: (chapter, resume) => this.startFreeRoam('story', chapter, resume),
      restart: (chapter) => {
        this.freeRoamSave.resetChapter(chapter);
        this.startFreeRoam('story', chapter, false);
      },
      close: () => this.showMenu(),
    });
    this.nightIntro = new NightIntro(
      root,
      {
        start: () => this.beginPendingNight(),
        back: () => this.showMenu(),
      },
      this.input,
    );
    this.nightSelect = new NightSelectUI(root, {
      start: (night) => this.openIntro(night, night === 6 ? 'night6' : 'campaign'),
      close: () => this.showMenu(),
    });
    this.customUI = new CustomNightUI(root, {
      start: (levels) => this.beginNight(1, 'custom', levels),
      close: () => this.showMenu(),
    });
    this.extrasUI = new ExtrasUI(root, {
      close: () => this.showMenu(),
      startNight6: () => this.openIntro(6, 'night6'),
      tapePrepare: (entryId) => this.prepareTape(entryId),
      tapePlayLine: (entryId, index) => this.playTapeLine(entryId, index),
      tapeStop: () => {
        this.audio.stopVoiceSources(0.08);
        this.stopLoopIfPresent('archive-tape');
      },
      scareAudio: (id) => {
        if (!this.audio.isReady) return;
        const asset =
          id === 'barnaby'
            ? 'jumpscareBarnaby'
            : id === 'marlow'
              ? 'jumpscareMarlow'
              : id === 'pepper'
                ? 'jumpscarePepper'
                : id === 'vex'
                  ? 'jumpscareVex'
                  : 'grimbleScream';
        this.audio.play(asset, { volume: 0.85, bus: 'effects' });
      },
    });
    this.settingsUI = new SettingsUI(root, this.input, {
      onChange: (next) => this.applySettings(next, true),
      onClose: () => this.onSettingsClosed(),
    });
    this.pauseMenu = new PauseMenu(
      root,
      {
        resume: () => this.resumeGame(),
        restart: () => this.restartShift(),
        settings: () => this.openSettings('pause'),
        menu: () => this.showMenu(),
      },
      this.input,
    );
    this.gameOver = new GameOverScreen(root, {
      retry: () => this.retryShift(),
      menu: () => this.showMenu(),
    });
    this.victory = new VictoryScreen(root, {
      next: () => this.nextShift(),
      custom: () => {
        this.showMenu();
        this.openCustomNight();
      },
      menu: () => this.showMenu(),
    });
    this.paycheck = new PaycheckScreen(root, {
      next: () => this.nextShift(),
      custom: () => {
        this.showMenu();
        this.openCustomNight();
      },
      night6: () => this.openIntro(6, 'night6'),
      menu: () => this.showMenu(),
      sound: (kind) => this.playReceiptSound(kind),
    });
    this.staticEffect = new StaticEffect(root);
    this.glitch = new GlitchEffect(root);
    if (import.meta.env.DEV) this.debug = new DebugOverlay(root);
    this.hideAllScreens();
  }

  private createJumpscare(): void {
    this.jumpscare = new JumpscareEffect({
      scene: this.world.scene,
      camera: this.office.camera,
      office: this.office,
      audio: this.audio,
      glitch: this.glitch,
      staticEffect: this.staticEffect,
      events: this.events,
      getSettings: () => this.settings,
    });
  }

  private bindEvents(): void {
    this.input.on('restart', () => {
      if (this.phase === 'playing' || this.phase === 'blackout' || this.phase === 'paused') {
        this.restartShift();
      }
    });
    this.events.on('CAMERA_CHANGED', ({ cameraId }) => {
      if (this.phase === 'playing' || this.phase === 'blackout') {
        this.audio.play('cameraSwitch', { volume: 0.55, bus: 'effects' });
      }
      this.cameraUI.update(cameraId, this.office.tablet.isOpen());
      this.syncCameraAudio();
      this.publishState(true);
    });
    this.events.on('TABLET_OPENED', () => this.onTabletChanged(true));
    this.events.on('TABLET_CLOSED', () => this.onTabletChanged(false));
    this.events.on('HOUR_CHANGED', () => {
      this.audio.play('hourChime', { volume: 0.6, bus: 'effects' });
    });
    this.events.on('HINT', ({ text }) => this.hud.showHint(text));
    this.events.on('SUBTITLE', ({ speaker, text }) => {
      this.subtitle = text ? { speaker, text } : null;
    });
    this.events.on('POWER_WARNING', () => {
      this.hud.showHint(GAME_CONFIG.power.lowPowerMessage);
      this.audio.play('buzz', { volume: 0.2, bus: 'ambient' });
    });
    this.events.on('POWER_CRITICAL', () => {
      this.hud.showHint(GAME_CONFIG.power.criticalPowerMessage);
      this.audio.play('alarm', { volume: 0.18, bus: 'effects', rate: 0.8 });
    });
    this.events.on('POWER_FAILURE', () => {
      if (this.phase === 'playing') this.beginBlackout();
    });
    this.events.on('ATTACK_BLOCKED', ({ side }) => {
      if (this.session) {
        this.session.blocked += 1;
        this.achievements.evaluateBlocked(this.session.blocked);
      }
      this.office.addShake(0.08, 0.2);
      this.hud.showHint(
        side === 'left' ? 'The left door holds. Something withdraws.' : 'The right door holds. Something withdraws.',
      );
    });
    this.events.on('ENEMY_AT_DOOR', () => {
      this.office.addShake(0.03, 0.25);
    });
    this.events.on('PEPPER_SABOTAGE', () => {
      this.glitch.trigger(0.4, 0.3);
      this.staticEffect.flash(0.18, 0.9);
    });
    this.events.on('ENEMY_MOVED', ({ to }) => {
      if (to !== 'kitchen' || !this.audio.isReady) return;
      if (!this.office.tablet.isOpen() || this.cameras.getSelectedRoom() !== 'kitchen') return;
      this.audio.play('ventClang', { volume: 0.55, bus: 'ambient' });
      this.hud.showHint('Something metallic shifts behind the kitchen door.');
    });
    this.events.on('VEX_WARNING', ({ level }) => {
      if (level > 60) this.glitch.trigger(0.2, 0.2);
    });
    this.events.on('JUMPSCARE_STARTED', ({ enemyId }) => {
      if (this.phase !== 'playing' && this.phase !== 'blackout') return;
      if (enemyId === 'grimble') {
        this.startJumpscare(this.grimble);
        return;
      }
      const enemy = this.enemies.getEnemy(enemyId);
      if (enemy) this.startJumpscare(enemy);
    });
    this.events.on('ACHIEVEMENT_UNLOCKED', ({ name }) => {
      if (this.hud.isVisible) this.hud.toast('ACHIEVEMENT UNLOCKED', name);
    });
    this.events.on('SECRET_FOUND', ({ title }) => {
      if (this.hud.isVisible) this.hud.toast('SECRET RECOVERED', title);
      this.achievements.evaluateSecrets(this.saves.data.secrets);
      this.mainMenu.update(this.saves.data);
    });
    this.events.on('RARE_EVENT', ({ title }) => {
      if (this.hud.isVisible) this.hud.toast('UNEXPLAINED EVENT', title);
    });
    this.events.on('BLACKOUT_SURVIVED', () => {
      if (this.session) this.session.blackoutSurvived = true;
    });
  }

  /* ------------------------------------------------------------------ */
  /* Menu and screen flow                                                */
  /* ------------------------------------------------------------------ */

  private showMenu(first = false): void {
    const activeFreeRoam = this.freeRoam;
    this.freeRoam = null;
    activeFreeRoam?.dispose();
    this.freeRoamMenu?.hide();
    if (this.office) this.audio?.attachListener(this.office.camera);
    if (this.session && (this.phase === 'playing' || this.phase === 'blackout' || this.phase === 'paused')) {
      this.officeControls.disable();
    }
    if (this.jumpscare?.isActive()) this.jumpscare.cancel();
    this.audio?.resume();
    this.phase = 'menu';
    this.office?.setAudioSuspended(true);
    this.finishing = false;
    this.session = null;
    this.lastDeath = null;
    this.lastVictory = null;
    this.subtitle = null;
    this.settingsOrigin = 'menu';
    this.night?.stop();
    this.powerFailure?.reset();
    this.phone?.stop();
    this.office?.closeTablet();
    this.enemies?.setFrozen(true);
    this.grimble?.setFrozen(true);
    this.grimble?.setActiveAudio(false);
    this.grimble?.stopAudioLoops(0.2);
    this.enemies?.stopAudioLoops(0.2);
    this.grimble?.setVisible(false);
    this.stopLoopIfPresent('vent-feed');
    this.interaction?.setEnabled(false);
    this.officeControls?.disable();
    this.clearReceiptAudio();
    this.audio?.stopVoiceSources(0.1);
    this.audio?.stopAllSources(0.12);
    this.audio?.stopAllLoops(0.25);
    this.audio?.stopAllPositional(0.2, true);
    this.audio?.setDucked(false);
    this.stopLoopIfPresent('tablet-static');
    this.stopLoopIfPresent('phone-line');
    this.stopLoopIfPresent('blackout-heart');
    this.stopLoopIfPresent('jumpscare-static');
    this.stopLoopIfPresent('kitchen-feed');
    this.stopLoopIfPresent('archive-tape');
    this.cameraEffects?.clearHallucinations();
    this.hideAllScreens();
    this.freeRoamSave.syncStoryUnlock(this.saves.data.completedNights.includes(6));
    this.mainMenu.update(this.saves.data, this.freeRoamSave.data);
    this.mainMenu.show();
    this.loop?.setPaused(false);
    this.startMenuMusic();
    if (this.renderer) this.applySettings(this.settings, false, false);
    this.staticEffect?.setLevel(0);
    this.glitch?.clear();
    this.publishState(true);
    if (!first) {
      this.audio?.play('uiSelect', { volume: 0.4, bus: 'effects' });
    }
  }

  private continueCampaign(): void {
    const save = this.saves.data;
    const completedMax = save.completedNights
      .filter((night) => night <= 5)
      .sort((a, b) => a - b)
      .pop();
    let night: NightNumber = completedMax
      ? (Math.min(5, completedMax + 1) as NightNumber)
      : (Math.max(1, Math.min(5, save.highestNightStarted)) as NightNumber);
    if (!isNightUnlocked(save, night)) night = 1;
    this.openIntro(night, 'campaign');
  }

  private openIntro(night: NightNumber, mode: GameMode): void {
    if (mode === 'night6' && !this.saves.data.night6Unlocked) {
      this.showMenu();
      this.hud.toast('SHIFT UNAVAILABLE', 'Recover all three clippings first.');
      return;
    }
    if (mode === 'campaign' && !isNightUnlocked(this.saves.data, night)) {
      this.showMenu();
      return;
    }
    this.pendingNight = night;
    this.pendingMode = mode;
    this.pendingLevels = undefined;
    this.phase = 'intro';
    this.hideAllScreens();
    this.nightIntro.showNight(night, mode, this.saves.data);
    this.loop.setPaused(false);
    this.audio?.stopVoiceSources(0.08);
    this.audio?.play('introduction', { volume: 0.46, bus: 'effects' });
    this.startMenuMusic();
    this.publishState(true);
  }

  private beginPendingNight(): void {
    this.beginNight(this.pendingNight, this.pendingMode, this.pendingLevels);
  }

  private beginNight(night: NightNumber, mode: GameMode, customLevels?: CustomLevels): void {
    this.audio.resume();
    if (mode === 'night6' && !this.saves.data.night6Unlocked) {
      this.showMenu();
      return;
    }
    if (mode === 'custom' && !this.saves.data.customNightUnlocked) {
      this.showMenu();
      return;
    }
    if (mode === 'campaign' && !isNightUnlocked(this.saves.data, night)) {
      this.showMenu();
      return;
    }

    this.finishing = false;
    this.lastDeath = null;
    this.lastVictory = null;
    this.subtitle = null;
    this.simElapsed = 0;
    this.pendingLevels = customLevels;
    this.phase = 'playing';
    this.session = { night, mode, customLevels, blocked: 0, blackoutSurvived: false };
    this.hideAllScreens();
    this.officeControls.disable();
    this.interaction.setEnabled(false);
    this.office.reset();
    this.office.closeTablet();
    this.office.setVentStatus({
      stage: 'dormant',
      level: 0,
      sealed: false,
      alert: 'secure',
      activity: 0,
      canSeal: true,
      moving: false,
    });
    this.office.setAudioSuspended(false);
    this.office.setPowerOut(false);
    this.power.reset();
    this.interaction.setPowerOut(false);
    this.world.setBlackout(false);
    this.world.setPreset(this.effectiveGraphicsPreset());
    this.cameras.reset();
    this.powerFailure.reset();
    this.staticEffect.setLevel(0);
    this.glitch.clear();
    this.audio.setDucked(false);
    this.stopLoopIfPresent('tablet-static');
    this.stopLoopIfPresent('phone-line');
    this.stopLoopIfPresent('blackout-heart');
    this.stopLoopIfPresent('kitchen-feed');
    this.stopMenuMusic();
    this.audio.stopVoiceSources(0.12);
    this.audio.stopAllSources(0.12);
    this.audio.stopAllPositional(0.1);
    this.phone.stop();
    this.ambience.startGame(night);
    if (mode !== 'custom') this.phone.start(night);
    if (this.audio.isReady) {
      void this.audio.preloadVoiceIds([
        ...getAnimatronicVoiceClipIds('barnaby'),
        ...getAnimatronicVoiceClipIds('marlow'),
        ...getAnimatronicVoiceClipIds('pepper'),
        ...getAnimatronicVoiceClipIds('vex'),
        ...getAnimatronicVoiceClipIds('grimble'),
        ...getAnnouncementVoiceClipIds(),
      ]);
    }

    if (mode === 'custom') {
      this.difficulty.setCustomLevels(customLevels ?? { barnaby: 10, marlow: 10, pepper: 8, vex: 9, grimble: 8 });
    } else {
      this.difficulty.setNight(night);
    }
    const levels = this.difficulty.getLevels();
    this.enemies.reset(levels, night);
    this.grimble.reset(this.difficulty.getGrimbleLevel(), night);
    if (this.audio.isReady) this.grimble.setAudioReady();
    this.office.setVentStatus(this.grimble.getStatus(false));
    this.secrets.begin(night);
    void this.story
      .beginNight(night, mode)
      .then(async (entries) => {
        await this.syncDerivedSecrets();
        if (entries.length > 0) this.announceStory(entries);
        this.mainMenu.update(this.saves.data);
        if (this.phase === 'playing' || this.phase === 'blackout') this.publishState(true);
      })
      .catch((error: unknown) => console.error('[nightshift] story unlock failed', error));
    this.night.start(night, mode, this.settings.nightDuration, customLevels);
    this.office.syncClock(0, 0);
    this.officeControls.enable();
    this.interaction.setEnabled(true);
    this.loop.setPaused(false);
    this.hud.show();
    this.officeUI.show();
    this.cameraUI.hide();
    this.settingsOrigin = 'menu';
    this.hud.showHint(
      mode === 'custom'
        ? 'Custom Night. All five personalities are live.'
        : this.input.isTouchDevice()
          ? 'Tap the security tablet to check the cameras.'
          : `Press ${this.input.label('tablet')} to check the cameras.`,
    );
    const highest = Math.max(this.saves.data.highestNightStarted, night);
    void this.saves.commit({
      highestNightStarted: highest,
      lastPlayedAt: Date.now(),
    });
    this.publishState(true);
    if (this.audio.isReady) {
      this.audio.play('uiSelect', { volume: 0.55, bus: 'effects' });
    }
  }

  private openFreeRoamStory(): void {
    this.freeRoamSave.syncStoryUnlock(this.saves.data.completedNights.includes(6));
    if (!this.freeRoamSave.data.storyUnlocked) {
      this.hud.showHint('Story Mode unlocks after Night 6.');
      return;
    }
    this.hideAllScreens();
    this.phase = 'menu';
    this.freeRoamMenu.showStory(this.freeRoamSave.data);
    this.startMenuMusic();
    this.publishState(true);
  }

  private startFreeRoam(mode: 'explore' | 'story', chapter: 1 | 2 | 3, resume: boolean): void {
    if (this.phase === 'freeroam') return;
    if (mode === 'story') {
      this.freeRoamSave.syncStoryUnlock(this.saves.data.completedNights.includes(6));
      if (!this.freeRoamSave.data.storyUnlocked) {
        this.showMenu();
        this.hud.showHint('Complete Night 6 to unlock THE AFTERMATH.');
        return;
      }
      if (!this.freeRoamSave.data.chapters[chapter].unlocked) {
        this.showMenu();
        this.hud.showHint('Complete the previous chapter first.');
        return;
      }
    }
    this.hideAllScreens();
    this.mainMenu.hide();
    this.freeRoamMenu.hide();
    this.jumpscare?.cancel();
    this.officeControls?.disable();
    this.interaction?.setEnabled(false);
    this.office?.setAudioSuspended(true);
    this.office?.closeTablet();
    this.enemies?.setFrozen(true);
    this.grimble?.setFrozen(true);
    this.grimble?.setActiveAudio(false);
    this.stopMenuMusic();
    this.audio.stopVoiceSources(0.08);
    this.audio.stopAllSources(0.1);
    this.audio.stopAllLoops(0.12);
    this.audio.stopAllPositional(0.1, true);
    this.audio.setDucked(false);
    this.audio.resume();
    this.staticEffect.setLevel(0);
    this.glitch.clear();
    this.freeRoamSave.save();
    try {
      const session = new FreeRoamSession({
        mode,
        chapter,
        resume,
        renderer: this.renderer,
        audio: this.audio,
        materials: this.assets.materials!,
        settings: this.settings,
        save: this.freeRoamSave,
        callbacks: {
          onExit: () => {
            this.freeRoam = null;
            this.showMenu();
          },
          onStoryMenu: () => {
            this.freeRoam = null;
            this.showMenu();
            this.openFreeRoamStory();
          },
          onSettings: (next) => this.applySettings(next, true, false),
        },
      });
      this.freeRoam = session;
      this.phase = 'freeroam';
      this.loop.setPaused(false);
      this.onResize();
    } catch (error) {
      console.error('[nightshift] free-roam failed to start', error);
      this.freeRoam = null;
      this.showMenu();
      this.hud.showHint('The free-roam map could not be loaded. See the console for details.');
    }
  }

  private openNightSelect(): void {
    this.hideAllScreens();
    this.nightSelect.showSelect(this.saves.data);
    this.phase = 'menu';
    this.startMenuMusic();
    this.publishState(true);
  }

  private openCustomNight(): void {
    this.hideAllScreens();
    this.customUI.showCustom(this.saves.data);
    this.phase = 'menu';
    this.startMenuMusic();
    this.publishState(true);
  }

  private openExtras(): void {
    this.hideAllScreens();
    this.extrasUI.showExtras(this.saves.data, this.story.getState());
    this.phase = 'menu';
    this.startMenuMusic();
    this.publishState(true);
  }

  private openSettings(origin: 'menu' | 'pause'): void {
    this.settingsOrigin = origin;
    if (origin === 'pause') this.pauseMenu.hide();
    else this.hideAllScreens();
    this.settingsUI.open(this.settings);
    this.publishState(true);
  }

  private onSettingsClosed(): void {
    if (this.settingsOrigin === 'pause') {
      this.pauseMenu.showPause(this.currentNight(), this.currentMode());
      this.publishState(true);
    } else {
      this.showMenu();
    }
  }

  private pauseGame(): void {
    if (this.phase !== 'playing' && this.phase !== 'blackout') return;
    this.pausedFrom = this.phase;
    this.phase = 'paused';
    this.loop.setPaused(true);
    this.officeControls.disable();
    this.interaction.setEnabled(false);
    this.hud.hide();
    this.officeUI.hide();
    this.cameraUI.hide();
    this.audio.setDucked(true);
    this.audio.suspend();
    this.events.emit('GAME_PAUSED', undefined as never);
    this.pauseMenu.showPause(this.currentNight(), this.currentMode());
    this.publishState(true);
  }

  private resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = this.pausedFrom;
    this.pauseMenu.hide();
    this.loop.setPaused(false);
    this.officeControls.enable();
    this.interaction.setEnabled(true);
    this.hud.show();
    this.officeUI.show();
    if (this.office.tablet.isOpen()) {
      this.cameraUI.show();
      this.cameraUI.update(this.cameras.getSelectedId(), true);
    }
    this.audio.resume();
    this.audio.setDucked(false);
    this.events.emit('GAME_RESUMED', undefined as never);
    this.publishState(true);
  }

  private restartShift(): void {
    const session = this.session;
    if (!session) {
      this.showMenu();
      return;
    }
    this.pauseMenu.hide();
    this.phase = 'playing';
    this.loop.setPaused(false);
    this.beginNight(session.night, session.mode, session.customLevels);
  }

  private retryShift(): void {
    const session = this.session;
    this.gameOver.hide();
    if (!session) {
      this.openIntro(1, 'campaign');
      return;
    }
    this.beginNight(session.night, session.mode, session.customLevels);
  }

  private nextShift(): void {
    const victory = this.lastVictory;
    this.victory.hide();
    this.paycheck.hide();
    if (victory?.nextNight) {
      this.openIntro(victory.nextNight, 'campaign');
    } else {
      this.showMenu();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Night simulation                                                    */
  /* ------------------------------------------------------------------ */

  private update(dt: number): void {
    if (this.phase === 'freeroam') {
      this.freeRoam?.update(dt);
      return;
    }
    if (this.phase === 'jumpscare') {
      this.office.update(dt, this.settings);
      this.jumpscare.update(dt);
      return;
    }
    if (this.phase === 'menu' || this.phase === 'intro') {
      this.ambience?.update(dt, {
        night: this.pendingNight,
        ventActivity: 0,
        tabletOpen: false,
        powerOut: false,
      });
      return;
    }
    if (this.phase !== 'playing' && this.phase !== 'blackout') return;

    this.simElapsed += dt;
    const tick = this.night.update(dt);
    if (tick.finished) {
      void this.finishNight();
      return;
    }

    this.office.update(dt, this.settings);
    this.cameras.update(dt);
    this.world.update(dt, this.simElapsed);
    this.ventNetwork.setActivity(this.grimble.getStatus(this.office.isVentSealed()).activity);
    this.syncOfficeClock();

    if (this.phase === 'playing') {
      this.power.update(dt, {
        tabletOpen: this.office.tablet.isOpen(),
        doorsClosed:
          Number(this.office.doors.left.isDrawingPower()) +
          Number(this.office.doors.right.isDrawingPower()),
        lightsOn: Number(this.office.lights.left.isOn()) + Number(this.office.lights.right.isOn()),
        sealed: this.office.isVentSealed(),
      });
      if (this.phase === 'playing' && this.power.isOut()) this.beginBlackout();
      if (this.phase !== 'playing') return;

      this.updateVent(dt, false);
      if (this.phase !== 'playing') return;
      this.ambience.update(dt, {
        night: this.night.getNight(),
        ventActivity: this.grimble.getStatus(this.office.isVentSealed()).activity,
        tabletOpen: this.office.tablet.isOpen(),
        powerOut: false,
      });

      this.enemies.update(dt, {
        night: this.night.getNight(),
        clockRemaining: this.night.getRemainingSeconds(),
        powerOut: false,
        resolveAttack: (enemy) => {
          const outcome = this.attack.resolve(enemy);
          return outcome;
        },
      });
      if (this.phase !== 'playing') return;
      this.phone.update(dt);

      const rare = this.secrets.update(dt, {
        night: this.night.getNight(),
        tabletOpen: this.office.tablet.isOpen(),
        watchedRoom: this.cameras.getSelectedRoom(),
        selectedCamera: this.cameras.getSelectedId(),
      });
      if (rare) this.handleRareEvent(rare);
    } else if (this.phase === 'blackout') {
      this.updateVent(dt, true);
      if (this.phase !== 'blackout') return;
      this.ambience.update(dt, {
        night: this.night.getNight(),
        ventActivity: this.grimble.getStatus(this.office.isVentSealed()).activity,
        tabletOpen: false,
        powerOut: true,
      });
      this.powerFailure.update(dt);
      this.enemies.update(dt, {
        night: this.night.getNight(),
        clockRemaining: this.night.getRemainingSeconds(),
        powerOut: true,
        resolveAttack: () => 'blocked',
      });
    }
  }

  /** Vent AI and its office-side indicators share one authoritative snapshot. */
  private updateVent(dt: number, powerOut: boolean): void {
    if (!this.grimble) return;
    const sealed = this.office.isVentSealed();
    const status = this.grimble.getStatus(sealed);
    this.office.setVentStatus(status);
    this.grimble.update(dt, {
      sealed,
      powerOut,
      tabletOpen: this.office.tablet.isOpen(),
      watchedCamera: this.cameras.getSelectedId(),
    });
  }

  private syncOfficeClock(): void {
    const clock = this.night.getClock();
    const fraction = clock.hourSeconds > 0
      ? (clock.elapsedSeconds % clock.hourSeconds) / clock.hourSeconds
      : 0;
    this.office.syncClock(clock.hourIndex >= 6 ? 6 : clock.hourIndex, fraction);
  }

  private beginBlackout(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'blackout';
    this.power.setSuspended(false);
    this.interaction.setPowerOut(true);
    this.stopLoopIfPresent('kitchen-feed');
    this.office.setPowerOut(true);
    this.office.closeTablet();
    this.phone.stop();
    this.stopLoopIfPresent('phone-line');
    // Power loss takes the room beds and office ventilation with it. What
    // remains is the emergency layer: heartbeat, vents, and threat cues.
    this.ambience.stopGameplay(1.4);
    this.grimble.setFrozen(false);
    this.grimble.setActiveAudio(true);
    this.world.setBlackout(true);
    this.cameraUI.hide();
    this.audio.stopAllSources(0.12);
    this.audio.play('powerDown', { volume: 0.8, bus: 'effects' });
    this.audio.play('powerOut', { volume: 0.7, bus: 'effects', delay: 0.9 });
    this.staticEffect.flash(this.settings.reducedMotion ? 0.15 : 0.45, 0.7);
    this.glitch.trigger(this.settings.reducedMotion ? 0.2 : 0.7, 0.5);
    this.hud.showHint('Power exhausted. The office is dark.');
    this.events.emit('BLACKOUT_STARTED', undefined as never);
    this.powerFailure.begin(this.enemies.getActive(), {
      onWarning: () => {
        this.hud.showHint('Something is moving in the dark.');
        this.staticEffect.flash(0.12, 0.4);
        if (this.audio.isReady) {
          this.audio.startLoop('heartbeat', {
            id: 'blackout-heart',
            volume: 0.4,
            bus: 'ambient',
            rate: 0.9,
          });
        }
      },
      onAttack: (enemy) => {
        this.officeUI.update(this.officeUiState());
        this.startJumpscare(enemy);
      },
      onQuiet: () => {
        this.hud.showHint('The building settles. Nothing comes. Hold out until 6 AM.');
      },
    });
    this.publishState(true);
  }

  private async finishNight(): Promise<void> {
    if (this.finishing) return;
    this.finishing = true;
    const wasBlackout = this.phase === 'blackout' || this.power.isOut();
    const mode = this.night.getMode();
    const night = this.night.getNight();
    const powerRemaining = this.power.getPower();
    const elapsed = this.night.getElapsedSeconds();
    const levels = this.difficulty.getAllLevels();
    this.phase = 'victory';
    this.office.setAudioSuspended(true);
    this.night.stop();
    this.enemies.setFrozen(true);
    this.grimble.setFrozen(true);
    this.grimble.setActiveAudio(false);
    this.power.setSuspended(true);
    this.officeControls.disable();
    this.interaction.setEnabled(false);
    this.office.closeTablet();
    this.cameraUI.hide();
    this.hud.hide();
    this.officeUI.hide();
    this.phone.stop();
    this.stopLoopIfPresent('tablet-static');
    this.stopLoopIfPresent('kitchen-feed');
    this.stopLoopIfPresent('blackout-heart');
    this.powerFailure.cancel(wasBlackout);
    this.clearReceiptAudio();
    this.ambience.stopGameplay(1.1);
    this.enemies.stopAudioLoops(0.25);
    this.grimble.stopAudioLoops(0.25);
    this.audio.stopVoiceSources(0.2);
    this.audio.stopAllSources(0.12);
    this.audio.stopAllPositional(0.25, true);
    this.audio.stopAllLoops(1.4);
    this.staticEffect.flash(this.settings.reducedMotion ? 0.1 : 0.3, 1.1);
    this.audio.play('sixAm', { volume: 0.8, bus: 'effects' });
    this.audio.play('victory', { volume: 0.82, bus: 'music', delay: 0.9 });
    this.events.emit('PLAYER_SURVIVED', { night });
    this.publishState(true);

    try {
      let save = this.saves.data;
      if (mode === 'campaign') {
        // applyNightCompletion already increments shiftsCompleted.
        save = applyNightCompletion(save, night);
      } else if (mode === 'night6') {
        save = {
          ...save,
          completedNights: uniqueNumbers([...save.completedNights, 6]),
          night6Unlocked: true,
          endings: uniqueStrings([...save.endings, 'afterhours']),
          shiftsCompleted: save.shiftsCompleted + 1,
        };
      } else {
        save = { ...save, shiftsCompleted: save.shiftsCompleted + 1 };
      }
      save = {
        ...save,
        totalPlaySeconds: save.totalPlaySeconds + Math.round(elapsed),
        highestNightStarted: Math.max(save.highestNightStarted, night),
        lastPlayedAt: Date.now(),
      };
      await this.saves.save(save);

      await this.achievements.evaluateVictory({
        night,
        mode,
        powerRemaining,
        survivedBlackout: wasBlackout,
        customLevels: mode === 'custom' ? levels : undefined,
      });
      if (mode === 'night6') {
        await this.secrets.discover('ending_afterhours');
      }
      const storyUnlocks = await this.story.completeNight(night, mode);
      await this.syncDerivedSecrets();
      const ending = await this.resolveStoryEnding(night, mode);

      let score: ScoreBreakdown | undefined;
      if (mode === 'custom') {
        const scoreInput = {
          levels,
          survivedSeconds: elapsed,
          powerRemaining,
          victory: true,
          hoursSurvived: Math.min(6, Math.floor(elapsed / this.night.getClock().hourSeconds)),
          night,
        };
        score = this.score.compute(scoreInput);
        const record = this.score.buildRecord(scoreInput, score.total);
        await this.score.save(this.saves, record);
      }

      const finalSave = this.saves.data;
      const info: VictoryInfo = {
        night,
        mode,
        paycheck: mode === 'campaign' ? this.night.paycheck(powerRemaining) : 0,
        nextNight: mode === 'campaign' && night < 5 ? ((night + 1) as NightNumber) : null,
        alternate: mode === 'night6',
        customScore: score?.total,
        timeSurvived: elapsed,
        powerRemaining,
        ending,
      };
      this.lastVictory = info;
      this.lastStoryUnlocks = storyUnlocks;
      this.mainMenu.update(finalSave);
      if (mode === 'custom') {
        this.victory.showVictory(info, {
          save: finalSave,
          score,
          customLevels: mode === 'custom' ? levels : undefined,
        });
      } else {
        const payroll = buildPayroll({
          night,
          mode,
          powerRemaining,
          shiftsCompleted: finalSave.shiftsCompleted,
          archiveCount: finalSave.archive.length,
        });
        this.lastPayroll = payroll;
        this.paycheck.showPaycheck({
          receipt: payroll,
          info,
          save: finalSave,
          ending,
          unlocks: storyUnlocks,
          reducedMotion: this.settings.reducedMotion,
        });
      }
      this.events.emit('SAVE_UPDATED', undefined as never);
      this.publishState(true);
    } catch (error) {
      console.error('[nightshift] could not record shift completion', error);
      const info: VictoryInfo = {
        night,
        mode,
        paycheck: 0,
        nextNight: mode === 'campaign' && night < 5 ? ((night + 1) as NightNumber) : null,
        alternate: mode === 'night6',
        customScore: 0,
        timeSurvived: elapsed,
        powerRemaining,
        ending: null,
      };
      this.lastVictory = info;
      if (mode === 'custom') {
        this.victory.showVictory(info, { save: this.saves.data });
      } else {
        const payroll = buildPayroll({
          night,
          mode,
          powerRemaining,
          shiftsCompleted: this.saves.data.shiftsCompleted,
          archiveCount: this.saves.data.archive.length,
        });
        this.lastPayroll = payroll;
        this.paycheck.showPaycheck({
          receipt: payroll,
          info,
          save: this.saves.data,
          ending: null,
          unlocks: [],
          reducedMotion: this.settings.reducedMotion,
        });
      }
    } finally {
      this.finishing = false;
      this.loop.setPaused(true);
    }
  }

  private startJumpscare(subject: JumpscareSubject): void {
    if (this.phase === 'jumpscare' || this.phase === 'gameOver' || this.phase === 'victory') return;
    if (this.jumpscare.isActive()) return;
    this.phase = 'jumpscare';
    this.office.setAudioSuspended(true);
    this.night.stop();
    this.phone.stop();
    this.power.setSuspended(true);
    this.enemies.setFrozen(true);
    this.grimble.setFrozen(true);
    this.grimble.setActiveAudio(false);
    this.officeControls.disable();
    this.interaction.setEnabled(false);
    this.cameraUI.hide();
    this.hud.hide();
    this.officeUI.hide();
    this.pauseMenu.hide();
    this.office.closeTablet();
    this.stopLoopIfPresent('tablet-static');
    this.stopLoopIfPresent('phone-line');
    this.stopLoopIfPresent('kitchen-feed');
    this.stopLoopIfPresent('blackout-heart');
    this.stopLoopIfPresent('vent-feed');
    this.ambience.stopGameplay(0.35);
    this.enemies.stopAudioLoops(0.2);
    this.grimble.stopAudioLoops(0.2);
    this.audio.stopVoiceSources(0.12);
    this.audio.stopAllSources(0.12);
    this.audio.stopAllPositional(0.2, true);
    this.audio.stopAllLoops(0.3);
    subject.setState?.('JUMPSCARE');
    this.jumpscare.play(subject, () => {
      void this.handleDeath(subject);
    });
    this.publishState(true);
  }

  private async handleDeath(subject: JumpscareSubject): Promise<void> {
    if (this.phase === 'gameOver') return;
    const death: DeathInfo = {
      enemyId: subject.id,
      name: subject.name,
      hourLabel: this.night.getHourLabel(),
      night: this.night.getNight(),
      jumpscare: true,
    };
    this.lastDeath = death;
    this.phase = 'gameOver';
    this.events.emit('JUMPSCARE_FINISHED', { enemyId: subject.id });
    this.events.emit('PLAYER_DIED', death);
    const elapsed = this.night.getElapsedSeconds();
    let record = registerDeath(this.saves.data);
    record = {
      ...record,
      jumpscares: uniqueStrings([...record.jumpscares, subject.id]),
    };
    if (this.session?.mode === 'custom') {
      const levels = this.difficulty.getAllLevels();
      const scoreInput = {
        levels,
        survivedSeconds: elapsed,
        powerRemaining: this.power.getPower(),
        victory: false,
        hoursSurvived: Math.min(6, Math.floor(elapsed / this.night.getClock().hourSeconds)),
        night: this.night.getNight(),
      };
      const score = this.score.compute(scoreInput);
      record = addCustomScore(record, this.score.buildRecord(scoreInput, score.total));
    }
    try {
      await this.saves.save({
        ...record,
        totalPlaySeconds: record.totalPlaySeconds + Math.round(elapsed),
        highestNightStarted: Math.max(record.highestNightStarted, death.night),
      });
      this.mainMenu.update(this.saves.data);
    } catch (error) {
      console.error('[nightshift] death record failed', error);
    }
    this.audio.setDucked(false);
    this.stopLoopIfPresent('jumpscare-static');
    this.stopLoopIfPresent('blackout-heart');
    this.stopLoopIfPresent('tablet-static');
    this.stopLoopIfPresent('kitchen-feed');
    this.staticEffect.flash(this.settings.reducedMotion ? 0.12 : 0.4, 0.9);
    this.gameOver.showDeath(death, this.session?.mode ?? 'campaign');
    this.loop.setPaused(true);
    this.publishState(true);
  }

  /* ------------------------------------------------------------------ */
  /* Secrets, rare events and tablet                                     */
  /* ------------------------------------------------------------------ */

  private async handleSecret(id: string): Promise<void> {
    if (this.phase !== 'playing') return;
    const storyEntry = this.story.getEntry(id);
    if (storyEntry?.officeOnly) {
      const result = await this.story.discover(id, this.night.getNight());
      if (!result.ok) {
        this.hud.showHint(result.reason ?? 'The page will not come free.');
        return;
      }
      this.audio.play('paper', { volume: 0.55, bus: 'effects' });
      this.announceStory(result.entries);
      await this.syncDerivedSecrets();
      this.achievements.evaluateSecrets(this.saves.data.secrets);
      this.mainMenu.update(this.saves.data);
      this.hud.showHint('A company file slides free. Read it in Extras.');
      this.publishState(true);
      return;
    }
    if (this.secrets.isFound(id)) {
      this.hud.showHint('You already recovered this clipping.');
      return;
    }
    if (!this.secrets.canDiscoverClip(id, this.night.getNight())) {
      this.hud.showHint('The ink is too faded to read yet. Work another shift.');
      return;
    }
    const found = await this.secrets.discover(id);
    if (found) {
      this.audio.play('paper', { volume: 0.55, bus: 'effects' });
      this.hud.showHint('A clipping slides free. Read it in Extras.');
      this.achievements.evaluateSecrets(this.saves.data.secrets);
      this.mainMenu.update(this.saves.data);
      this.publishState(true);
    }
  }

  private async syncDerivedSecrets(): Promise<void> {
    for (const id of this.story.pendingSecrets()) {
      await this.secrets.discover(id);
    }
    this.mainMenu.update(this.saves.data);
  }

  private announceStory(entries: StoryEntry[]): void {
    if (entries.length === 0) return;
    this.lastStoryUnlocks = entries;
    if (!this.hud.isVisible) return;
    this.hud.toast('ARCHIVE UPDATED', entries[0].title);
    this.hud.showHint('New evidence has been filed to Extras.');
  }

  private async resolveStoryEnding(
    night: NightNumber,
    mode: GameMode,
  ): Promise<StoryEnding | null> {
    if (mode === 'custom') return null;
    if (mode === 'night6') {
      if (this.story.secretEndingReady()) {
        await this.secrets.discover('ending_sixth_guest');
        await this.saves.commit({
          endings: uniqueStrings([...this.saves.data.endings, 'sixth_guest']),
        });
        return 'sixth_guest';
      }
      return 'afterhours';
    }
    return night === 5 ? 'final' : null;
  }

  private handleRareEvent(event: RareEvent): void {
    switch (event.kind) {
      case 'figure':
        this.world.showApparition('main_stage', 9);
        this.audio.play('metalGroan', { volume: 0.35, bus: 'ambient' });
        void this.secrets.discover('rare_figure');
        break;
      case 'signal':
        this.cameras.sabotageCamera(this.cameras.getSelectedId(), 6);
        this.staticEffect.flash(0.25, 0.7);
        this.glitch.trigger(0.55, 0.5);
        this.audio.play('static', { volume: 0.4, bus: 'ambient' });
        void this.secrets.discover('rare_signal');
        break;
      case 'flicker':
        this.office.addShake(0.07, 0.4);
        this.staticEffect.flash(0.08, 0.9);
        this.audio.play('buzz', { volume: 0.35, bus: 'ambient' });
        break;
      case 'whisper':
        this.audio.play('whisper', { volume: 0.6, bus: 'ambient' });
        break;
      case 'face':
        this.cameraEffects.flashFace(2.4);
        this.staticEffect.flash(0.18, 0.75);
        this.audio.play('whisper', { volume: 0.32, bus: 'ambient' });
        void this.secrets.discover('secret_faces');
        break;
      case 'shadow':
        this.cameraEffects.castShadow(2.8);
        this.office.addShake(0.04, 0.5);
        this.audio.play('metalGroan', { volume: 0.22, bus: 'ambient' });
        break;
      case 'stare':
        this.cameraEffects.flashFace(1.7);
        this.cameraEffects.castShadow(1.2);
        this.world.showApparition(this.cameras.getSelectedRoom() ?? 'west_hall', 6);
        this.hud.showHint('Something in the feed turns to face the camera.');
        break;
      case 'room6':
        this.cameras.sabotageCamera(this.cameras.getSelectedId(), 5);
        this.cameraEffects.flashFace(2.8);
        this.staticEffect.flash(0.3, 0.9);
        this.glitch.trigger(0.6, 0.6);
        this.ambience.playRare('speaker');
        void this.secrets.discover('secret_room6');
        break;
      case 'laugh':
        this.ambience.playRare('child_laugh');
        break;
      case 'pipes':
        this.ambience.playRare('pipes');
        break;
      case 'speaker':
        this.ambience.playRare('speaker');
        break;
      case 'singing':
        this.ambience.playRare('singing');
        break;
      case 'steps':
        this.ambience.playRare('steps');
        break;
      default:
        break;
    }
    if (this.hud.isVisible) this.hud.toast('UNEXPLAINED EVENT', event.title);
    this.achievements.evaluateSecrets(this.saves.data.secrets);
  }

  private onTabletChanged(open: boolean): void {
    if (open) {
      this.cameraUI.update(this.cameras.getSelectedId(), true);
      this.cameraUI.show();
      if (this.audio.isReady && this.phase === 'playing') {
        this.audio.startLoop('static', {
          id: 'tablet-static',
          volume: 0.12,
          bus: 'ambient',
        });
      }
    } else {
      this.cameraUI.hide();
      this.stopLoopIfPresent('tablet-static');
    }
    this.syncCameraAudio();
    this.publishState(true);
  }

  /**
   * CAM05 is an audio-led feed: the picture is deliberately obstructed, so the
   * kitchen room tone and equipment clatter are mixed while it is selected.
   */
  private syncCameraAudio(): void {
    const kitchenSelected =
      this.phase === 'playing' &&
      this.office.tablet.isOpen() &&
      this.cameras.getSelectedRoom() === 'kitchen';
    if (kitchenSelected && this.audio.isReady) {
      this.audio.startLoop('kitchen', {
        id: 'kitchen-feed',
        volume: 0.34,
        bus: 'ambient',
      });
      if (!this.kitchenFeedActive) {
        this.kitchenFeedActive = true;
        const occupied = this.enemies
          .getSnapshots()
          .some((enemy) => enemy.room === 'kitchen' && enemy.isActive);
        if (occupied) {
          this.audio.play('ventClang', { volume: 0.55, bus: 'ambient' });
          this.hud.showHint('Something is moving in the kitchen. Listen.');
        }
      }
    } else {
      this.kitchenFeedActive = false;
      this.stopLoopIfPresent('kitchen-feed');
    }
    const ventSelected =
      this.phase === 'playing' &&
      this.office.tablet.isOpen() &&
      (this.cameras.getSelectedId() === 'CAM12' ||
        this.cameras.getSelectedId() === 'CAM13' ||
        this.cameras.getSelectedId() === 'CAM14');
    if (ventSelected && this.audio.isReady) {
      this.audio.startLoop('ventScrape', {
        id: 'vent-feed',
        volume: 0.24,
        bus: 'ambient',
        rate: 1,
      });
    } else {
      this.stopLoopIfPresent('vent-feed');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Rendering                                                           */
  /* ------------------------------------------------------------------ */

  private render(dt: number): void {
    if (this.phase === 'boot' || !this.renderer) return;
    if (this.phase === 'freeroam' && this.freeRoam) {
      this.freeRoam.render(this.renderer);
      return;
    }
    this.frameCount += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      const measured = this.frameCount / this.fpsTimer;
      if (Number.isFinite(measured) && measured > 0) this.fps = Math.round(measured);
      this.fpsTimer = 0;
      this.frameCount = 0;
    }

    this.staticEffect.update(dt);
    this.glitch.update(dt);

    if (this.phase === 'menu' || this.phase === 'intro') {
      this.world.updateMenu(dt);
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.world.menu.scene, this.world.menu.camera);
      this.syncInterface(dt);
      return;
    }

    const tabletVisible = this.office.tablet.isVisible();
    if (tabletVisible) {
      const camera = this.cameras.getSelectedCamera();
      const wasVisible = this.office.tablet.group.visible;
      this.feedRenderer.render(
        this.world.scene,
        camera,
        () => {
          this.office.tablet.group.visible = false;
        },
        () => {
          this.office.tablet.group.visible = wasVisible;
        },
      );
      this.cameraEffects.update(dt, {
        staticLevel: this.cameras.getStaticLevel(),
        obstructed: this.cameras.isObstructed(),
        sabotage: this.cameras.isBeingSabotaged(),
      });
      this.world.setFeedBoost(true);
    } else {
      this.world.setFeedBoost(false);
    }

    if (this.settings.performanceMode) {
      // Low-end path: skip the composer entirely. Tone mapping and colour
      // space conversion still happen in the WebGLRenderer output pass.
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.world.scene, this.office.camera);
    } else {
      this.post.setBrightness(this.settings.brightness);
      this.post.setGlitch(this.glitch.getIntensity());
      this.post.render(dt);
    }
    this.syncInterface(dt);
  }

  private syncInterface(dt: number): void {
    if (this.hud.isVisible) {
      const state = this.hudState();
      this.hud.update(state);
    }
    if (this.officeUI.isVisible) {
      this.officeUI.update(this.officeUiState());
    }
    if (this.cameraUI.isVisible) {
      this.cameraUI.update(this.cameras.getSelectedId(), this.office.tablet.isOpen());
      this.cameraUI.setPower(this.power.getPower());
    }
    this.uiTimer += dt;
    if (this.uiTimer >= 0.12) {
      this.publishState(false);
      this.uiTimer = 0;
    }
    if (this.debug?.isVisible()) {
      this.debug.update({
        fps: this.fps,
        night: this.currentNight(),
        mode: this.currentMode(),
        hour: this.night.getHourLabel(),
        phase: this.phase,
        power: this.power.getPower(),
        drain: this.power.getDrain(),
        usage: this.power.getUsageLevel(),
        tabletOpen: this.office.tablet.isOpen(),
        doorLeft: this.office.doors.left.state,
        doorRight: this.office.doors.right.state,
        enemies: this.enemies.getSnapshots(),
        extra: this.powerFailure.isActive()
          ? `BLACKOUT  target:${this.powerFailure.getTarget()?.def.id ?? 'none'}  stage:${this.powerFailure.getStage()}`
          : `VENT ${this.grimble.getStage()}  ALERT ${this.office.getVentStatus().alert}  SEALED ${this.office.isVentSealed() ? 'YES' : 'NO'}`,
      });
    }
  }

  private hudState(): HudState {
    const status = this.power.status();
    const subtitle =
      this.settings.subtitles && this.subtitle
        ? {
            speaker: this.subtitle.speaker,
            text: this.subtitle.text,
            progress: this.phone.getProgress(),
          }
        : null;
    return {
      night: this.currentNight(),
      mode: this.currentMode(),
      hourLabel: this.night.getHourLabel(),
      clockProgress: this.night.getHourProgress(),
      power: status.power,
      drain: status.drain,
      usage: this.power.getUsageLevel(),
      powerState: status.state,
      doorLeft: this.office.doors.left.state,
      doorRight: this.office.doors.right.state,
      lightLeft: this.office.lights.left.isOn(),
      lightRight: this.office.lights.right.isOn(),
      tabletOpen: this.office.tablet.isOpen(),
      cameraName: this.cameras.getCameraName(this.cameras.getSelectedId()),
      cameraSignal: this.cameras.getSignalStatus(),
      hint: '',
      subtitle,
      animation: this.phase === 'blackout' ? 1 : 0,
      vent: this.office.getVentStatus(),
    };
  }

  private officeUiState() {
    return {
      powerOut: this.phase === 'blackout' || this.power.isOut(),
      tabletOpen: this.office.tablet.isOpen(),
      doorLeft: this.office.doors.left.state,
      doorRight: this.office.doors.right.state,
      lightLeft: this.office.lights.left.isOn(),
      lightRight: this.office.lights.right.isOn(),
      blackout: this.phase === 'blackout',
      warning: this.powerFailure.isWarning(),
      ventSealed: this.office.isVentSealed(),
      ventAlert: this.office.getVentStatus().alert,
      ventStage: this.office.getVentStatus().stage,
      ventCanSeal: this.office.getVentStatus().canSeal,
    };
  }

  private publishState(force: boolean): void {
    if (!force) {
      this.uiTimer = 0;
    }
    const status = this.power.status();
    patchUi({
      phase: this.phase,
      mode: this.currentMode(),
      night: this.currentNight(),
      hourLabel: this.night.getHourLabel(),
      clockProgress: this.night.getHourProgress(),
      power: status.power,
      powerDrain: status.drain,
      usageLevel: this.power.getUsageLevel(),
      powerState: status.state,
      blackout: this.phase === 'blackout',
      doorLeft: this.office.doors.left.state,
      doorRight: this.office.doors.right.state,
      lightLeft: this.office.lights.left.isOn(),
      lightRight: this.office.lights.right.isOn(),
      tabletOpen: this.office.tablet.isOpen(),
      ventSealed: this.office.isVentSealed(),
      ventStage: this.office.getVentStatus().stage,
      ventAlert: this.office.getVentStatus().alert,
      ventActivity: this.office.getVentStatus().activity,
      ventLevel: this.difficulty.getGrimbleLevel(),
      cameraId: this.cameras.getSelectedId(),
      cameraName: this.cameras.getCameraLabel(this.cameras.getSelectedId()),
      cameraStatic: this.cameras.getStaticLevel() > 0.25,
      subtitle: this.subtitle?.text ?? null,
      subtitleSpeaker: this.subtitle?.speaker ?? null,
      subtitleProgress: this.phone.getProgress(),
      death: this.lastDeath,
      victory: this.lastVictory,
      customLevels: this.difficulty.getAllLevels(),
      save: this.saves.data,
      settings: this.settings,
      fps: this.fps,
      debugVisible: this.debug?.isVisible() ?? false,
      bootMessage: 'Online',
    });
  }

  /* ------------------------------------------------------------------ */
  /* Settings, audio, resize and input                                   */
  /* ------------------------------------------------------------------ */

  /** Performance mode owns one effective preset; every render path uses it. */
  private effectiveGraphicsPreset(): GraphicsPreset {
    return this.settings.performanceMode ? 'LOW' : this.settings.graphicsPreset;
  }

  private applySettings(next: GameSettings, persist: boolean, notifyFreeRoam = true): void {
    this.settings = { ...next, bindings: { ...next.bindings } };
    this.input.applySettings(this.settings);
    this.audio?.applySettings(this.settings);
    if (persist) SettingsManager.save(this.settings);
    if (this.officeUI) this.officeUI.refreshBindings();
    this.cameraUI?.refreshBindings();
    this.pauseMenu?.refreshBindings();
    if (!this.renderer) return;
    if (this.phase === 'freeroam' && this.freeRoam) {
      if (notifyFreeRoam) this.freeRoam.applySettings(this.settings);
      this.patchSettings();
      return;
    }
    const presetName = this.effectiveGraphicsPreset();
    const preset = GAME_CONFIG.graphics.presets[presetName];
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.toneMappingExposure = this.settings.performanceMode
      ? 1.08 * this.settings.brightness
      : 1.08;
    this.world?.setPreset(presetName);
    this.post?.setPreset(presetName);
    this.post?.setBrightness(this.settings.brightness);
    document.body.classList.toggle('performance-mode', this.settings.performanceMode);
    document.body.dataset.performance = this.settings.performanceMode ? 'on' : 'off';
    this.onResize();
    this.patchSettings();
    if (persist) this.events.emit('SETTINGS_CHANGED', { key: 'all' });
  }

  private patchSettings(): void {
    patchUi({ settings: this.settings, save: this.saves.data });
  }

  private onResize = (): void => {
    if (!this.renderer) return;
    const width = Math.max(320, window.innerWidth);
    const height = Math.max(240, window.innerHeight);
    if (this.phase === 'freeroam' && this.freeRoam) {
      this.freeRoam.resize(width, height);
      return;
    }
    const presetName = this.effectiveGraphicsPreset();
    const preset = GAME_CONFIG.graphics.presets[presetName];
    const qualityScale = this.settings.performanceMode
      ? Math.min(this.settings.resolutionScale, 0.75)
      : this.settings.resolutionScale;
    const ratio = Math.max(
      0.5,
      Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap) * qualityScale,
    );
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height);
    this.office.camera.aspect = width / height;
    this.office.camera.updateProjectionMatrix();
    // The physical tablet is held at a fixed distance. Scale it down on narrow
    // portrait screens so the screen mesh is not cropped by the horizontal FOV.
    const aspect = width / height;
    const tabletScale = aspect < 1.35 ? Math.max(0.5, aspect / 1.35) : 1;
    this.office.tablet.group.scale.setScalar(tabletScale);
    this.world.menu.setAspect(width / height);
    this.post.setSize(width, height, ratio);
    const feedScale = this.settings.performanceMode
      ? Math.min(preset.feedScale, 0.5)
      : preset.feedScale;
    this.feedRenderer.setSize(
      Math.round(GAME_CONFIG.tablet.feedWidth * feedScale),
      Math.round(GAME_CONFIG.tablet.feedHeight * feedScale),
    );
  };

  private async prepareTape(entryId: string): Promise<number[]> {
    const ids = getTapeVoiceClipIds(entryId);
    if (!this.audio.isReady) return ids.map(() => 2.4);
    await this.audio.preloadVoiceIds(ids.filter((id): id is string => Boolean(id)));
    return ids.map((id) => (id ? Math.max(1.2, this.audio.getVoiceDuration(id)) : 2.4));
  }

  private playTapeLine(entryId: string, index: number): void {
    if (!this.audio.isReady) return;
    const id = getTapeVoiceClipIds(entryId)[index];
    if (!id) return;
    this.audio.playVoiceClip(id, { kind: 'tape', volume: 0.88, bus: 'voice' });
  }

  private playReceiptSound(kind: 'print' | 'stamp' | 'cut'): void {
    if (!this.audio.isReady) return;
    if (kind === 'print') {
      this.clearReceiptAudio();
      this.audio.startLoop('receiptMotor', {
        id: 'receipt-motor',
        volume: 0.24,
        bus: 'effects',
        fadeSeconds: 0.15,
      });
      this.audio.startLoop('receiptHum', {
        id: 'receipt-hum',
        volume: 0.08,
        bus: 'effects',
        fadeSeconds: 0.3,
      });
      this.audio.play('receiptPrint', { volume: 0.52, bus: 'effects' });
      this.receiptTimers.push(
        window.setTimeout(() => {
          this.audio.play('receiptPrint', { volume: 0.36, bus: 'effects', rate: 0.92 });
        }, 900),
        window.setTimeout(() => {
          this.audio.play('receiptPrint', { volume: 0.28, bus: 'effects', rate: 0.85 });
        }, 1850),
      );
      return;
    }
    if (kind === 'cut') {
      this.audio.play('receiptCut', { volume: 0.65, bus: 'effects' });
      this.audio.stopLoop('receipt-motor', 0.2);
      this.audio.stopLoop('receipt-hum', 0.2);
      this.clearReceiptTimers();
      return;
    }
    this.audio.play('stampThud', { volume: 0.62, bus: 'effects' });
    this.audio.stopLoop('receipt-motor', 0.2);
    this.audio.stopLoop('receipt-hum', 0.2);
    this.clearReceiptTimers();
  }

  private clearReceiptTimers(): void {
    for (const timer of this.receiptTimers) window.clearTimeout(timer);
    this.receiptTimers.length = 0;
  }

  private clearReceiptAudio(): void {
    this.clearReceiptTimers();
    if (!this.audio) return;
    if (this.audio.isLoopPlaying('receipt-motor')) this.audio.stopLoop('receipt-motor', 0.2);
    if (this.audio.isLoopPlaying('receipt-hum')) this.audio.stopLoop('receipt-hum', 0.2);
  }

  private startMenuMusic(): void {
    if (!this.audio.isReady) return;
    if (this.phase !== 'menu' && this.phase !== 'intro') return;
    this.ambience.startMenu();
  }

  private stopMenuMusic(): void {
    this.ambience?.stopMenuBed();
  }

  private stopLoopIfPresent(id: string): void {
    if (!this.audio) return;
    if (this.audio.isLoopPlaying(id)) this.audio.stopLoop(id, 0.25);
  }

  private onFirstGesture = (): void => {
    if (this.audio.isReady && this.unlocking) return;
    if (this.unlocking) return;
    this.unlocking = true;
    void this.audio
      .unlock()
      .then(() => {
        if (!this.audio.isReady) {
          this.unlocking = false;
          return;
        }
        this.audio.applySettings(this.settings);
        if (this.freeRoam) this.freeRoam.onAudioReady();
        else this.audio.attachListener(this.office.camera);
        this.office.setAudioReady();
        this.enemies.setAudioReady();
        this.grimble.setAudioReady();
        if (this.phase === 'menu' || this.phase === 'intro') {
          this.ambience.startMenu();
          if (this.phase === 'intro') {
            this.audio.play('introduction', { volume: 0.46, bus: 'effects' });
          }
        } else if (this.session) {
          this.ambience.startGame(this.session.night);
        }
        void this.audio.preloadVoiceIds([
          ...getAnimatronicVoiceClipIds('barnaby'),
          ...getAnimatronicVoiceClipIds('marlow'),
          ...getAnimatronicVoiceClipIds('pepper'),
          ...getAnimatronicVoiceClipIds('vex'),
          ...getAnimatronicVoiceClipIds('grimble'),
          ...getAnnouncementVoiceClipIds(),
        ]);
        this.syncCameraAudio();
        this.freeRoamSave.save();
        window.removeEventListener('pointerdown', this.onFirstGesture, { capture: true });
        window.removeEventListener('keydown', this.onFirstGesture, { capture: true });
        this.startMenuMusic();
      })
      .finally(() => {
        this.unlocking = false;
      });
  };

  private onUiPointerDown = (event: PointerEvent): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.closest('button')) return;
    if (!this.audio?.isReady) return;
    this.audio.play('uiClick', { volume: 0.3, bus: 'effects' });
  };

  private onUiPointerOver = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const button = target.closest('button');
    if (!button) return;
    if (event.relatedTarget instanceof Node && button.contains(event.relatedTarget)) return;
    if (!this.audio?.isReady) return;
    this.audio.play('uiHover', { volume: 0.16, bus: 'effects' });
  };

  private onGlobalKeyDown = (event: KeyboardEvent): void => {
    if (this.phase === 'freeroam') return;
    if (event.code === this.input.getBinding('debug') && import.meta.env.DEV) {
      event.preventDefault();
      const visible = this.debug?.toggle() ?? false;
      patchUi({ debugVisible: visible });
      return;
    }
    if (this.paycheck?.isVisible) {
      if (event.code === 'Space' || event.code === 'Enter' || event.code === 'NumpadEnter') {
        event.preventDefault();
        this.paycheck.advance();
        return;
      }
      if (event.code === this.input.getBinding('pause') || event.code === 'Escape') {
        event.preventDefault();
        this.showMenu();
        return;
      }
      return;
    }
    const pauseBinding = this.input.getBinding('pause');
    if (event.code !== pauseBinding && event.code !== 'Escape') return;
    if (this.settingsUI?.isVisible) {
      event.preventDefault();
      this.settingsUI.close();
      return;
    }
    if (this.extrasUI?.isVisible && this.extrasUI.isReading()) {
      event.preventDefault();
      this.extrasUI.closeReader();
      return;
    }
    if (this.extrasUI?.isVisible || this.nightSelect?.isVisible || this.customUI?.isVisible) {
      event.preventDefault();
      this.showMenu();
      return;
    }
    if (this.nightIntro?.isVisible) {
      event.preventDefault();
      this.showMenu();
      return;
    }
    if (this.pauseMenu?.isVisible) {
      if (event.code !== pauseBinding) return;
      event.preventDefault();
      this.resumeGame();
      return;
    }
    if (this.phase === 'playing' || this.phase === 'blackout') {
      // Gameplay pause is the configured binding only; Escape remains a menu
      // shortcut for the other screens.
      if (event.code !== pauseBinding) return;
      event.preventDefault();
      this.pauseGame();
    }
  };

  private onVisibilityChange = (): void => {
    if (document.hidden && (this.phase === 'playing' || this.phase === 'blackout')) {
      this.pauseGame();
    }
  };

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    this.showFatal(
      new Error('The graphics context was lost. Reload the page to try again. Progress up to your last completed night is saved.'),
    );
  };

  private currentNight(): NightNumber {
    return this.session?.night ?? this.night?.getNight() ?? this.pendingNight;
  }

  private currentMode(): GameMode {
    return this.session?.mode ?? this.night?.getMode() ?? this.pendingMode;
  }

  private hideAllScreens(): void {
    this.mainMenu.hide();
    this.nightIntro.hide();
    this.nightSelect.hide();
    this.customUI.hide();
    this.extrasUI.hide();
    this.freeRoamMenu?.hide();
    this.settingsUI.hide();
    this.pauseMenu.hide();
    this.gameOver.hide();
    this.victory.hide();
    this.paycheck?.hide();
    this.hud.hide();
    this.officeUI.hide();
    this.cameraUI.hide();
  }

  /** Development-only hooks used by Playwright to exercise win/lose flows. */
  private exposeDevApi(): void {
    if (!import.meta.env.DEV) return;
    const target = window as unknown as {
      __nightshift?: {
        finishNight: () => void;
        kill: () => void;
        unlock: () => Promise<void>;
        unlockStory: () => Promise<void>;
        startExplore: () => void;
        startStory: (chapter: 1 | 2 | 3, resume?: boolean) => void;
        freeRoamUnlockAll: () => void;
        freeRoamState: () => ReturnType<FreeRoamSession['debugState']> | null;
        freeRoamTeleport: (x: number, z: number) => void;
        freeRoamVisit: (roomId: string) => void;
        freeRoamInteract: () => void;
        freeRoamUse: (id: string) => void;
        freeRoamFlag: (flag: string) => void;
        freeRoamEnding: (id: 'escape' | 'coverup' | 'truth' | 'hidden') => void;
        freeRoamSkip: () => void;
        freeRoamKill: () => void;
        freeRoamFreezeHunters: () => void;
        exitFreeRoam: () => void;
        secret: (id: string) => void;
        startNight: (night: number, mode?: GameMode) => void;
        look: (dx: number, dy: number) => void;
        view: () => { yaw: number; pitch: number };
        quality: () => {
          preset: GraphicsPreset;
          performanceMode: boolean;
          pixelRatio: number;
          composer: boolean;
        };
        power: (value: number) => void;
        ventStage: (stage: GrimbleStage) => void;
        ventSeal: (sealed: boolean) => void;
        ventState: () => { stage: GrimbleStage; sealed: boolean; alert: string };
        ventAdvanceTo: (stage: GrimbleStage) => void;
        receipt: () => PayrollReceipt | null;
        archiveIds: () => string[];
        discoverFile: (id: string) => void;
        storyState: () => ReturnType<StoryManager['getState']>;
        audio: () => ReturnType<AudioManager['getDiagnostics']>;
        clearAudioLog: () => void;
        phone: () => { active: boolean; label: string; progress: number };
        resume: () => void;
        debugToggle: () => void;
      };
    };
    target.__nightshift = {
      finishNight: () => void this.finishNight(),
      kill: () => {
        const enemy = this.enemies.getEnemy('barnaby');
        if (!enemy) return;
        // Automated browsers may have emitted a visibility pause; resume so the
        // full jumpscare/death sequence can be observed.
        this.loop.setPaused(false);
        this.startJumpscare(enemy);
      },
      unlock: async () => {
        await this.saves.commit({
          unlockedNights: [1, 2, 3, 4, 5],
          customNightUnlocked: true,
          night6Unlocked: true,
        });
        this.mainMenu.update(this.saves.data);
        this.publishState(true);
      },
      unlockStory: async () => {
        const completed = uniqueNumbers([...this.saves.data.completedNights, 1, 2, 3, 4, 5, 6]);
        await this.saves.commit({
          unlockedNights: [1, 2, 3, 4, 5],
          completedNights: completed,
          customNightUnlocked: true,
          night6Unlocked: true,
        });
        this.freeRoamSave.syncStoryUnlock(true);
        this.freeRoamSave.save();
        this.mainMenu.update(this.saves.data, this.freeRoamSave.data);
        this.publishState(true);
      },
      startExplore: () => {
        this.loop.setPaused(false);
        this.startFreeRoam('explore', 1, false);
      },
      startStory: (chapter, resume = false) => {
        this.loop.setPaused(false);
        this.startFreeRoam('story', chapter, resume);
      },
      freeRoamUnlockAll: () => {
        this.freeRoamSave.syncStoryUnlock(true);
        for (const chapter of [1, 2, 3] as const) this.freeRoamSave.unlockChapter(chapter);
        this.freeRoamSave.save();
        this.mainMenu.update(this.saves.data, this.freeRoamSave.data);
      },
      freeRoamState: () => this.freeRoam?.debugState() ?? null,
      freeRoamTeleport: (x, z) => this.freeRoam?.debugTeleport(x, z),
      freeRoamVisit: (roomId) => this.freeRoam?.debugVisit(roomId),
      freeRoamInteract: () => this.freeRoam?.debugInteract(),
      freeRoamUse: (id) => this.freeRoam?.debugUse(id),
      freeRoamFlag: (flag) => this.freeRoam?.debugSetFlag(flag),
      freeRoamEnding: (id) => this.freeRoam?.debugEnding(id),
      freeRoamSkip: () => this.freeRoam?.debugSkipCinematic(),
      freeRoamKill: () => this.freeRoam?.debugKill(),
      freeRoamFreezeHunters: () => this.freeRoam?.debugFreezeHunters(),
      exitFreeRoam: () => this.freeRoam?.debugExit(),
      secret: (id) => {
        this.loop.setPaused(false);
        void this.handleSecret(id);
      },
      startNight: (night, mode = 'campaign') => {
        this.loop.setPaused(false);
        this.beginNight(night as NightNumber, mode);
      },
      look: (dx, dy) => this.office.addLook(dx, dy, 1),
      view: () => ({
        yaw: this.office.camera.rotation.y,
        pitch: this.office.camera.rotation.x,
      }),
      quality: () => ({
        preset: this.effectiveGraphicsPreset(),
        performanceMode: this.settings.performanceMode,
        pixelRatio: this.renderer?.getPixelRatio() ?? 0,
        composer: Boolean(this.post) && !this.settings.performanceMode,
      }),
      resume: () => this.loop.setPaused(false),
      debugToggle: () => {
        this.debug?.toggle();
      },
      power: (value) => {
        this.loop.setPaused(false);
        this.power.setForTesting(value);
        this.power.update(0.016, {
          tabletOpen: this.office.tablet.isOpen(),
          doorsClosed:
            Number(this.office.doors.left.isDrawingPower()) +
            Number(this.office.doors.right.isDrawingPower()),
          lightsOn: Number(this.office.lights.left.isOn()) + Number(this.office.lights.right.isOn()),
          sealed: this.office.isVentSealed(),
        });
        if (this.phase === 'playing' && this.power.isOut()) this.beginBlackout();
      },
      ventStage: (stage) => {
        this.loop.setPaused(false);
        this.grimble.forceStage(stage);
        this.office.setVentStatus(this.grimble.getStatus(this.office.isVentSealed()));
        this.publishState(true);
      },
      ventSeal: (sealed) => {
        this.office.vent.setSealed(sealed);
        this.office.setVentStatus(this.grimble.getStatus(this.office.isVentSealed()));
        this.publishState(true);
      },
      ventState: () => ({
        stage: this.grimble.getStage(),
        sealed: this.office.isVentSealed(),
        alert: this.office.getVentStatus().alert,
      }),
      ventAdvanceTo: (stage) => {
        // E2E aid: run the production vent update in fixed steps until the
        // requested real transition, stopping before an attack or breach.
        this.loop.setPaused(false);
        for (let step = 0; step < 600 && this.grimble.getStage() !== stage; step += 1) {
          this.updateVent(0.05, false);
        }
        // One more tick lets onStageChanged() fire and the next updateAudio()
        // emit the final grille warning without advancing into a breach.
        if (this.grimble.getStage() === stage) this.updateVent(0.05, false);
        this.office.setVentStatus(this.grimble.getStatus(this.office.isVentSealed()));
        this.publishState(true);
      },
      receipt: () => this.lastPayroll,
      archiveIds: () => this.saves.data.archive,
      discoverFile: (id) => {
        this.loop.setPaused(false);
        void this.story.discover(id, this.night.getNight());
      },
      storyState: () => this.story.getState(),
      audio: () => this.audio.getDiagnostics(),
      clearAudioLog: () => this.audio.clearSoundLog(),
      phone: () => ({
        active: this.phone.isActive(),
        label: this.phone.getLabel(),
        progress: this.phone.getProgress(),
      }),
    };
  }

  private setBoot(message: string, progress: number): void {
    const status = document.getElementById('boot-status');
    if (status) status.textContent = message;
    const bar = document.querySelector<HTMLElement>('.boot-bar-fill');
    if (bar) bar.style.width = `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;
    patchUi({ bootMessage: message });
  }

  private hideBoot(): void {
    const boot = document.getElementById('boot-screen');
    if (!boot) return;
    boot.classList.add('hidden');
    boot.setAttribute('aria-hidden', 'true');
    window.setTimeout(() => {
      boot.style.display = 'none';
    }, 700);
  }

  private showFatal(error: unknown): void {
    const boot = document.getElementById('boot-screen');
    if (boot) {
      boot.classList.remove('hidden');
      boot.style.display = '';
      boot.setAttribute('aria-hidden', 'false');
    }
    const errorElement = document.getElementById('boot-error');
    if (errorElement) {
      errorElement.hidden = false;
      errorElement.textContent =
        error instanceof Error ? error.message : 'The game could not start in this browser.';
    }
    const status = document.getElementById('boot-status');
    if (status) status.textContent = 'STARTUP FAILED';
    const bar = document.querySelector<HTMLElement>('.boot-bar-fill');
    if (bar) bar.style.width = '100%';
  }
}

function supportsWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

function uniqueNumbers(values: number[]): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values)];
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 20));
}

