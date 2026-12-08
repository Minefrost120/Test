import { GAME_CONFIG } from '../game/GameConfig';
import type { GameEvents } from '../game/GameEvents';
import type { SaveManager } from '../game/SaveManager';
import type { SecretDefinition } from '../game/types';

export const SECRETS: SecretDefinition[] = [
  {
    id: 'clipping_1987',
    title: 'The 1987 Incident',
    body:
      'STARLIGHT DINER CLOSES EARLY. A birthday party on the main stage ended when the power failed. Four performers were taken offline for inspection. The article is dated thirty-one years ago. The photograph has been cut out.',
    hint: 'A yellowed clipping is taped beneath the desk lamp.',
  },
  {
    id: 'clipping_memo',
    title: 'Staff Memo: Overnight Rules',
    body:
      'Rule 4: Do not let the characters see you leave. Rule 5: If the west hallway light flickers twice, it is not the bulb. Rule 6: Nobody is scheduled after 5 AM. This memo is unsigned and addressed to a guard whose name has been scratched out.',
    hint: 'Someone folded a memo behind the monitor bezel.',
  },
  {
    id: 'clipping_photo',
    title: 'Missing: Four Performers',
    body:
      'A grainy staff photograph shows four performers on the stage. Three faces are circled in red ink. The fourth has been scratched away entirely. On the back, in pencil: THEY STILL CLOCK IN.',
    hint: 'A photograph is stuck to the floor by the right door.',
  },
  {
    id: 'rare_signal',
    title: 'Signal Interference',
    body:
      'For three seconds the security network showed a room that does not exist in the building plans. On the wall was a staff schedule with tonight\u2019s date and no names.',
    hint: 'Watch the cameras often enough and the cameras will watch back.',
  },
  {
    id: 'rare_figure',
    title: 'Someone on the Main Stage',
    body:
      'During a routine camera check, a fifth figure was standing on the main stage. It was not one of the four performers. It did not move until the feed cut out.',
    hint: 'The main stage is worth checking when it should be empty.',
  },
  {
    id: 'ending_afterhours',
    title: 'The After Hours Ending',
    body:
      'At 6 AM the doors opened by themselves. The stage was empty. On the desk was a new shift schedule with your name on it, dated tomorrow. The diner had been closed for years.',
    hint: 'Survive the night that is not on the schedule.',
  },
  {
    id: 'secret_room6',
    title: 'The Room That Is Not There',
    body:
      'Work Order 6-B chained the Moon Room emergency exit for forty-eight hours in February 1991. Insurance Schedule 6-B declares the same room\u2019s occupancy load as zero, effective twelve days before the party. The room was not closed because it was empty. It was declared empty so it could be closed.',
    hint: 'Read Work Order 6-B and the insurance schedule together.',
  },
  {
    id: 'secret_names',
    title: 'Six Names',
    body:
      'Delia Vance. Wren Vance. Ivo Kessler. Ruth Okonjo. Cal Petrie. Nessa Rourke. Six payroll accounts, zero hours, retained since 1991. The security number 0614 was reissued in 1994. You are using it.',
    hint: 'Compare the party booking with Tape Six.',
  },
  {
    id: 'secret_ledger',
    title: 'The Ghost Ledger',
    body:
      'Meridian paid six employees for three years after the incident. Hours: 0.00. Deductions: 0.00. Status: ACTIVE. The company calls this retention. The families call it something else.',
    hint: 'Read the retention extract from payroll.',
  },
  {
    id: 'secret_faces',
    title: 'A Face in the Feed',
    body:
      'For two seconds the camera showed a face that was not on the roster. It was not one of the five. It did not move. When the feed cleared, the room was empty and the camera had not changed position.',
    hint: 'Watch the cameras long enough and one of them will look back.',
  },
  {
    id: 'ending_sixth_guest',
    title: 'Ending: The Sixth Guest',
    body:
      'You filed every document and survived the unscheduled shift. The second receipt lists seven hours and seven guests. The building has been counting since 1991, and it has finally reached six.',
    hint: 'Recover every tape, the booking, the ledger, the closure note and all three clippings, then survive Night 6.',
  },
];

export interface RareEventContext {
  night: number;
  tabletOpen: boolean;
  watchedRoom: string | null;
  selectedCamera: string;
}

export interface RareEvent {
  id: string;
  title: string;
  kind:
    | 'figure'
    | 'signal'
    | 'flicker'
    | 'whisper'
    | 'face'
    | 'shadow'
    | 'stare'
    | 'room6'
    | 'laugh'
    | 'pipes'
    | 'speaker'
    | 'singing'
    | 'steps';
  room?: string;
  /** Camera phenomena are withheld until the building has warmed up. */
  minNight?: number;
}

const RARE_EVENTS: RareEvent[] = [
  { id: 'rare_figure', title: 'Someone on the Main Stage', kind: 'figure', room: 'main_stage' },
  { id: 'rare_signal', title: 'Signal Interference', kind: 'signal' },
  { id: 'rare_flicker', title: 'The Lights Stutter', kind: 'flicker' },
  { id: 'rare_whisper', title: 'A Voice in the Hall', kind: 'whisper', room: 'west_hall' },
  { id: 'rare_face', title: 'A Face in the Feed', kind: 'face', minNight: 2 },
  { id: 'rare_shadow', title: 'A Shadow Crosses the Hall', kind: 'shadow', minNight: 2 },
  { id: 'rare_stare', title: 'It Is Looking at the Camera', kind: 'stare', minNight: 2 },
  { id: 'rare_room6', title: 'An Annex That Is Not on the Plan', kind: 'room6', minNight: 3 },
  { id: 'rare_laugh', title: 'A Child Laughs in the Party Room', kind: 'laugh', minNight: 2 },
  { id: 'rare_pipes', title: 'The Pipes Answer Something', kind: 'pipes' },
  { id: 'rare_speaker', title: 'The Speaker System Wakes Up', kind: 'speaker', minNight: 2 },
  { id: 'rare_singing', title: 'Someone Is Singing on the Main Stage', kind: 'singing', minNight: 3 },
  { id: 'rare_steps', title: 'Footsteps in the Dining Room', kind: 'steps' },
];

/**
 * Persistent secrets plus the rare-event scheduler. Rare events are real,
 * configurable gameplay events that can interfere with the camera feed, the
 * lighting or the audio; they are never just a UI popup.
 */
export class SecretsManager {
  private found: Set<string>;
  private nextEventIn = Number.POSITIVE_INFINITY;
  private bag: RareEvent[] = [];
  private night = 1;
  private enabled = false;

  constructor(
    private readonly saveManager: SaveManager,
    private readonly events: GameEvents,
  ) {
    this.found = new Set(saveManager.data.secrets);
  }

  getDefinitions(): SecretDefinition[] {
    return SECRETS;
  }

  getFound(): SecretDefinition[] {
    return SECRETS.filter((secret) => this.found.has(secret.id));
  }

  isFound(id: string): boolean {
    return this.found.has(id);
  }

  canDiscoverClip(id: string, night: number): boolean {
    const required: Record<string, number> = {
      clipping_1987: 2,
      clipping_memo: 3,
      clipping_photo: 4,
    };
    return night >= (required[id] ?? 99);
  }

  async discover(id: string): Promise<boolean> {
    if (this.found.has(id)) return false;
    const definition = SECRETS.find((secret) => secret.id === id);
    if (!definition) return false;
    this.found.add(id);
    const secrets = [...this.found];
    const clippings = ['clipping_1987', 'clipping_memo', 'clipping_photo'];
    const allClippings = clippings.every((clip) => this.found.has(clip));
    const patch: Parameters<SaveManager['commit']>[0] = { secrets };
    if (allClippings) patch.night6Unlocked = true;
    await this.saveManager.commit(patch);
    this.events.emit('SECRET_FOUND', { id, title: definition.title });
    if (allClippings) {
      this.events.emit('HINT', {
        text: 'All clippings recovered. A sixth shift has appeared on the schedule.',
        duration: 6,
      });
    }
    return true;
  }

  begin(night: number): void {
    this.night = night;
    this.enabled = true;
    this.bag = RARE_EVENTS.filter((event) => (event.minNight ?? 1) <= night).sort(
      () => Math.random() - 0.5,
    );
    const [min, max] = GAME_CONFIG.secrets.rareEventInterval;
    this.nextEventIn = min + Math.random() * (max - min) + 15;
  }

  stop(): void {
    this.enabled = false;
    this.nextEventIn = Number.POSITIVE_INFINITY;
  }

  /**
   * Ticks the rare-event timer. The returned event is null most nights: these
   * are secrets, not a routine mechanic, and are gated by configured chance.
   */
  update(dt: number, _context: RareEventContext): RareEvent | null {
    if (!this.enabled || this.night < 2) return null;
    this.nextEventIn -= dt;
    if (this.nextEventIn > 0) return null;
    const [min, max] = GAME_CONFIG.secrets.rareEventInterval;
    this.nextEventIn = min + Math.random() * (max - min);
    if (Math.random() > GAME_CONFIG.secrets.rareEventChance) return null;
    if (this.bag.length === 0) {
      this.bag = RARE_EVENTS.filter((event) => (event.minNight ?? 1) <= this.night).sort(
        () => Math.random() - 0.5,
      );
    }
    const event = this.bag.pop();
    if (!event) return null;
    this.events.emit('RARE_EVENT', {
      id: event.id,
      title: event.title,
      room: event.room as never,
    });
    return event;
  }
}
