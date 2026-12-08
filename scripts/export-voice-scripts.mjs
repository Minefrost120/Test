/**
 * Build-time helper: reads the same Lore.ts the game uses and emits a flat list
 * of voice clips for scripts/generate-voices.py. This keeps subtitles, archive
 * transcripts and spoken performances from drifting apart.
 *
 * Run with: node --experimental-strip-types scripts/export-voice-scripts.mjs
 */
import fs from 'node:fs';
import { NIGHT_RECORDINGS, ARCHIVE_ENTRIES } from '../src/story/Lore.ts';
import { FREE_ROAM_VOICE_LINES } from '../src/freeroam/FreeRoamVoice.ts';

const CAST = {
  'K. VOSS': { voice: 'en-US-ChristopherNeural', rate: '-5%', pitch: '-2Hz' },
  UNKNOWN: { voice: 'en-US-AriaNeural', rate: '-10%', pitch: '-10Hz' },
  RECORDER: { voice: 'en-US-EricNeural', rate: '-4%', pitch: '-1Hz' },
  'DELIA VANCE': { voice: 'en-US-JennyNeural', rate: '-3%', pitch: '-2Hz' },
  'RUTH OKONJO': { voice: 'en-US-MichelleNeural', rate: '-4%', pitch: '-3Hz' },
  'CAL PETRIE': { voice: 'en-US-GuyNeural', rate: '-5%', pitch: '-4Hz' },
  'IVO KESSLER': { voice: 'en-US-EricNeural', rate: '-2%', pitch: '+0Hz' },
  'NESSA ROURKE': { voice: 'en-US-AriaNeural', rate: '-2%', pitch: '-1Hz' },
  'M. VOSS': { voice: 'en-US-BrianNeural', rate: '-3%', pitch: '-3Hz' },
  'HENRY (MAINTENANCE)': { voice: 'en-US-GuyNeural', rate: '-4%', pitch: '-2Hz' },
  'JUNE (RECORDS)': { voice: 'en-US-MichelleNeural', rate: '-2%', pitch: '0Hz' },
  'VOICE 1': { voice: 'en-US-AnaNeural', rate: '-2%', pitch: '+4Hz' },
  'VOICE 2': { voice: 'en-US-AnaNeural', rate: '-4%', pitch: '-2Hz' },
  'VOICE 3': { voice: 'en-US-AnaNeural', rate: '-6%', pitch: '-7Hz' },
};

const SILENT_SPEAKERS = new Set(['[TAPE ENDS]']);
const clips = {};
const nights = {};
const tapes = {};

function addClip(id, line, kind, fallbackSource, castOverride) {
  const cast = castOverride ?? CAST[line.speaker] ?? {
    voice: 'en-US-ChristopherNeural',
    rate: '-4%',
    pitch: '-2Hz',
  };
  clips[id] = {
    id,
    file: `audio/voice/${id}.mp3`,
    speaker: line.speaker,
    text: line.text,
    kind,
    voice: cast.voice,
    rate: cast.rate,
    pitch: cast.pitch,
  };
  void fallbackSource;
  return id;
}

for (const night of [1, 2, 3, 4, 5, 6]) {
  const recording = NIGHT_RECORDINGS[night];
  const ids = [];
  recording.lines.forEach((line, index) => {
    const id = `night-${night}-${index}`;
    // K. Voss is not a narrator: each shift tightens his pace and lifts his
    // pitch slightly, and the last lines of a call are the most strained.
    // Other speakers in the recordings keep their own casting.
    let cast;
    if (line.speaker === 'K. VOSS') {
      const nightArc = (night - 1) / 5;
      const lineArc = recording.lines.length > 1 ? index / (recording.lines.length - 1) : 0;
      const rate = Math.round(-6 + nightArc * 5 + lineArc * 2);
      const pitch = Math.round(-3 + nightArc * 3 + lineArc * 1);
      cast = {
        ...CAST['K. VOSS'],
        // edge-tts requires an explicit sign for positive values.
        rate: `${rate >= 0 ? '+' : ''}${rate}%`,
        pitch: `${pitch >= 0 ? '+' : ''}${pitch}Hz`,
      };
    }
    addClip(id, line, 'phone', recording.source, cast);
    ids.push(id);
  });
  nights[String(night)] = ids;
  tapes[`orientation_${night}`] = ids;
}

for (const entry of ARCHIVE_ENTRIES) {
  if (entry.kind !== 'tape' || !entry.lines) continue;
  if (entry.id.startsWith('orientation_')) continue;
  const ids = [];
  entry.lines.forEach((line, index) => {
    if (SILENT_SPEAKERS.has(line.speaker)) {
      ids.push(null);
      return;
    }
    const id = `${entry.id}-${index}`;
    addClip(id, line, 'tape', entry.source);
    ids.push(id);
  });
  tapes[entry.id] = ids;
}

const animatronic = {
  barnaby: [
    'Are you still there?',
    'The party is not over.',
    'I can hear you breathing.',
    'Six chairs. Six guests.',
  ],
  marlow: ['Come back...', 'Where did everyone go?', 'You missed the show.', 'I know your name.'],
  pepper: ['It is time to go.', 'Why is it dark?', 'We saved you a seat.', 'Dinner is served.'],
  vex: ['Do not look away.', 'I can hear you.', 'The door was open.', 'You are still here.'],
  grimble: ['Above you.', 'Do not seal it.', 'I am already inside.', 'Count to six.'],
};

const animatronicCasting = {
  barnaby: { voice: 'en-US-ChristopherNeural', rate: '-12%', pitch: '-10Hz' },
  marlow: { voice: 'en-US-EricNeural', rate: '+6%', pitch: '+14Hz' },
  pepper: { voice: 'en-US-AnaNeural', rate: '-2%', pitch: '+2Hz' },
  vex: { voice: 'en-US-GuyNeural', rate: '-8%', pitch: '-5Hz' },
  grimble: { voice: 'en-US-BrianNeural', rate: '-16%', pitch: '-14Hz' },
};

const animatronicIds = {};
for (const [character, lines] of Object.entries(animatronic)) {
  const cast = animatronicCasting[character];
  animatronicIds[character] = lines.map((text, index) => {
    const id = `anim-${character}-${index}`;
    clips[id] = {
      id,
      file: `audio/voice/${id}.mp3`,
      speaker: character,
      text,
      kind: 'animatronic',
      voice: cast.voice,
      rate: cast.rate,
      pitch: cast.pitch,
    };
    return id;
  });
}

const announcements = [
  {
    id: 'announce-moon-room',
    speaker: 'SPEAKER SYSTEM',
    text: 'Attention, guests. The Moon Room is now closed. Please return to the dining room.',
    voice: 'en-US-MichelleNeural',
    rate: '-8%',
    pitch: '-4Hz',
  },
  {
    id: 'announce-six-minutes',
    speaker: 'SPEAKER SYSTEM',
    text: 'The building will close in six minutes. Please collect your children.',
    voice: 'en-US-JennyNeural',
    rate: '-10%',
    pitch: '-8Hz',
  },
  {
    id: 'announce-party-six',
    speaker: 'SPEAKER SYSTEM',
    text: 'Would the party of six please come to the front desk. Your host is waiting.',
    voice: 'en-US-ChristopherNeural',
    rate: '-8%',
    pitch: '-6Hz',
  },
];
for (const line of announcements) {
  clips[line.id] = {
    ...line,
    file: `audio/voice/${line.id}.mp3`,
    kind: 'announcement',
  };
}

// THE AFTERMATH performances. These clips are not placed in a campaign group;
// the free-roam levels reference their ids directly from their recordings.
for (const line of FREE_ROAM_VOICE_LINES) {
  clips[line.id] = {
    id: line.id,
    file: `audio/voice/${line.id}.mp3`,
    speaker: line.speaker,
    text: line.text,
    kind: line.kind,
    voice: line.voice,
    rate: line.rate,
    pitch: line.pitch,
  };
}

const payload = {
  version: 1,
  clips,
  nights,
  tapes,
  animatronic: animatronicIds,
  announcements: announcements.map((line) => line.id),
};
fs.writeFileSync('/tmp/nightshift-voice-scripts.json', JSON.stringify(payload, null, 2));
console.log(
  `Exported ${Object.keys(clips).length} voice clips (${Object.keys(tapes).length} tape groups, ${Object.keys(nights).length} nights).`,
);
