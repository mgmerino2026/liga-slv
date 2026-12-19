import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'liga_slv_fc_teams_catalog_v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

const CLUB_ALIASES = {
  barca: 'fc barcelona',
  barcelona: 'fc barcelona',
  psg: 'paris sg',
  'paris saint germain': 'paris sg',
  'paris saint-germain': 'paris sg',
  'man city': 'manchester city',
  'man utd': 'manchester utd',
  'man united': 'manchester utd',
  'manchester united': 'manchester utd',
  inter: 'lombardia fc',
  'inter milan': 'lombardia fc',
  'fc internazionale': 'lombardia fc',
  'ac milan': 'milano fc',
  milan: 'milano fc',
  bayern: 'fc bayern munchen',
  'bayern munich': 'fc bayern munchen',
  'bayern munchen': 'fc bayern munchen',
  atletico: 'atletico de madrid',
  'atletico madrid': 'atletico de madrid',
  atleti: 'atletico de madrid',
  spurs: 'tottenham hotspur',
  tottenham: 'tottenham hotspur',
  dortmund: 'borussia dortmund',
  bvb: 'borussia dortmund',
  juve: 'juventus',
  napoli: 'napoli',
  'real madrid': 'real madrid',
  leverkusen: 'bayer 04 leverkusen',
  'bayer leverkusen': 'bayer 04 leverkusen',
  'rb leipzig': 'rb leipzig',
  leipzig: 'rb leipzig',
  'newcastle united': 'newcastle utd',
  newcastle: 'newcastle utd',
  'west ham united': 'west ham',
  wolves: 'wolverhampton wanderers',
  'inter miami': 'inter miami cf',
};

let memoryCatalog = null;
let memoryFetchedAt = 0;
let inflightPromise = null;

export function normalizeClubKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripClubAffixes(normalized) {
  return normalized
    .replace(/\b(fc|cf|sc|ac|cd|ud|as|sl|ca|rc|rcd|afc|ssc|fk|sk|sv|vfb|tsg|ogc|osc|los|club|de|del|la|el)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function readLocalCache() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.teams) || parsed.teams.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalCache(teams) {
  if (typeof window === 'undefined' || !Array.isArray(teams) || teams.length === 0) return;
  try {
    // Store only lightweight fields needed for picker & standings logos
    const slim = teams.map((t) => ({
      id: t.id,
      name: t.name,
      leagueId: t.leagueId,
      leagueName: t.leagueName,
      isPopularLeague: Boolean(t.isPopularLeague),
      crestUrl: t.crestUrl || '',
      ovr: t.ovr ?? null,
      stars: t.stars ?? 0,
    }));
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ savedAt: Date.now(), teams: slim })
    );
  } catch {
    // Ignore quota or private mode storage errors
  }
}

export function getCachedFcTeamsSync() {
  if (memoryCatalog && memoryCatalog.length > 0) {
    return memoryCatalog;
  }
  const stored = readLocalCache();
  if (stored?.teams?.length) {
    memoryCatalog = stored.teams;
    memoryFetchedAt = Number(stored.savedAt) || 0;
    return memoryCatalog;
  }
  return [];
}

export async function fetchFcTeamsCatalog({ force = false } = {}) {
  const now = Date.now();
  if (!force && memoryCatalog && memoryCatalog.length > 0 && now - memoryFetchedAt < CACHE_TTL_MS) {
    return memoryCatalog;
  }

  if (!force) {
    const stored = readLocalCache();
    if (stored?.teams?.length) {
      memoryCatalog = stored.teams;
      memoryFetchedAt = Number(stored.savedAt) || 0;
      if (now - memoryFetchedAt < CACHE_TTL_MS) {
        return memoryCatalog;
      }
    }
  }

  if (inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    const res = await fetch(`/api/fc-teams?gender=0${force ? '&refresh=1' : ''}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    const teams = Array.isArray(data.teams) ? data.teams : [];
    if (teams.length > 0) {
      memoryCatalog = teams;
      memoryFetchedAt = Date.now();
      writeLocalCache(teams);
    }
    return memoryCatalog || [];
  })();

  try {
    return await inflightPromise;
  } finally {
    inflightPromise = null;
  }
}

export function buildFcTeamLookup(teams) {
  const exactMap = new Map();
  const strippedMap = new Map();

  for (const team of teams || []) {
    if (!team?.name) continue;
    const key = normalizeClubKey(team.name);
    if (!key) continue;
    if (!exactMap.has(key)) {
      exactMap.set(key, team);
    }
    const stripped = stripClubAffixes(key);
    if (stripped && !strippedMap.has(stripped)) {
      strippedMap.set(stripped, team);
    }
  }

  return function findTeamByName(rawName) {
    const key = normalizeClubKey(rawName);
    if (!key) return null;

    if (exactMap.has(key)) {
      return exactMap.get(key);
    }

    const aliased = CLUB_ALIASES[key];
    if (aliased && exactMap.has(aliased)) {
      return exactMap.get(aliased);
    }

    const stripped = stripClubAffixes(key);
    if (stripped && strippedMap.has(stripped)) {
      return strippedMap.get(stripped);
    }

    if (aliased) {
      const strippedAlias = stripClubAffixes(aliased);
      if (strippedAlias && strippedMap.has(strippedAlias)) {
        return strippedMap.get(strippedAlias);
      }
    }

    return null;
  };
}

export function useFcTeamsCatalog() {
  const [teams, setTeams] = useState(() => getCachedFcTeamsSync());
  const [loading, setLoading] = useState(() => getCachedFcTeamsSync().length === 0);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const hasInitial = getCachedFcTeamsSync().length > 0;
    if (!hasInitial) setLoading(true);

    fetchFcTeamsCatalog()
      .then((list) => {
        if (cancelled) return;
        setTeams(list);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        if (!hasInitial) {
          setError(err?.message || 'Unable to load EA FC teams.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const findTeamByName = useMemo(() => buildFcTeamLookup(teams), [teams]);

  return { teams, loading, error, findTeamByName };
}
