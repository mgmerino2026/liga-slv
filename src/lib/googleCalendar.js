import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { formatDateTimeInTimezone, normalizeTimezone } from './timezones';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
let cachedAccessToken = null;

export function isValidInviteEmail(value) {
  return EMAIL_REGEX.test(String(value || '').trim());
}

export function initGoogleCalendarAuth(onAuthSuccess, onAuthCleared) {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthCleared?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthCleared?.();
    }
  });
}

export async function signInWithGoogleCalendar() {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Calendar permission token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getGoogleCalendarAccessToken() {
  return cachedAccessToken;
}

export function clearGoogleCalendarToken() {
  cachedAccessToken = null;
}

export async function signOutGoogleCalendar() {
  cachedAccessToken = null;
  await auth.signOut();
}

export function buildMatchEventDetails({
  fixture,
  league,
  homeMember,
  awayMember,
  homeEmail,
  awayEmail,
  scheduledAt,
  scheduleNote = '',
  durationMinutes = 45,
  lang = 'en',
}) {
  const startDate = new Date(scheduledAt);
  if (Number.isNaN(startDate.getTime())) {
    throw new Error('Invalid scheduled date/time.');
  }
  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);

  const homeName = homeMember?.gamertag || fixture?.homeId || 'Home';
  const awayName = awayMember?.gamertag || fixture?.awayId || 'Away';
  const homeClub = league?.teamNames?.[fixture?.homeId] || '';
  const awayClub = league?.teamNames?.[fixture?.awayId] || '';
  const leagueName = league?.name || 'Liga Salvadoreña';
  const seasonLabel = league?.season ? ` (${league.season})` : '';
  const matchdayLabel =
    lang === 'es' ? `Jornada ${fixture?.gw || 1}` : `Matchday ${fixture?.gw || 1}`;

  const homeTz = normalizeTimezone(homeMember?.timezone, homeMember?.country);
  const awayTz = normalizeTimezone(awayMember?.timezone, awayMember?.country);

  const summary = `EA FC 27: ${homeName} vs ${awayName} — ${leagueName} (${matchdayLabel})`;

  const lines = [
    `${leagueName}${seasonLabel} · ${matchdayLabel}`,
    `${homeName}${homeClub ? ` (${homeClub})` : ''} vs ${awayName}${awayClub ? ` (${awayClub})` : ''}`,
    '',
    `${homeName}: ${formatDateTimeInTimezone(startDate.toISOString(), homeTz, lang)}`,
    `${awayName}: ${formatDateTimeInTimezone(startDate.toISOString(), awayTz, lang)}`,
  ];

  if (scheduleNote && scheduleNote.trim()) {
    lines.push(
      '',
      `${lang === 'es' ? 'Nota:' : 'Note:'} ${scheduleNote.trim()}`
    );
  }

  const attendeeMap = new Map();
  const addAttendee = (emailRaw, displayName) => {
    const clean = String(emailRaw || '').trim().toLowerCase();
    if (!isValidInviteEmail(clean) || attendeeMap.has(clean)) return;
    attendeeMap.set(clean, { email: clean, displayName });
  };

  addAttendee(homeEmail, homeName);
  addAttendee(awayEmail, awayName);

  return {
    summary,
    description: lines.join('\n'),
    startDate,
    endDate,
    attendees: Array.from(attendeeMap.values()),
  };
}

export async function createMatchCalendarInvite({
  accessToken,
  fixture,
  league,
  homeMember,
  awayMember,
  homeEmail,
  awayEmail,
  scheduledAt,
  scheduleNote = '',
  durationMinutes = 45,
  lang = 'en',
}) {
  const token = accessToken || cachedAccessToken;
  if (!token) {
    const err = new Error('Google Calendar is not connected.');
    err.code = 'AUTH_REQUIRED';
    throw err;
  }

  const details = buildMatchEventDetails({
    fixture,
    league,
    homeMember,
    awayMember,
    homeEmail,
    awayEmail,
    scheduledAt,
    scheduleNote,
    durationMinutes,
    lang,
  });

  const payload = {
    summary: details.summary,
    description: details.description,
    start: {
      dateTime: details.startDate.toISOString(),
      timeZone: 'UTC',
    },
    end: {
      dateTime: details.endDate.toISOString(),
      timeZone: 'UTC',
    },
    attendees: details.attendees,
    guestsCanModify: false,
    guestsCanInviteOthers: false,
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'email', minutes: 30 },
        { method: 'popup', minutes: 15 },
      ],
    },
  };

  const response = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  if (response.status === 401) {
    cachedAccessToken = null;
    const err = new Error('Google Calendar session expired. Please sign in again.');
    err.code = 'AUTH_EXPIRED';
    throw err;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg =
      data?.error?.message ||
      `Google Calendar request failed (${response.status}).`;
    const err = new Error(msg);
    err.status = response.status;
    throw err;
  }

  return {
    eventId: data.id || '',
    htmlLink: data.htmlLink || '',
    invitedEmails: details.attendees.map((a) => a.email),
  };
}

function formatIcsUtc(date) {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function downloadMatchCalendarIcs(params) {
  const details = buildMatchEventDetails(params);
  const nowUtc = formatIcsUtc(new Date());
  const uid = `match-${params.fixture?.id || Date.now()}@liga-slv`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Liga Salvadorena//EA FC 27 Match Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowUtc}`,
    `DTSTART:${formatIcsUtc(details.startDate)}`,
    `DTEND:${formatIcsUtc(details.endDate)}`,
    `SUMMARY:${escapeIcsText(details.summary)}`,
    `DESCRIPTION:${escapeIcsText(details.description)}`,
    ...details.attendees.map(
      (att) =>
        `ATTENDEE;CN=${escapeIcsText(att.displayName)};RSVP=TRUE:mailto:${att.email}`
    ),
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Match Kickoff Reminder',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = `${params.homeMember?.gamertag || 'home'}-vs-${params.awayMember?.gamertag || 'away'}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `matchday-${params.fixture?.gw || 1}-${slug}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
