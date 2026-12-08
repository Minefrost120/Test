import type { SaveData } from '../game/types';
import { ACHIEVEMENTS } from '../systems/AchievementManager';
import { SECRETS } from '../systems/SecretsManager';
import { PAYROLL, formatScrip } from '../systems/Payroll';
import type { StoryState } from '../systems/StoryManager';
import type { StoryEntry } from '../story/Lore';
import { Screen, button, h } from './Screen';

export interface ExtrasCallbacks {
  close: () => void;
  startNight6: () => void;
  tapePrepare: (entryId: string) => Promise<number[]>;
  tapePlayLine: (entryId: string, lineIndex: number) => void;
  tapeStop: () => void;
  scareAudio: (id: string) => void;
}

type ExtrasTab = 'files' | 'tapes' | 'personnel' | 'scares' | 'secrets' | 'records';

const TABS: { id: ExtrasTab; label: string }[] = [
  { id: 'files', label: 'FILES' },
  { id: 'tapes', label: 'TAPES' },
  { id: 'personnel', label: 'PERSONNEL' },
  { id: 'scares', label: 'SCARES' },
  { id: 'secrets', label: 'SECRETS' },
  { id: 'records', label: 'RECORDS' },
];

/**
 * The jumpscare gallery is earned, not given: an entry only appears after that
 * character has actually caught the player at least once.
 */
const SCARES: { id: string; name: string; role: string; copy: string }[] = [
  {
    id: 'barnaby',
    name: 'Barnaby the Bear',
    role: 'STAGE HOST / EAST DOOR',
    copy: 'The Mayor does not hurry. He fills the doorway, ducks under the frame, and announces a name that is not yours.',
  },
  {
    id: 'marlow',
    name: 'Marlow the Rabbit',
    role: 'MAGICIAN\u2019S ASSISTANT / WEST DOOR',
    copy: 'He copies the shape of your last movement a half-second late, then copies the scream before you make it.',
  },
  {
    id: 'pepper',
    name: 'Pepper the Hen',
    role: 'KITCHEN BAND / CAMERA INTERFERENCE',
    copy: 'The menu song plays through a beak that should not be able to close. She is still setting the table.',
  },
  {
    id: 'vex',
    name: 'Vex the Fox',
    role: 'ROAMING GREETER / STORAGE',
    copy: 'The greeting protocol terminates at arm\u2019s length. He has been waiting for you to finish waving back.',
  },
  {
    id: 'grimble',
    name: 'Grimble the Mole',
    role: 'SERVICE / VENTILATION',
    copy: 'The grille opens from the inside. He drops without a sound, wrench first, and the ducts go quiet behind him.',
  },
];

const KIND_LABEL: Record<StoryEntry['kind'], string> = {
  file: 'DOCUMENT',
  tape: 'RECOVERED TAPE',
  bio: 'PERSONNEL DOSSIER',
};

/**
 * Expanded evidence archive. Every tab is a view onto the same recovered
 * material; entries appear only after the player has actually found them, and
 * locked entries explain what is still missing without giving the contents
 * away. No story text is shown at boot.
 */
export class ExtrasUI extends Screen {
  private readonly callbacks: ExtrasCallbacks;
  private readonly body = h('div', 'extras-body');
  private readonly tabBar = h('div', 'extras-tabs');
  private readonly panels = new Map<ExtrasTab, HTMLElement>();
  private readonly tabButtons = new Map<ExtrasTab, HTMLButtonElement>();
  private readonly night6Button: HTMLButtonElement;
  private readonly night6Note = h('p', 'extras-night6-note');
  private readonly summary = h('p', 'extras-summary');
  private save: SaveData | null = null;
  private story: StoryState | null = null;
  private activeTab: ExtrasTab = 'files';
  private reader: HTMLElement | null = null;
  private playTimer: number | null = null;
  private readonly playLineTimers: number[] = [];
  private playStartTimes: number[] = [];
  private playElapsed = 0;
  private playDuration = 0;
  private playEntryId: string | null = null;
  private playLineCount = 0;
  private playToken = 0;
  private preparing = false;
  private playButton: HTMLButtonElement | null = null;
  private playProgress: HTMLElement | null = null;
  private playStatus: HTMLElement | null = null;

  constructor(parent: HTMLElement, callbacks: ExtrasCallbacks) {
    super(parent, 'extras-screen');
    this.callbacks = callbacks;
    const shell = h('div', 'extras-shell');
    const head = h('header', 'extras-head');
    const copy = h('div', '');
    copy.appendChild(h('p', 'extras-kicker', 'ARCHIVE / PERSONNEL FILE'));
    copy.appendChild(h('h2', 'extras-title', 'EXTRAS'));
    copy.appendChild(
      h(
        'p',
        'extras-copy',
        'Recovered material from the Starlight Family Diner. Some of it was never meant to be filed. The archive only keeps what you have actually found.',
      ),
    );
    this.summary.className = 'extras-summary';
    copy.appendChild(this.summary);
    head.appendChild(copy);
    head.appendChild(button('Close', 'ghost', () => this.callbacks.close()));
    shell.appendChild(head);

    for (const tab of TABS) {
      const tabButton = h('button', 'extras-tab');
      tabButton.type = 'button';
      tabButton.dataset.tab = tab.id;
      tabButton.setAttribute('role', 'tab');
      tabButton.addEventListener('click', () => this.selectTab(tab.id));
      this.tabBar.appendChild(tabButton);
      this.tabButtons.set(tab.id, tabButton);
    }
    this.tabBar.setAttribute('role', 'tablist');
    this.tabBar.setAttribute('aria-label', 'Evidence archive');
    shell.appendChild(this.tabBar);
    shell.appendChild(this.body);

    const night6 = h('section', 'extras-night6');
    const night6Copy = h('div', '');
    night6Copy.appendChild(h('p', 'extras-panel-title', 'UNSCHEDULED SHIFT'));
    night6Copy.appendChild(
      h(
        'p',
        'extras-night6-copy',
        'A sixth shift exists in the payroll system. It has no date and no end time. Recover all three clippings to open it.',
      ),
    );
    night6Copy.appendChild(this.night6Note);
    night6.appendChild(night6Copy);
    this.night6Button = button('Enter Night 6', 'primary', () => this.callbacks.startNight6());
    night6.appendChild(this.night6Button);
    shell.appendChild(night6);

    const foot = h('footer', 'extras-foot');
    foot.appendChild(button('Back', 'ghost', () => this.callbacks.close()));
    foot.appendChild(
      h('span', 'extras-footnote', 'Progress is stored locally in your browser. Evidence is never reset.'),
    );
    shell.appendChild(foot);
    this.root.appendChild(shell);
  }

  showExtras(save: SaveData, story: StoryState): void {
    this.save = save;
    this.story = story;
    this.closeReader();
    this.stopPlayback();
    this.summary.textContent = `FILES ${story.counts.files} / ${story.totals.files} \u00b7 TAPES ${story.counts.tapes} / ${story.totals.tapes} \u00b7 PERSONNEL ${story.counts.bios} / ${story.totals.bios}`;

    this.body.innerHTML = '';
    this.panels.clear();
    for (const tab of TABS) {
      const panel = h('section', 'extras-panel-body');
      panel.dataset.panel = tab.id;
      panel.setAttribute('role', 'tabpanel');
      this.renderPanel(tab.id, panel, save, story);
      this.body.appendChild(panel);
      this.panels.set(tab.id, panel);
    }

    const tabsWithCounts: Record<ExtrasTab, string> = {
      files: `${story.counts.files}/${story.totals.files}`,
      tapes: `${story.counts.tapes}/${story.totals.tapes}`,
      personnel: `${story.counts.bios}/${story.totals.bios}`,
      scares: `${save.jumpscares.length}/${SCARES.length}`,
      secrets: `${save.secrets.length}/${SECRETS.length}`,
      records: '',
    };
    for (const [id, tabButton] of this.tabButtons) {
      tabButton.textContent = `${TABS.find((tab) => tab.id === id)?.label ?? id} ${tabsWithCounts[id]}`.trim();
    }

    this.night6Button.style.display = save.night6Unlocked ? '' : 'none';
    this.night6Note.textContent = save.night6Unlocked
      ? 'The sixth shift is available. It cannot be paused away.'
      : 'Locked. Find all three newspaper clippings in the security office.';
    this.selectTab(this.activeTab);
    this.show();
  }

  isReading(): boolean {
    return Boolean(this.reader);
  }

  closeReader(): void {
    this.stopPlayback();
    this.reader?.remove();
    this.reader = null;
  }

  protected override onHide(): void {
    this.closeReader();
    this.stopPlayback();
  }

  private selectTab(tab: ExtrasTab): void {
    this.activeTab = tab;
    for (const [id, panel] of this.panels) panel.hidden = id !== tab;
    for (const [id, tabButton] of this.tabButtons) {
      const selected = id === tab;
      tabButton.classList.toggle('selected', selected);
      tabButton.setAttribute('aria-selected', selected ? 'true' : 'false');
    }
  }

  private renderPanel(tab: ExtrasTab, panel: HTMLElement, save: SaveData, story: StoryState): void {
    switch (tab) {
      case 'files':
        panel.appendChild(
          this.panelIntro(
            'RECOVERED FILES',
            'Newspaper reports, company paperwork and personnel records. Some of these documents disagree with each other.',
          ),
        );
        panel.appendChild(this.cardGrid(story.entries.filter((entry) => entry.kind === 'file'), story));
        break;
      case 'tapes':
        panel.appendChild(
          this.panelIntro(
            'TAPE ARCHIVE',
            'Orientation recordings and cassettes recovered from lockers, machines and the records office. Transcripts are provided.',
          ),
        );
        panel.appendChild(this.cardGrid(story.entries.filter((entry) => entry.kind === 'tape'), story));
        break;
      case 'personnel':
        panel.appendChild(
          this.panelIntro(
            'PERSONNEL DOSSIERS',
            'Five characters, five histories. None of them is haunted in quite the same way.',
          ),
        );
        panel.appendChild(this.cardGrid(story.entries.filter((entry) => entry.kind === 'bio'), story));
        break;
      case 'scares':
        this.renderScares(panel, save);
        break;
      case 'secrets':
        this.renderSecrets(panel, save);
        break;
      case 'records':
        this.renderRecords(panel, save, story);
        break;
      default:
        break;
    }
  }

  private panelIntro(title: string, copy: string): HTMLElement {
    const intro = h('div', 'extras-panel-intro');
    intro.appendChild(h('h3', 'extras-panel-title', title));
    intro.appendChild(h('p', 'extras-panel-copy', copy));
    return intro;
  }

  private cardGrid(entries: StoryEntry[], story: StoryState): HTMLElement {
    const grid = h('div', 'archive-grid');
    for (const entry of entries) {
      const unlocked = story.entries.some(
        (candidate) => candidate.id === entry.id && this.isEntryUnlocked(candidate.id, story),
      );
      if (!unlocked) {
        const locked = h('div', 'archive-card locked');
        locked.appendChild(h('span', 'archive-card-kind', KIND_LABEL[entry.kind]));
        locked.appendChild(h('h4', 'archive-card-title', 'UNDISCOVERED'));
        locked.appendChild(h('p', 'archive-card-hint', entry.hint));
        locked.appendChild(h('span', 'archive-card-lock', 'LOCKED'));
        grid.appendChild(locked);
        continue;
      }
      const card = h('button', 'archive-card found');
      card.type = 'button';
      card.dataset.entry = entry.id;
      card.appendChild(h('span', 'archive-card-kind', KIND_LABEL[entry.kind]));
      card.appendChild(h('h4', 'archive-card-title', entry.title));
      card.appendChild(
        h('p', 'archive-card-source', `${entry.source}${entry.date ? ` \u00b7 ${entry.date}` : ''}`),
      );
      card.appendChild(h('span', 'archive-card-open', entry.kind === 'tape' ? 'OPEN TAPE' : 'READ'));
      card.addEventListener('click', () => this.openReader(entry));
      grid.appendChild(card);
    }
    return grid;
  }

  private isEntryUnlocked(id: string, story: StoryState): boolean {
    return (
      story.files.some((entry) => entry.id === id) ||
      story.tapes.some((entry) => entry.id === id) ||
      story.bios.some((entry) => entry.id === id)
    );
  }

  private renderScares(panel: HTMLElement, save: SaveData): void {
    panel.appendChild(
      this.panelIntro(
        'JUMSCARE GALLERY',
        'Every character has one. The gallery only records the ones that have actually happened to you.',
      ),
    );
    const grid = h('div', 'scare-grid');
    for (const scare of SCARES) {
      const seen = save.jumpscares.includes(scare.id);
      const card = h('article', `scare-card ${seen ? 'seen' : 'locked'}`);
      card.appendChild(h('span', 'scare-glyph', seen ? '\u25c9' : '\u25cb'));
      card.appendChild(h('p', 'scare-role', scare.role));
      card.appendChild(h('h4', 'scare-name', seen ? scare.name : 'NOT YET WITNESSED'));
      card.appendChild(
        h('p', 'scare-copy', seen ? scare.copy : 'This entry fills in after the character reaches you.'),
      );
      if (seen) {
        const play = button('Play stinger', 'scare-play', () => this.callbacks.scareAudio(scare.id));
        card.appendChild(play);
      }
      grid.appendChild(card);
    }
    panel.appendChild(grid);
  }

  private renderSecrets(panel: HTMLElement, save: SaveData): void {
    panel.appendChild(
      this.panelIntro(
        'RECOVERED MATERIAL',
        'Clippings, transmissions and deductions that do not belong in a company file. Recovered items stay recovered.',
      ),
    );
    const secretList = h('div', 'secret-list');
    for (const secret of SECRETS) {
      const found = save.secrets.includes(secret.id);
      const entry = h('article', `secret-entry ${found ? 'found' : ''}`);
      entry.appendChild(h('h4', 'secret-title', found ? secret.title : 'UNDISCOVERED'));
      entry.appendChild(h('p', 'secret-copy', found ? secret.body : secret.hint));
      if (found) entry.appendChild(h('span', 'secret-tag', 'RECOVERED'));
      secretList.appendChild(entry);
    }
    panel.appendChild(secretList);
  }

  private renderRecords(panel: HTMLElement, save: SaveData, story: StoryState): void {
    panel.appendChild(
      this.panelIntro(
        'SHIFT RECORD',
        'What the building has on file about you, and what you have on file about the building.',
      ),
    );
    const stats: [string, string][] = [
      ['Nights completed', `${save.completedNights.filter((night) => night <= 5).length} / 5`],
      ['Shifts worked', String(save.shiftsCompleted)],
      ['Deaths on record', String(save.deaths)],
      ['Files recovered', `${story.counts.files} / ${story.totals.files}`],
      ['Tapes recovered', `${story.counts.tapes} / ${story.totals.tapes}`],
      ['Personnel dossiers', `${story.counts.bios} / ${story.totals.bios}`],
      ['Secrets recovered', `${save.secrets.length} / ${SECRETS.length}`],
      ['Custom runs', String(save.bestCustomScores.length)],
      ['Jumpscares witnessed', `${save.jumpscares.length} / ${SCARES.length}`],
      ['Endings recorded', save.endings.length ? save.endings.join(', ').replace(/_/g, ' ').toUpperCase() : 'NONE'],
      ['Base pay earned', formatScrip(earnedBasePay(save))],
    ];
    const statList = h('div', 'record-list');
    for (const [label, value] of stats) {
      const row = h('div', 'record-row');
      row.appendChild(h('span', 'record-label', label));
      row.appendChild(h('span', 'record-value', value));
      statList.appendChild(row);
    }
    panel.appendChild(statList);

    if (save.bestCustomScores.length > 0) {
      const best = save.bestCustomScores[0];
      const bestPanel = h('div', 'extras-best-panel');
      bestPanel.appendChild(h('h3', 'extras-panel-title small', 'BEST CUSTOM SCORE'));
      bestPanel.appendChild(h('p', 'extras-best', String(best.score)));
      bestPanel.appendChild(
        h(
          'p',
          'extras-best-detail',
          `B${best.levels.barnaby} M${best.levels.marlow} P${best.levels.pepper} V${best.levels.vex} G${best.levels.grimble} \u00b7 ${best.victory ? 'SURVIVED' : 'FAILED'}`,
        ),
      );
      panel.appendChild(bestPanel);
    }

    const achievements = h('div', 'extras-achievements');
    achievements.appendChild(h('h3', 'extras-panel-title', 'ACHIEVEMENTS'));
    const achievementList = h('div', 'achievement-list');
    for (const achievement of ACHIEVEMENTS) {
      const unlocked = save.achievements.includes(achievement.id);
      const row = h('div', `achievement ${unlocked ? 'unlocked' : 'locked'}`);
      row.appendChild(h('span', 'achievement-dot', unlocked ? '\u25cf' : '\u25cb'));
      const copy = h('div', 'achievement-copy');
      copy.appendChild(
        h(
          'strong',
          'achievement-name',
          unlocked ? achievement.name : achievement.secret ? 'CLASSIFIED' : achievement.name,
        ),
      );
      copy.appendChild(h('span', 'achievement-desc', achievement.description));
      row.appendChild(copy);
      achievementList.appendChild(row);
    }
    achievements.appendChild(achievementList);
    panel.appendChild(achievements);

    if (story.secretEndingReady) {
      const ready = h('div', 'extras-ending-ready');
      ready.appendChild(h('p', 'extras-panel-title', 'EVIDENCE COMPLETE'));
      ready.appendChild(
        h(
          'p',
          'extras-panel-copy',
          'The booking, the ledger and every recovered tape point at the same night. Survive the unscheduled shift again to file the ending.',
        ),
      );
      panel.appendChild(ready);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Reader and tape playback                                           */
  /* ------------------------------------------------------------------ */

  private openReader(entry: StoryEntry): void {
    this.closeReader();
    const overlay = h('div', 'reader-overlay');
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) this.closeReader();
    });
    const paper = h('article', 'reader-paper');
    const head = h('header', 'reader-head');
    head.appendChild(
      h('p', 'reader-kicker', `${KIND_LABEL[entry.kind]} \u00b7 ${entry.source}`),
    );
    head.appendChild(h('h3', 'reader-title', entry.title));
    if (entry.date) head.appendChild(h('p', 'reader-date', entry.date));
    const close = h('button', 'reader-close', '\u00d7');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close document');
    close.addEventListener('click', () => this.closeReader());
    head.appendChild(close);
    paper.appendChild(head);

    const body = h('div', 'reader-body');
    for (const paragraph of entry.paragraphs) {
      body.appendChild(h('p', 'reader-copy', paragraph));
    }

    if (entry.lines && entry.lines.length > 0) {
      const tape = h('div', 'reader-tape');
      const controls = h('div', 'reader-tape-controls');
      this.playButton = button('Play tape', 'primary reader-play', () => this.togglePlayback(entry));
      this.playStatus = h('span', 'reader-tape-status', `${entry.lines.length} segments`);
      const progressTrack = h('div', 'reader-tape-track');
      this.playProgress = h('div', 'reader-tape-progress');
      progressTrack.appendChild(this.playProgress);
      controls.append(this.playButton, this.playStatus);
      tape.appendChild(h('p', 'reader-tape-label', 'TRANSCRIPT'));
      tape.appendChild(controls);
      tape.appendChild(progressTrack);
      const lineList = h('div', 'reader-lines');
      entry.lines.forEach((line, index) => {
        const row = h('div', 'reader-line');
        row.dataset.line = String(index);
        row.appendChild(h('span', 'reader-speaker', line.speaker));
        row.appendChild(h('span', 'reader-line-text', line.text));
        lineList.appendChild(row);
      });
      tape.appendChild(lineList);
      body.appendChild(tape);
    }
    paper.appendChild(body);

    if (entry.related && entry.related.length > 0 && this.save && this.story) {
      const related = h('div', 'reader-related');
      related.appendChild(h('p', 'reader-related-label', 'CROSS-REFERENCE'));
      for (const id of entry.related) {
        const target = this.story.entries.find((candidate) => candidate.id === id);
        if (!target) continue;
        const unlocked = this.isEntryUnlocked(id, this.story);
        related.appendChild(
          h('p', `reader-related-item ${unlocked ? '' : 'locked'}`.trim(), unlocked ? target.title : 'NOT YET RECOVERED'),
        );
      }
      paper.appendChild(related);
    }

    const foot = h('footer', 'reader-foot');
    foot.appendChild(h('span', 'reader-foot-note', 'STARLIGHT / MERIDIAN ARCHIVE COPY'));
    foot.appendChild(button('Close File', 'ghost', () => this.closeReader()));
    paper.appendChild(foot);

    overlay.appendChild(paper);
    this.root.appendChild(overlay);
    this.reader = overlay;
    this.playEntryId = entry.id;
    this.playLineCount = entry.lines?.length ?? 0;
    this.applyPlaybackState(entry);
  }

  private async togglePlayback(entry: StoryEntry): Promise<void> {
    if (this.playTimer !== null || this.preparing) {
      this.stopPlayback(entry);
      this.applyPlaybackState(entry);
      return;
    }
    const lines = entry.lines?.length ?? 0;
    if (lines === 0) return;
    const token = ++this.playToken;
    this.preparing = true;
    this.playEntryId = entry.id;
    this.playLineCount = lines;
    this.playElapsed = 0;
    if (this.playButton) this.playButton.disabled = true;
    if (this.playStatus) this.playStatus.textContent = 'LOADING TAPE\u2026';
    let durations: number[] = [];
    try {
      durations = await this.callbacks.tapePrepare(entry.id);
    } catch {
      durations = [];
    }
    if (token !== this.playToken || !this.reader) {
      this.preparing = false;
      return;
    }
    const safeDurations = Array.from({ length: lines }, (_, index) => {
      const value = durations[index];
      return Number.isFinite(value) && value > 0.4 ? value : 3.2;
    });
    this.playStartTimes = [];
    let cursor = 0;
    for (const duration of safeDurations) {
      this.playStartTimes.push(cursor);
      cursor += duration + 0.22;
    }
    this.playDuration = Math.max(0.1, cursor);
    this.preparing = false;
    if (this.playButton) {
      this.playButton.disabled = false;
      this.playButton.textContent = 'Stop tape';
    }
    this.playTimer = window.setInterval(() => {
      this.playElapsed += 0.1;
      const index = Math.max(
        0,
        Math.min(lines - 1, this.playStartTimes.filter((start) => start <= this.playElapsed).length - 1),
      );
      this.updatePlaybackUI(entry, index);
      if (this.playElapsed >= this.playDuration) this.stopPlayback(entry);
    }, 100);
    this.updatePlaybackUI(entry, 0);
    this.callbacks.tapePlayLine(entry.id, 0);
    for (let index = 1; index < lines; index += 1) {
      this.playLineTimers.push(
        window.setTimeout(() => {
          if (token !== this.playToken) return;
          this.callbacks.tapePlayLine(entry.id, index);
          this.updatePlaybackUI(entry, index);
        }, this.playStartTimes[index] * 1000),
      );
    }
  }

  private updatePlaybackUI(entry: StoryEntry, index: number): void {
    if (!this.reader) return;
    const rows = this.reader.querySelectorAll<HTMLElement>('.reader-line');
    rows.forEach((row, rowIndex) => row.classList.toggle('active', rowIndex === index));
    const active = rows[index];
    active?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (this.playProgress) {
      const fraction = this.playDuration > 0 ? Math.min(1, this.playElapsed / this.playDuration) : 0;
      this.playProgress.style.width = `${Math.round(fraction * 100)}%`;
    }
    if (this.playStatus) {
      this.playStatus.textContent = this.preparing
        ? 'LOADING TAPE\u2026'
        : this.playTimer !== null
          ? `SEGMENT ${Math.min(index + 1, this.playLineCount)} / ${this.playLineCount}`
          : `${entry.lines?.length ?? 0} segments`;
    }
    if (this.playButton) {
      this.playButton.textContent = this.preparing
        ? 'Loading\u2026'
        : this.playTimer !== null
          ? 'Stop tape'
          : 'Play tape';
      this.playButton.dataset.entry = entry.id;
    }
  }

  private applyPlaybackState(entry: StoryEntry): void {
    if (!this.reader) return;
    const rows = this.reader.querySelectorAll<HTMLElement>('.reader-line');
    rows.forEach((row) => row.classList.remove('active'));
    if (this.playButton) {
      this.playButton.disabled = false;
      this.playButton.textContent = 'Play tape';
    }
    if (this.playStatus) this.playStatus.textContent = `${entry.lines?.length ?? 0} segments`;
    if (this.playProgress) this.playProgress.style.width = '0%';
  }

  private stopPlayback(entry?: StoryEntry): void {
    this.playToken += 1;
    this.preparing = false;
    for (const timer of this.playLineTimers) window.clearTimeout(timer);
    this.playLineTimers.length = 0;
    if (this.playTimer !== null) {
      window.clearInterval(this.playTimer);
      this.playTimer = null;
      this.callbacks.tapeStop();
    }
    if (this.playButton) {
      this.playButton.disabled = false;
      this.playButton.textContent = 'Play tape';
    }
    if (entry) {
      this.playElapsed = 0;
      const rows = this.reader?.querySelectorAll<HTMLElement>('.reader-line');
      rows?.forEach((row) => row.classList.remove('active'));
      if (this.playProgress) this.playProgress.style.width = '0%';
      if (this.playStatus) this.playStatus.textContent = `${entry.lines?.length ?? 0} segments`;
    }
  }
}

function earnedBasePay(save: SaveData): number {
  return save.completedNights
    .filter((night) => night <= 5)
    .reduce(
      (sum, night) =>
        sum + PAYROLL.hours * PAYROLL.hourlyRate + PAYROLL.nightDifferential * Math.max(0, night - 1),
      0,
    );
}
