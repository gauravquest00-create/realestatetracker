export const IST_TIMEZONE = 'Asia/Kolkata';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function getIstParts(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    weekday: 'long',
  });
  const parts = {};
  for (const p of fmt.formatToParts(d)) {
    if (p.type !== 'literal') parts[p.type] = p.value;
  }
  const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: parts.weekday,
    shortWeekday: parts.weekday.slice(0, 3),
    dateKey,
  };
}

export function formatIstDisplay(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const dateStr = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(d);
  const timeStr = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
  return `${dateStr} — ${timeStr.toUpperCase()}`;
}

export function formatIstShort(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const datePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
  const timePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
  return `${datePart} • ${timePart.toUpperCase()}`;
}

export function getIstDayBounds(dateKey) {
  const key = dateKey || getIstParts(new Date()).dateKey;
  const start = new Date(`${key}T00:00:00.000+05:30`);
  const end = new Date(`${key}T23:59:59.999+05:30`);
  return { dateKey: key, start, end };
}

/**
 * Operating week: Tuesday through Sunday are the 6 working days for prospect targets.
 * Monday is the Weekly Review day (reviews the immediately preceding Tue–Sun cycle).
 * Returns { weekStartKey (Tue), weekEndKey (Sun), reviewMondayKey, start, end, days[] }
 */
export function getOperatingWeekWindow(refDate = new Date(), previousCycle = false) {
  const { dateKey } = getIstParts(refDate);
  const anchor = new Date(`${dateKey}T12:00:00+05:30`);
  const dayOfWeek = anchor.getUTCDay(); // 0=Sun, 1=Mon, 2=Tue ... 6=Sat
  // Compute offset back to Tuesday (2)
  let diffToTue = (dayOfWeek - 2 + 7) % 7;
  if (dayOfWeek === 1) {
    // On Monday, the active review cycle is the just-completed Tue–Sun (6 days back to Tue)
    diffToTue = 6;
  }
  if (previousCycle) {
    diffToTue += 7;
  }

  const tue = new Date(anchor.getTime() - diffToTue * 86400000);
  const days = [];
  for (let i = 0; i < 6; i += 1) {
    const cur = new Date(tue.getTime() + i * 86400000);
    const p = getIstParts(cur);
    days.push({
      dateKey: p.dateKey,
      weekday: p.weekday,
      shortWeekday: p.shortWeekday,
    });
  }
  const sun = new Date(tue.getTime() + 5 * 86400000);
  const mon = new Date(tue.getTime() + 6 * 86400000);
  const weekStartKey = getIstParts(tue).dateKey;
  const weekEndKey = getIstParts(sun).dateKey;
  const reviewMondayKey = getIstParts(mon).dateKey;

  return {
    weekKey: `${weekStartKey}_to_${weekEndKey}`,
    weekStartKey,
    weekEndKey,
    reviewMondayKey,
    start: new Date(`${weekStartKey}T00:00:00.000+05:30`),
    end: new Date(`${weekEndKey}T23:59:59.999+05:30`),
    days,
  };
}

export { WEEKDAYS, SHORT_WEEKDAYS };
