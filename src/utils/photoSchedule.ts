import type { ProgressPhotoEntry } from '../types';
import { getTodayDateString, shiftDateString } from './date';

function parseUtcMidnight(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function diffDaysBetween(fromDate: string, toDate: string): number {
  const ms = parseUtcMidnight(toDate) - parseUtcMidnight(fromDate);
  return Math.round(ms / 86_400_000);
}

export interface PhotoScheduleStatus {
  hasInitialUpload: boolean;
  firstUploadDate: string | null;
  isWindowOpen: boolean;
  shouldNotifyBanner: boolean;
  hasUploadedThisWindow: boolean;
  isGraceDay: boolean; // true on day+1 (ertesi gün)
  nextUploadDate: string | null;
  daysUntilNext: number | null;
}

export function getPhotoScheduleStatus(
  entries: ProgressPhotoEntry[],
  today: string = getTodayDateString()
): PhotoScheduleStatus {
  if (entries.length === 0) {
    return {
      hasInitialUpload: false,
      firstUploadDate: null,
      isWindowOpen: true,
      shouldNotifyBanner: false,
      hasUploadedThisWindow: false,
      isGraceDay: false,
      nextUploadDate: null,
      daysUntilNext: null,
    };
  }

  // Anchor to the earliest uploaded photo date
  const sortedAsc = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const firstDate = sortedAsc[0].date;
  const diffDays = diffDaysBetween(firstDate, today);

  if (diffDays < 0) {
    return {
      hasInitialUpload: true,
      firstUploadDate: firstDate,
      isWindowOpen: false,
      shouldNotifyBanner: false,
      hasUploadedThisWindow: false,
      isGraceDay: false,
      nextUploadDate: firstDate,
      daysUntilNext: Math.abs(diffDays),
    };
  }

  const mod = diffDays % 7;
  const cycleIndex = Math.floor(diffDays / 7);
  const windowStart = shiftDateString(firstDate, cycleIndex * 7);
  const windowEnd = shiftDateString(windowStart, 1);

  const isWindowOpen = mod === 0 || mod === 1;
  const isGraceDay = mod === 1;

  const hasUploadedThisWindow = entries.some(
    (e) => e.date >= windowStart && e.date <= windowEnd
  );

  const nextCycleStart = shiftDateString(firstDate, (cycleIndex + 1) * 7);
  const daysUntilNext = diffDaysBetween(today, nextCycleStart);

  // Notify on the dashboard when it's week >= 1, window is open, and user hasn't uploaded yet for this window
  const shouldNotifyBanner =
    cycleIndex >= 1 && isWindowOpen && !hasUploadedThisWindow;

  return {
    hasInitialUpload: true,
    firstUploadDate: firstDate,
    isWindowOpen,
    shouldNotifyBanner,
    hasUploadedThisWindow,
    isGraceDay,
    nextUploadDate: nextCycleStart,
    daysUntilNext,
  };
}
