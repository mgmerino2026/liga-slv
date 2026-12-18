const EA_BASE_URL = 'https://drop-api.ea.com/rating/ea-sports-fc';
const EA_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; LigaSalvadorena/1.0)',
  Accept: 'application/json',
};

const CATALOG_TTL_MS = 15 * 60 * 1000; // 15 minutes
const TEAM_TTL_MS = 30 * 60 * 1000; // 30 minutes
const LEAGUE_ENRICH_TTL_MS = 20 * 60 * 1000; // 20 minutes

const catalogCache = {
  data: null,
  fetchedAt: 0,
  inflight: null,
};

const teamDetailCache = new Map();
const leagueEnrichCache = new Map();

function average(nums) {
  if (!nums || nums.length === 0) return null;
  const sum = nums.reduce((acc, n) => acc + n, 0);
  return Math.round(sum / nums.length);
}

export function computeStarsFromOvr(ovr) {
  const n = Number(ovr) || 0;
  if (n >= 83) return 5.0;
  if (n >= 79) return 4.5;
  if (n >= 75) return 4.0;
  if (n >= 71) return 3.5;
  if (n >= 67) return 3.0;
  if (n >= 63) return 2.5;
  if (n >= 58) return 2.0;
  if (n > 0) return 1.5;
  return 0;
}

function getPlayerDisplayName(item) {
  if (item.commonName && String(item.commonName).trim()) {
    return String(item.commonName).trim();
  }
  return [item.firstName, item.lastName].filter(Boolean).join(' ').trim() || 'Unknown Player';
}

function normalizePlayerSummary(item) {
  const stats = item.stats || {};
  return {
    id: item.id,
    name: getPlayerDisplayName(item),
    ovr: Number(item.overallRating) || 0,
    pos: item.position?.shortLabel || '',
    posLabel: item.position?.label || '',
    posType: item.position?.positionType?.id || 'midfielder',
    avatarUrl: item.avatarUrl || '',
    nationality: item.nationality?.label || '',
    nationalityFlagUrl: item.nationality?.imageUrl || '',
    skillMoves: Number(item.skillMoves) || 0,
    weakFoot: Number(item.weakFootAbility) || 0,
    pac: Number(stats.pac?.value) || 0,
    sho: Number(stats.sho?.value) || 0,
    pas: Number(stats.pas?.value) || 0,
    dri: Number(stats.dri?.value) || 0,
    def: Number(stats.def?.value) || 0,
    phy: Number(stats.phy?.value) || 0,
    playStyles: Array.isArray(item.playerAbilities)
      ? item.playerAbilities.slice(0, 5).map((ab) => ab.label).filter(Boolean)
      : [],
  };
}

function computeTeamRatingsFromPlayers(players) {
  if (!Array.isArray(players) || players.length === 0) {
    return {
      ovr: null,
      att: null,
      mid: null,
      def: null,
      stars: 0,
      playerCount: 0,
      topPlayers: [],
    };
  }

  const sorted = [...players].sort((a, b) => b.ovr - a.ovr);
  const top11 = sorted.slice(0, 11);
  const attackers = sorted.filter((p) => p.posType === 'attack').slice(0, 3);
  const midfielders = sorted.filter((p) => p.posType === 'midfielder').slice(0, 4);
  const defenders = sorted.filter((p) => p.posType === 'defense').slice(0, 4);
  const keepers = sorted.filter((p) => p.posType === 'goalkeeper').slice(0, 1);

  const ovr = average(top11.map((p) => p.ovr));
  const att = average(attackers.map((p) => p.ovr)) ?? ovr;
  const mid = average(midfielders.map((p) => p.ovr)) ?? ovr;
  const defPool = [...defenders, ...keepers];
  const def = average(defPool.map((p) => p.ovr)) ?? ovr;

  return {
    ovr,
    att,
    mid,
    def,
    stars: computeStarsFromOvr(ovr),
    playerCount: sorted.length,
    topPlayers: sorted.slice(0, 3).map((p) => ({
      id: p.id,
      name: p.name,
      ovr: p.ovr,
      pos: p.pos,
      avatarUrl: p.avatarUrl,
    })),
  };
}

async function fetchJsonWithTimeout(url, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: EA_HEADERS,
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`EA Ratings API returned HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function loadBaseCatalog() {
  const now = Date.now();
  if (catalogCache.data && now - catalogCache.fetchedAt < CATALOG_TTL_MS) {
    return catalogCache.data;
  }
  if (catalogCache.inflight) {
    return catalogCache.inflight;
  }

  catalogCache.inflight = (async () => {
    // 1. Fetch official EA Sports FC leagues & clubs catalog + top 1,000 Men's players in parallel
    const offsets = [0, 100, 200, 300, 400, 500, 600, 700, 800, 900];
    const [filters, ...playerPages] = await Promise.all([
      fetchJsonWithTimeout(`${EA_BASE_URL}/filters?locale=en`, 10000),
      ...offsets.map((offset) =>
        fetchJsonWithTimeout(
          `${EA_BASE_URL}?locale=en&gender=0&limit=100&offset=${offset}`,
          10000
        ).catch(() => ({ items: [] }))
      ),
    ]);

    const playersByTeamId = new Map();
    for (const page of playerPages) {
      for (const raw of page?.items || []) {
        const teamId = raw?.team?.id;
        if (!teamId) continue;
        const normalized = normalizePlayerSummary(raw);
        const list = playersByTeamId.get(teamId) || [];
        list.push(normalized);
        playersByTeamId.set(teamId, list);
      }
    }

    const rawGroups = Array.isArray(filters?.teamGroups) ? filters.teamGroups : [];
    const leagues = [];
    const teams = [];
    const seenTeamIds = new Set();

    for (const group of rawGroups) {
      const leagueId = String(group.id || '');
      const leagueName = String(group.label || '').trim();
      const genderId = Number(group.gender?.id ?? 0);
      const region = String(group.region?.label || '').trim();
      const isPopular = Boolean(group.isPopular);
      const groupTeams = Array.isArray(group.teams) ? group.teams : [];

      if (!leagueId || !leagueName || groupTeams.length === 0) continue;

      leagues.push({
        id: leagueId,
        label: leagueName,
        region,
        gender: genderId,
        isPopular,
        teamCount: groupTeams.length,
      });

      for (const rawTeam of groupTeams) {
        const tId = Number(rawTeam.id);
        if (!tId || seenTeamIds.has(tId)) continue;
        seenTeamIds.add(tId);

        const teamPlayers = playersByTeamId.get(tId) || [];
        const ratings = computeTeamRatingsFromPlayers(teamPlayers);

        teams.push({
          id: tId,
          name: String(rawTeam.label || '').trim(),
          leagueId,
          leagueName,
          region,
          gender: genderId,
          isPopularLeague: isPopular,
          crestUrl: rawTeam.imageUrl || '',
          ovr: ratings.ovr,
          att: ratings.att,
          mid: ratings.mid,
          def: ratings.def,
          stars: ratings.stars,
          sampledPlayers: ratings.playerCount,
          topPlayers: ratings.topPlayers,
        });
      }
    }

    // Sort leagues: Popular first, then Men's before Women's, then alphabetically
    leagues.sort(
      (a, b) =>
        Number(b.isPopular) - Number(a.isPopular) ||
        a.gender - b.gender ||
        a.label.localeCompare(b.label)
    );

    // Sort teams: Rated highest OVR first, then popular leagues, then name
    teams.sort(
      (a, b) =>
        (b.ovr ?? 0) - (a.ovr ?? 0) ||
        Number(b.isPopularLeague) - Number(a.isPopularLeague) ||
        a.name.localeCompare(b.name)
    );

    const result = {
      source: 'EA Sports FC Official Ratings API',
      fetchedAt: new Date().toISOString(),
      leagues,
      teams,
    };

    catalogCache.data = result;
    catalogCache.fetchedAt = Date.now();
    return result;
  })();

  try {
    return await catalogCache.inflight;
  } finally {
    catalogCache.inflight = null;
  }
}

async function enrichLeagueTeams(baseCatalog, leagueId) {
  const cacheEntry = leagueEnrichCache.get(leagueId);
  if (cacheEntry && Date.now() - cacheEntry.fetchedAt < LEAGUE_ENRICH_TTL_MS) {
    return cacheEntry.ratingsByTeamId;
  }

  const leagueTeams = baseCatalog.teams.filter((t) => t.leagueId === String(leagueId));
  // Only fetch clubs in this league that don't yet have >= 8 sampled players
  const needFetch = leagueTeams.filter((t) => (t.sampledPlayers || 0) < 8);
  const ratingsByTeamId = new Map();

  if (needFetch.length === 0) {
    return ratingsByTeamId;
  }

  // Batch up to 3 teams per EA API call (3 * ~26 players <= 100 limit)
  const chunks = [];
  for (let i = 0; i < needFetch.length; i += 3) {
    chunks.push(needFetch.slice(i, i + 3));
  }

  const chunkResults = await Promise.all(
    chunks.map(async (chunk) => {
      const idsParam = chunk.map((t) => t.id).join(',');
      try {
        const data = await fetchJsonWithTimeout(
          `${EA_BASE_URL}?locale=en&team=${idsParam}&limit=100`,
          9000
        );
        return data?.items || [];
      } catch {
        return [];
      }
    })
  );

  const grouped = new Map();
  for (const items of chunkResults) {
    for (const raw of items) {
      const tId = Number(raw?.team?.id);
      if (!tId) continue;
      const list = grouped.get(tId) || [];
      list.push(normalizePlayerSummary(raw));
      grouped.set(tId, list);
    }
  }

  for (const [tId, players] of grouped.entries()) {
    ratingsByTeamId.set(tId, computeTeamRatingsFromPlayers(players));
  }

  leagueEnrichCache.set(leagueId, {
    ratingsByTeamId,
    fetchedAt: Date.now(),
  });

  return ratingsByTeamId;
}

export async function getEaTeamsCatalog({ leagueId = '', gender = '0', refresh = false } = {}) {
  try {
    if (refresh) {
      catalogCache.data = null;
      catalogCache.fetchedAt = 0;
      leagueEnrichCache.clear();
    }

    const base = await loadBaseCatalog();
    let teams = base.teams;

    if (leagueId && leagueId !== 'all' && leagueId !== 'top') {
      const enrichedMap = await enrichLeagueTeams(base, String(leagueId));
      teams = teams
        .filter((t) => t.leagueId === String(leagueId))
        .map((t) => {
          const extra = enrichedMap.get(t.id);
          if (!extra) return t;
          return {
            ...t,
            ovr: extra.ovr,
            att: extra.att,
            mid: extra.mid,
            def: extra.def,
            stars: extra.stars,
            sampledPlayers: extra.playerCount,
            topPlayers: extra.topPlayers,
          };
        })
        .sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0) || a.name.localeCompare(b.name));
    } else if (gender === '0' || gender === '1') {
      const genderNum = Number(gender);
      teams = teams.filter((t) => t.gender === genderNum);
    }

    return {
      status: 200,
      body: {
        source: base.source,
        fetchedAt: base.fetchedAt,
        leagues:
          gender === '0' || gender === '1'
            ? base.leagues.filter((l) => l.gender === Number(gender))
            : base.leagues,
        teams,
      },
    };
  } catch (err) {
    return {
      status: 502,
      body: {
        error: err?.message || 'Unable to load EA Sports FC team ratings right now.',
      },
    };
  }
}

export async function getEaTeamSquad(teamIdRaw) {
  const teamId = Number(teamIdRaw);
  if (!Number.isInteger(teamId) || teamId <= 0) {
    return {
      status: 400,
      body: { error: 'Valid numeric teamId is required.' },
    };
  }

  const cached = teamDetailCache.get(teamId);
  if (cached && Date.now() - cached.fetchedAt < TEAM_TTL_MS) {
    return { status: 200, body: cached.payload };
  }

  try {
    const data = await fetchJsonWithTimeout(
      `${EA_BASE_URL}?locale=en&team=${teamId}&limit=60`,
      10000
    );
    const items = Array.isArray(data?.items) ? data.items : [];
    const players = items.map(normalizePlayerSummary).sort((a, b) => b.ovr - a.ovr);
    const ratings = computeTeamRatingsFromPlayers(players);

    const first = items[0];
    const teamMeta = {
      id: teamId,
      name: first?.team?.label || `Club #${teamId}`,
      leagueName: first?.leagueName || '',
      crestUrl: first?.team?.imageUrl || '',
    };

    const top11 = players.slice(0, 11);
    const avgAttributes = {
      pac: average(top11.map((p) => p.pac)) || 0,
      sho: average(top11.map((p) => p.sho)) || 0,
      pas: average(top11.map((p) => p.pas)) || 0,
      dri: average(top11.map((p) => p.dri)) || 0,
      def: average(top11.map((p) => p.def)) || 0,
      phy: average(top11.map((p) => p.phy)) || 0,
    };

    const payload = {
      source: 'EA Sports FC Official Ratings API',
      fetchedAt: new Date().toISOString(),
      team: {
        ...teamMeta,
        ovr: ratings.ovr,
        att: ratings.att,
        mid: ratings.mid,
        def: ratings.def,
        stars: ratings.stars,
        playerCount: players.length,
        avgAttributes,
      },
      players,
    };

    teamDetailCache.set(teamId, { payload, fetchedAt: Date.now() });
    return { status: 200, body: payload };
  } catch (err) {
    return {
      status: 502,
      body: {
        error: err?.message || 'Unable to load squad data from EA Sports FC API.',
      },
    };
  }
}
