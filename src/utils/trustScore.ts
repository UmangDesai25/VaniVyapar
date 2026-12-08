import { UdhaarEntry } from '../types';

export type TrustBadgeLabel = 'Fast Payer' | 'Overdue >15d' | 'Regular';

export interface TrustScoreInfo {
  label: TrustBadgeLabel;
  tone: 'green' | 'red' | 'slate';
  avgDays: number | null;
  unpaidAgeDays: number;
}

export function computeTrustScore(entry: UdhaarEntry): TrustScoreInfo {
  const nowMs = Date.now();
  const msPerDay = 24 * 60 * 60 * 1000;

  // Determine unpaid balance age in days
  let unpaidAgeDays = 0;
  if (entry.totalOutstanding > 0) {
    const candidateDates: number[] = [];
    if (Array.isArray(entry.bills)) {
      entry.bills.forEach(b => {
        const t = new Date(b.createdAt).getTime();
        if (!isNaN(t)) candidateDates.push(t);
      });
    }
    if (Array.isArray(entry.manualCharges)) {
      entry.manualCharges.forEach(c => {
        const t = new Date(c.createdAt).getTime();
        if (!isNaN(t)) candidateDates.push(t);
      });
    }
    const lastBilledMs = entry.lastBilledAt ? new Date(entry.lastBilledAt).getTime() : NaN;
    const createdMs = entry.createdAt ? new Date(entry.createdAt).getTime() : nowMs;
    const refMs =
      candidateDates.length > 0
        ? Math.min(...candidateDates)
        : !isNaN(lastBilledMs)
        ? lastBilledMs
        : !isNaN(createdMs)
        ? createdMs
        : nowMs;

    unpaidAgeDays = Math.max(0, Math.floor((nowMs - refMs) / msPerDay));
  }

  const durations = Array.isArray(entry.settlementDurationsDays)
    ? entry.settlementDurationsDays.filter(n => typeof n === 'number' && !isNaN(n) && n >= 0)
    : [];
  const avgDays = durations.length > 0
    ? durations.reduce((a, b) => a + b, 0) / durations.length
    : null;

  // 1. Overdue >15d (red badge): unpaid balance older than 15 days
  if (entry.totalOutstanding > 0 && unpaidAgeDays > 15) {
    return {
      label: 'Overdue >15d',
      tone: 'red',
      avgDays,
      unpaidAgeDays
    };
  }

  // 2. Fast Payer (green badge): average settlement <= 3 days and no balance older than 7 days
  if (durations.length > 0 && avgDays !== null && avgDays <= 3 && unpaidAgeDays <= 7) {
    return {
      label: 'Fast Payer',
      tone: 'green',
      avgDays,
      unpaidAgeDays
    };
  }

  // 3. Regular (slate/blue badge): default for active or newly added customers
  return {
    label: 'Regular',
    tone: 'slate',
    avgDays,
    unpaidAgeDays
  };
}
