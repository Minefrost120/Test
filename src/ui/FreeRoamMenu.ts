import type { FreeRoamSaveData } from '../freeroam/types';
import { FREE_ROAM_CHAPTERS, CHAPTER_ORDER } from '../freeroam/Chapters';
import { Screen, button, h } from './Screen';

export interface FreeRoamMenuCallbacks {
  start: (chapter: 1 | 2 | 3, resume: boolean) => void;
  restart: (chapter: 1 | 2 | 3) => void;
  close: () => void;
}

/**
 * Story Mode chapter select. It reads only the free-roam save, so the campaign
 * file and the three chapter unlocks stay independent.
 */
export class FreeRoamMenu extends Screen {
  private readonly callbacks: FreeRoamMenuCallbacks;
  private readonly body: HTMLElement;
  private readonly endingStrip: HTMLElement;
  private readonly progressLine: HTMLElement;

  constructor(parent: HTMLElement, callbacks: FreeRoamMenuCallbacks) {
    super(parent, 'freeroam-select-screen');
    this.callbacks = callbacks;
    const shell = h('div', 'frselect-shell');
    const top = h('div', 'frselect-top');
    const titleWrap = h('div', 'frselect-title-wrap');
    titleWrap.append(
      h('p', 'frselect-kicker', 'NIGHTSHIFT · STORY MODE'),
      h('h1', 'frselect-title', 'THE AFTERMATH'),
      h('p', 'frselect-sub', 'Three chapters. One truth. The restaurant was only the entrance.'),
    );
    const close = button('BACK', 'frselect-back', () => this.callbacks.close());
    top.append(titleWrap, close);

    const status = h('div', 'frselect-status');
    this.progressLine = h('p', 'frselect-progress', '');
    this.endingStrip = h('div', 'frselect-endings');
    status.append(this.progressLine, this.endingStrip);

    this.body = h('div', 'frselect-chapters');
    shell.append(top, status, this.body, h('p', 'frselect-foot', 'Progress is saved after every checkpoint. Chapters unlock in order.'));
    this.root.appendChild(shell);
  }

  showStory(save: FreeRoamSaveData): void {
    this.refresh(save);
    this.show();
  }

  refresh(save: FreeRoamSaveData): void {
    const completed = CHAPTER_ORDER.filter((id) => save.chapters[id].completed).length;
    const evidence = save.evidence.length;
    this.progressLine.textContent = `${completed} / 3 CHAPTERS COMPLETE · ${evidence} FILES RECOVERED · ${formatTime(save.playSeconds)} INVESTIGATED`;
    this.endingStrip.replaceChildren();
    const endings: [string, string][] = [
      ['escape', 'ESCAPE'],
      ['coverup', 'COVER-UP'],
      ['truth', 'TRUTH'],
      ['hidden', 'HIDDEN'],
    ];
    for (const [id, label] of endings) {
      const chip = h('span', `frselect-ending ${save.endings.includes(id as never) ? 'found' : ''}`.trim(), label);
      this.endingStrip.appendChild(chip);
    }
    this.body.replaceChildren();
    for (const id of CHAPTER_ORDER) {
      const chapter = FREE_ROAM_CHAPTERS[id];
      const progress = save.chapters[id];
      const locked = !progress.unlocked;
      const card = h('article', `frselect-card ${locked ? 'locked' : ''} ${progress.completed ? 'complete' : ''}`.trim());
      const number = h('div', 'frselect-number');
      number.append(h('span', 'frselect-roman', id === 1 ? 'I' : id === 2 ? 'II' : 'III'));
      number.append(h('span', 'frselect-duration', chapter.duration));
      const copy = h('div', 'frselect-copy');
      copy.append(
        h('p', 'frselect-card-kicker', progress.completed ? 'CHAPTER COMPLETE' : locked ? 'LOCKED' : 'AVAILABLE'),
        h('h2', 'frselect-card-title', chapter.title),
        h('p', 'frselect-card-sub', chapter.subtitle),
        h('p', 'frselect-card-tagline', chapter.tagline),
      );
      const chapterEvidence = chapter.evidence.filter((entry) => save.evidence.includes(entry.id)).length;
      const bar = h('div', 'frselect-bar');
      const fill = h('span', 'frselect-fill');
      fill.style.width = `${Math.round((chapterEvidence / Math.max(1, chapter.evidence.length)) * 100)}%`;
      bar.appendChild(fill);
      const evidenceLine = h(
        'p',
        'frselect-card-meta',
        `EVIDENCE ${chapterEvidence} / ${chapter.evidence.length} · ${progress.checkpoint ? `CHECKPOINT ${progress.checkpoint.objective + 1}` : 'NO CHECKPOINT'}`,
      );
      copy.append(bar, evidenceLine);
      const actions = h('div', 'frselect-actions');
      if (locked) {
        actions.appendChild(h('span', 'frselect-locked-note', 'Complete Night 6 and the previous chapter to open this file.'));
      } else {
        if (progress.checkpoint) {
          actions.appendChild(
            button('CONTINUE', 'frselect-action primary', () => this.callbacks.start(id, true)),
          );
          actions.appendChild(
            button('RESTART', 'frselect-action', () => this.callbacks.restart(id)),
          );
        } else {
          actions.appendChild(
            button(progress.completed ? 'REPLAY CHAPTER' : 'BEGIN CHAPTER', 'frselect-action primary', () =>
              this.callbacks.start(id, false),
            ),
          );
        }
      }
      card.append(number, copy, actions);
      this.body.appendChild(card);
    }
    void this.callbacks;
  }
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours > 0 ? `${hours}H ${minutes}M` : `${minutes}M`;
}
