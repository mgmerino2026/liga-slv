export const TIMEZONE_OPTIONS = [
  { value: 'America/El_Salvador', label: 'El Salvador (CST, UTC-6)' },
  { value: 'America/Guatemala', label: 'Guatemala (CST, UTC-6)' },
  { value: 'America/Tegucigalpa', label: 'Honduras (CST, UTC-6)' },
  { value: 'America/Costa_Rica', label: 'Costa Rica (CST, UTC-6)' },
  { value: 'America/Mexico_City', label: 'Mexico City (CST/CDT)' },
  { value: 'America/New_York', label: 'US Eastern (ET — New York)' },
  { value: 'America/Chicago', label: 'US Central (CT — Chicago)' },
  { value: 'America/Denver', label: 'US Mountain (MT — Denver)' },
  { value: 'America/Phoenix', label: 'US Arizona (MST — Phoenix)' },
  { value: 'America/Los_Angeles', label: 'US Pacific (PT — Los Angeles)' },
  { value: 'America/Anchorage', label: 'US Alaska (AKT)' },
  { value: 'Pacific/Honolulu', label: 'US Hawaii (HST)' },
  { value: 'America/Toronto', label: 'Canada Eastern (Toronto)' },
  { value: 'America/Bogota', label: 'Colombia (COT, UTC-5)' },
  { value: 'America/Lima', label: 'Peru (PET, UTC-5)' },
  { value: 'America/Santiago', label: 'Chile (CLT)' },
  { value: 'America/Argentina/Buenos_Aires', label: 'Argentina (ART, UTC-3)' },
  { value: 'America/Sao_Paulo', label: 'Brazil (BRT, UTC-3)' },
  { value: 'Europe/London', label: 'United Kingdom (GMT/BST)' },
  { value: 'Europe/Madrid', label: 'Spain (CET/CEST)' },
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
];

export function detectLocalTimezone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && isValidTimezone(tz)) return tz;
  } catch {
    // Fallback below
  }
  return 'America/El_Salvador';
}

export function isValidTimezone(tz) {
  const value = String(tz || '').trim();
  if (!value || value.length > 64) return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimezone(tz, country = 'SV') {
  const value = String(tz || '').trim();
  if (value && isValidTimezone(value)) return value;
  if (country === 'US') return 'America/New_York';
  if (country === 'HN') return 'America/Tegucigalpa';
  return 'America/El_Salvador';
}

export function getShortTimezoneLabel(tz) {
  const safeTz = isValidTimezone(tz) ? tz : 'America/El_Salvador';
  const match = TIMEZONE_OPTIONS.find((opt) => opt.value === safeTz);
  if (match) return match.label;
  return safeTz.replace(/_/g, ' ');
}

export function formatDateTimeInTimezone(isoString, tz, lang = 'en') {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);

  const safeTz = isValidTimezone(tz) ? tz : detectLocalTimezone();
  try {
    return new Intl.DateTimeFormat(lang === 'es' ? 'es-SV' : 'en-US', {
      timeZone: safeTz,
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

/**
 * Converts a YYYY-MM-DD + HH:mm local date/time in a given IANA timezone into a UTC ISO string.
 */
export function localDateTimeToUtcIso(dateStr, timeStr, tz) {
  if (!dateStr || !timeStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    !Number.isFinite(hour) ||
    !Number.isFinite(minute)
  ) {
    return '';
  }

  const safeTz = isValidTimezone(tz) ? tz : detectLocalTimezone();
  // Start with a UTC guess matching the wall-clock fields, then adjust by the timezone's offset at that instant
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(utcGuess));

    const map = {};
    parts.forEach((p) => {
      if (p.type !== 'literal') map[p.type] = Number(p.value);
    });
    const renderedAsUtc = Date.UTC(
      map.year,
      (map.month || 1) - 1,
      map.day || 1,
      map.hour === 24 ? 0 : map.hour || 0,
      map.minute || 0,
      map.second || 0
    );
    const offsetMs = renderedAsUtc - utcGuess;
    return new Date(utcGuess - offsetMs).toISOString();
  } catch {
    return new Date(utcGuess).toISOString();
  }
}

/**
 * Extracts YYYY-MM-DD and HH:mm in a target IANA timezone from an ISO string (for pre-filling inputs).
 */
export function isoToLocalDateAndTime(isoString, tz) {
  if (!isoString) return { date: '', time: '' };
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return { date: '', time: '' };

  const safeTz = isValidTimezone(tz) ? tz : detectLocalTimezone();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const map = {};
    parts.forEach((p) => {
      if (p.type !== 'literal') map[p.type] = p.value;
    });
    const hh = map.hour === '24' ? '00' : map.hour || '20';
    return {
      date: `${map.year}-${map.month}-${map.day}`,
      time: `${hh}:${map.minute || '00'}`,
    };
  } catch {
    return {
      date: date.toISOString().slice(0, 10),
      time: date.toISOString().slice(11, 16),
    };
  }
}
