import type { ExploreSecret, FreeRoamLevel } from '../types';
import { CHAPTER_ONE } from './ChapterOne';
import { door, hide, interact, light, prop, room } from './LevelHelpers';

const secretRooms = [
  room('ex_secretParts', 'Sealed Parts Room', -30, -22, -16, -8, {
    floor: 'concrete',
    tint: 0x4f4a41,
    height: 3,
    landmark: 'SEALED PARTS ROOM',
    lights: [light(-26, -12, 0xffc88f, 1.8, 9, { y: 2.8, flicker: 0.75 })],
    props: [
      prop('shelf', -29.4, -12, { rot: Math.PI / 2, length: 6 }),
      prop('table', -26, -12, { length: 3.4 }),
      prop('chair', -26, -13.6),
      prop('mannequin', -23, -10, { rot: 0.4 }),
      prop('crate', -23, -14.4),
      prop('cabinet', -28.6, -15.4, { length: 3 }),
      prop('vent', -25.4, -15.86),
      prop('debris', -28, -9.4),
    ],
  }),
  room('ex_secretOffice', 'Old Manager’s Office', -28, -20, 16, 24, {
    floor: 'carpet',
    tint: 0x615044,
    height: 3.2,
    landmark: 'OLD MANAGER’S OFFICE',
    lights: [light(-24, 20, 0xffd0a0, 2, 9, { y: 2.9, flicker: 0.4 })],
    props: [
      prop('desk', -24, 21.2, { length: 3 }),
      prop('chair', -24, 19.6),
      prop('cabinet', -27.4, 22.6, { rot: Math.PI / 2 }),
      prop('shelf', -21, 22, { rot: 0, length: 3 }),
      prop('poster', -27.86, 18.4, { rot: Math.PI / 2, variant: 'star' }),
      prop('debris', -21.2, 17),
      prop('puddle', -26, 17, { scale: 0.8 }),
    ],
  }),
  room('ex_secretBoiler', 'Boiler Nook', 14, 22, -16, -8, {
    floor: 'grate',
    tint: 0x48453e,
    height: 3,
    landmark: 'BOILER NOOK',
    lights: [light(18, -12, 0xffb26a, 1.6, 8, { y: 2.8, flicker: 0.85 })],
    props: [
      prop('machine', 16, -14, { variant: 'boiler' }),
      prop('pipe', 21.4, -12, { rot: Math.PI / 2, length: 6 }),
      prop('valve', 15, -9.4),
      prop('crate', 21, -14),
      prop('crate', 20, -9.6),
      prop('debris', 17, -9),
    ],
  }),
];

const secretIds = new Set(['ex_secretParts', 'ex_secretOffice', 'ex_secretBoiler']);
const baseRooms = CHAPTER_ONE.level.rooms.map((entry) => ({
  ...entry,
  props: entry.props?.map((item) => ({ ...item })),
}));

const baseDoors = CHAPTER_ONE.level.doors.map((entry) => ({
  ...entry,
  kind: entry.kind === 'locked' ? ('door' as const) : entry.kind,
  lockFlag: undefined,
}));

const secretDoors = [
  door('ex_parts_door', 'c1_parts', 'ex_secretParts', 'z', -8, -26, {
    width: 2.2,
    kind: 'locked',
    lockFlag: 'ex_secret_parts',
    label: 'SHELVING',
  }),
  door('ex_manager_door', 'c1_manager', 'ex_secretOffice', 'x', -20, 20, {
    width: 2.2,
    kind: 'locked',
    lockFlag: 'ex_secret_manager',
    label: 'FALSE WALL',
  }),
  door('ex_boiler_door', 'c1_boiler', 'ex_secretBoiler', 'x', 14, -12, {
    width: 2.2,
    kind: 'locked',
    lockFlag: 'ex_secret_boiler',
    label: 'BOILER NOOK',
  }),
];

const interactions = [
  interact('ex_photo_lobby', 'document', 6.6, 18.5, 'Read the newspaper clipping', {
    target: 'ex_photo_lobby',
  }),
  interact('ex_note_package', 'document', -5.2, 20.9, 'Read the anonymous note', {
    target: 'ex_note_package',
  }),
  interact('ex_photo_1987', 'document', -10.4, 12.4, 'Pick up the old employee photograph', {
    target: 'ex_photo_1987',
  }),
  interact('ex_drawing_arcade', 'document', -26, 11.2, 'Take the child’s drawing', {
    target: 'ex_drawing_arcade',
  }),
  interact('ex_belongings_break', 'document', 17.4, -5.4, 'Search the abandoned locker', {
    target: 'ex_belongings_break',
  }),
  interact('ex_mirror_message', 'document', 10.2, 21.8, 'Read the message on the mirror', {
    target: 'ex_mirror_message',
  }),
  interact('ex_tape', 'recording', -26.4, 2.5, 'Play the unlabelled cassette', {
    target: 'ex_tape',
  }),
  interact('ex_lunchbox', 'document', 20, 2.2, 'Open the lunchbox', {
    target: 'ex_lunchbox',
  }),
  interact('ex_fridge_message', 'document', 25, 10, 'Look behind the walk-in fridge', {
    target: 'ex_fridge_message',
  }),
  interact('ex_manager_photo', 'document', -15, 21.6, 'Read the manager’s letter', {
    target: 'ex_manager_photo',
  }),
  interact('ex_clipping_boiler', 'document', 12.8, -14.6, 'Read the clipping taped to the boiler', {
    target: 'ex_clipping_boiler',
  }),
  interact('ex_stage_drawing', 'document', 0, -2.8, 'Look under the stage lip', {
    target: 'ex_stage_drawing',
  }),
  interact('ex_elevator_whisper', 'document', -9.2, -19.8, 'Inspect the elevator call panel', {
    target: 'ex_elevator_whisper',
  }),
  interact('ex_hall_scratches', 'document', -18.6, 3.4, 'Inspect the scratches in the corridor', {
    target: 'ex_hall_scratches',
  }),
  interact('ex_highscore', 'document', -23, 9.5, 'Check the arcade high-score screen', {
    target: 'ex_highscore',
  }),
  interact('ex_parts_panel', 'panel', -22.3, -4.2, 'Pull the maintenance release', {
    setsFlag: 'ex_secret_parts',
    body: 'A release catch, painted the same colour as the wall. The shelving swings out on a counterweight. Behind it is a room that was walled off in a hurry.',
    event: 'shelf',
  }),
  interact('ex_secret_file', 'document', -27, -13, 'Open the sealed parts file', {
    target: 'ex_secret_file',
  }),
  interact('ex_manager_panel', 'panel', -19.2, 21.8, 'Press the loose panel behind the cabinet', {
    setsFlag: 'ex_secret_manager',
    body: 'The panel clicks inward. A narrow door, hidden behind the filing cabinet, swings open on a room that still smells of cigar smoke.',
    event: 'panel',
  }),
  interact('ex_secret_desk', 'document', -24, 21.6, 'Read the old manager’s diary', {
    target: 'ex_secret_desk',
  }),
  interact('ex_boiler_panel', 'panel', 13.4, -12, 'Turn the boiler service wheel', {
    setsFlag: 'ex_secret_boiler',
    body: 'A service wheel behind the boiler. The wall grinds aside, revealing a maintenance nook that is far too clean.',
    event: 'valve',
  }),
  interact('ex_boiler_note', 'document', 18, -12, 'Read the maintenance log', {
    target: 'ex_boiler_note',
  }),
];

export const EXPLORE_SECRETS: ExploreSecret[] = [
  {
    id: 'ex_photo_lobby',
    title: 'Newspaper Clipping',
    room: 'c1_lobby',
    x: 6.6,
    z: 18.5,
    kind: 'document',
    hint: 'The reception bench in the front lobby.',
    paragraphs: [
      '“STARLIGHT DINER TO CLOSE AFTER SAFETY REVIEW.” The article is dated 1994. A photograph shows the front doors boarded from the inside.',
      'The final paragraph has been underlined twice: “Meridian Family Entertainment declined to comment on the whereabouts of six former employees.”',
    ],
  },
  {
    id: 'ex_note_package',
    title: 'The Anonymous Note',
    room: 'c1_lobby',
    x: -5.2,
    z: 20.9,
    kind: 'document',
    hint: 'Left on the reception counter.',
    paragraphs: [
      'You were never supposed to make it out of there. If you want to know what happened, come back.',
      'The paper still smells faintly of rain. The handwriting is careful, almost mechanical, as though the writer had practised every letter.',
    ],
  },
  {
    id: 'ex_photo_1987',
    title: 'Employee Photograph, 1987',
    room: 'c1_dining',
    x: -10.4,
    z: 12.4,
    kind: 'photo',
    hint: 'Under a dining table near the west wall.',
    paragraphs: [
      'Five employees and four mascots in front of the stage. Everyone is smiling. One person in the back row has been scratched out so hard that the paper has torn.',
      'On the back: “The year before the room. We were happy.”',
    ],
  },
  {
    id: 'ex_drawing_arcade',
    title: 'Child’s Drawing',
    room: 'c1_arcade',
    x: -26,
    z: 11.2,
    kind: 'drawing',
    hint: 'On the prize shelf in the arcade.',
    paragraphs: [
      'A yellow house, a black van, six stick figures. A seventh figure is drawn beneath the floor, much larger, with no face.',
      'Above it, in careful capitals: “HE LIVES UNDER THE STAGE.” Signed WREN, age 7.',
    ],
  },
  {
    id: 'ex_belongings_break',
    title: 'Abandoned Employee Belongings',
    room: 'c1_breakroom',
    x: 17.4,
    z: -5.4,
    kind: 'object',
    hint: 'Inside the break-room lockers.',
    paragraphs: [
      'A jacket, a lunchbox, a paperback with the bookmark still in it. The name tag on the jacket reads IVO K.',
      'The lunchbox contains a half-eaten sandwich and a folded note: “If I am not back by six, do not come looking. Tell Wren I am sorry.”',
    ],
  },
  {
    id: 'ex_mirror_message',
    title: 'Message on the Mirror',
    room: 'c1_restrooms',
    x: 10.2,
    z: 21.8,
    kind: 'document',
    hint: 'Written in the restroom condensation.',
    paragraphs: [
      'Someone has written on the mirror with a finger. The letters are reversed, as though written from the other side of the glass.',
      '“SIX WENT IN. SIX CAME OUT. ONE IS STILL HERE.”',
      'The mirror is cold. The rest of the room is not.',
    ],
  },
  {
    id: 'ex_tape',
    title: 'Unlabelled Cassette',
    room: 'c1_backstage',
    x: -26.4,
    z: 2.5,
    kind: 'recording',
    hint: 'In the backstage tape player.',
    paragraphs: [
      'A cassette with no label. The tape has been rewound to the beginning.',
      'A woman’s voice, very quiet: “If you are in the building after closing, do not answer the stage. It can hear you through the speakers.”',
    ],
    recordingId: 'ex_tape',
    clips: ['fr-ex-tape-0', 'fr-ex-tape-1'],
    transcript: [
      {
        speaker: 'UNKNOWN EMPLOYEE',
        text: 'If you are in the building after closing, do not answer the stage. It can hear you through the speakers.',
      },
      {
        speaker: 'UNKNOWN EMPLOYEE',
        text: 'And if the lights come on in the Moon Room, leave. Do not go in to turn them off.',
      },
    ],
  },
  {
    id: 'ex_lunchbox',
    title: 'Lunchbox and Photograph',
    room: 'c1_pantry',
    x: 20,
    z: 2.2,
    kind: 'object',
    hint: 'On a pallet in dry storage.',
    paragraphs: [
      'A child’s lunchbox, rusted shut. Inside is a photograph of the Moon Room before it was sealed: a long table, paper hats, a birthday cake with seven candles.',
      'Six chairs are pulled out. The seventh chair is against the wall, facing the corner.',
    ],
  },
  {
    id: 'ex_fridge_message',
    title: 'Message in the Walk-In',
    room: 'c1_kitchen',
    x: 25,
    z: 10,
    kind: 'document',
    hint: 'Behind the walk-in refrigerator.',
    paragraphs: [
      'The message is written in grease pencil on the back of the fridge: “THEY ARE NOT ANIMATRONICS. THEY ARE PEOPLE WHO FORGOT HOW TO LEAVE.”',
      'Below it, a list of six names. One has been circled: C. PETRIE.',
    ],
  },
  {
    id: 'ex_manager_photo',
    title: 'Manager’s Letter',
    room: 'c1_manager',
    x: -15,
    z: 21.6,
    kind: 'document',
    hint: 'In the manager’s desk.',
    paragraphs: [
      '“To whoever finds this: I did not know what the room did. I only knew what it cost. Marcus told me the guests had agreed. They had not agreed.”',
      '“I am leaving. Do not look for me. I have taken the photographs, but I could not take the sound.”',
      'Signed only with a single initial: M.',
    ],
  },
  {
    id: 'ex_clipping_boiler',
    title: 'Clipping: “Company Denies Experiment”',
    room: 'c1_boiler',
    x: 12.8,
    z: -14.6,
    kind: 'document',
    hint: 'Taped behind the boiler.',
    paragraphs: [
      '“MERIDIAN DENIES HUMAN EXPERIMENTS.” A company spokesperson says the allegations are “the product of a former employee with a personal grievance.”',
      'The clipping is dated 1992. Someone has drawn a small mechanical bear in the margin, and beneath it: “ask him.”',
    ],
  },
  {
    id: 'ex_stage_drawing',
    title: 'Drawing Under the Stage',
    room: 'c1_stage',
    x: 0,
    z: -2.8,
    kind: 'drawing',
    hint: 'Beneath the front lip of the stage.',
    paragraphs: [
      'A crayon drawing on the underside of the stage: a tall figure in a security uniform, holding hands with six smaller figures.',
      'The security guard has no face. The six figures are all smiling. The drawing is signed “WREN + CAL.”',
    ],
  },
  {
    id: 'ex_elevator_whisper',
    title: 'Elevator Call Panel',
    room: 'c1_elevatorHall',
    x: -9.2,
    z: -19.8,
    kind: 'object',
    hint: 'The concealed elevator in the maintenance basement.',
    paragraphs: [
      'The call button is warm. The floor indicator is dark, but the speaker is not.',
      'When you put your ear close, you can hear a ventilation fan running somewhere below. Under it, very faintly, someone is counting backwards from six.',
    ],
  },
  {
    id: 'ex_hall_scratches',
    title: 'Scratches in the Corridor',
    room: 'c1_westHall',
    x: -18.6,
    z: 3.4,
    kind: 'object',
    hint: 'Low on the west corridor wall.',
    paragraphs: [
      'Six sets of scratches, all at different heights, as though made by people of different sizes. They start at the dining room and end at the service door.',
      'The lowest set is small enough to belong to a child. It stops halfway, then starts again on the other side of the door.',
    ],
  },
  {
    id: 'ex_highscore',
    title: 'Arcade High Score',
    room: 'c1_arcade',
    x: -23,
    z: 9.5,
    kind: 'object',
    hint: 'A cabinet that still has power.',
    paragraphs: [
      'The screen flickers through an attract mode for a game that was never released. The high-score table has six entries.',
      'Every name is the same: CAL. The dates are all 14 March 1991.',
    ],
  },
  {
    id: 'ex_secret_file',
    title: 'Sealed Parts File',
    room: 'ex_secretParts',
    x: -27,
    z: -13,
    kind: 'document',
    hint: 'Hidden behind the parts shelving.',
    paragraphs: [
      'A file marked “PATTERN TRANSFER — FAILED TRIALS.” Photographs of four animatronics, each with a human name written beneath it.',
      'The last page describes a fifth platform that “did not require a suit.” A handwritten note says: “It is in the restaurant. It thinks it is staff.”',
    ],
  },
  {
    id: 'ex_secret_desk',
    title: 'The Old Manager’s Diary',
    room: 'ex_secretOffice',
    x: -24,
    z: 21.6,
    kind: 'document',
    hint: 'Behind the false wall in the manager’s office.',
    paragraphs: [
      'The diary is water damaged, but whole pages survive. “Marcus says the room only records what is already there. I asked him what happens to the original. He said the original is a donor.”',
      '“The child survived. Marcus will not say how. He will not let me see him.”',
      'The last entry is a single line: “I am not going to sign it.”',
    ],
  },
  {
    id: 'ex_boiler_note',
    title: 'Maintenance Nook Log',
    room: 'ex_secretBoiler',
    x: 18,
    z: -12,
    kind: 'document',
    hint: 'In the hidden boiler nook.',
    paragraphs: [
      'A maintenance log, kept long after the restaurant closed. Every entry is dated the fourteenth of March.',
      '“1995 — lights on the stage. 1996 — lights on the stage. 1997 — the elevator called itself.”',
      'The final entry: “2024 — someone came back. He went down. He has not come up.”',
    ],
  },
];

export const EXPLORE_LEVEL: FreeRoamLevel = {
  ...CHAPTER_ONE.level,
  id: 'explore',
  name: 'STARLIGHT FAMILY DINER',
  subtitle: 'Explore Mode · no threats',
  rooms: [...baseRooms, ...secretRooms],
  doors: [...baseDoors, ...secretDoors],
  interactions,
  hideSpots: [...CHAPTER_ONE.level.hideSpots, hide('ex_hide_secret', -27, -9.6, 0, 'compartment', 'Sealed parts room')],
  spawn: { x: -2, z: 38, yaw: Math.PI },
  hunters: [],
  silhouettes: [
    { x: 0, z: -2.8, yaw: 0.2, character: 'barnaby' },
    { x: -18.6, z: 4.2, yaw: Math.PI / 2, character: 'marlow' },
    { x: -21.6, z: 12.6, yaw: -1.2, character: 'pepper' },
  ],
  background: 0x04070a,
  fogDensity: 0.032,
};

export const EXPLORE_SECRET_IDS = EXPLORE_SECRETS.map((entry) => entry.id);

// Keep the set referenced for future map/debug tooling and for tests that
// assert every secret room actually exists in the explore geometry.
export const EXPLORE_SECRET_ROOM_IDS = [...secretIds];
