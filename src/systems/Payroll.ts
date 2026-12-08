import type { GameMode, NightNumber } from '../game/types';
import {
  COMPANY,
  EMPLOYEE_NO,
  LOCATION,
  RARE_PAYROLL_LINES,
  RESTAURANT,
  STANDARD_RECEIPT_NOTICE,
} from '../story/Lore';

/**
 * End-of-shift payroll. The diner pays in its own scrip, which is why the
 * amounts look like money and the receipt says they are not.
 */
export const PAYROLL = {
  hourlyRate: 15,
  hours: 6,
  nightDifferential: 1.5,
  efficiencyRate: 0.25,
  uniformFee: 2.25,
} as const;

export interface PayrollDeduction {
  label: string;
  amount: number;
  note?: string;
}

export interface PayrollReceipt {
  receiptNo: string;
  company: string;
  department: string;
  employeeName: string;
  employeeNo: string;
  position: string;
  restaurant: string;
  location: string;
  shiftLabel: string;
  night: NightNumber;
  mode: GameMode;
  hours: number;
  hourlyRate: number;
  basePay: number;
  differential: number;
  efficiencyBonus: number;
  gross: number;
  deductions: PayrollDeduction[];
  totalDeductions: number;
  net: number;
  currency: string;
  rareNote: string | null;
  notice: string;
  stamp: string;
  signedBy: string;
  finalShift: boolean;
  unscheduled: boolean;
  printedAt: string;
}

export interface PayrollInput {
  night: NightNumber;
  mode: GameMode;
  powerRemaining: number;
  shiftsCompleted: number;
  archiveCount: number;
}

export function formatScrip(value: number): string {
  return `SC ${value.toFixed(2)}`;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function buildPayroll(input: PayrollInput): PayrollReceipt {
  const { night, mode } = input;
  const hours = PAYROLL.hours;
  const hourlyRate = PAYROLL.hourlyRate;
  const basePay = round2(hours * hourlyRate);
  const unscheduled = mode === 'night6';
  const differential = unscheduled
    ? 0
    : round2(PAYROLL.nightDifferential * Math.max(0, night - 1));
  const efficiencyBonus =
    Math.round(Math.max(0, Math.min(100, input.powerRemaining)) * PAYROLL.efficiencyRate * 4) / 4;
  const gross = round2(basePay + differential + efficiencyBonus);

  const deductions: PayrollDeduction[] = [
    { label: 'UNIFORM & LOCKER FEE', amount: PAYROLL.uniformFee },
    { label: 'WITHHOLDING (TRAINING RATE)', amount: 0 },
  ];

  // Deterministic so a receipt can be verified and a reload cannot reroll it.
  const seed =
    night * 37 + input.shiftsCompleted * 11 + input.archiveCount * 5 + (unscheduled ? 3 : 0);
  let rareNote: string | null = null;
  const candidates = RARE_PAYROLL_LINES.filter((line) => (line.minNight ?? 1) <= night);
  // The first shift is deliberately ordinary; later shifts occasionally print
  // something the payroll department should not have written down.
  if (night > 1 && candidates.length > 0 && seed % 5 === 0) {
    const rare = candidates[seed % candidates.length];
    rareNote = rare.kind === 'deduction' ? `${rare.label}: ${rare.text}` : rare.text;
    if (rare.kind === 'deduction' && rare.label && rare.amount !== undefined) {
      deductions.push({ label: rare.label, amount: rare.amount, note: rare.text });
    }
  }

  const totalDeductions = round2(deductions.reduce((sum, entry) => sum + entry.amount, 0));
  const net = Math.max(0, round2(gross - totalDeductions));
  const finalShift = night === 5 && mode === 'campaign';

  return {
    receiptNo: `SD-${EMPLOYEE_NO}-${pad(night)}`,
    company: RESTAURANT,
    department: 'EMPLOYEE PAYROLL DEPARTMENT',
    employeeName: 'NIGHT SECURITY',
    employeeNo: EMPLOYEE_NO,
    position: 'NIGHT SECURITY GUARD',
    restaurant: RESTAURANT,
    location: LOCATION,
    shiftLabel: unscheduled ? 'NIGHT 06 \u00b7 UNSCHEDULED' : `NIGHT ${pad(night)} \u00b7 12 AM\u20136 AM`,
    night,
    mode,
    hours,
    hourlyRate,
    basePay,
    differential,
    efficiencyBonus,
    gross,
    deductions,
    totalDeductions,
    net,
    currency: 'COMPANY SCRIP (SC)',
    rareNote,
    notice: finalShift
      ? 'FINAL SHIFT. UNUSED VACATION IS FORFEITED. THANK YOU FOR YOUR SERVICE.'
      : unscheduled
        ? 'THIS SHIFT IS NOT ON THE ROSTER. RETAIN THIS RECEIPT FOR YOUR OWN RECORDS.'
        : STANDARD_RECEIPT_NOTICE,
    stamp: unscheduled ? 'PENDING' : 'APPROVED',
    signedBy: 'M. VOSS',
    finalShift,
    unscheduled,
    printedAt: unscheduled ? '06:00 \u00b7 NO DATE' : '06:00 AM',
  };
}

export { COMPANY };
