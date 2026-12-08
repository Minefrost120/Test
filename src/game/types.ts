/**
 * Shared game types. Kept free of runtime imports so every layer can depend on it.
 */

export type RoomId =
  | 'main_stage'
  | 'dining'
  | 'arcade'
  | 'backstage'
  | 'kitchen'
  | 'west_hall'
  | 'east_hall'
  | 'west_corner'
  | 'east_corner'
  | 'storage'
  | 'party';

export type CameraId =
  | 'CAM01'
  | 'CAM02'
  | 'CAM03'
  | 'CAM04'
  | 'CAM05'
  | 'CAM06'
  | 'CAM07'
  | 'CAM08'
  | 'CAM09'
  | 'CAM10'
  | 'CAM11'
  | 'CAM12'
  | 'CAM13'
  | 'CAM14';

export type EnemyId = 'barnaby' | 'marlow' | 'pepper' | 'vex';

/** Grimble is a vent-only threat, so he is deliberately not a room-based EnemyId. */
export type GrimbleStage =
  | 'dormant'
  | 'kitchen'
  | 'junction'
  | 'approach'
  | 'grille'
  | 'breach'
  | 'retreat';

export type VentAlert = 'secure' | 'motion' | 'alert';

export interface VentStatus {
  stage: GrimbleStage;
  level: number;
  sealed: boolean;
  alert: VentAlert;
  activity: number;
  canSeal: boolean;
  moving: boolean;
}

export type Side = 'left' | 'right';

export type EnemyState =
  | 'IDLE'
  | 'WATCHING'
  | 'MOVING'
  | 'WAITING'
  | 'APPROACHING'
  | 'AT_DOOR'
  | 'RETREATING'
  | 'ATTACKING'
  | 'JUMPSCARE';

export type DoorState = 'OPEN' | 'OPENING' | 'CLOSING' | 'CLOSED';

export type GamePhase =
  | 'boot'
  | 'menu'
  | 'intro'
  | 'playing'
  | 'paused'
  | 'blackout'
  | 'jumpscare'
  | 'gameOver'
  | 'victory'
  | 'freeroam';

export type GameMode = 'campaign' | 'custom' | 'night6';

/** How a survived shift resolves the story. */
export type StoryEnding = 'final' | 'afterhours' | 'sixth_guest';

export type NightNumber = 1 | 2 | 3 | 4 | 5 | 6;

export type GraphicsPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';

export type ControlAction =
  | 'doorLeft'
  | 'doorRight'
  | 'lightLeft'
  | 'lightRight'
  | 'tablet'
  | 'ventSeal'
  | 'pause'
  | 'nextCamera'
  | 'prevCamera'
  | 'restart'
  | 'debug';

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  effectsVolume: number;
  ambientVolume: number;
  voiceVolume: number;
  muted: boolean;
  mouseSensitivity: number;
  brightness: number;
  resolutionScale: number;
  graphicsPreset: GraphicsPreset;
  /** Low-end rendering path: no composer, no shadows, reduced feed resolution. */
  performanceMode: boolean;
  nightDuration: number;
  reducedMotion: boolean;
  subtitles: boolean;
  fullscreen: boolean;
  bindings: Record<ControlAction, string>;
}

export interface CustomLevels {
  barnaby: number;
  marlow: number;
  pepper: number;
  vex: number;
  grimble: number;
}

export interface CustomScoreRecord {
  date: number;
  levels: CustomLevels;
  score: number;
  survivedSeconds: number;
  powerRemaining: number;
  victory: boolean;
  hoursSurvived: number;
}

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  secret?: boolean;
}

export interface SecretDefinition {
  id: string;
  title: string;
  body: string;
  hint: string;
}

export interface SaveData {
  version: 2;
  unlockedNights: number[];
  completedNights: number[];
  customNightUnlocked: boolean;
  night6Unlocked: boolean;
  bestCustomScores: CustomScoreRecord[];
  achievements: string[];
  secrets: string[];
  /** Recovered archive entries: files, tapes and character dossiers. */
  archive: string[];
  /** Jumpscares the player has actually witnessed, for the Extras gallery. */
  jumpscares: string[];
  endings: string[];
  deaths: number;
  shiftsCompleted: number;
  highestNightStarted: number;
  lastPlayedAt: number;
  totalPlaySeconds: number;
}

export interface DeathInfo {
  enemyId: EnemyId | 'grimble';
  name: string;
  hourLabel: string;
  night: number;
  jumpscare?: boolean;
}

export interface VictoryInfo {
  night: number;
  mode: GameMode;
  paycheck: number;
  nextNight: NightNumber | null;
  alternate: boolean;
  customScore?: number;
  timeSurvived: number;
  powerRemaining: number;
  /** Story resolution attached to the end-of-shift paycheck. */
  ending?: StoryEnding | null;
}

export interface CampaignStatus {
  save: SaveData;
  settings: GameSettings;
}

export interface Vector3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface EnemyRuntimeSnapshot {
  id: EnemyId;
  name: string;
  room: RoomId;
  state: EnemyState;
  aggression: number;
  cooldown: number;
  attackProgress: number;
  isActive: boolean;
  meter?: number;
}

export interface UiToast {
  id: number;
  title: string;
  detail?: string;
}

export interface UiState {
  phase: GamePhase;
  mode: GameMode;
  night: number;
  hourLabel: string;
  clockProgress: number;
  power: number;
  powerDrain: number;
  usageLevel: number;
  powerState: 'normal' | 'warning' | 'critical' | 'out';
  blackout: boolean;
  doorLeft: DoorState;
  doorRight: DoorState;
  lightLeft: boolean;
  lightRight: boolean;
  tabletOpen: boolean;
  ventSealed: boolean;
  ventStage: GrimbleStage;
  ventAlert: VentAlert;
  ventActivity: number;
  ventLevel: number;
  cameraId: CameraId;
  cameraName: string;
  cameraStatic: boolean;
  hint: string;
  subtitle: string | null;
  subtitleSpeaker: string | null;
  subtitleProgress: number;
  death: DeathInfo | null;
  victory: VictoryInfo | null;
  customLevels: CustomLevels;
  save: SaveData;
  settings: GameSettings;
  toast: UiToast | null;
  fps: number;
  debugVisible: boolean;
  bootMessage: string;
}
