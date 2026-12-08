/**
 * THE AFTERMATH — free-roam data model.
 *
 * These types are deliberately independent of the six-night campaign types:
 * the free-roam modes own their own levels, saves and progression, and only
 * read the campaign save to decide whether Story Mode has unlocked.
 */

export type FreeRoamMode = 'explore' | 'story';

export type ChapterId = 1 | 2 | 3;

export type EndingId = 'escape' | 'coverup' | 'truth' | 'hidden';

export type FloorKind =
  | 'concrete'
  | 'tile'
  | 'carpet'
  | 'wood'
  | 'metal'
  | 'asphalt'
  | 'dirt'
  | 'grate'
  | 'grass';

export interface FreeRoamLight {
  x: number;
  z: number;
  y?: number;
  color: number;
  intensity: number;
  distance: number;
  /** 0 = steady, 1 = failing fluorescent. */
  flicker?: number;
  shadow?: boolean;
  /** Emergency lights stay on during a power cut. */
  emergency?: boolean;
}

export type PropKind =
  | 'crate'
  | 'shelf'
  | 'table'
  | 'chair'
  | 'locker'
  | 'desk'
  | 'console'
  | 'machine'
  | 'barrel'
  | 'pipe'
  | 'rubble'
  | 'pallet'
  | 'counter'
  | 'stove'
  | 'fridge'
  | 'arcade'
  | 'stage'
  | 'sign'
  | 'poster'
  | 'car'
  | 'truck'
  | 'fence'
  | 'planter'
  | 'bed'
  | 'cabinet'
  | 'valve'
  | 'breaker'
  | 'elevator'
  | 'stairs'
  | 'debris'
  | 'tarp'
  | 'cone'
  | 'bin'
  | 'sink'
  | 'toilet'
  | 'mirror'
  | 'puddle'
  | 'vent'
  | 'cable'
  | 'mannequin'
  | 'generator'
  | 'tank'
  | 'forklift'
  | 'trailer'
  | 'gate'
  | 'searchlight'
  | 'pillar'
  | 'booth'
  | 'bench'
  | 'barrier'
  | 'monitor'
  | 'party'
  | 'panel';

export interface FreeRoamProp {
  kind: PropKind;
  x: number;
  z: number;
  rot?: number;
  scale?: number;
  variant?: string;
  /** Long props (fences, pipes) accept an explicit length. */
  length?: number;
  solid?: boolean;
}

export type Edge = 'n' | 's' | 'e' | 'w';

export interface FreeRoamRoom {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height?: number;
  floor?: FloorKind;
  ceiling?: boolean;
  /** Wall colour for this room's exposed faces. */
  tint?: number;
  /** Edge trim colour. */
  trim?: number;
  lights?: FreeRoamLight[];
  props?: FreeRoamProp[];
  /** Edges without a wall (exterior openings). */
  openEdges?: Edge[];
  /** Interior fog hint, 0 disables. */
  haze?: number;
  /** Shown on the HUD when the player first enters. */
  landmark?: string;
  outside?: boolean;
}

export type DoorKind = 'opening' | 'door' | 'gate' | 'locked' | 'elevator';

export interface FreeRoamDoor {
  id: string;
  a: string;
  b: string;
  axis: 'x' | 'z';
  coord: number;
  center: number;
  width?: number;
  height?: number;
  kind?: DoorKind;
  /** A low bulkhead the player must crouch under. */
  crouchOnly?: boolean;
  /** Locked doors open when this flag is set or this item is held. */
  lockFlag?: string;
  lockItem?: string;
  label?: string;
}

export type InteractionKind =
  | 'document'
  | 'recording'
  | 'fuse'
  | 'keycard'
  | 'keypad'
  | 'terminal'
  | 'breaker'
  | 'valve'
  | 'panel'
  | 'elevator'
  | 'exit'
  | 'note'
  | 'pickup'
  | 'shutdown';

export interface FreeRoamInteraction {
  id: string;
  kind: InteractionKind;
  x: number;
  z: number;
  y?: number;
  rot?: number;
  /** Short verb shown in the prompt. */
  prompt: string;
  /** Evidence id, recording id, inventory item or puzzle flag. */
  target?: string;
  /** Evidence that must be recovered before this can be used. */
  requiresEvidence?: string;
  /** Inventory item that must be held before this can be used. */
  requiresItem?: string;
  /** Evidence recovered by this interaction (shorthand for target). */
  evidence?: string;
  /** Flag that must be set before this can be used. */
  requiresFlag?: string;
  /** Numeric code for keypads. */
  code?: string;
  /** Flags set when used. */
  setsFlag?: string;
  /** Inventory items consumed. */
  consumes?: string[];
  /** Items granted. */
  grants?: string[];
  /** Alternate document body for simple notes. */
  body?: string;
  /** Only present after this flag is set. */
  hiddenUntilFlag?: string;
  /** Only present when this flag is NOT set. */
  hiddenAfterFlag?: string;
  /** Objective id completed by this interaction. */
  objective?: string;
  /** Chapter transition target. */
  chapter?: ChapterId;
  /** Story flag for scripted events. */
  event?: string;
  /** Marks an optional discovery that counts toward the hidden ending. */
  hidden?: boolean;
}

export interface FreeRoamHideSpot {
  id: string;
  x: number;
  z: number;
  yaw: number;
  kind:
    | 'locker'
    | 'desk'
    | 'shelf'
    | 'curtain'
    | 'compartment'
    | 'counter'
    | 'cabinet'
    | 'truck'
    | 'crate'
    | 'bench';
  label?: string;
}

export interface FreeRoamLevel {
  id: string;
  chapter: ChapterId;
  name: string;
  subtitle: string;
  rooms: FreeRoamRoom[];
  doors: FreeRoamDoor[];
  interactions: FreeRoamInteraction[];
  hideSpots: FreeRoamHideSpot[];
  spawn: { x: number; z: number; yaw: number };
  /** Ambient colour of the level's fog and background. */
  background: number;
  fogDensity: number;
  /** Hunter roster activated by this chapter. */
  hunters: HunterSpec[];
  /** Optional scripted figure placements (never hostile). */
  silhouettes?: { x: number; z: number; yaw: number; character: HunterId; hiddenAfterFlag?: string }[];
}

export type HunterId = 'barnaby' | 'marlow' | 'pepper' | 'vex';

export interface HunterSpec {
  id: HunterId;
  name: string;
  title: string;
  /** Rooms used for patrol. */
  patrol: string[];
  speed: number;
  chaseSpeed: number;
  sightRange: number;
  hearingRange: number;
  lightAffinity: 'attract' | 'repel' | 'ignore';
  checksHiding: boolean;
  /** Flag required before this hunter starts moving. */
  activeFromFlag?: string;
  /** Chapter 1 uses silhouettes that vanish rather than hunt. */
  passiveUntilFlag?: string;
}

export interface FreeRoamObjective {
  id: string;
  text: string;
  detail?: string;
  /** Auto-completes when the player reaches this room. */
  reachRoom?: string;
  /** Auto-completes when this evidence is recovered. */
  evidence?: string;
  /** Auto-completes when this inventory item is collected. */
  item?: string;
  /** Completes when this flag is set. */
  flag?: string;
}

export interface FreeRoamEvidence {
  id: string;
  chapter: ChapterId;
  title: string;
  source: string;
  date?: string;
  paragraphs: string[];
  /** Key evidence counts toward the TRUTH ending. */
  key?: boolean;
  /** Hidden evidence counts toward the HIDDEN ending. */
  hidden?: boolean;
  /** Optional spoken recording id. */
  recordingId?: string;
  /** Transcript for recordings. */
  transcript?: { speaker: string; text: string }[];
}

export interface FreeRoamRecording {
  id: string;
  chapter: ChapterId;
  title: string;
  speaker: string;
  /** Voice clip ids in order. */
  clips: string[];
  transcript: { speaker: string; text: string }[];
  /** Played automatically at the start of a chapter. */
  intro?: boolean;
}

export interface FreeRoamChapter {
  id: ChapterId;
  number: number;
  title: string;
  subtitle: string;
  tagline: string;
  duration: string;
  level: FreeRoamLevel;
  objectives: FreeRoamObjective[];
  evidence: FreeRoamEvidence[];
  recordings: FreeRoamRecording[];
  /** Optional briefing shown before play. */
  briefing: string[];
  /** Short line shown on the chapter card. */
  card: string;
}

export interface FreeRoamCheckpoint {
  chapter: ChapterId;
  objective: number;
  x: number;
  z: number;
  yaw: number;
  flags: string[];
  inventory: string[];
  evidence: string[];
  usedInteractions: string[];
  battery: number;
  savedAt: number;
}

export interface ChapterProgress {
  unlocked: boolean;
  completed: boolean;
  checkpoint: FreeRoamCheckpoint | null;
}

export interface FreeRoamSaveData {
  version: 1;
  storyUnlocked: boolean;
  chapters: Record<ChapterId, ChapterProgress>;
  evidence: string[];
  recordings: string[];
  endings: EndingId[];
  exploreSecrets: string[];
  /** Discovered flags in the safe mode, so secret doors stay open. */
  exploreFlags: string[];
  /** Interactions already collected in Explore Mode. */
  exploreInteractions: string[];
  roomsVisited: string[];
  playSeconds: number;
  lastPlayedAt: number;
  /** The last ending the player achieved, for the chapter card. */
  lastEnding: EndingId | null;
  /** The rainy drive has been watched or skipped once. */
  introSeen: boolean;
}

export interface ExploreSecret {
  id: string;
  title: string;
  hint: string;
  paragraphs: string[];
  /** Room the secret sits in, used for the progress breakdown. */
  room: string;
  x: number;
  z: number;
  y?: number;
  kind?: 'document' | 'photo' | 'drawing' | 'recording' | 'object';
  hidden?: boolean;
  /** Voice clip ids when the secret is a recording. */
  recordingId?: string;
  clips?: string[];
  transcript?: { speaker: string; text: string }[];
}

export interface FreeRoamRuntimeState {
  mode: FreeRoamMode;
  chapter: ChapterId;
  objectiveIndex: number;
  flags: string[];
  inventory: string[];
  evidence: string[];
  battery: number;
  hidden: boolean;
  hidingIn: string | null;
  prompt: string | null;
  hint: string;
  subtitle: { speaker: string; text: string } | null;
  danger: number;
  paused: boolean;
  cinematic: boolean;
  dead: boolean;
  complete: boolean;
}
