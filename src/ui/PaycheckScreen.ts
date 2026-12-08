import type { SaveData, StoryEnding, VictoryInfo } from '../game/types';
import type { PayrollReceipt } from '../systems/Payroll';
import { formatScrip } from '../systems/Payroll';
import { ARCHIVE_ENTRIES, SIXTH_GUEST_CLOSING, type StoryEntry } from '../story/Lore';
import { Screen, button, h } from './Screen';

export interface PaycheckCallbacks {
  next: () => void;
  custom: () => void;
  night6: () => void;
  menu: () => void;
  sound: (kind: 'print' | 'stamp' | 'cut') => void;
}

export interface PaycheckDetails {
  receipt: PayrollReceipt;
  info: VictoryInfo;
  save: SaveData;
  ending: StoryEnding | null;
  unlocks: StoryEntry[];
  reducedMotion: boolean;
}

interface MetaRow {
  label: string;
  value: string;
  className?: string;
}

/**
 * The end-of-shift payroll receipt. This is a deliberate pause between the
 * 6 AM bell and the next night: the player has to read what the company thinks
 * their shift was worth before they can continue.
 */
export class PaycheckScreen extends Screen {
  private readonly callbacks: PaycheckCallbacks;
  private readonly title = h('h2', 'paycheck-title', 'END OF SHIFT');
  private readonly subtitle = h('p', 'paycheck-sub');
  private readonly paper = h('div', 'paycheck-paper');
  private readonly receipt = h('div', 'paycheck-receipt');
  private readonly story = h('div', 'paycheck-story');
  private readonly unlocks = h('div', 'paycheck-unlocks');
  private readonly actions = h('div', 'paycheck-actions');
  private readonly hint = h('p', 'paycheck-hint');
  private readonly primary: HTMLButtonElement;
  private readonly customButton: HTMLButtonElement;
  private readonly night6Button: HTMLButtonElement;
  private readonly menuButton: HTMLButtonElement;

  private printTimers: number[] = [];
  private printed = false;
  private details: PaycheckDetails | null = null;
  private primaryAction: (() => void) | null = null;

  constructor(parent: HTMLElement, callbacks: PaycheckCallbacks) {
    super(parent, 'paycheck-screen');
    this.callbacks = callbacks;

    const shell = h('div', 'paycheck-shell');
    const head = h('div', 'paycheck-head');
    head.appendChild(h('p', 'paycheck-kicker', 'MERIDIAN FAMILY ENTERTAINMENT / PAYROLL'));
    head.appendChild(this.title);
    head.appendChild(this.subtitle);
    shell.appendChild(head);

    const layout = h('div', 'paycheck-layout');
    this.paper.appendChild(h('div', 'paycheck-perforation'));
    const receiptWrap = h('div', 'paycheck-paper-inner');
    receiptWrap.appendChild(this.receipt);
    this.paper.appendChild(receiptWrap);
    this.paper.appendChild(h('div', 'paycheck-perforation bottom'));
    // Clicking the paper completes the print immediately: a printer should
    // never make the player wait if they have already read the room.
    this.paper.addEventListener('click', () => this.completePrint());
    layout.appendChild(this.paper);

    const side = h('aside', 'paycheck-side');
    side.appendChild(this.story);
    side.appendChild(this.unlocks);
    this.primary = button('Continue', 'primary big paycheck-continue', () => this.primaryAction?.());
    this.customButton = button('Custom Night', '', () => this.callbacks.custom());
    this.night6Button = button('Enter Night 6', '', () => this.callbacks.night6());
    this.menuButton = button('Main Menu', 'ghost', () => this.callbacks.menu());
    this.actions.append(this.primary, this.customButton, this.night6Button, this.menuButton);
    side.appendChild(this.actions);
    side.appendChild(this.hint);
    layout.appendChild(side);
    shell.appendChild(layout);

    shell.appendChild(
      h(
        'p',
        'paycheck-footnote',
        'Paid in company scrip. Scrip is not legal tender and cannot be exchanged for currency.',
      ),
    );
    this.root.appendChild(shell);
  }

  showPaycheck(details: PaycheckDetails): void {
    this.details = details;
    this.printed = false;
    this.clearTimers();
    this.paper.classList.remove('complete');
    this.actions.classList.remove('ready');
    this.hint.textContent = details.reducedMotion ? '' : 'Printing\u2026 click the receipt to skip.';
    this.subtitle.textContent = details.receipt.unscheduled
      ? 'The schedule had no shift tonight. The printer printed one anyway.'
      : 'The morning shift is late. The building is quiet.';
    this.renderReceipt(details.receipt);
    this.renderStory(details);
    this.configureActions(details);
    this.show();
    if (details.reducedMotion) {
      this.callbacks.sound('print');
      this.completePrint();
    } else {
      this.startPrint();
    }
  }

  /** Keyboard path: finish printing, then continue. */
  advance(): void {
    if (!this.isVisible) return;
    if (!this.printed) {
      this.completePrint();
      return;
    }
    this.primaryAction?.();
  }

  isPrinting(): boolean {
    return this.isVisible && !this.printed;
  }

  protected override onHide(): void {
    this.clearTimers();
  }

  private configureActions(details: PaycheckDetails): void {
    const { info, save } = details;
    if (info.nextNight) {
      this.primary.textContent = `Night ${info.nextNight}`;
      this.primaryAction = () => this.callbacks.next();
    } else if (save.night6Unlocked && info.mode !== 'night6') {
      this.primary.textContent = 'Enter Night 6';
      this.primaryAction = () => this.callbacks.night6();
    } else {
      this.primary.textContent = 'Return to Menu';
      this.primaryAction = () => this.callbacks.menu();
    }
    this.customButton.style.display =
      save.customNightUnlocked && info.mode !== 'custom' ? '' : 'none';
    this.night6Button.style.display =
      save.night6Unlocked && info.mode !== 'night6' && Boolean(info.nextNight) ? '' : 'none';
    this.night6Button.onclick = () => this.callbacks.night6();
  }

  private renderReceipt(receipt: PayrollReceipt): void {
    this.receipt.innerHTML = '';

    const logo = h('div', 'paycheck-logo');
    logo.appendChild(h('span', 'paycheck-star', '\u2605'));
    const logoCopy = h('div', 'paycheck-logo-copy');
    logoCopy.appendChild(h('span', 'paycheck-company', receipt.company));
    logoCopy.appendChild(h('span', 'paycheck-department', receipt.department));
    logo.appendChild(logoCopy);
    this.receipt.appendChild(this.line(logo, 'paycheck-head-line'));

    const meta = h('div', 'paycheck-meta');
    const rows: MetaRow[] = [
      { label: 'EMPLOYEE', value: `${receipt.employeeName} / NO. ${receipt.employeeNo}` },
      { label: 'POSITION', value: receipt.position },
      { label: 'LOCATION', value: receipt.location },
      { label: 'SHIFT', value: receipt.shiftLabel, className: 'paycheck-shift' },
      { label: 'SHIFT DURATION', value: `${receipt.hours.toFixed(2)} HOURS` },
      { label: 'RECEIPT', value: receipt.receiptNo },
    ];
    for (const row of rows) {
      const element = h('div', `paycheck-meta-row ${row.className ?? ''}`.trim());
      element.appendChild(h('span', 'paycheck-meta-label', row.label));
      element.appendChild(h('span', 'paycheck-meta-value', row.value));
      meta.appendChild(this.line(element));
    }
    this.receipt.appendChild(meta);
    this.receipt.appendChild(this.rule());

    this.receipt.appendChild(this.sectionTitle('EARNINGS'));
    const earnings: MetaRow[] = [
      { label: 'BASE RATE', value: `${formatScrip(receipt.hourlyRate)} / HOUR` },
      { label: 'HOURS WORKED', value: receipt.hours.toFixed(2) },
      { label: 'BASE PAY', value: formatScrip(receipt.basePay) },
      { label: 'NIGHT DIFFERENTIAL', value: formatScrip(receipt.differential) },
      { label: 'POWER EFFICIENCY', value: formatScrip(receipt.efficiencyBonus) },
    ];
    for (const row of earnings) {
      const element = h('div', 'paycheck-row');
      element.appendChild(h('span', 'paycheck-row-label', row.label));
      element.appendChild(h('span', 'paycheck-row-value', row.value));
      this.receipt.appendChild(this.line(element));
    }
    const gross = h('div', 'paycheck-row total');
    gross.appendChild(h('span', '', 'GROSS PAY'));
    gross.appendChild(h('span', '', formatScrip(receipt.gross)));
    this.receipt.appendChild(this.line(gross, 'paycheck-gross'));

    this.receipt.appendChild(this.sectionTitle('DEDUCTIONS'));
    for (const deduction of receipt.deductions) {
      const element = h('div', 'paycheck-row deduction');
      element.appendChild(h('span', 'paycheck-row-label', deduction.label));
      element.appendChild(h('span', 'paycheck-row-value', formatScrip(-deduction.amount)));
      if (deduction.note) {
        element.title = deduction.note;
        element.classList.add('flagged');
      }
      this.receipt.appendChild(this.line(element));
    }
    if (receipt.deductions.length === 0) {
      this.receipt.appendChild(this.line(h('div', 'paycheck-row', 'NONE')));
    }
    const deductionsTotal = h('div', 'paycheck-row subtotal');
    deductionsTotal.appendChild(h('span', '', 'TOTAL DEDUCTIONS'));
    deductionsTotal.appendChild(h('span', '', formatScrip(-receipt.totalDeductions)));
    this.receipt.appendChild(this.line(deductionsTotal));

    const net = h('div', 'paycheck-net');
    net.appendChild(h('span', 'paycheck-net-label', 'TOTAL PAYMENT'));
    net.appendChild(h('span', 'paycheck-net-value', formatScrip(receipt.net)));
    this.receipt.appendChild(this.line(net, 'paycheck-net-line'));

    if (receipt.rareNote) {
      const rare = h('div', 'paycheck-rare');
      rare.appendChild(h('span', 'paycheck-rare-label', 'NOTE'));
      rare.appendChild(h('span', 'paycheck-rare-copy', receipt.rareNote));
      this.receipt.appendChild(this.line(rare));
    }

    const signature = h('div', 'paycheck-signature');
    signature.appendChild(h('span', 'paycheck-signature-line'));
    signature.appendChild(h('span', 'paycheck-signature-label', 'EMPLOYEE SIGNATURE'));
    const approval = h('div', 'paycheck-approval');
    approval.appendChild(h('span', 'paycheck-signature-line'));
    approval.appendChild(h('span', 'paycheck-signature-label', `APPROVED \u00b7 ${receipt.signedBy}`));
    const signs = h('div', 'paycheck-signs');
    signs.append(signature, approval);
    this.receipt.appendChild(this.line(signs));

    const stamp = h('div', `paycheck-stamp ${receipt.stamp === 'PENDING' ? 'pending' : ''}`);
    stamp.appendChild(h('span', 'paycheck-stamp-main', receipt.stamp));
    stamp.appendChild(h('span', 'paycheck-stamp-sub', `PAYROLL \u00b7 ${receipt.signedBy}`));
    stamp.appendChild(h('span', 'paycheck-stamp-date', receipt.printedAt));
    this.receipt.appendChild(stamp);

    const notice = h('p', 'paycheck-notice', receipt.notice);
    this.receipt.appendChild(this.line(notice));
  }

  private renderStory(details: PaycheckDetails): void {
    this.story.innerHTML = '';
    const { ending, info, save } = details;

    if (ending === 'sixth_guest') {
      this.story.classList.add('visible');
      this.story.classList.add('secret');
      this.story.appendChild(h('p', 'paycheck-ending-label', 'ENDING UNLOCKED \u00b7 THE SIXTH GUEST'));
      for (const paragraph of SIXTH_GUEST_CLOSING) {
        this.story.appendChild(h('p', 'paycheck-ending-copy', paragraph));
      }
    } else if (ending === 'afterhours') {
      this.story.classList.add('visible');
      this.story.classList.remove('secret');
      this.story.appendChild(h('p', 'paycheck-ending-label', 'ALTERNATE ENDING RECORDED'));
      this.story.appendChild(
        h(
          'p',
          'paycheck-ending-copy',
          'At 6 AM the doors opened by themselves. The stage was empty. On the desk was tomorrow\u2019s schedule, already signed. The diner has been closed for years.',
        ),
      );
    } else if (ending === 'final') {
      this.story.classList.add('visible');
      this.story.classList.remove('secret');
      this.story.appendChild(h('p', 'paycheck-ending-label', 'FINAL SHIFT \u00b7 THE DINER CLOSES'));
      this.story.appendChild(
        h(
          'p',
          'paycheck-ending-copy',
          'The last shift is paid. The keys are not collected. On the back of the receipt, in pencil, someone has written: you are not the first 0614.',
        ),
      );
      this.story.appendChild(
        h(
          'p',
          'paycheck-ending-copy dim',
          'The company has closed the file. The building has not.',
        ),
      );
    } else {
      this.story.classList.remove('visible');
      this.story.classList.remove('secret');
    }

    this.unlocks.innerHTML = '';
    if (details.unlocks.length > 0) {
      this.unlocks.classList.add('visible');
      this.unlocks.appendChild(
        h('p', 'paycheck-unlocks-label', 'NEW MATERIAL FILED TO EXTRAS'),
      );
      for (const entry of details.unlocks.slice(0, 4)) {
        this.unlocks.appendChild(h('p', 'paycheck-unlock-title', entry.title));
      }
      if (details.unlocks.length > 4) {
        this.unlocks.appendChild(
          h('p', 'paycheck-unlock-more', `+${details.unlocks.length - 4} more`),
        );
      }
    } else {
      this.unlocks.classList.remove('visible');
    }

    this.unlocks.appendChild(
      h(
        'p',
        'paycheck-archive-count',
        `EVIDENCE FILED ${save.archive.length} / ${ARCHIVE_ENTRIES.length}`,
      ),
    );

    const details2 = h('div', 'paycheck-meta-extra');
    details2.appendChild(
      h(
        'p',
        'paycheck-meta-extra-line',
        `TIME SURVIVED ${formatDuration(info.timeSurvived)} \u00b7 POWER ${info.powerRemaining.toFixed(1)}% \u00b7 GROSS ${formatScrip(details.receipt.gross)}`,
      ),
    );
    this.unlocks.appendChild(details2);
  }

  private startPrint(): void {
    const lines = [...this.receipt.querySelectorAll<HTMLElement>('.pay-line')];
    for (const line of lines) line.classList.remove('printed');
    this.callbacks.sound('print');
    const interval = 44;
    lines.forEach((line, index) => {
      const timer = window.setTimeout(() => {
        line.classList.add('printed');
      }, index * interval);
      this.printTimers.push(timer);
    });
    const finish = window.setTimeout(() => this.completePrint(), lines.length * interval + 160);
    this.printTimers.push(finish);
  }

  private completePrint(): void {
    if (this.printed) return;
    this.printed = true;
    this.callbacks.sound('cut');
    this.clearTimers();
    for (const line of this.receipt.querySelectorAll<HTMLElement>('.pay-line')) {
      line.classList.add('printed');
    }
    this.paper.classList.add('complete');
    this.actions.classList.add('ready');
    this.hint.textContent = 'Press SPACE or click CONTINUE to leave the office.';
    if (this.details && !this.details.reducedMotion) this.callbacks.sound('stamp');
  }

  private clearTimers(): void {
    for (const timer of this.printTimers) window.clearTimeout(timer);
    this.printTimers = [];
  }

  private line(element: HTMLElement, extra = ''): HTMLElement {
    element.classList.add('pay-line');
    if (extra) element.classList.add(extra);
    return element;
  }

  private rule(): HTMLElement {
    const rule = h('div', 'paycheck-rule');
    return this.line(rule);
  }

  private sectionTitle(text: string): HTMLElement {
    return this.line(h('p', 'paycheck-section-title', text));
  }
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
