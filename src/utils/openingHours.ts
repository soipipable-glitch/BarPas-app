export type OpenStatus = 'open' | 'closed' | 'unknown';

const DAY_MAP: Record<string, number> = {
  su: 0,
  mo: 1,
  tu: 2,
  we: 3,
  th: 4,
  fr: 5,
  sa: 6,
};

const DAY_TOKEN_REGEX = /^(su|mo|tu|we|th|fr|sa)(?:-(su|mo|tu|we|th|fr|sa))?$/i;
const TIME_RANGE_REGEX = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/;

function parseDaysPart(daysStr: string): Set<number> | null {
  const days = new Set<number>();
  const parts = daysStr.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;

  for (const part of parts) {
    const match = DAY_TOKEN_REGEX.exec(part);
    if (!match) return null;

    const start = DAY_MAP[match[1].toLowerCase()];
    const end = match[2] ? DAY_MAP[match[2].toLowerCase()] : start;
    if (start === undefined || end === undefined) return null;

    let d = start;
    for (let i = 0; i < 7; i++) {
      days.add(d);
      if (d === end) break;
      d = (d + 1) % 7;
    }
  }

  return days;
}

interface TimeRange {
  startMin: number;
  endMin: number; // may exceed 1440 for overnight ranges like 16:00-02:00 -> 960..1560
}

function parseTimeRanges(timesStr: string): TimeRange[] | null {
  const parts = timesStr.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;

  const ranges: TimeRange[] = [];
  for (const part of parts) {
    const match = TIME_RANGE_REGEX.exec(part);
    if (!match) return null;

    const sh = Number.parseInt(match[1], 10);
    const sm = Number.parseInt(match[2], 10);
    const eh = Number.parseInt(match[3], 10);
    const em = Number.parseInt(match[4], 10);

    if (sh > 24 || sm > 59 || eh > 48 || em > 59) return null;

    const startMin = sh * 60 + sm;
    let endMin = eh * 60 + em;
    if (endMin <= startMin) {
      // Overnight closing time (e.g. 16:00-02:00)
      endMin += 1440;
    }
    ranges.push({ startMin, endMin });
  }

  return ranges;
}

interface ParsedRule {
  days: Set<number> | null; // null means applies to all days
  isOff: boolean;
  isAlwaysOpen: boolean;
  ranges: TimeRange[];
}

function parseRule(rawRule: string): ParsedRule | null {
  const rule = rawRule.trim();
  if (!rule) return null;

  const lower = rule.toLowerCase();
  if (lower === '24/7') {
    return { days: null, isOff: false, isAlwaysOpen: true, ranges: [] };
  }
  if (lower === 'off' || lower === 'closed') {
    return { days: null, isOff: true, isAlwaysOpen: false, ranges: [] };
  }

  // Split optional leading day selector from time/status part
  // Examples: "Mo-Th 15:00-01:00", "Tu off", "12:00-23:00", "Fr,Sa 16:00-03:00"
  const tokens = rule.split(/\s+/);
  let days: Set<number> | null = null;
  let rest = rule;

  const maybeDays = parseDaysPart(tokens[0]);
  if (maybeDays) {
    days = maybeDays;
    rest = tokens.slice(1).join(' ').trim();
  }

  if (!rest) return null;
  const restLower = rest.toLowerCase();

  if (restLower === 'off' || restLower === 'closed') {
    return { days, isOff: true, isAlwaysOpen: false, ranges: [] };
  }
  if (restLower === 'open') {
    return { days, isOff: false, isAlwaysOpen: true, ranges: [] };
  }

  const ranges = parseTimeRanges(rest);
  if (!ranges) return null;

  return { days, isOff: false, isAlwaysOpen: false, ranges };
}

/**
 * Evaluates an OpenStreetMap `opening_hours` string at `now` (defaults to current local time).
 * Supports 24/7, day ranges, semicolon overrides, `off`/`closed`, and overnight hours (e.g. 16:00-02:00).
 */
export function getOpenStatus(
  openingHours?: string,
  now: Date = new Date()
): OpenStatus {
  if (!openingHours || !openingHours.trim()) {
    return 'unknown';
  }

  const rawRules = openingHours.split(';').map((r) => r.trim()).filter(Boolean);
  if (rawRules.length === 0) return 'unknown';

  const parsedRules: ParsedRule[] = [];
  for (const raw of rawRules) {
    const parsed = parseRule(raw);
    if (parsed) {
      parsedRules.push(parsed);
    }
  }

  if (parsedRules.length === 0) {
    return 'unknown';
  }

  const today = now.getDay();
  const yesterday = (today + 6) % 7;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  let status: OpenStatus = 'closed';
  let anyDayMatched = false;

  for (const rule of parsedRules) {
    const matchesToday = rule.days === null || rule.days.has(today);
    const matchesYesterday = rule.days === null || rule.days.has(yesterday);

    if (matchesToday) {
      anyDayMatched = true;
      if (rule.isOff) {
        status = 'closed';
        continue;
      }
      if (rule.isAlwaysOpen) {
        status = 'open';
        continue;
      }
      const openToday = rule.ranges.some(
        (r) => currentMinutes >= r.startMin && currentMinutes < r.endMin
      );
      if (openToday) {
        status = 'open';
      } else {
        // Check if yesterday's overnight shift covers early morning today
        const openFromYesterday =
          matchesYesterday &&
          rule.ranges.some(
            (r) => r.endMin > 1440 && currentMinutes + 1440 < r.endMin
          );
        status = openFromYesterday ? 'open' : 'closed';
      }
    } else if (matchesYesterday && !rule.isOff && !rule.isAlwaysOpen) {
      // Yesterday's rule might spill past midnight into today (e.g. Fr 16:00-03:00 on Saturday 01:30)
      const openFromYesterday = rule.ranges.some(
        (r) => r.endMin > 1440 && currentMinutes + 1440 < r.endMin
      );
      if (openFromYesterday) {
        anyDayMatched = true;
        status = 'open';
      }
    }
  }

  return anyDayMatched ? status : 'closed';
}

export function getOpenStatusEmoji(status: OpenStatus): string | null {
  if (status === 'open') return '🍻';
  if (status === 'closed') return '🫗';
  return null;
}
