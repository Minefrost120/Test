import type { NightNumber } from '../game/types';

/**
 * Original story bible for NIGHTSHIFT: AFTER HOURS.
 *
 * Everything in this file is invented for this game. The mystery is designed to
 * be assembled from cross-referenced evidence: newspaper reports, company
 * paperwork, recovered tapes and the five character dossiers. No document
 * explains the whole truth on its own, and several of them contradict each
 * other on purpose.
 */

export type StoryKind = 'file' | 'tape' | 'bio';

export type StoryUnlock =
  | { kind: 'night'; night: number }
  | { kind: 'complete'; night: number }
  | { kind: 'files'; ids: string[] }
  | { kind: 'tapes'; ids: string[] }
  | { kind: 'clippings'; count: number }
  | { kind: 'manual' };

export interface TapeLine {
  speaker: string;
  text: string;
}

export interface StoryEntry {
  id: string;
  kind: StoryKind;
  title: string;
  /** Publication, department or recording source shown under the title. */
  source: string;
  date?: string;
  /** Shown while the entry is still locked, so the player knows what to chase. */
  hint: string;
  paragraphs: string[];
  /** Recovered tapes are played line by line in the Extras archive. */
  lines?: TapeLine[];
  /** Office props are only recovered by clicking them, never by evaluation. */
  officeOnly?: boolean;
  minNight?: number;
  unlock: StoryUnlock;
  /** IDs of documents that read against this one. */
  related?: string[];
  /** Additional archive entries that must already be recovered. */
  requires?: string[];
}

export const COMPANY = 'MERIDIAN FAMILY ENTERTAINMENT';
export const RESTAURANT = 'STARLIGHT FAMILY DINER';
export const LOCATION = 'ASHGROVE \u00b7 ROUTE 9';
export const EMPLOYEE_NO = '0614';

/* -------------------------------------------------------------------------- */
/* Night recordings                                                           */
/* -------------------------------------------------------------------------- */

export interface NightRecording {
  label: string;
  title: string;
  source: string;
  lines: TapeLine[];
}

/**
 * The phone recordings played during each shift. They are also filed in the
 * tape archive once the player has actually heard them.
 */
export const NIGHT_RECORDINGS: Record<NightNumber, NightRecording> = {
  1: {
    label: 'ORIENTATION RECORDING 01',
    title: 'Orientation: The Night Job',
    source: 'TRAINING TAPE 01 \u00b7 K. VOSS',
    lines: [
      {
        speaker: 'K. VOSS',
        text: 'Hey. You are the new night guard, right? Okay. This is... this is the orientation tape. They make everyone record one.',
      },
      {
        speaker: 'K. VOSS',
        text: 'The office is at the end of the south hall. Two doors, two lights, one tablet. The doors eat power. The lights eat power. The tablet eats power. The building is... old.',
      },
      {
        speaker: 'K. VOSS',
        text: 'The characters stay on stage after closing. That is the rule. If one of them is in a hallway, close the door on that side. Do not talk to it. I know that sounds strange. It is just... procedure.',
      },
      {
        speaker: 'K. VOSS',
        text: 'The kitchen makes noises. The pipes make noises. The building settles. You will get used to it. Probably.',
      },
      {
        speaker: 'K. VOSS',
        text: 'One more thing. If the phone rings after two, let it ring. ...Actually, no. Answer it. It might be me.',
      },
    ],
  },
  2: {
    label: 'ORIENTATION RECORDING 02',
    title: 'Maintenance Problems',
    source: 'MAINTENANCE TAPE 02 \u00b7 K. VOSS',
    lines: [
      {
        speaker: 'K. VOSS',
        text: 'Hey. Night two. You made it. I did not think... anyway.',
      },
      {
        speaker: 'K. VOSS',
        text: 'Maintenance says the kitchen compressors are fine. Henry says they are fine. Henry also keeps finding the party chairs in the annex doorway, so... take that how you want.',
      },
      {
        speaker: 'K. VOSS',
        text: 'CAM06 has been dark since before I started. Facilities says it is the lens. There is nothing wrong with the lens. I have been through every feed. There is a room behind it.',
      },
      {
        speaker: 'K. VOSS',
        text: 'If you hear something in the ducts, do not shine a light up there. It does not like... just do not. Seal the vent if it gets close.',
      },
      {
        speaker: 'K. VOSS',
        text: 'The characters moved again last night. All four. Their servos were cold. I checked. ...I am going to check the stage.',
      },
    ],
  },
  3: {
    label: 'ORIENTATION RECORDING 03',
    title: 'Missing Records',
    source: 'RECORDS TAPE 03 \u00b7 K. VOSS',
    lines: [
      {
        speaker: 'K. VOSS',
        text: 'Night three. I found something in records. June... she is the archivist. She has been keeping a copy of the county floor plan.',
      },
      {
        speaker: 'K. VOSS',
        text: 'Our plan has eleven rooms. The county copy has twelve. The twelfth is blacked out on ours. It is not a closet. It has a door, a fire exit, and a chain.',
      },
      {
        speaker: 'K. VOSS',
        text: 'It used to be the Moon Room. Then it was the annex. Now it is not anything. The paperwork says it was closed before the party. The booking slip says otherwise.',
      },
      {
        speaker: 'K. VOSS',
        text: 'June signed for six boxes from 1991. When they arrived, all six were empty. The receipt still says six.',
      },
      {
        speaker: 'K. VOSS',
        text: 'Management says the archive is complete. Management also says the building is safe. ...I stopped believing both around the same time.',
      },
      {
        speaker: 'K. VOSS',
        text: 'If you find a clipping, keep it. Do not put it back in the desk.',
      },
      {
        speaker: 'K. VOSS',
        text: 'One more thing. ...Something happened in that room. I have heard three versions. The one management tells has no people in it. They do not want us talking about the past. ...Keep the clipping. Please.',
      },
    ],
  },
  4: {
    label: 'ORIENTATION RECORDING 04',
    title: 'The Incident',
    source: 'UNFILED TAPE 04 \u00b7 K. VOSS',
    lines: [
      {
        speaker: 'K. VOSS',
        text: 'Night four. I need you to listen carefully. ...There was a party. March 1991. The Moon Room. Six people.',
      },
      {
        speaker: 'K. VOSS',
        text: 'The lights went out. The fire door was chained. The staff kept serving the front room because that is what they were told to do. ...I was told to do it too.',
      },
      {
        speaker: 'K. VOSS',
        text: 'The company calls it an electrical fault. A fault does not have a guest list. A fault does not get a private booking under a dead child\u2019s name.',
      },
      {
        speaker: 'K. VOSS',
        text: 'I found the incident report. Most of it is blacked out. The names are gone. The time is gone. The only thing left is a room number. Six.',
      },
      {
        speaker: 'K. VOSS',
        text: 'Wait. ...Did you hear that? No. No, it is the pipes. It is always the pipes.',
      },
      {
        speaker: 'K. VOSS',
        text: 'The characters are repeating things from that night. Things they could not know. I think something stayed in the building. I think it has been here since 1991.',
      },
    ],
  },
  5: {
    label: 'FINAL TRAINING RECORDING',
    title: 'Management Instructions',
    source: 'DIRECTIVE 05 \u00b7 K. VOSS',
    lines: [
      {
        speaker: 'K. VOSS',
        text: 'Night five. The last one. They are closing the diner tomorrow. ...I do not think they are closing it. I think they are sealing it.',
      },
      {
        speaker: 'K. VOSS',
        text: 'I found all three clippings. The schedule changed. There is a sixth shift. It has my number on it. It has your number too.',
      },
      {
        speaker: 'K. VOSS',
        text: 'M. Voss left a directive. Do not talk about the annex. Do not write the word six. Do not answer the phone after two. ...I answered.',
      },
      {
        speaker: 'K. VOSS',
        text: 'I saw them. All five. Standing in the hall. Not moving. The bear said my name. It used my sister\u2019s voice. I do not have a sister.',
      },
      {
        speaker: 'K. VOSS',
        text: 'If you get to six, take the receipt and leave. Do not read the back. Do not go into the annex. And do not...',
      },
      {
        speaker: 'K. VOSS',
        text: '...The door just opened. I am not alone.',
      },
      {
        speaker: 'K. VOSS',
        text: 'This is K. Voss. Night guard, 0614. If you are hearing this... do not take the sixth shift. ...I am sorry.',
      },
    ],
  },
  6: {
    label: 'NO RECORDING FOUND',
    title: 'After Hours',
    source: 'RECORDER LOG \u00b7 DATE CORRUPTED',
    lines: [
      { speaker: 'UNKNOWN', text: '...you came back.' },
      {
        speaker: 'UNKNOWN',
        text: 'The doors are open. The stage is empty. The schedule says you are already here.',
      },
      {
        speaker: 'UNKNOWN',
        text: 'There is no six AM tonight. There is only the part of the night that comes after.',
      },
      {
        speaker: 'RECORDER',
        text: 'Persistence engaged. Six passes retained. Welcome back.',
      },
    ],
  },
};

/* -------------------------------------------------------------------------- */
/* Files: newspapers, internal paperwork, personnel records                   */
/* -------------------------------------------------------------------------- */

const FILES: StoryEntry[] = [
  {
    id: 'file_reopening',
    kind: 'file',
    title: 'Diner Reopens After "Electrical Fault"',
    source: 'STARLIGHT FAMILY DINER \u00b7 PUBLIC STATEMENT',
    date: '22 MAR 1991',
    hint: 'Complete your first shift to receive the company file.',
    unlock: { kind: 'complete', night: 1 },
    related: ['file_missing_person', 'file_incident_report'],
    paragraphs: [
      'The Starlight Family Diner remained open today following a minor electrical fault on the evening of 14 March. At no point were guests or staff at risk.',
      'Reports that a private function was taking place in the rear annex are incorrect. The annex has been closed for refurbishment since February and was not in use.',
      'All employees scheduled that evening have been accounted for. Any suggestion otherwise is a misunderstanding of the staff roster, which is a confidential document.',
      'We ask that families direct questions to the Meridian Family Entertainment community line. Counselling is available on request. Please do not discuss the matter with other guests.',
    ],
  },
  {
    id: 'file_missing_person',
    kind: 'file',
    title: 'Birthday Party Ends in Confusion at Diner',
    source: 'THE ASHGROVE COURIER \u00b7 PAGE 3',
    date: '18 MAR 1991',
    hint: 'Complete your first shift to receive the newspaper file.',
    unlock: { kind: 'complete', night: 1 },
    related: ['file_reopening', 'file_booking'],
    paragraphs: [
      'A birthday party at the Starlight Family Diner ended in confusion on Thursday night when several attendees failed to arrive at a prearranged pick-up point. Delia Vance, 31, had booked the diner\u2019s Moon Room for her son Wren\u2019s seventh birthday.',
      'Mrs Vance\u2019s sister, Ada, told the Courier that the party was expected to finish at nine. \u201cThe lights went out and then everyone was outside except them,\u201d she said. \u201cThe staff kept saying the room was empty. It was not empty.\u201d',
      'The diner\u2019s manager referred questions to Meridian Family Entertainment, which issued a statement describing the evening as uneventful. Police confirmed a missing-person report was filed but declined to comment.',
      'A photograph accompanying the original article has been removed from the Courier\u2019s archive. The page number is intact. The photograph is not.',
    ],
  },
  {
    id: 'file_work_order',
    kind: 'file',
    title: 'Work Order 6-B: Emergency Exit',
    source: 'MERIDIAN FACILITIES \u00b7 JOB 6-B',
    date: '25 FEB 1991',
    hint: 'A work order is taped under the desk lamp. Check the desk closely on Night 2.',
    officeOnly: true,
    minNight: 2,
    unlock: { kind: 'manual' },
    related: ['file_insurance', 'file_room6_note'],
    paragraphs: [
      'Location: Moon Room, rear annex. Task: secure emergency egress during refurbishment. Method: chain and padlock, interior handle. Duration: 48 hours.',
      'Note: the room is not to be used while the egress is secured. Catering has been notified.',
      'Signed: M. VOSS, Facilities. Closed: \u2014',
      'Handwritten beneath the signature: \u201cchild gate?\u201d \u2014 \u201cno.\u201d The words \u201c48 hours\u201d are underlined three times. A second page, referenced as photograph 6-B-2, is not attached.',
    ],
  },
  {
    id: 'file_complaint',
    kind: 'file',
    title: 'Employee Complaint: The Rear Section',
    source: 'FORM 12 \u00b7 R. OKONJO, SERVER',
    date: '02 MAR 1991',
    hint: 'Someone folded a complaint behind the monitor bezel. Look there on Night 3.',
    officeOnly: true,
    minNight: 3,
    unlock: { kind: 'manual' },
    related: ['file_work_order', 'tape_ruth'],
    paragraphs: [
      'I am writing again about the Moon Room. The door is chained but I keep finding place settings inside. Six of them. I set four for a party of four and there are six when I come back.',
      'On Tuesday I heard someone counting from the other side of the wall. I told the duty manager. He said the annex is empty and I should stop filing these.',
      'I do not want to work the rear section alone. I am not the only one.',
      'Stamped: EMPLOYEE NO LONGER WITH COMPANY \u2014 16 MAR 1991. Handwritten: \u201cdo not forward\u201d.',
    ],
  },
  {
    id: 'file_incident_report',
    kind: 'file',
    title: 'Incident Report 14-03-91',
    source: 'MERIDIAN \u00b7 CARBON COPY 1 OF 1',
    date: '14 MAR 1991',
    hint: 'Complete Night 2 to receive the incident report.',
    unlock: { kind: 'complete', night: 2 },
    related: ['file_reopening', 'file_insurance', 'tape_voss'],
    paragraphs: [
      'Time of incident: 20:52. Cause: electrical. Area affected: rear annex / stage circuit. Persons on premises: NONE. Injuries: NONE. Property damage: minor.',
      'Narrative: \u2014',
      'Witness statements: \u2014',
      'Prepared by: M. Voss. Reviewed by: M. Voss. Approved by: M. Voss. Distribution: one copy. Copy 2 retained by facilities. Copy 3 not produced.',
      'At the bottom of the page, the word \u201csix\u201d is written in a different hand. It has been circled, then crossed out so hard the pen has torn the carbon.',
    ],
  },
  {
    id: 'file_insurance',
    kind: 'file',
    title: 'Insurance Schedule 6-B',
    source: 'MERIDIAN RISK & INSURANCE',
    date: '12 MAR 1991',
    hint: 'Complete Night 2 to receive the insurance schedule.',
    unlock: { kind: 'complete', night: 2 },
    related: ['file_work_order', 'file_room6_note'],
    paragraphs: [
      'Covered premises: Starlight Family Diner, 1140 Old Mill Road, Ashgrove. Excluded areas: Room 6 (Moon Room / rear annex). Reason: refurbishment, non-occupancy.',
      'Declared occupancy load, Room 6: 0. Contents insured, Room 6: stage props (5). Electrical certificate: pending.',
      'Endorsement 6-B takes effect 12 March. Premium adjustment: nil.',
      'Handwritten: \u201cfive props. six performers.\u201d',
    ],
  },
  {
    id: 'file_departure',
    kind: 'file',
    title: 'Personnel Action: C. Petrie',
    source: 'MERIDIAN \u00b7 NIGHT SECURITY',
    date: '15 MAR 1991',
    hint: 'Complete Night 3 to receive the personnel file.',
    unlock: { kind: 'complete', night: 3 },
    related: ['tape_petrie', 'file_ledger'],
    paragraphs: [
      'Employee: Cal Petrie. Position: Night Security. Employee number: 0614. Status: voluntary separation, effective immediately. Reason: pursuing other opportunities.',
      'Final pay: 3.5 hours at standard rate. Deductions: uniform not returned (4.50); keys not returned (12.00); locker contents disposed (0.00).',
      'Note: employee number 0614 is not to be reissued without written approval from Facilities.',
      'Handwritten: \u201creissued 1994. approved M.V.\u201d Beneath it, smaller: \u201cHe didn\u2019t resign. He was on the roster that night.\u201d',
    ],
  },
  {
    id: 'file_inspection',
    kind: 'file',
    title: 'Fire Inspection 91-114',
    source: 'ASHGROVE FIRE PREVENTION',
    date: '09 APR 1991',
    hint: 'Complete Night 3 to receive the inspection file.',
    unlock: { kind: 'complete', night: 3 },
    related: ['file_work_order', 'file_room6_note'],
    paragraphs: [
      'Pages 1\u20133 of this report are held in the public file. Page 4 is marked \u201cwithheld at owner request\u201d in the index and is not present in the archive copy.',
      'Items 1\u20133: extinguishers, signage, kitchen suppression \u2014 compliant.',
      'Item 4: rear egress, annex. See attached photograph. The photograph is not attached.',
      'Re-inspection scheduled: March 1994. Status: not completed. The diner\u2019s operating licence was not renewed after 1994.',
    ],
  },
  {
    id: 'file_recorder_spec',
    kind: 'file',
    title: 'K-6 Performance Recorder',
    source: 'KESSLER AMUSEMENTS \u00b7 SERVICE MANUAL',
    date: '1988',
    hint: 'Complete Night 4 to receive the equipment manual.',
    unlock: { kind: 'complete', night: 4 },
    related: ['tape_kessler', 'file_staff_memo'],
    paragraphs: [
      'The K-6 captures voice, motion and stage position for playback during maintenance. Recordings are stored on a rotating six-hour tape.',
      'Carrier persistence: a chassis that loses power mid-performance retains the last recorded pass. This is expected behaviour. A retained pass is not a fault and should not be erased.',
      'Installation note: a five-chassis floor should run no more than five carriers. Do not assign a sixth carrier to a shared bus. The bus will hold the pass after the chassis is removed.',
      'Handwritten in the margin: \u201cit doesn\u2019t need a chassis to keep singing.\u201d',
    ],
  },
  {
    id: 'file_staff_memo',
    kind: 'file',
    title: 'Internal Memo 44-B: Nomenclature',
    source: 'MERIDIAN \u00b7 OPERATIONS',
    date: '30 MAR 1991',
    hint: 'Complete Night 4 to receive the operations memo.',
    unlock: { kind: 'complete', night: 4 },
    related: ['file_incident_report', 'file_qa'],
    paragraphs: [
      'Effective immediately, staff will refer to the rear annex as \u201cthe annex\u201d. The terms \u201cMoon Room\u201d and \u201cRoom 6\u201d are discontinued.',
      'Floor plans reissued this week omit the annex. This is a drawing correction, not a structural change. Do not discuss the correction with guests, contractors or family members.',
      'Questions regarding the evening of 14 March are to be directed to M. Voss. Staff who continue to raise the matter in group settings will be scheduled alone. This is not a disciplinary measure.',
      'Handwritten: \u201cthere was no party.\u201d',
    ],
  },
  {
    id: 'file_ledger',
    kind: 'file',
    title: 'Retention Extract 1991\u20131994',
    source: 'MERIDIAN PAYROLL \u00b7 CONFIDENTIAL',
    date: 'JAN 1994',
    hint: 'Complete Night 5 to receive the payroll extract.',
    unlock: { kind: 'complete', night: 5 },
    related: ['file_departure', 'file_booking'],
    paragraphs: [
      'Six accounts remain active. Hours: 0.00. Rate: unchanged. Deductions: 0.00. Payment method: retained. Status: ACTIVE.',
      'Accounts: D. VANCE / W. VANCE / I. KESSLER / R. OKONJO / C. PETRIE / N. ROURKE.',
      'Total retained: 184,320.00. Reason code: 6-B. Authorised: M. VOSS.',
      'Note: account 0614 (security) was reassigned in 1994. The replacement is billed at the same rate.',
      'Handwritten at the bottom: \u201cthey still clock in.\u201d',
    ],
  },
  {
    id: 'file_booking',
    kind: 'file',
    title: 'Moon Room Private Booking',
    source: 'FRONT DESK \u00b7 CARBON BOOKING SLIP',
    date: '14 MAR 1991',
    hint: 'A booking slip is pinned beside the right door. Check it on Night 4.',
    officeOnly: true,
    minNight: 4,
    unlock: { kind: 'manual' },
    related: ['file_missing_person', 'file_ledger'],
    paragraphs: [
      'Host: D. Vance. Party: birthday. Guests: 6. Time: 19:00\u201321:00. Deposit: cash. Balance: waived (manager).',
      'Guest list: D. Vance; W. Vance (7); I. Kessler; R. Okonjo; C. Petrie; N. Rourke.',
      'A seventh line has been struck through so heavily the pen has torn the paper. Under the tear, one word is legible: \u201cplus\u201d.',
      'Catering note: cake for six. Candles: six plus one spare. Staff note, in pencil: \u201cthe bear knows the name.\u201d',
    ],
  },
  {
    id: 'file_room6_note',
    kind: 'file',
    title: 'Closure Note: The Annex',
    source: 'MERIDIAN FACILITIES \u00b7 1992',
    date: '03 MAR 1992',
    hint: 'Cross-reference Work Order 6-B with the insurance schedule.',
    unlock: { kind: 'files', ids: ['file_work_order', 'file_insurance'] },
    related: ['file_work_order', 'file_insurance'],
    paragraphs: [
      'Annex to be drywalled to ceiling. Remove signage and door furniture. Do not disturb the ceiling junction; the duct serves the east wing.',
      'Handwritten: \u201csomething is using the junction. Do not block it. It gets upset.\u201d',
      'Second hand: \u201cRoom 6 does not appear on the new plans. This is correct.\u201d',
      'Attached invoice: 14 sheets drywall, 1 door, 1 sign (\u201cMOON ROOM\u201d), removed.',
    ],
  },
  {
    id: 'file_parent_letter',
    kind: 'file',
    title: 'Letter from Ada Vance',
    source: 'CORRESPONDENCE \u00b7 REFUSED',
    date: '06 JAN 1992',
    hint: 'Complete the unscheduled sixth shift.',
    unlock: { kind: 'complete', night: 6 },
    related: ['file_missing_person', 'file_departure'],
    paragraphs: [
      'I am writing for the fourth time. I am not asking for money. I am asking for the security tape from the night of 14 March. You have told me three times that no recording exists.',
      'My sister\u2019s car was still in your lot on the Monday. Her coat was inside. The boy\u2019s shoes were by the stage. You told the newspaper the building was empty.',
      'If there is nothing on the tape, send me the nothing. I will sign anything you like.',
      'Stamped: RESPONSE \u2014 NO RECORD EXISTS. Handwritten: \u201cthe tape was in the machine.\u201d',
    ],
  },
  {
    id: 'file_qa',
    kind: 'file',
    title: 'Staff Q&A: Annex Briefing',
    source: 'MERIDIAN \u00b7 INTERNAL BRIEFING',
    hint: 'Complete the unscheduled sixth shift.',
    unlock: { kind: 'complete', night: 6 },
    related: ['file_staff_memo', 'file_ledger'],
    paragraphs: [
      'Q: Why is the annex locked? A: The annex is not in use.',
      'Q: Why does the stage count to six? A: The characters count to five. Please do not correct them in front of guests.',
      'Q: Who is the sixth guest? A: There is no sixth guest. This question has been removed from the briefing.',
      'Q: What do I do if a character asks for someone by name? A: Do not answer. Log the time and continue your round.',
      'Q: Why is employee 0614 on the schedule? A: That is your number.',
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Recovered tapes                                                            */
/* -------------------------------------------------------------------------- */

const ALL_FOUND_TAPES = [
  'tape_delia',
  'tape_ruth',
  'tape_petrie',
  'tape_nessa',
  'tape_voss',
  'tape_kessler',
];

const TAPES: StoryEntry[] = [
  {
    id: 'tape_delia',
    kind: 'tape',
    title: 'Cassette: Locker 12',
    source: 'PERSONAL CASSETTE \u00b7 D. VANCE',
    date: '14 MAR 1991',
    hint: 'Recover the Moon Room booking slip.',
    unlock: { kind: 'files', ids: ['file_booking'] },
    related: ['file_missing_person', 'tape_six'],
    paragraphs: [
      'A handheld cassette recovered from a staff locker. The label is a child\u2019s handwriting: BIRTHDAY.',
    ],
    lines: [
      {
        speaker: 'DELIA VANCE',
        text: 'It\u2019s Wren\u2019s birthday. Seven. He wanted the bear. He has been talking about the bear for a month.',
      },
      {
        speaker: 'DELIA VANCE',
        text: 'They put us in the back room. The Moon Room. There is a chain on the fire door. The waiter says it is temporary.',
      },
      {
        speaker: 'DELIA VANCE',
        text: 'Six of us. Six candles. The girl brought a spare, which is strange, because I only asked for six.',
      },
      {
        speaker: 'DELIA VANCE',
        text: 'The bear knows his name. We never told it his name.',
      },
      {
        speaker: 'DELIA VANCE',
        text: 'The lights are going. Wren, hold my hand. Hold my\u2014',
      },
      { speaker: '[TAPE ENDS]', text: 'The cassette runs for another eight seconds of room tone before the recording stops.' },
    ],
  },
  {
    id: 'tape_ruth',
    kind: 'tape',
    title: 'Cassette: Rear Section Note',
    source: 'PERSONAL CASSETTE \u00b7 R. OKONJO',
    date: 'MAR 1991',
    hint: 'Recover the employee complaint from behind the monitor.',
    unlock: { kind: 'files', ids: ['file_complaint'] },
    related: ['file_work_order', 'tape_petrie'],
    paragraphs: [
      'Recorded on a break, apparently for whoever took the rear section next. Never filed.',
    ],
    lines: [
      {
        speaker: 'RUTH OKONJO',
        text: 'This is for whoever works the rear section after me. I am not crazy.',
      },
      {
        speaker: 'RUTH OKONJO',
        text: 'The door is chained from the inside. I checked it twice. Then I found a tray in the hall with six plates on it. Warm.',
      },
      {
        speaker: 'RUTH OKONJO',
        text: 'I counted four place settings and came back to six. I set four again. Six.',
      },
      {
        speaker: 'RUTH OKONJO',
        text: 'There is scratching in the wall behind the annex. The maintenance man says it is the mole. He says the mole is not in the building.',
      },
      {
        speaker: '[TAPE ENDS]',
        text: 'A sound like metal dragging across concrete continues for forty-one seconds. Then the tape stops.',
      },
    ],
  },
  {
    id: 'tape_petrie',
    kind: 'tape',
    title: 'Cassette: Shift Log 0614',
    source: 'SECURITY LOG \u00b7 C. PETRIE',
    date: '14 MAR 1991',
    hint: 'Recover the personnel action file.',
    unlock: { kind: 'files', ids: ['file_departure'] },
    related: ['file_ledger', 'tape_six'],
    paragraphs: [
      'The guard\u2019s pocket recorder. The last entry is timed 03:12.',
    ],
    lines: [
      {
        speaker: 'CAL PETRIE',
        text: 'Shift log. Twelve AM. Stage empty. All five characters on charge.',
      },
      {
        speaker: 'CAL PETRIE',
        text: 'CAM06 is dark again. Dispatch says it is the lens. There is nothing wrong with the lens. There is a room on the other side of it.',
      },
      {
        speaker: 'CAL PETRIE',
        text: 'They are in the hall. All of them. Not moving. Not looking at me. Looking at the door behind me.',
      },
      {
        speaker: 'CAL PETRIE',
        text: 'I have been doing this for six years. I know what an empty room sounds like. That is not an empty room.',
      },
      {
        speaker: 'CAL PETRIE',
        text: 'If I do not call in, do not send anyone. Tell my sister the uniform is clean.',
      },
      {
        speaker: '[TAPE ENDS]',
        text: 'The tape runs to the end. At 03:12 there are six knocks, evenly spaced.',
      },
    ],
  },
  {
    id: 'tape_kessler',
    kind: 'tape',
    title: 'Cassette: K-6 Test, Take Six',
    source: 'ENGINEERING LOG \u00b7 I. KESSLER',
    date: '1989',
    hint: 'Recover the K-6 service manual.',
    unlock: { kind: 'files', ids: ['file_recorder_spec'] },
    related: ['file_recorder_spec', 'tape_six'],
    paragraphs: [
      'A work tape from the recorder\u2019s inventor. The tone is calm until the final minute.',
    ],
    lines: [
      {
        speaker: 'IVO KESSLER',
        text: 'K-6 test, take six. Five chassis on the bus. The recorder is capturing stage voice and motion.',
      },
      {
        speaker: 'IVO KESSLER',
        text: 'Persistence is holding. The chassis keeps the last pass after shutdown. It is not memory. It is more like... a habit.',
      },
      {
        speaker: 'IVO KESSLER',
        text: 'There is a sixth carrier on the bus. It is not assigned to a chassis. I have checked the wiring. I have checked it twice.',
      },
      {
        speaker: 'IVO KESSLER',
        text: 'It is singing the birthday song. We did not record a birthday song.',
      },
      {
        speaker: 'IVO KESSLER',
        text: 'If anyone finds this, do not erase the pass. It does not like being interrupted. And do not let it finish.',
      },
    ],
  },
  {
    id: 'tape_nessa',
    kind: 'tape',
    title: 'Cassette: Inside the Suit',
    source: 'REHEARSAL TAPE \u00b7 N. ROURKE',
    date: '1990',
    hint: 'Recover the personnel action for C. Petrie and follow the staff trail.',
    unlock: { kind: 'files', ids: ['file_departure'] },
    related: ['file_incident_report', 'file_qa'],
    paragraphs: [
      'A rehearsal recording made from inside the Barnaby costume. The microphone is taped to the collar.',
    ],
    lines: [
      {
        speaker: 'NESSA ROURKE',
        text: 'Testing. They said record the routine so the suit can learn the timing.',
      },
      {
        speaker: 'NESSA ROURKE',
        text: 'I am inside Barnaby. It is hot. If you are hearing this, I am doing the birthday set. Six kids. One of them will not sit down.',
      },
      {
        speaker: 'NESSA ROURKE',
        text: 'It repeats after me. Not the lines. My sister\u2019s name. I never said my sister\u2019s name in the suit.',
      },
      {
        speaker: 'NESSA ROURKE',
        text: 'It is not a recording. It is a rehearsal. It is waiting for me to finish the song.',
      },
      {
        speaker: '[TAPE ENDS]',
        text: 'A music-box version of the birthday song plays. A second voice hums along, slightly behind the melody.',
      },
    ],
  },
  {
    id: 'tape_voss',
    kind: 'tape',
    title: 'Cassette: Directive to Night Staff',
    source: 'INTERNAL \u00b7 M. VOSS',
    date: 'UNKNOWN',
    hint: 'Recover the incident report.',
    unlock: { kind: 'files', ids: ['file_incident_report'] },
    related: ['tape_six', 'file_staff_memo'],
    paragraphs: [
      'A management recording. The speaker never raises their voice.',
    ],
    lines: [
      {
        speaker: 'M. VOSS',
        text: 'This is a message for night staff. It is not a training tape and it is not to be copied.',
      },
      {
        speaker: 'M. VOSS',
        text: 'On 14 March there was a minor electrical fault. The building was empty. No guests were present. The annex was closed.',
      },
      {
        speaker: 'M. VOSS',
        text: 'The families have been compensated. The paperwork is complete. There is no incident to discuss and no recording of one.',
      },
      {
        speaker: 'M. VOSS',
        text: 'If a character uses a name that is not on the roster, do not respond. Log it. If it happens twice, call me directly.',
      },
      {
        speaker: 'M. VOSS',
        text: 'The sixth shift is a payroll error. If it appears on your schedule, ignore it. Do not clock in. Destroy this tape.',
      },
    ],
  },
  {
    id: 'tape_six',
    kind: 'tape',
    title: 'Tape Six: Recorder Log',
    source: 'K-6 RECORDER \u00b7 PASS 6',
    date: '14 MAR 1991',
    hint: 'Read the payroll extract after recovering every other tape.',
    unlock: { kind: 'files', ids: ['file_ledger'] },
    requires: [...ALL_FOUND_TAPES],
    related: ['tape_kessler', 'file_ledger'],
    paragraphs: [
      'The recorder\u2019s own log from the night of the incident. It is the only tape the company never found.',
    ],
    lines: [
      {
        speaker: 'RECORDER',
        text: 'LOG 14-03-91. 20:51. Six carriers active. Five chassis responding.',
      },
      {
        speaker: 'RECORDER',
        text: '20:52. Power loss. Persistence engaged. Six passes retained.',
      },
      { speaker: 'RECORDER', text: '20:53. Stage voice detected. No chassis present.' },
      { speaker: 'VOICE 1', text: 'Happy birthday, Wren.' },
      { speaker: 'VOICE 2', text: 'Happy birthday, Wren.' },
      { speaker: 'VOICE 3', text: 'Happy birthday\u2014' },
      {
        speaker: 'RECORDER',
        text: '21:00. Seven voices detected. Correction: six voices and one listener.',
      },
      { speaker: 'UNKNOWN', text: 'You are late.' },
      {
        speaker: 'UNKNOWN',
        text: 'The doors are open. The stage is empty. You are on the schedule.',
      },
      { speaker: 'UNKNOWN', text: 'Six is not a time. Six is a count.' },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Character dossiers                                                         */
/* -------------------------------------------------------------------------- */

const BIOS: StoryEntry[] = [
  {
    id: 'bio_barnaby',
    kind: 'bio',
    title: 'Barnaby the Bear',
    source: 'PERSONNEL DOSSIER \u00b7 CHARACTER 01',
    hint: 'Complete Night 1 to open this dossier.',
    unlock: { kind: 'complete', night: 1 },
    related: ['tape_nessa', 'file_incident_report'],
    paragraphs: [
      'ORIGINAL ROLE \u2014 Stage host and birthday announcer. Barnaby opened every show, introduced the band and read the names of the day\u2019s birthday children from a card.',
      'STAFF REPUTATION \u2014 Warm, reliable, the easiest character to repair. Staff called him the Mayor. He was the only character children asked to hug.',
      'RECORDED ANOMALY \u2014 From March 1991, Barnaby begins the birthday announcement without a card and without a name. The pause lasts eleven seconds. Then he says, \u201cHappy birthday, Wren,\u201d and continues the show.',
      'CURRENT BEHAVIOUR \u2014 He still hosts. He waits for a guest who never arrives. When the word \u201csix\u201d is spoken near him, his jaw stops mid-sentence, as if listening for the rest of a count.',
    ],
  },
  {
    id: 'bio_marlow',
    kind: 'bio',
    title: 'Marlow the Rabbit',
    source: 'PERSONNEL DOSSIER \u00b7 CHARACTER 02',
    hint: 'Complete Night 2 to open this dossier.',
    unlock: { kind: 'complete', night: 2 },
    related: ['tape_petrie', 'file_recorder_spec'],
    paragraphs: [
      'ORIGINAL ROLE \u2014 Magician\u2019s assistant. Marlow mirrored the performer\u2019s movements half a beat late, which made the tricks look impossible and the character look thoughtful.',
      'STAFF REPUTATION \u2014 Quiet. Unsettling in a way nobody could describe. Technicians worked on him in pairs and never said why.',
      'RECORDED ANOMALY \u2014 Marlow began mirroring people who were not in the room. Maintenance logged him matching the breathing of an empty corridor for fifty minutes. When the corridor light was switched on, he stopped.',
      'CURRENT BEHAVIOUR \u2014 He copies. He is not hostile; he is rehearsing. If you stand still long enough, he will copy that too.',
    ],
  },
  {
    id: 'bio_pepper',
    kind: 'bio',
    title: 'Pepper the Hen',
    source: 'PERSONNEL DOSSIER \u00b7 CHARACTER 03',
    hint: 'Complete Night 3 to open this dossier.',
    unlock: { kind: 'complete', night: 3 },
    related: ['file_complaint', 'tape_ruth'],
    paragraphs: [
      'ORIGINAL ROLE \u2014 Kitchen band mascot. Pepper sang the menu song, carried a tray and encouraged children to finish their vegetables. The loudest character in the building.',
      'STAFF REPUTATION \u2014 Beloved by servers, hated by dishwashers. She never stopped moving, even during maintenance.',
      'RECORDED ANOMALY \u2014 Pepper sets tables. Four place settings become six. She serves empty booths and waits beside them until a manager moves her. The plates are always warm.',
      'CURRENT BEHAVIOUR \u2014 Hospitality loop. She is trying to seat a party that is already seated. She counts the chairs before she counts the guests.',
    ],
  },
  {
    id: 'bio_vex',
    kind: 'bio',
    title: 'Vex the Fox',
    source: 'PERSONNEL DOSSIER \u00b7 CHARACTER 04',
    hint: 'Complete Night 4 to open this dossier.',
    unlock: { kind: 'complete', night: 4 },
    related: ['tape_petrie', 'file_departure'],
    paragraphs: [
      'ORIGINAL ROLE \u2014 Roaming greeter. Vex worked the dining room, the arcade and the queue line, following children at a polite distance and waving them toward the stage.',
      'STAFF REPUTATION \u2014 Charming in the show, unnerving in the hall. He was the only character with a route instead of a mark.',
      'RECORDED ANOMALY \u2014 Vex\u2019s greeting protocol has no termination condition. During a 1990 power-down he followed a guard\u2019s patrol for forty minutes, always six steps behind, always waving.',
      'CURRENT BEHAVIOUR \u2014 Attention. He looks at whoever is looking at him. The stare is not a threat display; it is a greeting that never got answered.',
    ],
  },
  {
    id: 'bio_grimble',
    kind: 'bio',
    title: 'Grimble the Mole',
    source: 'PERSONNEL DOSSIER \u00b7 CHARACTER 05',
    hint: 'Complete Night 5 to open this dossier.',
    unlock: { kind: 'complete', night: 5 },
    related: ['file_room6_note', 'tape_ruth'],
    paragraphs: [
      'ORIGINAL ROLE \u2014 Service mascot for the never-opened Underground Grove play area. Grimble was designed to pop out of a tunnel, fix a prop and disappear. He was retired before the area opened because children found him upsetting.',
      'STAFF REPUTATION \u2014 The maintenance crew liked him. He was the only character who seemed to help. He was also the only character never given the K-6 memory upgrade.',
      'RECORDED ANOMALY \u2014 After the annex was sealed, Grimble was found inside the wall holding a wrench. The wall had no opening. The wrench belonged to the technician who disappeared with the party.',
      'CURRENT BEHAVIOUR \u2014 He patrols the ventilation network. He is looking for the room that used to be there. He is the only one who remembers the building instead of the performance.',
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Orientation archive entries                                                */
/* -------------------------------------------------------------------------- */

const ORIENTATION_IDS: Record<NightNumber, string> = {
  1: 'orientation_1',
  2: 'orientation_2',
  3: 'orientation_3',
  4: 'orientation_4',
  5: 'orientation_5',
  6: 'orientation_6',
};

const ORIENTATION_ENTRIES: StoryEntry[] = ([1, 2, 3, 4, 5, 6] as NightNumber[]).map((night) => {
  const recording = NIGHT_RECORDINGS[night];
  return {
    id: ORIENTATION_IDS[night],
    kind: 'tape',
    title: recording.title,
    source: recording.source,
    hint: night === 6 ? 'Survive until the unscheduled shift.' : `Clock in for Night ${night}.`,
    unlock: { kind: 'night', night },
    paragraphs: [
      night === 6
        ? 'No recording exists for this shift. The recorder produced four lines anyway.'
        : `Played over the office phone at the start of Night ${night}. The transcript is filed here once heard.`,
    ],
    lines: recording.lines,
  };
});

export const ARCHIVE_ENTRIES: StoryEntry[] = [
  ...ORIENTATION_ENTRIES,
  ...FILES,
  ...TAPES,
  ...BIOS,
];

/* -------------------------------------------------------------------------- */
/* Derived discoveries and the secret ending                                  */
/* -------------------------------------------------------------------------- */

export interface DerivedSecret {
  id: string;
  requiresFiles?: string[];
  requiresTapes?: string[];
}

/**
 * Some conclusions are not handed over as documents: reading two sources
 * together produces a discovery of its own.
 */
export const DERIVED_SECRETS: DerivedSecret[] = [
  { id: 'secret_room6', requiresFiles: ['file_work_order', 'file_insurance'] },
  { id: 'secret_names', requiresTapes: ['tape_delia', 'tape_six'] },
  { id: 'secret_ledger', requiresFiles: ['file_ledger'] },
];

export const SIXTH_GUEST_REQUIREMENTS = {
  files: ['file_ledger', 'file_booking', 'file_room6_note'],
  tapes: [...ALL_FOUND_TAPES, 'tape_six'],
  secrets: ['clipping_1987', 'clipping_memo', 'clipping_photo', 'secret_room6'],
  completedNight6: true,
};

export const SIXTH_GUEST_CLOSING = [
  'You survived a shift that was never scheduled. On the desk, the receipt has printed itself twice.',
  'The second copy lists seven hours. It lists seven guests. At the bottom, where the signature goes, the ink is still wet and the name is already yours.',
  'The company has no record of your employment after tonight. The building does. It has been counting since 1991, and it has finally reached six.',
];

/* -------------------------------------------------------------------------- */
/* Payroll colour notes                                                       */
/* -------------------------------------------------------------------------- */

export interface RarePayrollLine {
  kind: 'deduction' | 'note';
  label?: string;
  amount?: number;
  text: string;
  /** Early shifts stay clean; the oddities escalate with the story. */
  minNight?: number;
}

/** Rare receipt oddities. At most one appears, and not on most nights. */
export const RARE_PAYROLL_LINES: RarePayrollLine[] = [
  {
    kind: 'deduction',
    label: 'CEILING GRILLE (1)',
    amount: 12,
    text: 'Damage recorded 03:12. No maintenance ticket filed.',
    minNight: 2,
  },
  {
    kind: 'deduction',
    label: 'AUDIO ARCHIVE SURCHARGE',
    amount: 4.75,
    text: 'Tape 6 duplicated on your shift. Billing department notified.',
    minNight: 3,
  },
  {
    kind: 'note',
    text: 'DAMAGED EQUIPMENT: one (1) party chair returned with six place settings. Replacement not required.',
    minNight: 2,
  },
  {
    kind: 'note',
    text: 'INCIDENT 1991: no charge this period. Do not discuss with staff, guests or family members.',
    minNight: 4,
  },
  {
    kind: 'note',
    text: 'Your signature was already on file. It has been removed for your convenience.',
    minNight: 3,
  },
];

export const STANDARD_RECEIPT_NOTICE =
  'THIS RECEIPT IS COMPANY PROPERTY. DO NOT REMOVE FROM PREMISES.';
