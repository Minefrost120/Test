/**
 * Spoken performances authored for THE AFTERMATH. The same list feeds the
 * offline Edge TTS exporter and the runtime subtitle/voice lookup, so no line
 * can exist in one place without the other.
 */
export interface FreeRoamVoiceLine {
  id: string;
  speaker: string;
  text: string;
  kind: 'phone' | 'tape' | 'announcement';
  voice: string;
  rate: string;
  pitch: string;
}

const CAST: Record<string, { voice: string; rate: string; pitch: string }> = {
  'K. VOSS': { voice: 'en-US-ChristopherNeural', rate: '-8%', pitch: '-4Hz' },
  'IVO KESSLER': { voice: 'en-US-EricNeural', rate: '-4%', pitch: '-1Hz' },
  'DR. NADIA ROURKE': { voice: 'en-US-MichelleNeural', rate: '-3%', pitch: '-3Hz' },
  'MARCUS VOSS': { voice: 'en-US-BrianNeural', rate: '-6%', pitch: '-6Hz' },
  'UNKNOWN EMPLOYEE': { voice: 'en-US-JennyNeural', rate: '-6%', pitch: '-4Hz' },
};

function line(
  id: string,
  speaker: string,
  text: string,
  kind: FreeRoamVoiceLine['kind'] = 'tape',
): FreeRoamVoiceLine {
  const cast = CAST[speaker] ?? CAST['K. VOSS'];
  return { id, speaker, text, kind, ...cast };
}

export const FREE_ROAM_VOICE_LINES: FreeRoamVoiceLine[] = [
  // The package recording, played across the drive.
  line('fr-intro-0', 'K. VOSS', 'If you are hearing this, you found the package. Good. I need you to understand what the restaurant was built on.', 'phone'),
  line('fr-intro-1', 'K. VOSS', 'The closure was not an accident. The equipment was not destroyed. It was moved. Down. Below the service floor.', 'phone'),
  line('fr-intro-2', 'K. VOSS', 'There is a room under the west stair. It was sealed before the building closed. The company calls it empty. It is not empty.', 'phone'),
  line('fr-intro-3', 'K. VOSS', 'Come back. Find the elevator. And whatever you do, do not let them know you remember.', 'phone'),

  // Short field calls at the start of each chapter.
  line('fr-k-c1', 'K. VOSS', 'The front lot is clear. The building still has emergency power. Start with the lobby, then the security office. The code is older than you think.', 'phone'),
  line('fr-k-c2', 'K. VOSS', 'You are below the restaurant now. The facility was never on the plans. Find the security terminal before you touch the breakers.', 'phone'),
  line('fr-k-c3', 'K. VOSS', 'The original site is still standing. The gate code is the year Meridian was incorporated. After that, you are on your own.', 'phone'),

  // Chapter one cassette.
  line('fr-c1-tape-0', 'IVO KESSLER', 'If anyone finds this, the elevator is not on the county plan. It goes down to the old service floor. They moved the characters through it in ninety-four. All five. Barnaby was still warm.'),
  line('fr-c1-tape-1', 'IVO KESSLER', 'Voss says the room was sealed. The room is not sealed. It is full.'),

  // Chapter two recordings.
  line('fr-c2-ivo-0', 'IVO KESSLER', 'They did not build a machine that copies a person. They built a room that convinces a person they are still alive. The thing in the suit remembers being Delia. It remembers the party. It remembers the cake.'),
  line('fr-c2-ivo-1', 'IVO KESSLER', 'Voss wants me to sign off on the fifth platform. I told him there is no fifth platform. There is only whatever came back.'),
  line('fr-c2-testing-0', 'DR. NADIA ROURKE', 'This is Dr. Nadia Rourke. The fifth platform has been active for nine days. It has asked for the lights to be turned off.'),
  line('fr-c2-testing-1', 'DR. NADIA ROURKE', 'It knows the layout of the restaurant. It knows the names of the staff. It knows the code to the security office. It says it is waiting for someone.'),
  line('fr-c2-testing-2', 'DR. NADIA ROURKE', 'If you are listening to this, it was never a machine. It was a door. We should have left it closed.'),

  // Explore mode cassette.
  line('fr-ex-tape-0', 'UNKNOWN EMPLOYEE', 'If you are in the building after closing, do not answer the stage. It can hear you through the speakers.'),
  line('fr-ex-tape-1', 'UNKNOWN EMPLOYEE', 'And if the lights come on in the Moon Room, leave. Do not go in to turn them off.'),

  // The final recording.
  line('fr-c3-final-0', 'MARCUS VOSS', 'If 0614 is listening, the room was never a copying machine. It records a person at the moment they believe they are going to die, and then it teaches the record to believe it survived.'),
  line('fr-c3-final-1', 'MARCUS VOSS', 'Cal Petrie was the guard on duty in 1991. He went into the Moon Room to bring the child out. He did not come out. The pattern did. We gave it his name, his routine, his apartment, his job. We gave it six nights of the restaurant to see whether it would hold.'),
  line('fr-c3-final-2', 'MARCUS VOSS', 'It held. It held better than any of us. That is why I am afraid of it. That is why I am telling it the truth.'),
  line('fr-c3-final-3', 'MARCUS VOSS', 'You are not Cal Petrie. You are what came back. I am sorry.'),

  // Ending narrations.
  line('fr-end-escape-0', 'K. VOSS', 'The tunnel opens onto the access road. Behind you, the site goes dark, floor by floor. You have the files. You have the photographs. Not all of them.', 'phone'),
  line('fr-end-escape-1', 'K. VOSS', 'By morning, Meridian has a statement ready. The evidence is real. The question is whether anyone will read it.', 'phone'),
  line('fr-end-coverup-0', 'K. VOSS', 'You leave the files in the furnace. The paper curls, blackens, and the room fills with the smell of burning tape.', 'phone'),
  line('fr-end-coverup-1', 'K. VOSS', 'The site is quiet when you walk out. Whatever was down there can stay down there. You tell yourself that is mercy.', 'phone'),
  line('fr-end-truth-0', 'K. VOSS', 'You send everything: the recordings, the personnel files, the photographs, the final recording. By noon, Meridian is a name in a headline.', 'phone'),
  line('fr-end-truth-1', 'K. VOSS', 'The company denies it. Then the archive surfaces. Then the families start calling. The truth is out. Not all of it. Enough.', 'phone'),
  line('fr-end-hidden-0', 'K. VOSS', 'You do not send the files. You follow the pattern origin instead, back through the personnel numbers to the one name the company erased.', 'phone'),
  line('fr-end-hidden-1', 'K. VOSS', '0614 was never a guard. It was the first successful transfer. Cal Petrie died in the Moon Room. What walked out wore his number.', 'phone'),
  line('fr-end-hidden-2', 'K. VOSS', 'You were not copied from Cal. You were copied from the thing that came back. The fifth platform has been waiting for you to remember.', 'phone'),
];

export const FREE_ROAM_VOICE_BY_ID = new Map(
  FREE_ROAM_VOICE_LINES.map((entry) => [entry.id, entry]),
);

export const ENDING_VOICE: Record<string, string[]> = {
  escape: ['fr-end-escape-0', 'fr-end-escape-1'],
  coverup: ['fr-end-coverup-0', 'fr-end-coverup-1'],
  truth: ['fr-end-truth-0', 'fr-end-truth-1'],
  hidden: ['fr-end-hidden-0', 'fr-end-hidden-1', 'fr-end-hidden-2'],
};

export const INTRO_VOICE = ['fr-intro-0', 'fr-intro-1', 'fr-intro-2', 'fr-intro-3'];

export const CHAPTER_CALLS: Record<number, string> = {
  1: 'fr-k-c1',
  2: 'fr-k-c2',
  3: 'fr-k-c3',
};

export const EXPLORE_TAPE_CLIPS = ['fr-ex-tape-0', 'fr-ex-tape-1'];
