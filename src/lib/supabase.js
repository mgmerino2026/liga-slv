import { createClient } from '@supabase/supabase-js';
import {
  encodePlatformWithDivision,
  normalizeDivision,
  parsePlatformWithDivision,
} from './divisions';
import {
  encodeSubmittedByWithEarlyQuit,
  parseSubmittedByWithEarlyQuit,
} from './earlyQuit';
import { normalizeTimezone } from './timezones';

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawSupabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

const isValidHttpUrl = (value) => {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const isSupabaseConfigured = Boolean(
  isValidHttpUrl(rawSupabaseUrl) && rawSupabaseAnonKey
);

export const supabase = isSupabaseConfigured
  ? createClient(rawSupabaseUrl, rawSupabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Runtime cache of observed table columns & primary key style from SELECT *
const tableSchemaCache = {
  members: { columns: null, idType: null },
  leagues: { columns: null, idType: null },
  fixtures: { columns: null, idType: null },
  matches: { columns: null, idType: null },
};

function recordObservedSchema(table, rows, { idTypeOnly = false } = {}) {
  if (!Array.isArray(rows) || rows.length === 0) return;
  const cols = new Set();
  let detectedIdType = null;
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    if (!idTypeOnly) {
      for (const key of Object.keys(row)) {
        cols.add(key);
      }
    }
    if (!detectedIdType && row.id !== undefined && row.id !== null) {
      if (typeof row.id === 'number') {
        detectedIdType = 'number';
      } else if (UUID_REGEX.test(String(row.id))) {
        detectedIdType = 'uuid';
      } else {
        detectedIdType = 'text';
      }
    }
  }
  if (idTypeOnly) {
    if (detectedIdType && !tableSchemaCache[table]?.idType) {
      tableSchemaCache[table] = {
        columns: tableSchemaCache[table]?.columns || null,
        idType: detectedIdType,
      };
    }
    return;
  }
  if (cols.size > 0) {
    tableSchemaCache[table] = {
      columns: cols,
      idType: detectedIdType || tableSchemaCache[table]?.idType || null,
    };
  }
}

function snakeToCamel(key) {
  return key.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

function extractMissingColumn(error) {
  const msg = String(error?.message || error?.details || '');
  const pgrstMatch = msg.match(/Could not find the '([^']+)' column/i);
  if (pgrstMatch) return pgrstMatch[1];
  const pgMatch = msg.match(/column "([^"]+)" of relation/i);
  if (pgMatch) return pgMatch[1];
  const altPgMatch = msg.match(/column (?:[a-z0-9_]+\.)?"?([a-z0-9_]+)"? does not exist/i);
  if (altPgMatch) return altPgMatch[1];
  return null;
}

function isInvalidSyntaxError(error) {
  const code = String(error?.code || '');
  const msg = String(error?.message || '');
  return (
    code === '22P02' ||
    /invalid input syntax for type (uuid|bigint|integer|smallint)/i.test(msg)
  );
}

function isNotNullIdError(error) {
  const code = String(error?.code || '');
  const msg = String(error?.message || '');
  return code === '23502' && /column "id"/i.test(msg);
}

function adaptPayloadToObservedColumns(table, payload) {
  const observed = tableSchemaCache[table]?.columns;
  if (!observed || observed.size === 0) {
    return { ...payload };
  }
  const adapted = {};
  for (const [key, value] of Object.entries(payload)) {
    if (observed.has(key)) {
      adapted[key] = value;
    } else {
      const camelKey = snakeToCamel(key);
      if (observed.has(camelKey)) {
        adapted[camelKey] = value;
      }
    }
  }
  return Object.keys(adapted).length > 0 ? adapted : { ...payload };
}

function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const LIGHTWEIGHT_MATCH_COLUMNS = [
  'id',
  'league_id',
  'gw',
  'date',
  'home_id',
  'away_id',
  'home_score',
  'away_score',
  'status',
  'submitted_by',
  'submitted_at',
  'upload_ip',
];

async function runAdaptiveInsert(table, rawPayload, { selectColumns = '*' } = {}) {
  const idType = tableSchemaCache[table]?.idType;
  let working = adaptPayloadToObservedColumns(table, rawPayload);

  // If DB table uses UUID or numeric auto-increment IDs, do not send a synthetic "lg-..." / "m-..." string
  if (
    'id' in working &&
    (idType === 'uuid' || idType === 'number' || !idType)
  ) {
    const isValidForUuid = UUID_REGEX.test(String(working.id));
    if (idType === 'number' || (idType === 'uuid' && !isValidForUuid)) {
      delete working.id;
    }
  }

  let triedOmitId = !('id' in working);
  let triedGeneratedUuid = false;
  let activeSelect = selectColumns;
  let attempts = 0;

  while (attempts < 10) {
    attempts += 1;
    const { data, error } = await supabase
      .from(table)
      .insert(working)
      .select(activeSelect)
      .maybeSingle();

    if (!error) {
      if (data && activeSelect === '*') recordObservedSchema(table, [data]);
      else if (data) recordObservedSchema(table, [data], { idTypeOnly: true });
      return { data, error: null };
    }

    // 1. Missing column in table schema -> strip that optional column (or fall back select to *)
    const missingCol = extractMissingColumn(error);
    if (missingCol && missingCol in working) {
      const next = { ...working };
      delete next[missingCol];
      if (Object.keys(next).length === 0) {
        return { data: null, error };
      }
      working = next;
      continue;
    }
    if (missingCol && activeSelect !== '*') {
      activeSelect = '*';
      continue;
    }

    // 2. Invalid UUID/integer syntax for `id` -> retry without `id` so DB generates it
    if (isInvalidSyntaxError(error) && !triedOmitId && 'id' in working) {
      triedOmitId = true;
      const next = { ...working };
      delete next.id;
      working = next;
      continue;
    }

    // 3. `id` is NOT NULL with no default -> retry with a valid UUIDv4
    if (isNotNullIdError(error) && !triedGeneratedUuid) {
      triedGeneratedUuid = true;
      working = { ...working, id: generateUuid() };
      continue;
    }

    return { data: null, error };
  }

  return { data: null, error: new Error(`Failed to insert into ${table}`) };
}

async function runAdaptiveUpdate(
  table,
  rawPayload,
  matchColumn,
  matchValue,
  { selectColumns = '*' } = {}
) {
  let working = adaptPayloadToObservedColumns(table, rawPayload);
  let activeSelect = selectColumns;
  let attempts = 0;

  while (attempts < 10) {
    attempts += 1;
    const { data, error } = await supabase
      .from(table)
      .update(working)
      .eq(matchColumn, matchValue)
      .select(activeSelect)
      .maybeSingle();

    if (!error) {
      if (data && activeSelect === '*') recordObservedSchema(table, [data]);
      else if (data) recordObservedSchema(table, [data], { idTypeOnly: true });
      return { data, error: null };
    }

    const missingCol = extractMissingColumn(error);
    if (missingCol && missingCol in working) {
      const next = { ...working };
      delete next[missingCol];
      if (Object.keys(next).length === 0) {
        return { data: null, error };
      }
      working = next;
      continue;
    }
    if (missingCol && activeSelect !== '*') {
      activeSelect = '*';
      continue;
    }

    return { data: null, error };
  }

  return { data: null, error: new Error(`Failed to update ${table}`) };
}

export function formatSupabaseError(error, lang = 'en') {
  if (!error) return '';
  const code = String(error.code || '');
  const rawMessage = String(error.message || error.details || '').trim();

  if (code === '42501' || /row-level security|permission denied/i.test(rawMessage)) {
    return lang === 'es'
      ? `Permiso denegado por RLS en Supabase (${code || '42501'}). Inicia sesión con tu cuenta de administrador en Supabase o habilita la política RLS para esta tabla.`
      : `Permission denied by Supabase RLS (${code || '42501'}). Sign in with your Supabase admin account or allow this action in your table's RLS policy.`;
  }

  if (code === 'PGRST204' || code === '42703') {
    return lang === 'es'
      ? `Columna faltante en Supabase: ${rawMessage}`
      : `Missing database column in Supabase: ${rawMessage}`;
  }

  if (code === '22P02') {
    return lang === 'es'
      ? `Formato de dato/ID incompatible en Supabase: ${rawMessage}`
      : `Incompatible ID or field format in Supabase: ${rawMessage}`;
  }

  if (code === '23505') {
    return lang === 'es'
      ? `Ya existe un registro con ese valor único: ${rawMessage}`
      : `A record with that unique value already exists: ${rawMessage}`;
  }

  if (
    code === 'over_email_send_rate_limit' ||
    /email rate limit exceeded|rate limit/i.test(rawMessage)
  ) {
    return lang === 'es'
      ? 'Se alcanzó el límite temporal de correos enviados. Espera unos minutos antes de intentar de nuevo, o inicia sesión con Correo y Contraseña si ya tienes cuenta.'
      : 'Email sending limit reached temporarily. Please wait a few minutes before requesting another email, or use Email & Password Sign In if you already have an account.';
  }

  if (rawMessage) {
    return code ? `${rawMessage} (${code})` : rawMessage;
  }

  return lang === 'es'
    ? 'Error de base de datos en Supabase.'
    : 'Supabase database error.';
}

const ALLOWED_DISCORD_HOSTS = new Set([
  'discord.com',
  'discordapp.com',
  'canary.discord.com',
  'ptb.discord.com',
]);

export function sanitizeDiscordWebhook(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: true, value: '' };
  try {
    const parsed = new URL(trimmed);
    const isDiscord =
      parsed.protocol === 'https:' &&
      ALLOWED_DISCORD_HOSTS.has(parsed.hostname.toLowerCase()) &&
      parsed.pathname.startsWith('/api/webhooks/');
    if (!isDiscord) {
      return { valid: false, value: '' };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false, value: '' };
  }
}

export function sanitizeProofUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (
    /^data:image\/(png|x-png|jpe?g|pjpeg|webp|gif|bmp|avif|heic|heif);base64,/i.test(trimmed) ||
    /^data:video\/(mp4|webm|quicktime|x-m4v|ogg|x-matroska)(?:;[^,]*)?;base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function normalizeE164Phone(rawPhone) {
  const trimmed = String(rawPhone || '').trim();
  if (!trimmed) return '';
  const collapsed = trimmed.replace(/[\s\-().]/g, '');
  return collapsed;
}

export function isValidE164Phone(value) {
  if (!value) return true; // optional field
  return /^\+[1-9]\d{6,14}$/.test(value);
}

export function normalizeEmail(rawEmail) {
  return String(rawEmail || '').trim().toLowerCase().slice(0, 120);
}

export function isValidEmail(value) {
  if (!value) return true; // optional field
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value).trim());
}

function sanitizeIsoDate(raw) {
  const value = String(raw || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
}

function sanitizeIsoTimestamp(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

function sanitizeIpString(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  return /^[0-9a-fA-F:.]{2,45}$/.test(value) ? value : '';
}

export function mapMemberFromDb(row) {
  if (!row) return null;
  const gamertag = String(row.gamertag || '');
  const rawRole = String(row.role || '').trim().toLowerCase();
  const isAdminFlag =
    rawRole === 'admin' ||
    rawRole === 'superadmin' ||
    rawRole === 'super_admin' ||
    row.is_admin === true ||
    row.isAdmin === true ||
    gamertag.toLowerCase() === 'mrmerino';

  const firstName = String(row.first_name ?? row.firstName ?? '').trim();
  const lastName = String(row.last_name ?? row.lastName ?? '').trim();
  const fullName = [firstName, lastName].filter(Boolean).join(' ');

  const rawCountry = String(row.country || '').trim().toUpperCase();
  const country = rawCountry === 'US' || rawCountry === 'HN' ? rawCountry : 'SV';
  const parsedPlatformDiv = parsePlatformWithDivision(
    row.platform,
    row.division ?? row.player_division ?? row.playerDivision ?? ''
  );
  return {
    id: String(row.id),
    gamertag,
    firstName,
    lastName,
    displayName: String(row.display_name ?? row.displayName ?? (fullName || gamertag)),
    email: String(row.email || '').trim().toLowerCase(),
    role: isAdminFlag ? 'admin' : 'player',
    country,
    timezone: normalizeTimezone(row.timezone ?? row.time_zone ?? '', country),
    platform: parsedPlatformDiv.platform,
    division: parsedPlatformDiv.division,
    discordUsername: String(row.discord_username ?? row.discordUsername ?? row.discord ?? '').trim(),
    twitchUsername: String(row.twitch_username ?? row.twitchUsername ?? row.twitch ?? '').trim(),
    quote: String(row.quote ?? '').trim(),
    phone: normalizeE164Phone(row.phone ?? row.phone_e164 ?? row.phoneNumber ?? ''),
    rating: Number.isFinite(Number(row.rating)) ? Number(row.rating) : 6.0,
    color: String(row.color || '#10b981'),
    avatarUrl: sanitizeProofUrl(row.avatar_url ?? row.avatarUrl ?? ''),
    authUserId: row.auth_user_id ?? row.user_id ?? row.authUserId ?? null,
  };
}

export const DEFAULT_PLAYOFF_CONFIG = {
  qualifiers: 6,
  seedingMode: 'fixed', // 'fixed' | 'reseed'
  playoffLegs: 'home_away', // 'single' | 'home_away'
  started: false,
  lockedSeeds: [],
  enforceMinGames: true,
  startedAt: '',
};

export function normalizeLeagueFormat(rawFormat) {
  const f = String(rawFormat ?? 'round_robin').trim().toLowerCase();
  if (f === 'bracket') return 'bracket';
  if (f === 'league_playoffs') return 'league_playoffs';
  return 'round_robin';
}

export function sanitizePlayoffConfig(raw, fallbackMatchLegs = 'home_away') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const seedingMode = src.seedingMode === 'reseed' ? 'reseed' : 'fixed';
  const playoffLegs =
    src.playoffLegs === 'single'
      ? 'single'
      : src.playoffLegs === 'home_away'
        ? 'home_away'
        : fallbackMatchLegs === 'single'
          ? 'single'
          : 'home_away';
  const lockedSeeds = Array.isArray(src.lockedSeeds)
    ? [...new Set(src.lockedSeeds.map(String).filter(Boolean))].slice(0, 6)
    : [];
  return {
    qualifiers: 6,
    seedingMode,
    playoffLegs,
    started: Boolean(src.started) && lockedSeeds.length >= 2,
    lockedSeeds,
    enforceMinGames: src.enforceMinGames !== false,
    startedAt: sanitizeIsoTimestamp(src.startedAt || '') || '',
  };
}

export function sanitizeSeasonOutcome(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const applied = Boolean(raw.applied);
  const deductionsEnabled = raw.deductionsEnabled !== false;
  const completedAt = sanitizeIsoTimestamp(raw.completedAt || '') || '';
  const exemptKeys = Array.isArray(raw.exemptKeys)
    ? [...new Set(raw.exemptKeys.map(String).filter(Boolean))]
    : [];
  const rawPenalties =
    raw.penaltiesByMemberId && typeof raw.penaltiesByMemberId === 'object'
      ? raw.penaltiesByMemberId
      : {};
  const penaltiesByMemberId = {};
  for (const [memberId, entry] of Object.entries(rawPenalties)) {
    if (!entry || typeof entry !== 'object') continue;
    const items = Array.isArray(entry.items)
      ? entry.items
          .filter((it) => it && typeof it === 'object' && it.opponentId)
          .map((it) => ({
            opponentId: String(it.opponentId),
            opponentGamertag: String(it.opponentGamertag || it.opponentId).trim(),
            opponentCountry: String(it.opponentCountry || 'SV'),
            playedCount: Math.max(0, Number(it.playedCount) || 0),
            requiredCount: Math.max(1, Number(it.requiredCount) || 1),
            missingGames: Math.max(0, Number(it.missingGames) || 0),
            gws: Array.isArray(it.gws)
              ? it.gws.map((g) => Math.max(1, Number(g) || 1))
              : [],
            exempt: Boolean(it.exempt),
            pointsDeducted: Math.max(0, Number(it.pointsDeducted) || 0),
          }))
      : [];
    const deductedPoints = Math.max(
      0,
      Number(entry.deductedPoints) ||
        items.reduce((sum, it) => sum + (it.exempt ? 0 : it.pointsDeducted), 0)
    );
    penaltiesByMemberId[String(memberId)] = {
      deductedPoints,
      basePoints: Number(entry.basePoints) || 0,
      finalPoints: Number.isFinite(Number(entry.finalPoints))
        ? Number(entry.finalPoints)
        : (Number(entry.basePoints) || 0) - deductedPoints,
      items,
    };
  }
  if (!applied && Object.keys(penaltiesByMemberId).length === 0) {
    return null;
  }
  return {
    applied,
    deductionsEnabled,
    completedAt,
    exemptKeys,
    penaltiesByMemberId,
  };
}

const playoffConfigCacheByLeagueId = new Map();
const seasonOutcomeCacheByLeagueId = new Map();

export function mapLeagueFromDb(row) {
  if (!row) return null;
  const format = normalizeLeagueFormat(row.format);
  const rawMatchLegs = String(row.match_legs ?? row.matchLegs ?? 'single').trim().toLowerCase();
  const rawFinalLegs = String(row.final_legs ?? row.finalLegs ?? 'single').trim().toLowerCase();
  const matchLegs = rawMatchLegs === 'home_away' ? 'home_away' : 'single';
  const memberIds = Array.isArray(row.member_ids ?? row.memberIds)
    ? (row.member_ids ?? row.memberIds).map(String)
    : [];
  const parsedMaxClubs = Math.min(64, Math.max(2, Number(row.max_clubs ?? row.maxClubs) || 20));
  const rawTeamNames =
    row.team_names && typeof row.team_names === 'object'
      ? row.team_names
      : row.teamNames && typeof row.teamNames === 'object'
        ? row.teamNames
        : {};
  const unpacked = unpackTeamNamesAndArchive(
    rawTeamNames,
    row.removed_players ?? row.removedPlayers,
    row.playoff_config ?? row.playoffConfig,
    matchLegs,
    row.season_outcome ?? row.seasonOutcome
  );
  playoffConfigCacheByLeagueId.set(String(row.id), unpacked.playoffConfig);
  seasonOutcomeCacheByLeagueId.set(String(row.id), unpacked.seasonOutcome);
  return {
    id: String(row.id),
    name: String(row.name || ''),
    season: String(row.season || ''),
    game: String(row.game || 'EA Sports FC 27'),
    startDate: sanitizeIsoDate(row.start_date ?? row.startDate ?? ''),
    endDate: sanitizeIsoDate(row.end_date ?? row.endDate ?? ''),
    maxClubs: Math.min(64, Math.max(parsedMaxClubs, memberIds.length)),
    noShowPenalty: Boolean(row.no_show_penalty ?? row.noShowPenalty ?? true),
    twoPartyVerify: Boolean(row.two_party_verify ?? row.twoPartyVerify ?? true),
    aiScoreOcr: Boolean(row.ai_score_ocr ?? row.aiScoreOcr ?? true),
    discordWebhook: String(row.discord_webhook ?? row.discordWebhook ?? ''),
    status: String(row.status || 'active'),
    championId: String(row.champion_id ?? row.championId ?? '').trim(),
    format,
    matchLegs,
    finalLegs: rawFinalLegs === 'home_away' ? 'home_away' : 'single',
    memberIds,
    teamNames: unpacked.teamNames,
    removedPlayers: unpacked.removedPlayers,
    playoffConfig: unpacked.playoffConfig,
    seasonOutcome: unpacked.seasonOutcome,
  };
}

const REMOVED_PLAYERS_META_KEY = '__removed_players__';
const PLAYOFF_CONFIG_META_KEY = '__playoff_config__';
const SEASON_OUTCOME_META_KEY = '__season_outcome__';

export function sanitizeRemovedPlayersList(raw) {
  let list = raw;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((entry) => entry && typeof entry === 'object' && entry.memberId)
    .map((entry, idx) => ({
      id: String(entry.id || `rm-${entry.memberId}-${idx}`),
      memberId: String(entry.memberId),
      gamertag: String(entry.gamertag || '').trim() || String(entry.memberId),
      displayName: String(entry.displayName || '').trim(),
      country: String(entry.country || 'SV'),
      avatarUrl: sanitizeProofUrl(entry.avatarUrl || ''),
      teamName: String(entry.teamName || '').trim(),
      removedAt: sanitizeIsoTimestamp(entry.removedAt) || new Date().toISOString(),
      removedBy: String(entry.removedBy || 'Admin').trim(),
      clearedFixturesCount: Math.max(0, Number(entry.clearedFixturesCount) || 0),
      matches: Array.isArray(entry.matches)
        ? entry.matches
            .filter((mt) => mt && mt.homeId && mt.awayId)
            .map((mt) => ({
              id: String(mt.id || ''),
              leagueId: String(mt.leagueId || ''),
              gw: Math.max(1, Number(mt.gw) || 1),
              date: String(mt.date || ''),
              homeId: String(mt.homeId),
              awayId: String(mt.awayId),
              homeScore: Math.max(0, Number(mt.homeScore) || 0),
              awayScore: Math.max(0, Number(mt.awayScore) || 0),
              status: mt.status === 'approved' ? 'approved' : 'pending',
              submittedBy: String(mt.submittedBy || 'Player'),
              submittedAt: sanitizeIsoTimestamp(mt.submittedAt) || '',
              uploadIp: sanitizeIpString(mt.uploadIp || ''),
              proofUrl: sanitizeProofUrl(mt.proofUrl || ''),
            }))
        : [],
    }));
}

function unpackTeamNamesAndArchive(
  rawTeamNames,
  rawRemovedPlayers,
  rawPlayoffConfig = null,
  fallbackMatchLegs = 'home_away',
  rawSeasonOutcome = null
) {
  const cleanTeamNames = {};
  let embeddedArchive = [];
  let embeddedPlayoffConfig = null;
  let embeddedSeasonOutcome = null;
  if (rawTeamNames && typeof rawTeamNames === 'object') {
    for (const [k, v] of Object.entries(rawTeamNames)) {
      if (k === REMOVED_PLAYERS_META_KEY) {
        embeddedArchive = sanitizeRemovedPlayersList(v);
        continue;
      }
      if (k === PLAYOFF_CONFIG_META_KEY) {
        embeddedPlayoffConfig = v;
        continue;
      }
      if (k === SEASON_OUTCOME_META_KEY) {
        embeddedSeasonOutcome = v;
        continue;
      }
      if (typeof v === 'string' && v.trim()) {
        cleanTeamNames[String(k)] = v.trim();
      }
    }
  }
  const explicitArchive = sanitizeRemovedPlayersList(rawRemovedPlayers);
  return {
    teamNames: cleanTeamNames,
    removedPlayers: explicitArchive.length > 0 ? explicitArchive : embeddedArchive,
    playoffConfig: sanitizePlayoffConfig(
      rawPlayoffConfig || embeddedPlayoffConfig,
      fallbackMatchLegs
    ),
    seasonOutcome: sanitizeSeasonOutcome(rawSeasonOutcome || embeddedSeasonOutcome),
  };
}

function packTeamNamesWithArchive(
  teamNames,
  removedPlayers,
  playoffConfig = null,
  seasonOutcome = null
) {
  const packed = {};
  if (teamNames && typeof teamNames === 'object') {
    for (const [k, v] of Object.entries(teamNames)) {
      if (
        k === REMOVED_PLAYERS_META_KEY ||
        k === PLAYOFF_CONFIG_META_KEY ||
        k === SEASON_OUTCOME_META_KEY
      ) {
        continue;
      }
      const trimmed = String(v || '').trim();
      if (trimmed) {
        packed[String(k)] = trimmed;
      }
    }
  }
  const cleanArchive = sanitizeRemovedPlayersList(removedPlayers);
  if (cleanArchive.length > 0) {
    packed[REMOVED_PLAYERS_META_KEY] = cleanArchive;
  }
  if (playoffConfig && typeof playoffConfig === 'object') {
    packed[PLAYOFF_CONFIG_META_KEY] = sanitizePlayoffConfig(playoffConfig);
  }
  const cleanSeasonOutcome = sanitizeSeasonOutcome(seasonOutcome);
  if (cleanSeasonOutcome) {
    packed[SEASON_OUTCOME_META_KEY] = cleanSeasonOutcome;
  }
  return packed;
}

export function mapLeagueToDb(league) {
  const webhookCheck = sanitizeDiscordWebhook(league.discordWebhook);
  const memberIds = Array.isArray(league.memberIds) ? league.memberIds.map(String) : [];
  const format = normalizeLeagueFormat(league.format);
  const matchLegs = league.matchLegs === 'home_away' ? 'home_away' : 'single';
  const cleanPlayoffConfig = sanitizePlayoffConfig(league.playoffConfig, matchLegs);
  const cleanSeasonOutcome = sanitizeSeasonOutcome(league.seasonOutcome);
  if (league.id) {
    playoffConfigCacheByLeagueId.set(String(league.id), cleanPlayoffConfig);
    seasonOutcomeCacheByLeagueId.set(String(league.id), cleanSeasonOutcome);
  }
  return {
    id: String(league.id),
    name: String(league.name || '').trim(),
    season: String(league.season || '').trim(),
    game: String(league.game || 'EA Sports FC 27').trim(),
    start_date: sanitizeIsoDate(league.startDate),
    end_date: sanitizeIsoDate(league.endDate),
    max_clubs: Math.min(64, Math.max(2, Number(league.maxClubs) || 20, memberIds.length)),
    no_show_penalty: Boolean(league.noShowPenalty),
    two_party_verify: Boolean(league.twoPartyVerify),
    ai_score_ocr: league.aiScoreOcr !== false,
    discord_webhook: webhookCheck.valid ? webhookCheck.value : '',
    status: String(league.status || 'active'),
    champion_id: String(league.championId || '').trim(),
    format,
    match_legs: matchLegs,
    final_legs: league.finalLegs === 'home_away' ? 'home_away' : 'single',
    member_ids: memberIds,
    team_names: packTeamNamesWithArchive(
      league.teamNames,
      league.removedPlayers,
      format === 'league_playoffs' || league.playoffConfig ? cleanPlayoffConfig : null,
      cleanSeasonOutcome
    ),
  };
}

export function mapFixtureFromDb(row) {
  if (!row) return null;
  const rawSchedStatus = String(row.schedule_status ?? row.scheduleStatus ?? '').trim().toLowerCase();
  const scheduleStatus =
    rawSchedStatus === 'confirmed' || rawSchedStatus === 'proposed'
      ? rawSchedStatus
      : sanitizeIsoTimestamp(row.scheduled_at ?? row.scheduledAt ?? '')
        ? 'proposed'
        : 'unscheduled';

  return {
    id: String(row.id),
    leagueId: String(row.league_id ?? row.leagueId ?? ''),
    gw: Number(row.gw) || 1,
    date: String(row.date || ''),
    homeId: String(row.home_id ?? row.homeId ?? ''),
    awayId: String(row.away_id ?? row.awayId ?? ''),
    scheduledAt: sanitizeIsoTimestamp(row.scheduled_at ?? row.scheduledAt ?? ''),
    scheduledBy: String(row.scheduled_by ?? row.scheduledBy ?? '').trim(),
    scheduleStatus,
    scheduleNote: String(row.schedule_note ?? row.scheduleNote ?? '').trim(),
  };
}

export function mapMatchFromDb(row) {
  if (!row) return null;
  const hasProofColumn =
    Object.prototype.hasOwnProperty.call(row, 'proof_url') ||
    Object.prototype.hasOwnProperty.call(row, 'proofUrl');
  const parsedSubmit = parseSubmittedByWithEarlyQuit(
    row.submitted_by ?? row.submittedBy ?? 'Player'
  );
  return {
    id: String(row.id),
    leagueId: String(row.league_id ?? row.leagueId ?? ''),
    gw: Number(row.gw) || 1,
    date: String(row.date || ''),
    homeId: String(row.home_id ?? row.homeId ?? ''),
    awayId: String(row.away_id ?? row.awayId ?? ''),
    homeScore: Math.max(0, Number(row.home_score ?? row.homeScore) || 0),
    awayScore: Math.max(0, Number(row.away_score ?? row.awayScore) || 0),
    status: row.status === 'approved' ? 'approved' : 'pending',
    submittedBy: parsedSubmit.submittedBy,
    earlyQuit: parsedSubmit.earlyQuit,
    quitSide: parsedSubmit.quitSide,
    quitMinute: parsedSubmit.quitMinute,
    penaltyGoals: parsedSubmit.penaltyGoals,
    adminReviewStatus: parsedSubmit.adminReviewStatus,
    submittedAt: sanitizeIsoTimestamp(row.submitted_at ?? row.submittedAt ?? row.created_at ?? ''),
    uploadIp: sanitizeIpString(row.upload_ip ?? row.uploadIp ?? ''),
    proofUrl: hasProofColumn ? sanitizeProofUrl(row.proof_url ?? row.proofUrl ?? '') : '',
    proofLoaded: hasProofColumn,
  };
}

export function mapMatchToDb(match) {
  return {
    id: String(match.id),
    league_id: String(match.leagueId),
    gw: Math.max(1, Number(match.gw) || 1),
    date: String(match.date || new Date().toISOString().slice(0, 10)),
    home_id: String(match.homeId),
    away_id: String(match.awayId),
    home_score: Math.min(99, Math.max(0, Number(match.homeScore) || 0)),
    away_score: Math.min(99, Math.max(0, Number(match.awayScore) || 0)),
    status: match.status === 'approved' ? 'approved' : 'pending',
    submitted_by: encodeSubmittedByWithEarlyQuit(match.submittedBy || 'Player', match),
    submitted_at: sanitizeIsoTimestamp(match.submittedAt) || new Date().toISOString(),
    upload_ip: sanitizeIpString(match.uploadIp),
    proof_url: sanitizeProofUrl(match.proofUrl || ''),
  };
}

async function fetchLightweightMatches() {
  // Fetch match scores & metadata WITHOUT heavy base64 proof_url strings so standings render immediately.
  let cols = [
    'id',
    'league_id',
    'gw',
    'date',
    'home_id',
    'away_id',
    'home_score',
    'away_score',
    'status',
    'submitted_by',
    'submitted_at',
    'created_at',
    'upload_ip',
  ];

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const orderCol = cols.includes('submitted_at')
      ? 'submitted_at'
      : cols.includes('created_at')
        ? 'created_at'
        : 'date';
    const res = await supabase
      .from('matches')
      .select(cols.join(','))
      .order(orderCol, { ascending: false, nullsFirst: false });

    if (!res.error) {
      return { data: res.data, error: null, lightweight: true };
    }

    const missingCol = extractMissingColumn(res.error);
    if (missingCol && cols.includes(missingCol) && cols.length > 6) {
      cols = cols.filter((c) => c !== missingCol);
      continue;
    }

    // Fallback to full SELECT * for any custom/camelCase schema
    const fullRes = await supabase
      .from('matches')
      .select('*')
      .order('date', { ascending: false });
    return { data: fullRes.data, error: fullRes.error, lightweight: false };
  }

  const fullRes = await supabase
    .from('matches')
    .select('*')
    .order('date', { ascending: false });
  return { data: fullRes.data, error: fullRes.error, lightweight: false };
}

export async function fetchMatchProofsByIds(matchIds) {
  const ids = [...new Set((matchIds || []).map((id) => String(id || '').trim()).filter(Boolean))];
  if (ids.length === 0 || !supabase) {
    return { proofsById: {}, error: null, skipped: true };
  }
  try {
    const proofsById = {};
    const { data, error } = await supabase
      .from('matches')
      .select('id, proof_url')
      .in('id', ids);

    if (error) {
      // Fallback for camelCase proofUrl schema
      const missingCol = extractMissingColumn(error);
      if (missingCol === 'proof_url') {
        const alt = await supabase.from('matches').select('id, proofUrl').in('id', ids);
        if (alt.error) {
          return { proofsById, error: alt.error, skipped: false };
        }
        (alt.data || []).forEach((row) => {
          proofsById[String(row.id)] = sanitizeProofUrl(row.proofUrl ?? '');
        });
        return { proofsById, error: null, skipped: false };
      }
      return { proofsById, error, skipped: false };
    }

    (data || []).forEach((row) => {
      proofsById[String(row.id)] = sanitizeProofUrl(row.proof_url ?? row.proofUrl ?? '');
    });
    return { proofsById, error: null, skipped: false };
  } catch (error) {
    return { proofsById: {}, error, skipped: false };
  }
}

export async function fetchMatchProofById(matchId) {
  const cleanId = String(matchId || '').trim();
  if (!cleanId || !supabase) {
    return { proofUrl: '', error: null, skipped: true };
  }
  const { proofsById, error, skipped } = await fetchMatchProofsByIds([cleanId]);
  return {
    proofUrl: Object.prototype.hasOwnProperty.call(proofsById, cleanId) ? proofsById[cleanId] : '',
    error,
    skipped,
  };
}

export async function fetchInitialLeagueData(preferredLeagueId = null) {
  if (!supabase) {
    return { data: null, error: null, skipped: true };
  }

  try {
    const [membersRes, leaguesRes, fixturesRes, matchesRes, customAwardsRes] = await Promise.all([
      supabase.from('members').select('*'),
      supabase.from('leagues').select('*'),
      supabase.from('fixtures').select('*'),
      fetchLightweightMatches(),
      supabase.from('custom_awards').select('*').order('awarded_at', { ascending: false }),
    ]);

    recordObservedSchema('members', membersRes.data);
    recordObservedSchema('leagues', leaguesRes.data);
    recordObservedSchema('fixtures', fixturesRes.data);
    if (matchesRes.lightweight) {
      // Only cache ID type so adaptPayloadToObservedColumns never strips proof_url on inserts
      recordObservedSchema('matches', matchesRes.data, { idTypeOnly: true });
    } else {
      recordObservedSchema('matches', matchesRes.data);
    }
    if (!customAwardsRes.error) {
      recordObservedSchema('custom_awards', customAwardsRes.data);
    }

    const firstError =
      membersRes.error || leaguesRes.error || fixturesRes.error || matchesRes.error || null;

    const members = Array.isArray(membersRes.data)
      ? membersRes.data.map(mapMemberFromDb).filter(Boolean)
      : null;

    const leagues = Array.isArray(leaguesRes.data)
      ? leaguesRes.data.map(mapLeagueFromDb).filter(Boolean)
      : null;

    const selectedLeague =
      leagues && leagues.length > 0
        ? (preferredLeagueId && leagues.find((l) => l.id === preferredLeagueId)) ||
          leagues.find((l) => l.status === 'active') ||
          leagues[0]
        : null;

    const fixtures = Array.isArray(fixturesRes.data)
      ? fixturesRes.data.map(mapFixtureFromDb).filter(Boolean)
      : null;

    const matches = Array.isArray(matchesRes.data)
      ? matchesRes.data.map(mapMatchFromDb).filter(Boolean)
      : null;

    const customAwards =
      !customAwardsRes.error && Array.isArray(customAwardsRes.data)
        ? customAwardsRes.data.map(mapCustomAwardFromDb).filter(Boolean)
        : [];

    return {
      data: {
        members: members && members.length > 0 ? members : null,
        leagues: leagues && leagues.length > 0 ? leagues : null,
        league: selectedLeague,
        fixtures: !fixturesRes.error && Array.isArray(fixtures) ? fixtures : null,
        matches: !matchesRes.error && Array.isArray(matches) ? matches : null,
        customAwards,
      },
      error: firstError,
      skipped: false,
    };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function getActiveAuthUser() {
  if (!supabase) return { user: null, error: null, skipped: true };
  try {
    const { data, error } = await supabase.auth.getSession();
    return { user: data?.session?.user || null, error: error || null, skipped: false };
  } catch (error) {
    return { user: null, error, skipped: false };
  }
}

export async function signInWithSupabaseEmail(email, password) {
  if (!supabase) {
    return { user: null, error: new Error('Supabase is not configured'), skipped: true };
  }
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizeEmail(email),
      password: String(password || ''),
    });
    return { user: data?.user || null, error, skipped: false };
  } catch (error) {
    return { user: null, error, skipped: false };
  }
}

export async function signUpWithSupabaseEmail(email, password, { gamertag = '', redirectTo = '' } = {}) {
  if (!supabase) {
    return { user: null, session: null, error: new Error('Supabase is not configured'), skipped: true };
  }
  try {
    const cleanEmail = normalizeEmail(email);
    const options = {
      data: {
        preferred_lang: 'es',
        ...(gamertag ? { gamertag: String(gamertag).trim() } : {}),
      },
      ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
    };
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: String(password || ''),
      options,
    });
    return {
      user: data?.user || null,
      session: data?.session || null,
      error,
      skipped: false,
    };
  } catch (error) {
    return { user: null, session: null, error, skipped: false };
  }
}

export async function signInWithSupabaseMagicLink(
  email,
  { gamertag = '', redirectTo = '' } = {}
) {
  if (!supabase) {
    return { error: new Error('Supabase is not configured'), skipped: true };
  }
  try {
    const options = {
      data: {
        preferred_lang: 'es',
        ...(gamertag ? { gamertag: String(gamertag).trim() } : {}),
      },
    };
    if (redirectTo) options.emailRedirectTo = redirectTo;
    const { error } = await supabase.auth.signInWithOtp({
      email: normalizeEmail(email),
      options,
    });
    return { error, skipped: false };
  } catch (error) {
    return { error, skipped: false };
  }
}

export async function updateSupabasePassword(newPassword) {
  if (!supabase) {
    return { user: null, error: new Error('Supabase is not configured'), skipped: true };
  }
  const cleanPassword = String(newPassword || '');
  if (cleanPassword.length < 6 || cleanPassword.length > 128) {
    return {
      user: null,
      error: new Error('Password must be between 6 and 128 characters long.'),
      skipped: false,
    };
  }
  try {
    const { data, error } = await supabase.auth.updateUser({
      password: cleanPassword,
    });
    return { user: data?.user || null, error, skipped: false };
  } catch (error) {
    return { user: null, error, skipped: false };
  }
}

export async function sendSupabasePasswordResetEmail(email, { redirectTo = '' } = {}) {
  if (!supabase) {
    return { error: new Error('Supabase is not configured'), skipped: true };
  }
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(
      normalizeEmail(email),
      redirectTo ? { redirectTo } : undefined
    );
    return { error, skipped: false };
  } catch (error) {
    return { error, skipped: false };
  }
}

const ALLOWED_OAUTH_PROVIDERS = new Set(['google', 'discord']);

export async function signInWithSupabaseOAuth(provider, { redirectTo = '' } = {}) {
  if (!supabase) {
    return { data: null, error: new Error('Supabase is not configured'), skipped: true };
  }
  const cleanProvider = String(provider || '').trim().toLowerCase();
  if (!ALLOWED_OAUTH_PROVIDERS.has(cleanProvider)) {
    return { data: null, error: new Error('Unsupported sign-in provider'), skipped: false };
  }
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: cleanProvider,
      options: redirectTo ? { redirectTo } : undefined,
    });
    return { data, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function signOutSupabase() {
  if (!supabase) return { error: null, skipped: true };
  try {
    const { error } = await supabase.auth.signOut();
    return { error, skipped: false };
  } catch (error) {
    return { error, skipped: false };
  }
}

function isMissingRpcError(error) {
  const code = String(error?.code || '');
  const msg = String(error?.message || '');
  return (
    code === '42883' ||
    code === 'PGRST202' ||
    /could not find the function|does not exist/i.test(msg)
  );
}

export async function claimMemberProfile({ memberId, leagueId }) {
  if (!memberId) {
    return { data: null, error: new Error('Missing member ID'), skipped: false };
  }
  if (!supabase) {
    return { data: { id: memberId, leagueId }, error: null, skipped: true };
  }
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const user = sessionData?.session?.user;
    if (sessionError || !user) {
      return { data: null, error: sessionError || null, skipped: true };
    }

    // 1. Prefer the secure SECURITY DEFINER RPC (enforces anti-hijacking & bypasses RLS safely)
    const rpcRes = await supabase.rpc('claim_member_profile', {
      target_member_id: String(memberId),
    });

    if (!rpcRes.error && rpcRes.data) {
      const row = Array.isArray(rpcRes.data) ? rpcRes.data[0] : rpcRes.data;
      return { data: row ? mapMemberFromDb(row) : null, error: null, skipped: false };
    }

    // If the RPC exists and intentionally rejected the claim (e.g. email mismatch or already claimed), surface it
    if (rpcRes.error && !isMissingRpcError(rpcRes.error)) {
      return { data: null, error: rpcRes.error, skipped: false };
    }

    // 2. Fallback if supabase/schema.sql hasn't been re-run yet
    const userEmail = normalizeEmail(user.email || '');
    const updatePayload = userEmail
      ? { auth_user_id: user.id, email: userEmail }
      : { auth_user_id: user.id };

    const { data, error } = await supabase
      .from('members')
      .update(adaptPayloadToObservedColumns('members', updatePayload))
      .eq('id', String(memberId))
      .is('auth_user_id', null)
      .select()
      .maybeSingle();

    return { data: data ? mapMemberFromDb(data) : null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function autoLinkMemberByEmail() {
  if (!supabase) return { data: null, error: null, skipped: true };
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session?.user) {
      return { data: null, error: null, skipped: true };
    }
    const rpcRes = await supabase.rpc('auto_link_member_by_email');
    if (rpcRes.error) {
      if (isMissingRpcError(rpcRes.error)) {
        return { data: null, error: null, skipped: true };
      }
      return { data: null, error: rpcRes.error, skipped: false };
    }
    const row = Array.isArray(rpcRes.data) ? rpcRes.data[0] : rpcRes.data;
    return { data: row && row.id ? mapMemberFromDb(row) : null, error: null, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function unlinkMemberAccount(memberId) {
  if (!memberId) {
    return { data: null, error: new Error('Missing member ID'), skipped: false };
  }
  if (!supabase) {
    return { data: { id: String(memberId), authUserId: null }, error: null, skipped: true };
  }
  try {
    const { data, error } = await runAdaptiveUpdate(
      'members',
      { auth_user_id: null },
      'id',
      String(memberId)
    );
    return { data: data ? mapMemberFromDb(data) : null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function saveLeagueSettings(league) {
  if (!supabase) {
    return { data: league, error: null, skipped: true };
  }
  const webhookCheck = sanitizeDiscordWebhook(league.discordWebhook);
  if (!webhookCheck.valid) {
    return {
      data: null,
      error: new Error('Invalid Discord webhook URL'),
      skipped: false,
    };
  }
  try {
    const format = normalizeLeagueFormat(league.format);
    const matchLegs = league.matchLegs === 'home_away' ? 'home_away' : 'single';
    const cleanPlayoffConfig = sanitizePlayoffConfig(
      league.playoffConfig ?? playoffConfigCacheByLeagueId.get(String(league.id)),
      matchLegs
    );
    const resolvedSeasonOutcome =
      league.seasonOutcome !== undefined
        ? sanitizeSeasonOutcome(league.seasonOutcome)
        : seasonOutcomeCacheByLeagueId.get(String(league.id)) || null;
    if (league.id) {
      playoffConfigCacheByLeagueId.set(String(league.id), cleanPlayoffConfig);
      seasonOutcomeCacheByLeagueId.set(String(league.id), resolvedSeasonOutcome);
    }
    const payload = {
      name: String(league.name || '').trim(),
      season: String(league.season || '').trim(),
      game: String(league.game || 'EA Sports FC 27').trim(),
      start_date: sanitizeIsoDate(league.startDate),
      end_date: sanitizeIsoDate(league.endDate),
      max_clubs: Math.min(64, Math.max(2, Number(league.maxClubs) || 20)),
      no_show_penalty: Boolean(league.noShowPenalty),
      two_party_verify: Boolean(league.twoPartyVerify),
      ai_score_ocr: league.aiScoreOcr !== false,
      discord_webhook: webhookCheck.value,
      status: String(league.status || 'active'),
      champion_id: String(league.championId || '').trim(),
      format,
      match_legs: matchLegs,
      final_legs: league.finalLegs === 'home_away' ? 'home_away' : 'single',
      ...(league.teamNames !== undefined ||
      league.playoffConfig !== undefined ||
      league.seasonOutcome !== undefined
        ? {
            team_names: packTeamNamesWithArchive(
              league.teamNames || {},
              league.removedPlayers || [],
              format === 'league_playoffs' || league.playoffConfig ? cleanPlayoffConfig : null,
              resolvedSeasonOutcome
            ),
          }
        : {}),
    };
    const { data, error } = await runAdaptiveUpdate(
      'leagues',
      payload,
      'id',
      String(league.id)
    );

    return { data: data ? mapLeagueFromDb(data) : league, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function createLeagueRecord(league) {
  if (!supabase) {
    return { data: league, error: null, skipped: true };
  }
  const webhookCheck = sanitizeDiscordWebhook(league.discordWebhook);
  if (!webhookCheck.valid) {
    return {
      data: null,
      error: new Error('Invalid Discord webhook URL'),
      skipped: false,
    };
  }
  try {
    const payload = mapLeagueToDb({ ...league, discordWebhook: webhookCheck.value });
    const { data, error } = await runAdaptiveInsert('leagues', payload);

    return { data: data ? mapLeagueFromDb(data) : league, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function saveLeagueRoster(
  leagueId,
  memberIds,
  teamNames,
  maxClubs = null,
  removedPlayers = null,
  playoffConfig = undefined
) {
  const safeMemberIds = Array.isArray(memberIds) ? memberIds.map(String) : [];
  const resolvedMaxClubs =
    maxClubs != null
      ? Math.min(64, Math.max(2, Number(maxClubs) || 20, safeMemberIds.length))
      : null;
  const cleanRemovedPlayers = sanitizeRemovedPlayersList(removedPlayers);
  const resolvedPlayoffConfig =
    playoffConfig !== undefined
      ? playoffConfig
      : playoffConfigCacheByLeagueId.get(String(leagueId)) || null;
  const resolvedSeasonOutcome = seasonOutcomeCacheByLeagueId.get(String(leagueId)) || null;
  if (playoffConfig && typeof playoffConfig === 'object') {
    playoffConfigCacheByLeagueId.set(String(leagueId), sanitizePlayoffConfig(playoffConfig));
  }

  if (!supabase) {
    return {
      data: {
        memberIds: safeMemberIds,
        teamNames,
        removedPlayers: cleanRemovedPlayers,
        ...(resolvedPlayoffConfig ? { playoffConfig: resolvedPlayoffConfig } : {}),
        ...(resolvedSeasonOutcome ? { seasonOutcome: resolvedSeasonOutcome } : {}),
        ...(resolvedMaxClubs != null ? { maxClubs: resolvedMaxClubs } : {}),
      },
      error: null,
      skipped: true,
    };
  }
  try {
    const safeTeamNames = packTeamNamesWithArchive(
      teamNames,
      cleanRemovedPlayers,
      resolvedPlayoffConfig,
      resolvedSeasonOutcome
    );

    const updatePayload = {
      member_ids: safeMemberIds,
      team_names: safeTeamNames,
      ...(resolvedMaxClubs != null ? { max_clubs: resolvedMaxClubs } : {}),
    };

    const { data, error } = await runAdaptiveUpdate(
      'leagues',
      updatePayload,
      'id',
      String(leagueId)
    );

    return { data: data ? mapLeagueFromDb(data) : null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function resetLeagueMatches(leagueId) {
  if (!supabase) {
    return { data: null, error: null, skipped: true };
  }
  try {
    const { error } = await supabase
      .from('matches')
      .delete()
      .eq('league_id', String(leagueId));
    return { data: null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function deleteLeagueAndReset(leagueId, resetLeague) {
  if (!supabase) {
    return { data: resetLeague, error: null, skipped: true };
  }
  try {
    const matchesRes = await supabase
      .from('matches')
      .delete()
      .eq('league_id', String(leagueId));
    if (matchesRes.error) {
      return { data: null, error: matchesRes.error, skipped: false };
    }

    const payload = mapLeagueToDb(resetLeague);
    const { data, error } = await runAdaptiveUpdate(
      'leagues',
      {
        name: payload.name,
        season: payload.season,
        status: payload.status,
        member_ids: payload.member_ids,
        team_names: payload.team_names,
      },
      'id',
      String(leagueId)
    );

    return { data: data ? mapLeagueFromDb(data) : resetLeague, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function deleteLeagueRecord(leagueId) {
  if (!supabase) {
    return { data: null, error: null, skipped: true };
  }
  try {
    const id = String(leagueId);
    const matchesRes = await supabase.from('matches').delete().eq('league_id', id);
    if (matchesRes.error) {
      return { data: null, error: matchesRes.error, skipped: false };
    }
    const fixturesRes = await supabase.from('fixtures').delete().eq('league_id', id);
    if (fixturesRes.error) {
      return { data: null, error: fixturesRes.error, skipped: false };
    }
    const { error } = await supabase.from('leagues').delete().eq('id', id);
    return { data: null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export function mapFixtureToDb(fixture) {
  return {
    id: String(fixture.id),
    league_id: String(fixture.leagueId),
    gw: Math.max(1, Number(fixture.gw) || 1),
    date: String(fixture.date || new Date().toISOString().slice(0, 10)),
    home_id: String(fixture.homeId),
    away_id: String(fixture.awayId),
    scheduled_at: sanitizeIsoTimestamp(fixture.scheduledAt),
    scheduled_by: String(fixture.scheduledBy || '').trim().slice(0, 40),
    schedule_status:
      fixture.scheduleStatus === 'confirmed' || fixture.scheduleStatus === 'proposed'
        ? fixture.scheduleStatus
        : 'unscheduled',
    schedule_note: String(fixture.scheduleNote || '').trim().slice(0, 140),
  };
}

export async function saveLeagueFixtures(fixturesList) {
  const list = Array.isArray(fixturesList) ? fixturesList : [];
  if (list.length === 0) {
    return { data: [], error: null, skipped: true };
  }
  if (!supabase) {
    return { data: list, error: null, skipped: true };
  }
  try {
    const saved = [];
    const CHUNK_SIZE = 50;
    const idType = tableSchemaCache.fixtures?.idType;
    for (let i = 0; i < list.length; i += CHUNK_SIZE) {
      const chunk = list.slice(i, i + CHUNK_SIZE);
      const payloads = chunk.map((fx) => {
        const adapted = adaptPayloadToObservedColumns('fixtures', mapFixtureToDb(fx));
        if (
          'id' in adapted &&
          (idType === 'number' || (idType === 'uuid' && !UUID_REGEX.test(String(adapted.id))))
        ) {
          delete adapted.id;
        }
        return adapted;
      });
      const hasIds = payloads.length > 0 && payloads.every((p) => 'id' in p && p.id);
      const query = hasIds
        ? supabase
            .from('fixtures')
            .upsert(payloads, { onConflict: 'id', ignoreDuplicates: true })
            .select()
        : supabase.from('fixtures').insert(payloads).select();
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        saved.push(...data.map(mapFixtureFromDb).filter(Boolean));
        continue;
      }
      // Fallback to adaptive single-row inserts if an optional column is missing on an older schema
      for (const fx of chunk) {
        const payload = mapFixtureToDb(fx);
        const res = await runAdaptiveInsert('fixtures', payload);
        if (res.error) {
          if (String(res.error.code || '') === '23505') {
            continue;
          }
          return { data: saved, error: res.error, skipped: false };
        }
        saved.push(res.data ? mapFixtureFromDb(res.data) : fx);
      }
    }
    return { data: saved, error: null, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function deleteFixturesByIds(fixtureIds) {
  const ids = [...new Set((fixtureIds || []).map((id) => String(id || '').trim()).filter(Boolean))];
  if (ids.length === 0) {
    return { deletedIds: [], error: null, skipped: true };
  }
  if (!supabase) {
    return { deletedIds: ids, error: null, skipped: true };
  }
  try {
    const deletedIds = [];
    const CHUNK_SIZE = 100;
    for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
      const chunk = ids.slice(i, i + CHUNK_SIZE);
      const { error } = await supabase.from('fixtures').delete().in('id', chunk);
      if (error) {
        return { deletedIds, error, skipped: false };
      }
      deletedIds.push(...chunk);
    }
    return { deletedIds, error: null, skipped: false };
  } catch (error) {
    return { deletedIds: [], error, skipped: false };
  }
}

export async function updateFixtureSchedule(fixtureId, scheduleUpdates) {
  const scheduledAt = sanitizeIsoTimestamp(scheduleUpdates?.scheduledAt);
  const scheduledBy = String(scheduleUpdates?.scheduledBy || '').trim().slice(0, 40);
  const scheduleStatus =
    scheduleUpdates?.scheduleStatus === 'confirmed' ||
    scheduleUpdates?.scheduleStatus === 'proposed'
      ? scheduleUpdates.scheduleStatus
      : scheduledAt
        ? 'proposed'
        : 'unscheduled';
  const scheduleNote = String(scheduleUpdates?.scheduleNote || '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 140);
  const date = scheduledAt
    ? scheduledAt.slice(0, 10)
    : sanitizeIsoDate(scheduleUpdates?.date || '');

  const localResult = {
    id: String(fixtureId),
    scheduledAt,
    scheduledBy,
    scheduleStatus,
    scheduleNote,
    ...(date ? { date } : {}),
  };

  if (!supabase) {
    return { data: localResult, error: null, skipped: true };
  }

  try {
    const payload = {
      scheduled_at: scheduledAt,
      scheduled_by: scheduledBy,
      schedule_status: scheduleStatus,
      schedule_note: scheduleNote,
      ...(date ? { date } : {}),
    };
    const { data, error } = await runAdaptiveUpdate(
      'fixtures',
      payload,
      'id',
      String(fixtureId)
    );
    return {
      data: data ? mapFixtureFromDb(data) : localResult,
      error,
      skipped: false,
    };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

function deterministicUuidFromSeed(seed) {
  const s = String(seed || '');
  const seeds = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
  const parts = seeds.map((init, idx) => {
    let h = init >>> 0;
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i) + idx * 31;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    h ^= h >>> 16;
    h = Math.imul(h, 0x7feb352d) >>> 0;
    h ^= h >>> 15;
    h = Math.imul(h, 0x846ca68b) >>> 0;
    h ^= h >>> 16;
    return (h >>> 0).toString(16).padStart(8, '0');
  });
  const hex = parts.join('');
  const variant = ((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80)
    .toString(16)
    .padStart(2, '0');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
}

export function buildDeterministicMatchId(
  leagueId,
  gw,
  homeId,
  awayId,
  { asUuid = false } = {}
) {
  const lg = String(leagueId || '').trim();
  const round = Math.max(1, Number(gw) || 1);
  const [p1, p2] = [String(homeId || '').trim(), String(awayId || '').trim()].sort();
  if (asUuid) {
    return deterministicUuidFromSeed(`match-slot|${lg}|gw:${round}|${p1}|${p2}`);
  }
  const safeLg = lg.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeP1 = p1.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeP2 = p2.replace(/[^a-zA-Z0-9_-]/g, '');
  return `mt-slot-${safeLg}-gw${round}-${safeP1}__${safeP2}`;
}

function isDuplicateKeyError(error) {
  if (!error) return false;
  if (String(error.code || '') === '23505') return true;
  const msg = String(error.message || error.details || '').toLowerCase();
  return msg.includes('duplicate key') || msg.includes('unique constraint');
}

async function fetchLivePairMatches(leagueId, homeId, awayId) {
  if (!supabase || !leagueId || !homeId || !awayId) return [];
  const h = String(homeId);
  const a = String(awayId);
  const pairIds = h === a ? [h] : [h, a];

  const runQuery = async (cols) =>
    supabase
      .from('matches')
      .select(cols)
      .eq('league_id', String(leagueId))
      .in('home_id', pairIds)
      .in('away_id', pairIds);

  let res = await runQuery(LIGHTWEIGHT_MATCH_COLUMNS.join(','));
  if (res.error && extractMissingColumn(res.error)) {
    res = await runQuery('*');
  }
  if (res.error || !Array.isArray(res.data)) {
    return [];
  }
  return res.data
    .map(mapMatchFromDb)
    .filter(
      (mt) =>
        (String(mt.homeId) === h && String(mt.awayId) === a) ||
        (String(mt.homeId) === a && String(mt.awayId) === h)
    );
}

export async function submitMatchResult(match, options = {}) {
  const { maxMatchesPerPair = null, isPlayoffMatch = false } = options || {};
  const idType = tableSchemaCache.matches?.idType;
  const deterministicId = buildDeterministicMatchId(
    match.leagueId,
    match.gw,
    match.homeId,
    match.awayId,
    { asUuid: idType === 'uuid' }
  );
  const matchWithSlotId = {
    ...match,
    id: deterministicId,
  };

  if (!supabase) {
    return { data: matchWithSlotId, error: null, duplicate: false, existingMatches: [], skipped: true };
  }
  try {
    // 1. Live database pre-check catches legacy IDs and any submission saved moments earlier
    const livePairMatches = await fetchLivePairMatches(
      matchWithSlotId.leagueId,
      matchWithSlotId.homeId,
      matchWithSlotId.awayId
    );
    const sameGwMatch = livePairMatches.find(
      (mt) => Number(mt.gw) === Number(matchWithSlotId.gw)
    );
    if (sameGwMatch) {
      return {
        data: null,
        error: null,
        duplicate: true,
        existingMatch: sameGwMatch,
        existingMatches: livePairMatches,
        skipped: false,
      };
    }

    if (Number.isFinite(maxMatchesPerPair) && maxMatchesPerPair > 0 && !isPlayoffMatch) {
      const regularPairMatches = livePairMatches.filter((mt) => (Number(mt.gw) || 0) < 1000);
      if (regularPairMatches.length >= maxMatchesPerPair) {
        return {
          data: null,
          error: null,
          duplicate: true,
          existingMatch: regularPairMatches[0],
          existingMatches: livePairMatches,
          skipped: false,
        };
      }
    }

    // 2. Atomic insert using deterministic slot primary key prevents simultaneous 0ms races
    const payload = mapMatchToDb(matchWithSlotId);
    const { data, error } = await runAdaptiveInsert('matches', payload, {
      selectColumns: LIGHTWEIGHT_MATCH_COLUMNS.join(','),
    });

    if (error && isDuplicateKeyError(error)) {
      const latestPairMatches = await fetchLivePairMatches(
        matchWithSlotId.leagueId,
        matchWithSlotId.homeId,
        matchWithSlotId.awayId
      );
      const winningMatch =
        latestPairMatches.find((mt) => Number(mt.gw) === Number(matchWithSlotId.gw)) ||
        latestPairMatches[0] ||
        null;
      return {
        data: null,
        error: null,
        duplicate: true,
        existingMatch: winningMatch,
        existingMatches: latestPairMatches,
        skipped: false,
      };
    }

    const mapped = data
      ? {
          ...mapMatchFromDb(data),
          proofUrl: sanitizeProofUrl(matchWithSlotId.proofUrl || ''),
          proofLoaded: true,
        }
      : matchWithSlotId;
    return {
      data: mapped,
      error,
      duplicate: false,
      existingMatches: [],
      skipped: false,
    };
  } catch (error) {
    return { data: null, error, duplicate: false, existingMatches: [], skipped: false };
  }
}

export async function confirmMatchResult(matchId, approve, options = {}) {
  if (!supabase) {
    return { data: null, error: null, skipped: true };
  }
  try {
    if (approve) {
      const payload = { status: 'approved' };
      if (options?.submittedByEncoded) {
        payload.submitted_by = String(options.submittedByEncoded);
      }
      const { data, error } = await runAdaptiveUpdate(
        'matches',
        payload,
        'id',
        String(matchId),
        { selectColumns: LIGHTWEIGHT_MATCH_COLUMNS.join(',') }
      );
      return { data: data ? mapMatchFromDb(data) : null, error, skipped: false };
    }
    const { error } = await supabase
      .from('matches')
      .delete()
      .eq('id', String(matchId));
    return { data: null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function markMatchEarlyQuitReviewed(match) {
  if (!match?.id) {
    return { data: null, error: new Error('Missing match id'), skipped: false };
  }
  const encoded = encodeSubmittedByWithEarlyQuit(match.submittedBy || 'Player', {
    ...match,
    adminReviewStatus: 'reviewed',
  });
  if (!supabase) {
    return {
      data: { ...match, adminReviewStatus: 'reviewed' },
      error: null,
      skipped: true,
    };
  }
  try {
    const { data, error } = await runAdaptiveUpdate(
      'matches',
      { submitted_by: encoded },
      'id',
      String(match.id),
      { selectColumns: LIGHTWEIGHT_MATCH_COLUMNS.join(',') }
    );
    return { data: data ? mapMatchFromDb(data) : null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function updateMatchProofOnly(matchId, proofUrl) {
  const safeUrl = sanitizeProofUrl(proofUrl || '');
  if (!supabase) {
    return { error: null, skipped: true };
  }
  try {
    const { error } = await supabase
      .from('matches')
      .update({ proof_url: safeUrl })
      .eq('id', String(matchId));
    if (error && extractMissingColumn(error) === 'proof_url') {
      const alt = await supabase
        .from('matches')
        .update({ proofUrl: safeUrl })
        .eq('id', String(matchId));
      return { error: alt.error, skipped: false };
    }
    return { error, skipped: false };
  } catch (error) {
    return { error, skipped: false };
  }
}

export async function updateMatchResult(matchId, updates) {
  const homeId = String(updates?.homeId || '').trim();
  const awayId = String(updates?.awayId || '').trim();
  if (!homeId || !awayId || homeId === awayId) {
    return {
      data: null,
      error: new Error('Home and Away players must be two different players.'),
      skipped: false,
    };
  }
  const gw = Math.max(1, Math.round(Number(updates?.gw) || 1));
  const homeScore = Math.min(99, Math.max(0, Math.round(Number(updates?.homeScore) || 0)));
  const awayScore = Math.min(99, Math.max(0, Math.round(Number(updates?.awayScore) || 0)));
  const status = updates?.status === 'approved' ? 'approved' : 'pending';
  const leagueId = updates?.leagueId ? String(updates.leagueId) : undefined;
  const date = sanitizeIsoDate(updates?.date || '');
  const hasProofUpdate = Object.prototype.hasOwnProperty.call(updates || {}, 'proofUrl');
  const nextProofUrl = hasProofUpdate ? sanitizeProofUrl(updates.proofUrl || '') : undefined;
  if (hasProofUpdate && updates.proofUrl && !nextProofUrl) {
    return {
      data: null,
      error: new Error('Invalid proof picture or URL.'),
      skipped: false,
    };
  }
  const hasSubmittedByUpdate = Object.prototype.hasOwnProperty.call(updates || {}, 'submittedBy');
  const nextSubmittedBy = hasSubmittedByUpdate
    ? String(updates.submittedBy || 'Admin').trim().slice(0, 80)
    : undefined;

  const localUpdated = {
    id: String(matchId),
    ...(leagueId ? { leagueId } : {}),
    gw,
    ...(date ? { date } : {}),
    homeId,
    awayId,
    homeScore,
    awayScore,
    status,
    ...(hasSubmittedByUpdate ? { submittedBy: nextSubmittedBy } : {}),
    ...(hasProofUpdate ? { proofUrl: nextProofUrl, proofLoaded: true } : {}),
  };

  if (!supabase) {
    return { data: localUpdated, error: null, skipped: true };
  }

  try {
    const payload = {
      ...(leagueId ? { league_id: leagueId } : {}),
      gw,
      ...(date ? { date } : {}),
      home_id: homeId,
      away_id: awayId,
      home_score: homeScore,
      away_score: awayScore,
      status,
      ...(hasSubmittedByUpdate ? { submitted_by: nextSubmittedBy } : {}),
      ...(hasProofUpdate ? { proof_url: nextProofUrl } : {}),
    };
    const { data, error } = await runAdaptiveUpdate(
      'matches',
      payload,
      'id',
      String(matchId),
      { selectColumns: LIGHTWEIGHT_MATCH_COLUMNS.join(',') }
    );
    const mapped = data
      ? {
          ...mapMatchFromDb(data),
          ...(hasProofUpdate ? { proofUrl: nextProofUrl, proofLoaded: true } : {}),
        }
      : localUpdated;
    return {
      data: mapped,
      error,
      skipped: false,
    };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function deleteMatchResult(matchId) {
  if (!supabase) {
    return { data: null, error: null, skipped: true };
  }
  try {
    const { error } = await supabase
      .from('matches')
      .delete()
      .eq('id', String(matchId));
    return { data: null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function deleteMatchesByIds(matchIds) {
  const ids = [...new Set((matchIds || []).map((id) => String(id || '').trim()).filter(Boolean))];
  if (ids.length === 0) {
    return { deletedIds: [], error: null, skipped: true };
  }
  if (!supabase) {
    return { deletedIds: ids, error: null, skipped: true };
  }
  try {
    const deletedIds = [];
    const CHUNK_SIZE = 100;
    for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
      const chunk = ids.slice(i, i + CHUNK_SIZE);
      const { error } = await supabase.from('matches').delete().in('id', chunk);
      if (error) {
        return { deletedIds, error, skipped: false };
      }
      deletedIds.push(...chunk);
    }
    return { deletedIds, error: null, skipped: false };
  } catch (error) {
    return { deletedIds: [], error, skipped: false };
  }
}

export async function restoreLeagueMatches(matchesList) {
  const list = Array.isArray(matchesList) ? matchesList : [];
  if (list.length === 0) {
    return { data: [], error: null, skipped: true };
  }
  if (!supabase) {
    return { data: list, error: null, skipped: true };
  }
  try {
    const restored = [];
    const CHUNK_SIZE = 25;
    const idType = tableSchemaCache.matches?.idType;
    for (let i = 0; i < list.length; i += CHUNK_SIZE) {
      const chunk = list.slice(i, i + CHUNK_SIZE);
      const payloads = chunk.map((mt) => {
        const adapted = adaptPayloadToObservedColumns('matches', mapMatchToDb(mt));
        if (
          'id' in adapted &&
          (idType === 'number' || (idType === 'uuid' && !UUID_REGEX.test(String(adapted.id))))
        ) {
          delete adapted.id;
        }
        return adapted;
      });
      const hasIds = payloads.length > 0 && payloads.every((p) => 'id' in p && p.id);
      const query = hasIds
        ? supabase
            .from('matches')
            .upsert(payloads, { onConflict: 'id', ignoreDuplicates: true })
            .select()
        : supabase.from('matches').insert(payloads).select();
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        restored.push(...data.map(mapMatchFromDb).filter(Boolean));
        continue;
      }
      for (const mt of chunk) {
        const payload = mapMatchToDb(mt);
        const res = await runAdaptiveInsert('matches', payload);
        if (res.error) {
          if (String(res.error.code || '') === '23505') {
            continue;
          }
          return { data: restored, error: res.error, skipped: false };
        }
        restored.push(res.data ? mapMatchFromDb(res.data) : mt);
      }
    }
    return { data: restored, error: null, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function updateMemberAvatar(memberId, avatarUrl) {
  if (!supabase) {
    return { data: { id: memberId, avatarUrl }, error: null, skipped: true };
  }
  try {
    const safeUrl = sanitizeProofUrl(avatarUrl);
    const { data, error } = await runAdaptiveUpdate(
      'members',
      { avatar_url: safeUrl },
      'id',
      String(memberId)
    );
    return { data: data ? mapMemberFromDb(data) : null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

const ALLOWED_PLATFORMS = new Set([
  'PlayStation',
  'Xbox',
  'Computer',
  'PC',
  'Nintendo Switch',
  'Mobile',
  'Other',
]);
const ALLOWED_COUNTRIES = new Set(['SV', 'US', 'HN']);

function sanitizeHandle(raw, maxLen = 40) {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/[\r\n\t]/g, '')
    .slice(0, maxLen);
}

function sanitizeMemberPayload(updates) {
  const gamertag = String(updates.gamertag || '').trim().slice(0, 40);
  const firstName = String(updates.firstName || '').trim().slice(0, 40);
  const lastName = String(updates.lastName || '').trim().slice(0, 40);
  const combinedName = [firstName, lastName].filter(Boolean).join(' ');
  const displayName = String(updates.displayName || combinedName || gamertag)
    .trim()
    .slice(0, 60);
  const email = normalizeEmail(updates.email || '');
  const role = updates.role === 'admin' ? 'admin' : 'player';
  const country = ALLOWED_COUNTRIES.has(updates.country) ? updates.country : 'SV';
  const timezone = normalizeTimezone(updates.timezone, country);
  const platform = ALLOWED_PLATFORMS.has(updates.platform) ? updates.platform : 'PlayStation';
  const discordUsername = sanitizeHandle(updates.discordUsername, 40);
  const twitchUsername = sanitizeHandle(updates.twitchUsername, 40);
  const quote = String(updates.quote || '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 160);
  const phone = normalizeE164Phone(updates.phone || '');
  const rawRating = Number(updates.rating);
  const rating = Number.isFinite(rawRating)
    ? Number(Math.min(9.9, Math.max(0, rawRating)).toFixed(1))
    : 6.0;
  const rawColor = String(updates.color || '#10b981').trim();
  const color = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : '#10b981';
  const avatarUrl = sanitizeProofUrl(updates.avatarUrl || '');

  const division = normalizeDivision(updates.division);

  return {
    gamertag,
    firstName,
    lastName,
    displayName,
    email,
    role,
    country,
    timezone,
    platform,
    division,
    discordUsername,
    twitchUsername,
    quote,
    phone,
    rating,
    color,
    avatarUrl,
  };
}

function buildMemberDbPayload(clean) {
  const hasNativeDivisionCol = Boolean(
    tableSchemaCache.members?.columns?.has('division')
  );
  return {
    gamertag: clean.gamertag,
    first_name: clean.firstName,
    last_name: clean.lastName,
    display_name: clean.displayName,
    email: clean.email,
    role: clean.role,
    country: clean.country,
    timezone: clean.timezone,
    platform: encodePlatformWithDivision(
      clean.platform,
      clean.division,
      hasNativeDivisionCol
    ),
    division: clean.division,
    discord_username: clean.discordUsername,
    twitch_username: clean.twitchUsername,
    quote: clean.quote,
    phone: clean.phone,
    rating: clean.rating,
    color: clean.color,
    avatar_url: clean.avatarUrl,
  };
}

export async function updateMemberProfile(memberId, updates, previousGamertag = '') {
  const clean = sanitizeMemberPayload(updates || {});
  if (!clean.gamertag) {
    return { data: null, error: new Error('Gamertag is required'), skipped: false };
  }
  if (!isValidEmail(clean.email)) {
    return {
      data: null,
      error: new Error('Please enter a valid email address (e.g. player@gmail.com).'),
      skipped: false,
    };
  }
  if (!isValidE164Phone(clean.phone)) {
    return {
      data: null,
      error: new Error('Telephone must be in E.164 format (e.g. +15551234567 or +50371234567).'),
      skipped: false,
    };
  }
  if (!supabase) {
    return { data: { id: String(memberId), ...clean }, error: null, skipped: true };
  }
  try {
    const payload = buildMemberDbPayload(clean);

    const res = await runAdaptiveUpdate('members', payload, 'id', String(memberId));

    // If memberId was a seed ID (e.g., "m1") on a UUID-keyed table, try matching by previous gamertag
    if (
      (res.error && isInvalidSyntaxError(res.error)) ||
      (!res.error && !res.data && previousGamertag)
    ) {
      const lookupTag = String(previousGamertag || clean.gamertag).trim();
      if (lookupTag) {
        const byTag = await runAdaptiveUpdate('members', payload, 'gamertag', lookupTag);
        if (!byTag.error && byTag.data) {
          return { data: mapMemberFromDb(byTag.data), error: null, skipped: false };
        }
        // If no row exists yet in Supabase for this seed member, insert it
        if (!byTag.error && !byTag.data) {
          const inserted = await runAdaptiveInsert('members', {
            id: String(memberId),
            ...payload,
          });
          if (!inserted.error) {
            return {
              data: inserted.data
                ? mapMemberFromDb(inserted.data)
                : { id: String(memberId), ...clean },
              error: null,
              skipped: false,
            };
          }
          return { data: null, error: inserted.error, skipped: false };
        }
        if (byTag.error) {
          return { data: null, error: byTag.error, skipped: false };
        }
      }
    }

    return {
      data: res.data ? mapMemberFromDb(res.data) : { id: String(memberId), ...clean },
      error: res.error,
      skipped: false,
    };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function createMemberProfile(member) {
  const clean = sanitizeMemberPayload(member || {});
  if (!clean.gamertag) {
    return { data: null, error: new Error('Gamertag is required'), skipped: false };
  }
  if (!isValidEmail(clean.email)) {
    return {
      data: null,
      error: new Error('Please enter a valid email address (e.g. player@gmail.com).'),
      skipped: false,
    };
  }
  if (!isValidE164Phone(clean.phone)) {
    return {
      data: null,
      error: new Error('Telephone must be in E.164 format (e.g. +15551234567 or +50371234567).'),
      skipped: false,
    };
  }
  const id = String(member?.id || `m-${Date.now()}`);
  const localRecord = { id, ...clean, authUserId: null };
  if (!supabase) {
    return { data: localRecord, error: null, skipped: true };
  }
  try {
    const payload = {
      id,
      ...buildMemberDbPayload(clean),
    };
    const { data, error } = await runAdaptiveInsert('members', payload);
    return {
      data: data ? mapMemberFromDb(data) : localRecord,
      error,
      skipped: false,
    };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function deleteMemberProfile(memberId) {
  if (!supabase) {
    return { data: null, error: null, skipped: true };
  }
  try {
    const { error } = await supabase
      .from('members')
      .delete()
      .eq('id', String(memberId));
    return { data: null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

const VALID_CUSTOM_AWARD_CATEGORIES = new Set(['mvp', 'goal', 'fairplay', 'special']);

export function mapCustomAwardFromDb(row) {
  if (!row) return null;
  const rawCategory = String(row.category || 'special').trim().toLowerCase();
  return {
    id: String(row.id),
    memberId: String(row.member_id ?? row.memberId ?? ''),
    leagueId: String(row.league_id ?? row.leagueId ?? ''),
    title: String(row.title || '').trim().slice(0, 80),
    category: VALID_CUSTOM_AWARD_CATEGORIES.has(rawCategory) ? rawCategory : 'special',
    note: String(row.note || '').trim().slice(0, 160),
    awardedBy: String(row.awarded_by ?? row.awardedBy ?? 'Admin').trim().slice(0, 40),
    awardedAt: sanitizeIsoTimestamp(row.awarded_at ?? row.awardedAt ?? row.created_at ?? ''),
  };
}

export async function createCustomAward(award) {
  const title = String(award?.title || '').trim().slice(0, 80);
  const memberId = String(award?.memberId || '').trim();
  if (!title || !memberId) {
    return { data: null, error: new Error('Award title and player are required.'), skipped: false };
  }
  const rawCategory = String(award?.category || 'special').trim().toLowerCase();
  const clean = {
    id: String(award?.id || `aw-${Date.now()}`),
    memberId,
    leagueId: String(award?.leagueId || '').trim(),
    title,
    category: VALID_CUSTOM_AWARD_CATEGORIES.has(rawCategory) ? rawCategory : 'special',
    note: String(award?.note || '').trim().slice(0, 160),
    awardedBy: String(award?.awardedBy || 'Admin').trim().slice(0, 40),
    awardedAt: sanitizeIsoTimestamp(award?.awardedAt) || new Date().toISOString(),
  };
  if (!supabase) {
    return { data: clean, error: null, skipped: true };
  }
  try {
    const payload = {
      id: clean.id,
      member_id: clean.memberId,
      league_id: clean.leagueId,
      title: clean.title,
      category: clean.category,
      note: clean.note,
      awarded_by: clean.awardedBy,
      awarded_at: clean.awardedAt,
    };
    const { data, error } = await runAdaptiveInsert('custom_awards', payload);
    return {
      data: data ? mapCustomAwardFromDb(data) : clean,
      error,
      skipped: false,
    };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}

export async function deleteCustomAward(awardId) {
  if (!supabase) {
    return { data: null, error: null, skipped: true };
  }
  try {
    const { error } = await supabase
      .from('custom_awards')
      .delete()
      .eq('id', String(awardId));
    return { data: null, error, skipped: false };
  } catch (error) {
    return { data: null, error, skipped: false };
  }
}
