/** Newsletter schedule helpers — Admin stores IST; cron matches Asia/Kolkata wall clock. */

export const IST_TZ = 'Asia/Kolkata';

export function pad2(n) {
  return String(n).padStart(2, '0');
}

/** "16:30" → { hour: 16, minute: 30 } */
export function parseHm(timeStr = '15:30') {
  const parts = String(timeStr || '15:30').split(':');
  const hour = Math.min(23, Math.max(0, parseInt(parts[0], 10) || 0));
  const minute = Math.min(59, Math.max(0, parseInt(parts[1], 10) || 0));
  return { hour, minute };
}

export function formatHm(hour, minute = 0) {
  return `${pad2(hour)}:${pad2(minute)}`;
}

/** 24h "15:30" → "3:30 PM" */
export function formatIst12h(timeStr = '15:30') {
  const { hour, minute } = parseHm(timeStr);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 || 12;
  return `${h12}:${pad2(minute)} ${ampm} IST`;
}

/** Convert legacy UTC HH:mm → IST HH:mm */
export function utcHmToIstHm(timeStr = '10:00') {
  const { hour, minute } = parseHm(timeStr);
  let total = hour * 60 + minute + 330;
  total = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  return formatHm(Math.floor(total / 60), total % 60);
}

/**
 * Normalize schedule to IST.
 * Legacy rows without timezone were saved as UTC — convert once.
 */
export function normalizeScheduleToIst(schedule) {
  const day = schedule?.day || 'Monday';
  const rawTime = schedule?.time || '15:30';
  const tz = String(schedule?.timezone || '').toLowerCase();
  const isIst = tz === 'asia/kolkata' || tz === 'ist' || tz === 'in';

  const time = isIst ? formatHm(...Object.values(parseHm(rawTime))) : utcHmToIstHm(rawTime);
  return {
    day,
    time,
    timezone: IST_TZ,
    label: schedule?.label || `Every ${day} at ${formatIst12h(time)}`
  };
}

/** Current weekday + hour + YYYY-MM-DD in Asia/Kolkata */
export function getIstNowParts(date = new Date()) {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TZ,
    weekday: 'long'
  }).format(date);

  const hourParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);

  const hour = parseInt(hourParts.find((p) => p.type === 'hour')?.value || '0', 10);
  const minute = parseInt(hourParts.find((p) => p.type === 'minute')?.value || '0', 10);

  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);

  return { day: weekday, hour, minute, dateStr };
}
