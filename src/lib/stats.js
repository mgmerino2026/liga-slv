/**
 * Standard soccer league standings and tracked player statistics.
 * Scoring rules: Win = 3 pts, Tie/Draw = 1 pt, Loss = 0 pts.
 */

export const BASE_PLAYER_OVR = 6.0;
export const PLAYOFF_GW_OFFSET = 1000;

export function isPlayoffMatchGw(gw) {
  return Number(gw) >= PLAYOFF_GW_OFFSET;
}

export function formatPlayoffRoundBadge(gw, lang = 'en') {
  const n = Number(gw);
  if (n === 1001) return lang === 'es' ? 'Play-In · Ida' : 'Play-In · Leg 1';
  if (n === 1002) return lang === 'es' ? 'Play-In · Vuelta' : 'Play-In · Leg 2';
  if (n === 1003) return lang === 'es' ? 'Semifinal · Ida' : 'Semifinal · Leg 1';
  if (n === 1004) return lang === 'es' ? 'Semifinal · Vuelta' : 'Semifinal · Leg 2';
  if (n === 1005) return lang === 'es' ? 'Gran Final · Ida' : 'Final · Leg 1';
  if (n === 1006) return lang === 'es' ? 'Gran Final · Vuelta' : 'Final · Leg 2';
  return lang === 'es' ? `Playoff J${n}` : `Playoff GW ${n}`;
}

/**
 * Extract the best available submission timestamp (ms since epoch) for a submitted match.
 * Prefers exact ISO `submittedAt` (from DB `submitted_at` / `created_at`), then falls back to
 * embedded epoch timestamps in `mt-<ms>` IDs, and finally `date` (YYYY-MM-DD).
 */
export function getMatchSubmittedTimestamp(mt) {
  if (!mt) return 0;
  if (mt.submittedAt) {
    const ts = Date.parse(mt.submittedAt);
    if (Number.isFinite(ts)) return ts;
  }
  const idStr = String(mt.id || '');
  const idMatch = idStr.match(/^(?:mt|m)[-_](\d{12,15})\b/i);
  if (idMatch) {
    const idTs = Number(idMatch[1]);
    if (Number.isFinite(idTs)) return idTs;
  }
  if (mt.date) {
    const dateTs = Date.parse(`${String(mt.date).slice(0, 10)}T00:00:00Z`);
    if (Number.isFinite(dateTs)) return dateTs;
  }
  return 0;
}

/**
 * Sort submitted matches strictly in reverse submission order (most recently submitted first).
 */
export function compareMatchesBySubmittedDesc(a, b) {
  const tsDiff = getMatchSubmittedTimestamp(b) - getMatchSubmittedTimestamp(a);
  if (tsDiff !== 0) return tsDiff;
  const idCmp = String(b?.id || '').localeCompare(String(a?.id || ''), undefined, {
    numeric: true,
  });
  if (idCmp !== 0) return idCmp;
  return (Number(b?.gw) || 0) - (Number(a?.gw) || 0);
}

/**
 * Sort submitted matches in chronological submission order (oldest submitted first).
 */
export function compareMatchesBySubmittedAsc(a, b) {
  return -compareMatchesBySubmittedDesc(a, b);
}

function applyOvrMatchDelta(currentOvr, scored, conceded) {
  if (scored > conceded) {
    return Math.min(9.9, currentOvr + 0.25 + Math.min(0.2, (scored - conceded) * 0.05));
  }
  if (scored < conceded) {
    return Math.max(4.0, currentOvr - 0.2);
  }
  return Math.min(9.9, currentOvr + 0.05);
}

export function computeLeagueStandings(league, matches, members) {
  const map = {};
  (league?.memberIds || []).forEach((id) => {
    const m = members.find((x) => x.id === id);
    if (!m) return;
    map[id] = {
      id,
      gamertag: m.gamertag,
      country: m.country,
      division: m.division || '',
      team: league.teamNames?.[id] || '',
      p: 0,
      w: 0,
      d: 0,
      l: 0,
      gf: 0,
      ga: 0,
      pts: 0,
      ovr: BASE_PLAYER_OVR,
      cleanSheets: 0,
      biggestWin: 0,
      form: [],
    };
  });

  const approvedMatches = (matches || [])
    .filter((mt) => {
      if (mt.leagueId !== league?.id || mt.status !== 'approved') return false;
      if (league?.format === 'league_playoffs' && isPlayoffMatchGw(mt.gw)) return false;
      return true;
    })
    .sort(compareMatchesBySubmittedAsc);

  approvedMatches.forEach((mt) => {
    const h = map[mt.homeId];
    const a = map[mt.awayId];
    if (!h || !a) return;

    const hs = Number(mt.homeScore) || 0;
    const as = Number(mt.awayScore) || 0;

    h.p += 1;
    a.p += 1;
    h.gf += hs;
    h.ga += as;
    a.gf += as;
    a.ga += hs;

    if (as === 0) h.cleanSheets += 1;
    if (hs === 0) a.cleanSheets += 1;

    if (hs > as) {
      h.w += 1;
      h.pts += 3;
      a.l += 1;
      h.biggestWin = Math.max(h.biggestWin, hs - as);
      h.form.push('W');
      a.form.push('L');
    } else if (hs < as) {
      a.w += 1;
      a.pts += 3;
      h.l += 1;
      a.biggestWin = Math.max(a.biggestWin, as - hs);
      a.form.push('W');
      h.form.push('L');
    } else {
      h.d += 1;
      a.d += 1;
      h.pts += 1;
      a.pts += 1;
      h.form.push('D');
      a.form.push('D');
    }
    h.ovr = applyOvrMatchDelta(h.ovr, hs, as);
    a.ovr = applyOvrMatchDelta(a.ovr, as, hs);
  });

  const appliedOutcome =
    league?.seasonOutcome?.applied && league.seasonOutcome.deductionsEnabled
      ? league.seasonOutcome
      : null;

  return Object.values(map)
    .map((r) => {
      const basePts = r.pts;
      const penRecord = appliedOutcome?.penaltiesByMemberId?.[r.id] || null;
      const penaltyItems = Array.isArray(penRecord?.items)
        ? penRecord.items.filter((it) => !it.exempt && (Number(it.pointsDeducted) || 0) > 0)
        : [];
      const penaltyPts = penRecord
        ? Math.max(
            0,
            Number(penRecord.deductedPoints) ||
              penaltyItems.reduce((sum, it) => sum + (Number(it.pointsDeducted) || 0), 0)
          )
        : 0;
      const finalPts = basePts - penaltyPts;

      return {
        ...r,
        basePts,
        penaltyPts,
        penaltyItems,
        pts: finalPts,
        ovr: Number(r.ovr.toFixed(1)),
        gd: r.gf - r.ga,
        winPct: r.p > 0 ? Math.round((r.w / r.p) * 100) : 0,
        ppg: r.p > 0 ? Number((finalPts / r.p).toFixed(2)) : 0,
        gpg: r.p > 0 ? Number((r.gf / r.p).toFixed(2)) : 0,
        gapg: r.p > 0 ? Number((r.ga / r.p).toFixed(2)) : 0,
        recentForm: r.form.slice(-5),
      };
    })
    .sort(
      (a, b) =>
        b.pts - a.pts ||
        b.gd - a.gd ||
        b.gf - a.gf ||
        b.w - a.w ||
        a.gamertag.localeCompare(b.gamertag)
    );
}

/**
 * Computes the projected final table for a tournament if the season closes now,
 * applying Official Rule 6 (-1 pt per opponent whose scheduled matches were not completed)
 * with optional per-pair exemptions for Admin review before finalizing the season.
 */
export function computeExpectedSeasonOutcome(
  league,
  matches = [],
  fixtures = [],
  members = [],
  options = {}
) {
  if (!league) return null;
  const applyDeductions =
    options.applyDeductions !== undefined
      ? Boolean(options.applyDeductions)
      : league.noShowPenalty !== false;
  const exemptSet = new Set(
    Array.isArray(options.exemptKeys)
      ? options.exemptKeys.map(String)
      : options.exemptKeys instanceof Set
        ? [...options.exemptKeys].map(String)
        : []
  );

  // Compute raw base standings strictly without any previously applied seasonOutcome
  const rawLeague = { ...league, seasonOutcome: null };
  const baseStandings = computeLeagueStandings(rawLeague, matches, members);
  const currentRankById = new Map(baseStandings.map((row, idx) => [String(row.id), idx + 1]));

  const rosterIds = [...new Set((league.memberIds || []).map(String).filter(Boolean))];
  const memberById = new Map((members || []).map((m) => [String(m.id), m]));
  const requiredGamesPerOpponent = league.matchLegs === 'home_away' ? 2 : 1;

  const pairKey = (a, b) => (String(a) < String(b) ? `${a}::${b}` : `${b}::${a}`);
  const approvedPairCounts = new Map();
  const pendingPairCounts = new Map();
  let totalPendingMatches = 0;

  (matches || []).forEach((mt) => {
    if (mt.leagueId !== league.id) return;
    if (league.format === 'league_playoffs' && isPlayoffMatchGw(mt.gw)) return;
    const key = pairKey(mt.homeId, mt.awayId);
    if (mt.status === 'approved') {
      approvedPairCounts.set(key, (approvedPairCounts.get(key) || 0) + 1);
    } else if (mt.status === 'pending') {
      pendingPairCounts.set(key, (pendingPairCounts.get(key) || 0) + 1);
      totalPendingMatches += 1;
    }
  });

  const fixtureGwsByPair = new Map();
  (fixtures || []).forEach((fx) => {
    if (fx.leagueId !== league.id) return;
    if (league.format === 'league_playoffs' && isPlayoffMatchGw(fx.gw)) return;
    const key = pairKey(fx.homeId, fx.awayId);
    if (!fixtureGwsByPair.has(key)) fixtureGwsByPair.set(key, []);
    fixtureGwsByPair.get(key).push(Math.max(1, Number(fx.gw) || 1));
  });

  const penaltiesByMemberId = {};
  let totalIncompleteSeries = 0;
  let totalDeductedPoints = 0;

  const projectedRows = baseStandings
    .map((row) => {
      const playerId = String(row.id);
      const unplayedOpponents = [];
      let completedOpponentsCount = 0;

      rosterIds.forEach((oppId) => {
        if (oppId === playerId) return;
        const pKey = pairKey(playerId, oppId);
        const playedCount = approvedPairCounts.get(pKey) || 0;
        const pendingCount = pendingPairCounts.get(pKey) || 0;
        if (playedCount >= requiredGamesPerOpponent) {
          completedOpponentsCount += 1;
          return;
        }
        const missingGames = requiredGamesPerOpponent - playedCount;
        const exemptKey = `${playerId}::${oppId}`;
        const exempt = exemptSet.has(exemptKey);
        const pointsDeducted = applyDeductions && !exempt ? 1 : 0;
        const oppMember = memberById.get(oppId);
        const gws = [...new Set(fixtureGwsByPair.get(pKey) || [])].sort((a, b) => a - b);

        unplayedOpponents.push({
          key: exemptKey,
          opponentId: oppId,
          opponentGamertag: oppMember?.gamertag || oppId,
          opponentCountry: oppMember?.country || 'SV',
          opponentTeam: league.teamNames?.[oppId] || '',
          playedCount,
          requiredCount: requiredGamesPerOpponent,
          missingGames,
          pendingCount,
          gws,
          exempt,
          pointsDeducted,
        });
      });

      unplayedOpponents.sort((a, b) => {
        const gwA = a.gws[0] ?? 9999;
        const gwB = b.gws[0] ?? 9999;
        return gwA - gwB || a.opponentGamertag.localeCompare(b.opponentGamertag);
      });

      const deductedPoints = unplayedOpponents.reduce(
        (sum, item) => sum + (item.exempt ? 0 : item.pointsDeducted),
        0
      );
      totalIncompleteSeries += unplayedOpponents.length;
      totalDeductedPoints += deductedPoints;

      const basePts = row.basePts ?? row.pts;
      const finalPts = basePts - deductedPoints;

      if (unplayedOpponents.length > 0) {
        penaltiesByMemberId[playerId] = {
          deductedPoints,
          basePoints: basePts,
          finalPoints: finalPts,
          items: unplayedOpponents.map((item) => ({
            opponentId: item.opponentId,
            opponentGamertag: item.opponentGamertag,
            opponentCountry: item.opponentCountry,
            playedCount: item.playedCount,
            requiredCount: item.requiredCount,
            missingGames: item.missingGames,
            gws: item.gws,
            exempt: item.exempt,
            pointsDeducted: item.pointsDeducted,
          })),
        };
      }

      return {
        ...row,
        basePts,
        deductedPoints,
        finalPts,
        currentRank: currentRankById.get(playerId) || 1,
        completedOpponentsCount,
        totalOpponentsCount: Math.max(0, rosterIds.length - 1),
        unplayedOpponents,
      };
    })
    .sort(
      (a, b) =>
        b.finalPts - a.finalPts ||
        b.gd - a.gd ||
        b.gf - a.gf ||
        b.w - a.w ||
        a.gamertag.localeCompare(b.gamertag)
    )
    .map((row, idx) => ({
      ...row,
      projectedRank: idx + 1,
      rankDelta: row.currentRank - (idx + 1),
    }));

  const totalAffectedPlayers = projectedRows.filter((r) => r.deductedPoints > 0).length;

  return {
    leagueId: league.id,
    applyDeductions,
    requiredGamesPerOpponent,
    totalPendingMatches,
    totalIncompleteSeries,
    totalAffectedPlayers,
    totalDeductedPoints,
    rows: projectedRows,
    projectedChampion: projectedRows[0] || null,
    projectedRunnerUp: projectedRows[1] || null,
    seasonOutcomePayload: {
      applied: true,
      deductionsEnabled: applyDeductions,
      completedAt: new Date().toISOString(),
      exemptKeys: [...exemptSet],
      penaltiesByMemberId,
    },
  };
}

export function computePlayerDetailedStats(member, leagueMatches, allLeagues, fixtures = []) {
  if (!member) return null;

  const memberMatches = (leagueMatches || [])
    .filter((mt) => mt.homeId === member.id || mt.awayId === member.id)
    .sort(compareMatchesBySubmittedAsc);

  const approved = memberMatches.filter((mt) => mt.status === 'approved');
  const pending = memberMatches.filter((mt) => mt.status === 'pending');

  let w = 0;
  let d = 0;
  let l = 0;
  let gf = 0;
  let ga = 0;
  let cleanSheets = 0;
  let biggestWin = 0;
  let currentWinStreak = 0;
  let bestWinStreak = 0;
  const form = [];
  const ratingSeries = [];

  let cursorRating = BASE_PLAYER_OVR;

  approved.forEach((mt) => {
    const isHome = mt.homeId === member.id;
    const scored = Number(isHome ? mt.homeScore : mt.awayScore) || 0;
    const conceded = Number(isHome ? mt.awayScore : mt.homeScore) || 0;

    gf += scored;
    ga += conceded;
    if (conceded === 0) cleanSheets += 1;

    let result = 'D';
    if (scored > conceded) {
      w += 1;
      result = 'W';
      biggestWin = Math.max(biggestWin, scored - conceded);
      currentWinStreak += 1;
      bestWinStreak = Math.max(bestWinStreak, currentWinStreak);
    } else if (scored < conceded) {
      l += 1;
      result = 'L';
      currentWinStreak = 0;
    } else {
      d += 1;
      result = 'D';
      currentWinStreak = 0;
    }
    cursorRating = applyOvrMatchDelta(cursorRating, scored, conceded);

    form.push(result);
    ratingSeries.push({
      gw: mt.gw,
      rating: Number(cursorRating.toFixed(1)),
      result,
    });
  });

  const p = approved.length;
  const pts = w * 3 + d;
  const gd = gf - ga;
  const winPct = p > 0 ? Math.round((w / p) * 100) : 0;
  const gpg = p > 0 ? Number((gf / p).toFixed(2)) : 0;
  const gapg = p > 0 ? Number((ga / p).toFixed(2)) : 0;
  const ppg = p > 0 ? Number((pts / p).toFixed(2)) : 0;
  const integrity = p > 0 ? Math.min(100, Math.round(((w + d) / p) * 100)) : 100;

  const memberLeagues = (allLeagues || []).filter((lg) =>
    Array.isArray(lg.memberIds) && lg.memberIds.includes(member.id)
  );

  const upcomingCount = (fixtures || []).filter(
    (fx) => fx.homeId === member.id || fx.awayId === member.id
  ).length;

  const unlockedAwards = new Set();
  if (p > 0 && l === 0) unlockedAwards.add('Unbeaten Hero');
  if (gf >= 3) unlockedAwards.add('Goal Machine');
  if (cleanSheets >= 1) unlockedAwards.add('Clean Sheet King');
  if (biggestWin >= 2) unlockedAwards.add('Demolition Man');
  if (bestWinStreak >= 2) unlockedAwards.add('Hot Streak');
  if (p > 0 && pending.length === 0) unlockedAwards.add('Fair Play Award');

  return {
    p,
    w,
    d,
    l,
    pts,
    gf,
    ga,
    gd,
    winPct,
    gpg,
    gapg,
    ppg,
    cleanSheets,
    biggestWin,
    currentWinStreak,
    bestWinStreak,
    integrity,
    ovr: Number(cursorRating.toFixed(1)),
    recentForm: form.slice(-5),
    ratingSeries,
    pendingCount: pending.length,
    upcomingCount,
    memberLeagues,
    unlockedAwards,
  };
}

/**
 * Human-readable summary of a league's competition format and leg rules.
 */
export function formatLeagueFormatSummary(league, lang = 'en') {
  const isBracket = league?.format === 'bracket';
  const isLeaguePlayoffs = league?.format === 'league_playoffs';
  const isHomeAway = league?.matchLegs === 'home_away';
  const isFinalHomeAway = league?.finalLegs === 'home_away';

  if (isLeaguePlayoffs) {
    const isReseed = league?.playoffConfig?.seedingMode === 'reseed';
    if (lang === 'es') {
      const seedLabel = isReseed ? 'Semis Re-Sembradas' : 'Semis Fijas';
      return `Liga + Playoffs Top 6 · ${seedLabel}`;
    }
    const seedLabel = isReseed ? 'Re-Seeded Semis' : 'Fixed Semis';
    return `League + Top-6 Playoffs · ${seedLabel}`;
  }

  if (isBracket) {
    if (lang === 'es') {
      const legsLabel = isHomeAway ? 'Ida y Vuelta' : '1 Partido';
      const finalLabel = isFinalHomeAway ? 'Final Ida y Vuelta' : 'Final Única';
      return `Llaves · ${legsLabel} · ${finalLabel}`;
    }
    const legsLabel = isHomeAway ? 'Home & Away' : '1-Way';
    const finalLabel = isFinalHomeAway ? '2-Leg Final' : '1-Game Final';
    return `Bracket · ${legsLabel} · ${finalLabel}`;
  }

  if (lang === 'es') {
    return `Liga · ${isHomeAway ? 'Ida y Vuelta' : '1 Vuelta'}`;
  }
  return `Round Robin · ${isHomeAway ? 'Home & Away' : '1-Way'}`;
}

/**
 * Generates single (1-way) or double (home & away) round-robin fixtures
 * for any league with >= 2 members (handles odd player counts via a BYE slot).
 * Skips pairings that already exist in existingFixtures or existingMatches.
 */
export function generateRoundRobinFixtures(
  league,
  existingFixtures = [],
  existingMatches = []
) {
  const memberIds = Array.isArray(league?.memberIds)
    ? [...new Set(league.memberIds.map(String).filter(Boolean))]
    : [];

  if (!league?.id || memberIds.length < 2) {
    return [];
  }

  const isHomeAway = league?.matchLegs === 'home_away';
  const maxPerUnorderedPair = isHomeAway ? 2 : 1;
  const unorderedKey = (a, b) => (a < b ? `${a}::${b}` : `${b}::${a}`);
  const directedKey = (homeId, awayId) => `${homeId}::${awayId}`;
  const directedCovered = new Set();
  const unorderedCounts = new Map();

  const markExistingPairing = (homeId, awayId) => {
    const h = String(homeId || '');
    const a = String(awayId || '');
    if (!h || !a || h === a) return;
    const dKey = directedKey(h, a);
    const uKey = unorderedKey(h, a);
    directedCovered.add(dKey);
    unorderedCounts.set(uKey, (unorderedCounts.get(uKey) || 0) + 1);
  };

  // Deduplicate existing fixtures per directed pairing before counting so prior duplicates don't skew counts
  const seenExistingFixtures = new Set();
  (existingFixtures || [])
    .filter((fx) => fx.leagueId === league.id)
    .forEach((fx) => {
      if (!fx.homeId || !fx.awayId || fx.homeId === fx.awayId) return;
      const key = isHomeAway
        ? directedKey(String(fx.homeId), String(fx.awayId))
        : unorderedKey(String(fx.homeId), String(fx.awayId));
      if (seenExistingFixtures.has(key)) return;
      seenExistingFixtures.add(key);
      markExistingPairing(fx.homeId, fx.awayId);
    });

  (existingMatches || [])
    .filter((mt) => mt.leagueId === league.id)
    .forEach((mt) => {
      if (!mt.homeId || !mt.awayId || mt.homeId === mt.awayId) return;
      const key = isHomeAway
        ? directedKey(String(mt.homeId), String(mt.awayId))
        : unorderedKey(String(mt.homeId), String(mt.awayId));
      if (seenExistingFixtures.has(key)) return;
      seenExistingFixtures.add(key);
      markExistingPairing(mt.homeId, mt.awayId);
    });

  const existingMaxGw = (existingFixtures || [])
    .filter((fx) => fx.leagueId === league.id)
    .reduce((max, fx) => Math.max(max, Number(fx.gw) || 0), 0);

  const slots = memberIds.length % 2 === 1 ? [...memberIds, '__BYE__'] : [...memberIds];
  const n = slots.length;
  const roundsPerCycle = n - 1;
  const half = n / 2;

  // Build single-cycle schedule first via standard circle method
  const cycleRounds = [];
  for (let round = 0; round < roundsPerCycle; round += 1) {
    const pairs = [];
    for (let i = 0; i < half; i += 1) {
      const p1 = slots[i];
      const p2 = slots[n - 1 - i];
      if (p1 === '__BYE__' || p2 === '__BYE__') continue;
      // Alternate home/away each round for fairness
      const homeId = round % 2 === 0 ? p1 : p2;
      const awayId = round % 2 === 0 ? p2 : p1;
      pairs.push({ homeId, awayId });
    }
    cycleRounds.push(pairs);

    const fixed = slots[0];
    const rest = slots.slice(1);
    const last = rest.pop();
    rest.unshift(last);
    slots.splice(0, slots.length, fixed, ...rest);
  }

  // If Home & Away, append the mirrored return cycle with reversed home/away
  const allRounds = isHomeAway
    ? [
        ...cycleRounds,
        ...cycleRounds.map((pairs) =>
          pairs.map((pair) => ({ homeId: pair.awayId, awayId: pair.homeId }))
        ),
      ]
    : cycleRounds;

  const totalScheduleRounds = allRounds.length;
  const generated = [];
  const parsedStart =
    league?.startDate && /^\d{4}-\d{2}-\d{2}$/.test(league.startDate)
      ? new Date(`${league.startDate}T12:00:00Z`)
      : new Date();
  const baseDate = Number.isNaN(parsedStart.getTime()) ? new Date() : parsedStart;
  const parsedEnd =
    league?.endDate && /^\d{4}-\d{2}-\d{2}$/.test(league.endDate)
      ? new Date(`${league.endDate}T12:00:00Z`)
      : null;
  const spanDays =
    parsedEnd && !Number.isNaN(parsedEnd.getTime()) && parsedEnd > baseDate
      ? Math.max(1, Math.round((parsedEnd.getTime() - baseDate.getTime()) / (24 * 60 * 60 * 1000)))
      : null;
  let nextGw = existingMaxGw;

  for (let round = 0; round < totalScheduleRounds; round += 1) {
    const roundPairs = [];
    for (const pair of allRounds[round]) {
      const uKey = unorderedKey(pair.homeId, pair.awayId);
      const dKey = directedKey(pair.homeId, pair.awayId);
      if ((unorderedCounts.get(uKey) || 0) >= maxPerUnorderedPair) continue;
      if (isHomeAway && directedCovered.has(dKey)) continue;
      directedCovered.add(dKey);
      unorderedCounts.set(uKey, (unorderedCounts.get(uKey) || 0) + 1);
      roundPairs.push(pair);
    }

    if (roundPairs.length > 0) {
      nextGw += 1;
      const dayOffset =
        spanDays !== null && totalScheduleRounds > 1
          ? Math.round((round / (totalScheduleRounds - 1)) * spanDays)
          : round * 2;
      const matchDate = new Date(baseDate.getTime() + dayOffset * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

      for (const pair of roundPairs) {
        const [pA, pB] = [String(pair.homeId), String(pair.awayId)].sort();
        const fixtureId = isHomeAway
          ? `fx-${league.id}-d-${pair.homeId}-${pair.awayId}`
          : `fx-${league.id}-s-${pA}-${pB}`;
        generated.push({
          id: fixtureId,
          leagueId: league.id,
          gw: nextGw,
          date: matchDate,
          homeId: pair.homeId,
          awayId: pair.awayId,
          scheduledAt: '',
          scheduledBy: '',
          scheduleStatus: 'unscheduled',
          scheduleNote: '',
        });
      }
    }
  }

  return generated;
}

/**
 * Standard knockout seeding order so top seeds meet as late as possible
 * (e.g. size 8 -> [1, 8, 4, 5, 2, 7, 3, 6]).
 */
export function buildBracketSeedOrder(size) {
  if (size <= 2) return [1, 2];
  const prev = buildBracketSeedOrder(size / 2);
  const next = [];
  for (const seed of prev) {
    next.push(seed, size + 1 - seed);
  }
  return next;
}

export function getBracketRoundName(roundIndex, totalRounds, lang = 'en') {
  const remaining = totalRounds - roundIndex;
  if (remaining === 1) return lang === 'es' ? 'Final' : 'Final';
  if (remaining === 2) return lang === 'es' ? 'Semifinales' : 'Semi-Finals';
  if (remaining === 3) return lang === 'es' ? 'Cuartos de Final' : 'Quarter-Finals';
  if (remaining === 4) return lang === 'es' ? 'Octavos de Final' : 'Round of 16';
  if (remaining === 5) return lang === 'es' ? 'Dieciseisavos' : 'Round of 32';
  if (remaining === 6) return lang === 'es' ? 'Ronda de 64' : 'Round of 64';
  return lang === 'es' ? `Ronda ${roundIndex + 1}` : `Round ${roundIndex + 1}`;
}

/**
 * Computes full knockout tournament bracket state (rounds, ties, leg scores,
 * aggregate totals, automatic BYE & winner advancement, missing fixtures, and champion).
 */
export function computeTournamentBracket(
  league,
  matches = [],
  fixtures = [],
  members = []
) {
  const memberIds = Array.isArray(league?.memberIds)
    ? [...new Set(league.memberIds.map(String).filter(Boolean))]
    : [];

  if (!league?.id || memberIds.length < 2) {
    return {
      valid: false,
      bracketSize: 0,
      totalRounds: 0,
      totalGws: 0,
      matchLegs: league?.matchLegs === 'home_away' ? 'home_away' : 'single',
      finalLegs: league?.finalLegs === 'home_away' ? 'home_away' : 'single',
      rounds: [],
      missingFixtures: [],
      readyFixturesToGenerate: 0,
      championId: null,
      runnerUpId: null,
      roundByGw: {},
    };
  }

  const memberMap = new Map((members || []).map((m) => [String(m.id), m]));
  const bracketSize = Math.pow(2, Math.ceil(Math.log2(memberIds.length)));
  const totalRounds = Math.max(1, Math.round(Math.log2(bracketSize)));
  const matchLegs = league?.matchLegs === 'home_away' ? 'home_away' : 'single';
  const finalLegs = league?.finalLegs === 'home_away' ? 'home_away' : 'single';
  const seedOrder = buildBracketSeedOrder(bracketSize);

  const leagueMatches = (matches || []).filter((mt) => mt.leagueId === league.id);
  const leagueFixtures = (fixtures || []).filter((fx) => fx.leagueId === league.id);

  const findMatchForLeg = (gw, pA, pB) => {
    const candidates = leagueMatches.filter(
      (mt) =>
        Number(mt.gw) === gw &&
        ((String(mt.homeId) === pA && String(mt.awayId) === pB) ||
          (String(mt.homeId) === pB && String(mt.awayId) === pA))
    );
    if (candidates.length === 0) return null;
    return candidates.find((mt) => mt.status === 'approved') || candidates[0];
  };

  const findFixtureForLeg = (gw, pA, pB) => {
    return (
      leagueFixtures.find(
        (fx) =>
          Number(fx.gw) === gw &&
          ((String(fx.homeId) === pA && String(fx.awayId) === pB) ||
            (String(fx.homeId) === pB && String(fx.awayId) === pA))
      ) || null
    );
  };

  const extractGoalsForPlayers = (match, pA, pB) => {
    if (!match) return { scoreA: null, scoreB: null };
    const hs = Number(match.homeScore) || 0;
    const as = Number(match.awayScore) || 0;
    if (String(match.homeId) === pA && String(match.awayId) === pB) {
      return { scoreA: hs, scoreB: as };
    }
    return { scoreA: as, scoreB: hs };
  };

  const rounds = [];
  const missingFixtures = [];
  const roundByGw = {};
  let gwCursor = 1;

  for (let r = 0; r < totalRounds; r += 1) {
    const isFinal = r === totalRounds - 1;
    const legsCount = isFinal
      ? finalLegs === 'home_away'
        ? 2
        : 1
      : matchLegs === 'home_away'
        ? 2
        : 1;
    const leg1Gw = gwCursor;
    const leg2Gw = legsCount === 2 ? gwCursor + 1 : null;
    gwCursor += legsCount;

    const roundInfo = {
      roundIndex: r,
      isFinal,
      legsCount,
      leg1Gw,
      leg2Gw,
      nameEn: getBracketRoundName(r, totalRounds, 'en'),
      nameEs: getBracketRoundName(r, totalRounds, 'es'),
      ties: [],
    };

    roundByGw[leg1Gw] = {
      roundIndex: r,
      leg: 1,
      legsCount,
      nameEn: roundInfo.nameEn,
      nameEs: roundInfo.nameEs,
    };
    if (leg2Gw !== null) {
      roundByGw[leg2Gw] = {
        roundIndex: r,
        leg: 2,
        legsCount,
        nameEn: roundInfo.nameEn,
        nameEs: roundInfo.nameEs,
      };
    }

    const numTies = bracketSize / Math.pow(2, r + 1);
    for (let t = 0; t < numTies; t += 1) {
      let playerAId = null;
      let playerBId = null;
      let seedA = null;
      let seedB = null;
      let isBye = false;

      if (r === 0) {
        const sA = seedOrder[t * 2];
        const sB = seedOrder[t * 2 + 1];
        seedA = sA <= memberIds.length ? sA : null;
        seedB = sB <= memberIds.length ? sB : null;
        playerAId = sA <= memberIds.length ? memberIds[sA - 1] : null;
        playerBId = sB <= memberIds.length ? memberIds[sB - 1] : null;
        isBye = Boolean((playerAId && !playerBId) || (!playerAId && playerBId));
      } else {
        const prevA = rounds[r - 1].ties[t * 2];
        const prevB = rounds[r - 1].ties[t * 2 + 1];
        playerAId = prevA?.winnerId || null;
        playerBId = prevB?.winnerId || null;
        seedA = playerAId
          ? playerAId === prevA?.playerAId
            ? prevA.seedA
            : prevA.seedB
          : null;
        seedB = playerBId
          ? playerBId === prevB?.playerAId
            ? prevB.seedA
            : prevB.seedB
          : null;
      }

      const tie = {
        id: `r${r + 1}-t${t + 1}`,
        roundIndex: r,
        tieIndex: t,
        isFinal,
        legsCount,
        leg1Gw,
        leg2Gw,
        seedA,
        seedB,
        playerAId,
        playerBId,
        playerA: playerAId ? memberMap.get(playerAId) || null : null,
        playerB: playerBId ? memberMap.get(playerBId) || null : null,
        isBye,
        leg1Fixture: null,
        leg2Fixture: null,
        leg1Match: null,
        leg2Match: null,
        leg1ScoreA: null,
        leg1ScoreB: null,
        leg2ScoreA: null,
        leg2ScoreB: null,
        aggA: null,
        aggB: null,
        winnerId: null,
        loserId: null,
        isTied: false,
        hasPending: false,
        status: 'tbd',
      };

      if (isBye) {
        tie.winnerId = playerAId || playerBId;
        tie.status = 'bye';
      } else if (playerAId && playerBId) {
        const leg1Fixture = findFixtureForLeg(leg1Gw, playerAId, playerBId);
        const leg1Match = findMatchForLeg(leg1Gw, playerAId, playerBId);
        const leg2Fixture =
          legsCount === 2 ? findFixtureForLeg(leg2Gw, playerAId, playerBId) : null;
        const leg2Match =
          legsCount === 2 ? findMatchForLeg(leg2Gw, playerAId, playerBId) : null;

        tie.leg1Fixture = leg1Fixture;
        tie.leg1Match = leg1Match;
        tie.leg2Fixture = leg2Fixture;
        tie.leg2Match = leg2Match;

        const leg1Approved = leg1Match?.status === 'approved';
        const leg2Approved = leg2Match?.status === 'approved';
        tie.hasPending =
          leg1Match?.status === 'pending' || leg2Match?.status === 'pending';

        if (leg1Match) {
          const g1 = extractGoalsForPlayers(leg1Match, playerAId, playerBId);
          tie.leg1ScoreA = g1.scoreA;
          tie.leg1ScoreB = g1.scoreB;
        }
        if (leg2Match) {
          const g2 = extractGoalsForPlayers(leg2Match, playerAId, playerBId);
          tie.leg2ScoreA = g2.scoreA;
          tie.leg2ScoreB = g2.scoreB;
        }

        // Check missing fixtures for this ready matchup
        if (!leg1Fixture && !leg1Match) {
          missingFixtures.push({
            roundIndex: r,
            tieIndex: t,
            leg: 1,
            gw: leg1Gw,
            homeId: playerAId,
            awayId: playerBId,
          });
        }
        if (legsCount === 2 && !leg2Fixture && !leg2Match) {
          missingFixtures.push({
            roundIndex: r,
            tieIndex: t,
            leg: 2,
            gw: leg2Gw,
            homeId: playerBId,
            awayId: playerAId,
          });
        }

        if (legsCount === 1) {
          if (leg1Approved) {
            tie.aggA = tie.leg1ScoreA;
            tie.aggB = tie.leg1ScoreB;
            if (tie.aggA > tie.aggB) {
              tie.winnerId = playerAId;
              tie.loserId = playerBId;
              tie.status = 'completed';
            } else if (tie.aggB > tie.aggA) {
              tie.winnerId = playerBId;
              tie.loserId = playerAId;
              tie.status = 'completed';
            } else {
              tie.isTied = true;
              tie.status = 'tied';
            }
          } else if (leg1Match?.status === 'pending') {
            tie.status = 'pending';
          } else if (leg1Fixture) {
            tie.status = 'scheduled';
          } else {
            tie.status = 'ready';
          }
        } else {
          if (leg1Approved || leg2Approved) {
            tie.aggA = (leg1Approved ? tie.leg1ScoreA : 0) + (leg2Approved ? tie.leg2ScoreA : 0);
            tie.aggB = (leg1Approved ? tie.leg1ScoreB : 0) + (leg2Approved ? tie.leg2ScoreB : 0);
          }

          if (leg1Approved && leg2Approved) {
            if (tie.aggA > tie.aggB) {
              tie.winnerId = playerAId;
              tie.loserId = playerBId;
              tie.status = 'completed';
            } else if (tie.aggB > tie.aggA) {
              tie.winnerId = playerBId;
              tie.loserId = playerAId;
              tie.status = 'completed';
            } else {
              tie.isTied = true;
              tie.status = 'tied';
            }
          } else if (leg1Approved || leg2Approved || tie.hasPending) {
            tie.status = 'in_progress';
          } else if (leg1Fixture || leg2Fixture) {
            tie.status = 'scheduled';
          } else {
            tie.status = 'ready';
          }
        }
      }

      roundInfo.ties.push(tie);
    }

    rounds.push(roundInfo);
  }

  const totalGws = Math.max(1, gwCursor - 1);
  const finalTie = rounds[rounds.length - 1]?.ties?.[0] || null;

  return {
    valid: true,
    bracketSize,
    totalRounds,
    totalGws,
    matchLegs,
    finalLegs,
    rounds,
    missingFixtures,
    readyFixturesToGenerate: missingFixtures.length,
    championId: finalTie?.winnerId || null,
    runnerUpId: finalTie?.loserId || null,
    roundByGw,
  };
}

/**
 * Generates any ready, uncreated knockout bracket fixtures (Round 1 initially,
 * and subsequent rounds as soon as winners advance).
 */
export function generateBracketFixtures(
  league,
  existingFixtures = [],
  existingMatches = [],
  members = []
) {
  const bracket = computeTournamentBracket(
    league,
    existingMatches,
    existingFixtures,
    members
  );
  if (!bracket.valid || bracket.missingFixtures.length === 0) {
    return [];
  }

  const parsedStart =
    league?.startDate && /^\d{4}-\d{2}-\d{2}$/.test(league.startDate)
      ? new Date(`${league.startDate}T12:00:00Z`)
      : new Date();
  const baseDate = Number.isNaN(parsedStart.getTime()) ? new Date() : parsedStart;
  const parsedEnd =
    league?.endDate && /^\d{4}-\d{2}-\d{2}$/.test(league.endDate)
      ? new Date(`${league.endDate}T12:00:00Z`)
      : null;
  const spanDays =
    parsedEnd && !Number.isNaN(parsedEnd.getTime()) && parsedEnd > baseDate
      ? Math.max(1, Math.round((parsedEnd.getTime() - baseDate.getTime()) / (24 * 60 * 60 * 1000)))
      : null;

  const stamp = Date.now();
  return bracket.missingFixtures.map((item, idx) => {
    const dayOffset =
      spanDays !== null && bracket.totalGws > 1
        ? Math.round(((item.gw - 1) / (bracket.totalGws - 1)) * spanDays)
        : (item.gw - 1) * 2;
    const matchDate = new Date(baseDate.getTime() + dayOffset * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    return {
      id: `fx-${league.id}-${stamp}-${idx + 1}`,
      leagueId: league.id,
      gw: item.gw,
      date: matchDate,
      homeId: item.homeId,
      awayId: item.awayId,
      scheduledAt: '',
      scheduledBy: '',
      scheduleStatus: 'unscheduled',
      scheduleNote: '',
    };
  });
}

/**
 * Evaluates Top-6 playoff qualification from regular-season standings,
 * factoring in the Official Rules (>50% of league matches played).
 */
export function computePlayoffQualification(league, standings = []) {
  const memberCount = Array.isArray(league?.memberIds) ? league.memberIds.length : standings.length;
  const totalGamesPerPlayer = Math.max(
    0,
    (Math.max(1, memberCount) - 1) * (league?.matchLegs === 'home_away' ? 2 : 1)
  );
  const minGamesRequired =
    totalGamesPerPlayer > 0 ? Math.floor(totalGamesPerPlayer / 2) + 1 : 0;
  const enforceMinGames = league?.playoffConfig?.enforceMinGames !== false;
  const anyGamesPlayed = standings.some((row) => Number(row.p) > 0);

  const annotated = standings.map((row, idx) => {
    const played = Number(row.p) || 0;
    const pct =
      totalGamesPerPlayer > 0 ? Math.min(100, Math.round((played / totalGamesPerPlayer) * 100)) : 0;
    const meetsMinGames = !enforceMinGames || !anyGamesPlayed || played >= minGamesRequired;
    return {
      ...row,
      tableRank: idx + 1,
      playedPct: pct,
      meetsMinGames,
    };
  });

  const eligiblePool = annotated.filter((r) => r.meetsMinGames);
  const fallbackPool = annotated.filter((r) => !r.meetsMinGames);
  const orderedForPlayoffs =
    enforceMinGames && anyGamesPlayed && eligiblePool.length >= Math.min(6, annotated.length)
      ? [...eligiblePool, ...fallbackPool]
      : enforceMinGames && anyGamesPlayed
        ? [...eligiblePool, ...fallbackPool]
        : annotated;

  const targetCount = Math.min(6, orderedForPlayoffs.length);
  const qualifiedSeeds = orderedForPlayoffs.slice(0, targetCount).map((row, i) => ({
    ...row,
    playoffSeed: i + 1,
    hasBye: i < 2 && targetCount >= 5,
  }));

  const qualifiedIdSet = new Set(qualifiedSeeds.map((r) => String(r.id)));
  const eligibleCount = eligiblePool.length;

  return {
    totalGamesPerPlayer,
    minGamesRequired,
    enforceMinGames,
    anyGamesPlayed,
    eligibleCount,
    qualifiedSeeds,
    qualifiedIdSet,
    annotatedStandings: annotated,
  };
}

/**
 * Computes the 3-round Top-6 with Top-2 Bye playoff bracket for a
 * `league_playoffs` tournament.
 * - Round 1 (Play-In / Direct Playoff): #1 BYE, #4 vs #5, #2 BYE, #3 vs #6
 * - Round 2 (Semifinals):
 *     - Fixed (default): #1 vs Winner(#4/#5), #2 vs Winner(#3/#6)
 *     - Re-Seeded: #1 vs Lowest Remaining Seed, #2 vs Highest Remaining Seed
 * - Round 3 (Grand Final): Winner SF1 vs Winner SF2
 */
export function computeLeaguePlayoffBracket(
  league,
  matches = [],
  fixtures = [],
  members = []
) {
  if (!league || league.format !== 'league_playoffs') return null;

  const standings = computeLeagueStandings(league, matches, members);
  const qualification = computePlayoffQualification(league, standings);
  const memberMap = new Map((members || []).map((m) => [String(m.id), m]));
  const cfg = league.playoffConfig || {};
  const isStarted = Boolean(cfg.started) && Array.isArray(cfg.lockedSeeds) && cfg.lockedSeeds.length >= 2;
  const seedingMode = cfg.seedingMode === 'reseed' ? 'reseed' : 'fixed';
  const playoffLegs =
    cfg.playoffLegs === 'single'
      ? 'single'
      : cfg.playoffLegs === 'home_away'
        ? 'home_away'
        : league.matchLegs === 'home_away'
          ? 'home_away'
          : 'single';
  const finalLegs = league.finalLegs === 'home_away' ? 'home_away' : 'single';

  const seedIds = isStarted
    ? cfg.lockedSeeds.map(String).filter(Boolean).slice(0, 6)
    : qualification.qualifiedSeeds.map((r) => String(r.id));

  if (seedIds.length < 2) {
    return {
      valid: false,
      isHybridPlayoffs: true,
      isProjected: !isStarted,
      seedingMode,
      qualification,
      bracketSize: 6,
      totalRounds: 3,
      rounds: [],
      roundByGw: {},
      missingFixtures: [],
      readyFixturesToGenerate: 0,
      championId: null,
      runnerUpId: null,
    };
  }

  const leagueMatches = (matches || []).filter(
    (mt) => mt.leagueId === league.id && isPlayoffMatchGw(mt.gw)
  );
  const leagueFixtures = (fixtures || []).filter(
    (fx) => fx.leagueId === league.id && isPlayoffMatchGw(fx.gw)
  );

  const findMatchForLeg = (gw, pA, pB) => {
    const candidates = leagueMatches.filter(
      (mt) =>
        Number(mt.gw) === gw &&
        ((String(mt.homeId) === pA && String(mt.awayId) === pB) ||
          (String(mt.homeId) === pB && String(mt.awayId) === pA))
    );
    if (candidates.length === 0) return null;
    return candidates.find((mt) => mt.status === 'approved') || candidates[0];
  };

  const findFixtureForLeg = (gw, pA, pB) => {
    return (
      leagueFixtures.find(
        (fx) =>
          Number(fx.gw) === gw &&
          ((String(fx.homeId) === pA && String(fx.awayId) === pB) ||
            (String(fx.homeId) === pB && String(fx.awayId) === pA))
      ) || null
    );
  };

  const extractGoalsForPlayers = (match, pA, pB) => {
    if (!match) return { scoreA: null, scoreB: null };
    const hs = Number(match.homeScore) || 0;
    const as = Number(match.awayScore) || 0;
    if (String(match.homeId) === pA && String(match.awayId) === pB) {
      return { scoreA: hs, scoreB: as };
    }
    return { scoreA: as, scoreB: hs };
  };

  const missingFixtures = [];
  const roundByGw = {};

  const buildTie = ({
    id,
    roundIndex,
    tieIndex,
    isFinal = false,
    legsCount,
    leg1Gw,
    leg2Gw,
    seedA,
    seedB,
    playerAId,
    playerBId,
    isBye = false,
    tbdLabelA = null,
    tbdLabelB = null,
  }) => {
    const tie = {
      id,
      roundIndex,
      tieIndex,
      isFinal,
      legsCount,
      leg1Gw,
      leg2Gw,
      seedA,
      seedB,
      playerAId,
      playerBId,
      playerA: playerAId ? memberMap.get(playerAId) || null : null,
      playerB: playerBId ? memberMap.get(playerBId) || null : null,
      isBye,
      tbdLabelA,
      tbdLabelB,
      leg1Fixture: null,
      leg2Fixture: null,
      leg1Match: null,
      leg2Match: null,
      leg1ScoreA: null,
      leg1ScoreB: null,
      leg2ScoreA: null,
      leg2ScoreB: null,
      aggA: null,
      aggB: null,
      winnerId: null,
      winnerSeed: null,
      loserId: null,
      isTied: false,
      hasPending: false,
      status: 'tbd',
    };

    if (isBye) {
      tie.winnerId = playerAId || playerBId;
      tie.winnerSeed = playerAId ? seedA : seedB;
      tie.status = 'bye';
      return tie;
    }

    if (!isStarted || !playerAId || !playerBId) {
      return tie;
    }

    const leg1Fixture = findFixtureForLeg(leg1Gw, playerAId, playerBId);
    const leg1Match = findMatchForLeg(leg1Gw, playerAId, playerBId);
    const leg2Fixture =
      legsCount === 2 ? findFixtureForLeg(leg2Gw, playerAId, playerBId) : null;
    const leg2Match =
      legsCount === 2 ? findMatchForLeg(leg2Gw, playerAId, playerBId) : null;

    tie.leg1Fixture = leg1Fixture;
    tie.leg1Match = leg1Match;
    tie.leg2Fixture = leg2Fixture;
    tie.leg2Match = leg2Match;

    const leg1Approved = leg1Match?.status === 'approved';
    const leg2Approved = leg2Match?.status === 'approved';
    tie.hasPending =
      leg1Match?.status === 'pending' || leg2Match?.status === 'pending';

    if (leg1Match) {
      const g1 = extractGoalsForPlayers(leg1Match, playerAId, playerBId);
      tie.leg1ScoreA = g1.scoreA;
      tie.leg1ScoreB = g1.scoreB;
    }
    if (leg2Match) {
      const g2 = extractGoalsForPlayers(leg2Match, playerAId, playerBId);
      tie.leg2ScoreA = g2.scoreA;
      tie.leg2ScoreB = g2.scoreB;
    }

    // Per Official Rules Section 5: higher seed (playerA) hosts Leg 2 (return leg)
    // in a 2-leg tie, so lower seed (playerB) hosts Leg 1! In a 1-leg tie, higher seed hosts.
    const leg1Home = legsCount === 2 ? playerBId : playerAId;
    const leg1Away = legsCount === 2 ? playerAId : playerBId;
    const leg2Home = playerAId;
    const leg2Away = playerBId;

    if (!leg1Fixture && !leg1Match) {
      missingFixtures.push({
        roundIndex,
        tieIndex,
        leg: 1,
        gw: leg1Gw,
        homeId: leg1Home,
        awayId: leg1Away,
      });
    }
    if (legsCount === 2 && !leg2Fixture && !leg2Match) {
      missingFixtures.push({
        roundIndex,
        tieIndex,
        leg: 2,
        gw: leg2Gw,
        homeId: leg2Home,
        awayId: leg2Away,
      });
    }

    if (legsCount === 1) {
      if (leg1Approved) {
        tie.aggA = tie.leg1ScoreA;
        tie.aggB = tie.leg1ScoreB;
        if (tie.aggA > tie.aggB) {
          tie.winnerId = playerAId;
          tie.winnerSeed = seedA;
          tie.loserId = playerBId;
          tie.status = 'completed';
        } else if (tie.aggB > tie.aggA) {
          tie.winnerId = playerBId;
          tie.winnerSeed = seedB;
          tie.loserId = playerAId;
          tie.status = 'completed';
        } else {
          tie.isTied = true;
          tie.status = 'tied';
        }
      } else if (leg1Match?.status === 'pending') {
        tie.status = 'pending';
      } else if (leg1Fixture) {
        tie.status = 'scheduled';
      } else {
        tie.status = 'ready';
      }
    } else {
      if (leg1Approved || leg2Approved) {
        tie.aggA = (leg1Approved ? tie.leg1ScoreA : 0) + (leg2Approved ? tie.leg2ScoreA : 0);
        tie.aggB = (leg1Approved ? tie.leg1ScoreB : 0) + (leg2Approved ? tie.leg2ScoreB : 0);
      }

      if (leg1Approved && leg2Approved) {
        if (tie.aggA > tie.aggB) {
          tie.winnerId = playerAId;
          tie.winnerSeed = seedA;
          tie.loserId = playerBId;
          tie.status = 'completed';
        } else if (tie.aggB > tie.aggA) {
          tie.winnerId = playerBId;
          tie.winnerSeed = seedB;
          tie.loserId = playerAId;
          tie.status = 'completed';
        } else {
          tie.isTied = true;
          tie.status = 'tied';
        }
      } else if (leg1Approved || leg2Approved || tie.hasPending) {
        tie.status = 'in_progress';
      } else if (leg1Fixture || leg2Fixture) {
        tie.status = 'scheduled';
      } else {
        tie.status = 'ready';
      }
    }

    return tie;
  };

  const s1 = seedIds[0] || null;
  const s2 = seedIds[1] || null;
  const s3 = seedIds[2] || null;
  const s4 = seedIds[3] || null;
  const s5 = seedIds[4] || null;
  const s6 = seedIds[5] || null;

  const koLegsCount = playoffLegs === 'home_away' ? 2 : 1;
  const finalLegsCount = finalLegs === 'home_away' ? 2 : 1;

  // Round 1: Direct Playoff (Play-In) with Top-2 Bye
  const playInGw1 = PLAYOFF_GW_OFFSET + 1;
  const playInGw2 = koLegsCount === 2 ? PLAYOFF_GW_OFFSET + 2 : null;

  const playInBye1 = buildTie({
    id: 'po-r1-t1',
    roundIndex: 0,
    tieIndex: 0,
    legsCount: koLegsCount,
    leg1Gw: playInGw1,
    leg2Gw: playInGw2,
    seedA: s1 ? 1 : null,
    seedB: null,
    playerAId: s1,
    playerBId: null,
    isBye: Boolean(s1),
  });
  const playIn4v5 = buildTie({
    id: 'po-r1-t2',
    roundIndex: 0,
    tieIndex: 1,
    legsCount: koLegsCount,
    leg1Gw: playInGw1,
    leg2Gw: playInGw2,
    seedA: s4 ? 4 : null,
    seedB: s5 ? 5 : null,
    playerAId: s4,
    playerBId: s5,
    isBye: Boolean(s4 && !s5),
  });
  const playInBye2 = buildTie({
    id: 'po-r1-t3',
    roundIndex: 0,
    tieIndex: 2,
    legsCount: koLegsCount,
    leg1Gw: playInGw1,
    leg2Gw: playInGw2,
    seedA: s2 ? 2 : null,
    seedB: null,
    playerAId: s2,
    playerBId: null,
    isBye: Boolean(s2),
  });
  const playIn3v6 = buildTie({
    id: 'po-r1-t4',
    roundIndex: 0,
    tieIndex: 3,
    legsCount: koLegsCount,
    leg1Gw: playInGw1,
    leg2Gw: playInGw2,
    seedA: s3 ? 3 : null,
    seedB: s6 ? 6 : null,
    playerAId: s3,
    playerBId: s6,
    isBye: Boolean(s3 && !s6),
  });

  const round1 = {
    roundIndex: 0,
    isFinal: false,
    legsCount: koLegsCount,
    leg1Gw: playInGw1,
    leg2Gw: playInGw2,
    nameEn: 'Play-In (Direct Playoff)',
    nameEs: 'Play-In (Repechaje)',
    ties: [playInBye1, playIn4v5, playInBye2, playIn3v6],
  };

  // Round 2: Semifinals (Fixed vs Re-Seeded)
  const sfGw1 = PLAYOFF_GW_OFFSET + 3;
  const sfGw2 = koLegsCount === 2 ? PLAYOFF_GW_OFFSET + 4 : null;

  let sf1OppId = null;
  let sf1OppSeed = null;
  let sf2OppId = null;
  let sf2OppSeed = null;

  const w45Id = playIn4v5.winnerId;
  const w45Seed = playIn4v5.winnerSeed;
  const w36Id = playIn3v6.winnerId;
  const w36Seed = playIn3v6.winnerSeed;

  if (seedingMode === 'reseed') {
    if (w45Id && w36Id) {
      // Larger seed number = lower remaining seed -> faces #1
      // Smaller seed number = higher remaining seed -> faces #2
      if ((w36Seed || 99) >= (w45Seed || 0)) {
        sf1OppId = w36Id;
        sf1OppSeed = w36Seed;
        sf2OppId = w45Id;
        sf2OppSeed = w45Seed;
      } else {
        sf1OppId = w45Id;
        sf1OppSeed = w45Seed;
        sf2OppId = w36Id;
        sf2OppSeed = w36Seed;
      }
    }
  } else {
    // Default fixed bracket: #1 vs Winner(#4/#5), #2 vs Winner(#3/#6)
    sf1OppId = w45Id;
    sf1OppSeed = w45Seed;
    sf2OppId = w36Id;
    sf2OppSeed = w36Seed;
  }

  const sf1 = buildTie({
    id: 'po-r2-t1',
    roundIndex: 1,
    tieIndex: 0,
    legsCount: koLegsCount,
    leg1Gw: sfGw1,
    leg2Gw: sfGw2,
    seedA: s1 ? 1 : null,
    seedB: sf1OppSeed,
    playerAId: s1,
    playerBId: sf1OppId,
    tbdLabelB:
      seedingMode === 'reseed'
        ? { en: 'Lowest Remaining Seed', es: 'Peor Clasificado Restante' }
        : { en: 'Winner #4 vs #5', es: 'Ganador #4 vs #5' },
  });

  const sf2 = buildTie({
    id: 'po-r2-t2',
    roundIndex: 1,
    tieIndex: 1,
    legsCount: koLegsCount,
    leg1Gw: sfGw1,
    leg2Gw: sfGw2,
    seedA: s2 ? 2 : null,
    seedB: sf2OppSeed,
    playerAId: s2,
    playerBId: sf2OppId,
    tbdLabelB:
      seedingMode === 'reseed'
        ? { en: 'Highest Remaining Seed', es: 'Mejor Clasificado Restante' }
        : { en: 'Winner #3 vs #6', es: 'Ganador #3 vs #6' },
  });

  const round2 = {
    roundIndex: 1,
    isFinal: false,
    legsCount: koLegsCount,
    leg1Gw: sfGw1,
    leg2Gw: sfGw2,
    nameEn: seedingMode === 'reseed' ? 'Semifinals (Re-Seeded)' : 'Semifinals',
    nameEs: seedingMode === 'reseed' ? 'Semifinales (Re-Siembra)' : 'Semifinales',
    ties: [sf1, sf2],
  };

  // Round 3: Grand Final
  const finalGw1 = PLAYOFF_GW_OFFSET + 5;
  const finalGw2 = finalLegsCount === 2 ? PLAYOFF_GW_OFFSET + 6 : null;

  // Higher seed in the Final is playerA
  let finAId = sf1.winnerId;
  let finASeed = sf1.winnerSeed;
  let finBId = sf2.winnerId;
  let finBSeed = sf2.winnerSeed;
  if (finAId && finBId && (finBSeed || 99) < (finASeed || 99)) {
    [finAId, finBId] = [finBId, finAId];
    [finASeed, finBSeed] = [finBSeed, finASeed];
  }

  const finalTie = buildTie({
    id: 'po-r3-t1',
    roundIndex: 2,
    tieIndex: 0,
    isFinal: true,
    legsCount: finalLegsCount,
    leg1Gw: finalGw1,
    leg2Gw: finalGw2,
    seedA: finASeed,
    seedB: finBSeed,
    playerAId: finAId,
    playerBId: finBId,
    tbdLabelA: { en: 'Semifinal 1 Winner', es: 'Ganador Semifinal 1' },
    tbdLabelB: { en: 'Semifinal 2 Winner', es: 'Ganador Semifinal 2' },
  });

  const round3 = {
    roundIndex: 2,
    isFinal: true,
    legsCount: finalLegsCount,
    leg1Gw: finalGw1,
    leg2Gw: finalGw2,
    nameEn: 'Grand Final',
    nameEs: 'Gran Final',
    ties: [finalTie],
  };

  const rounds = [round1, round2, round3];
  rounds.forEach((rd) => {
    roundByGw[rd.leg1Gw] = {
      roundIndex: rd.roundIndex,
      leg: 1,
      legsCount: rd.legsCount,
      nameEn: rd.nameEn,
      nameEs: rd.nameEs,
    };
    if (rd.leg2Gw !== null) {
      roundByGw[rd.leg2Gw] = {
        roundIndex: rd.roundIndex,
        leg: 2,
        legsCount: rd.legsCount,
        nameEn: rd.nameEn,
        nameEs: rd.nameEs,
      };
    }
  });

  return {
    valid: true,
    isHybridPlayoffs: true,
    isProjected: !isStarted,
    seedingMode,
    playoffLegs,
    finalLegs,
    qualification,
    seedIds,
    bracketSize: 6,
    totalRounds: 3,
    totalGws: 6,
    rounds,
    roundByGw,
    missingFixtures: isStarted ? missingFixtures : [],
    readyFixturesToGenerate: isStarted ? missingFixtures.length : 0,
    championId: isStarted ? finalTie.winnerId || null : null,
    runnerUpId: isStarted ? finalTie.loserId || null : null,
    hasAnyPlayoffMatches: leagueMatches.length > 0,
  };
}

/**
 * Generates missing playoff fixtures for a locked `league_playoffs` tournament.
 */
export function generatePlayoffBracketFixtures(
  league,
  existingFixtures = [],
  existingMatches = [],
  members = []
) {
  const bracket = computeLeaguePlayoffBracket(league, existingMatches, existingFixtures, members);
  if (!bracket?.valid || bracket.isProjected || bracket.missingFixtures.length === 0) {
    return [];
  }

  const baseDate = league?.startDate
    ? new Date(`${league.startDate}T12:00:00Z`)
    : new Date();
  const validBase = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;

  const formatDate = (offsetDays) => {
    const d = new Date(validBase);
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };

  return bracket.missingFixtures.map((slot) => ({
    id: `fx-${league.id}-po-r${slot.roundIndex + 1}-t${slot.tieIndex + 1}-l${slot.leg}-${slot.homeId}-${slot.awayId}`,
    leagueId: league.id,
    gw: slot.gw,
    date: formatDate((slot.roundIndex + 1) * 7 + (slot.leg - 1) * 3),
    homeId: slot.homeId,
    awayId: slot.awayId,
  }));
}

/**
 * Unified fixture generator that dispatches based on league.format
 * ('bracket' vs 'league_playoffs' vs 'round_robin') and honors matchLegs / finalLegs.
 */
export function generateLeagueFixtures(
  league,
  existingFixtures = [],
  existingMatches = [],
  members = []
) {
  if (league?.format === 'bracket') {
    return generateBracketFixtures(league, existingFixtures, existingMatches, members);
  }
  if (league?.format === 'league_playoffs' && league?.playoffConfig?.started) {
    return generatePlayoffBracketFixtures(league, existingFixtures, existingMatches, members);
  }
  return generateRoundRobinFixtures(league, existingFixtures, existingMatches);
}

/**
 * Deduplicates and normalizes fixtures for a league according to its format
 * and matchLegs setting ('single' = max 1 game per pair, 'home_away' = max 2
 * games per pair, 1 Home & 1 Away), and computes the exact unplayed fixtures
 * after subtracting already-played/submitted matches.
 */
export function normalizeLeagueFixtures(
  league,
  allFixtures = [],
  allMatches = []
) {
  if (!league?.id) {
    return { validFixtures: [], unplayedFixtures: [], duplicateFixtureIds: [] };
  }

  const leagueFixtures = (allFixtures || []).filter((fx) => fx && fx.leagueId === league.id);
  const leagueMatches = (allMatches || []).filter((mt) => mt && mt.leagueId === league.id);

  const rosterIds = Array.isArray(league.memberIds)
    ? league.memberIds.map(String).filter(Boolean)
    : [];
  const rosterSet = rosterIds.length > 0 ? new Set(rosterIds) : null;

  const unorderedKey = (a, b) => {
    const sa = String(a || '');
    const sb = String(b || '');
    return sa < sb ? `${sa}::${sb}` : `${sb}::${sa}`;
  };

  const sortFixtureCandidates = (a, b, matchedGwSet) => {
    const aMatched = matchedGwSet?.has(Number(a.gw)) ? 1 : 0;
    const bMatched = matchedGwSet?.has(Number(b.gw)) ? 1 : 0;
    if (aMatched !== bMatched) return bMatched - aMatched;

    const aSchedRank =
      a.scheduleStatus === 'confirmed' ? 2 : a.scheduledAt ? 1 : 0;
    const bSchedRank =
      b.scheduleStatus === 'confirmed' ? 2 : b.scheduledAt ? 1 : 0;
    if (aSchedRank !== bSchedRank) return bSchedRank - aSchedRank;

    const gwDiff = (Number(a.gw) || 0) - (Number(b.gw) || 0);
    if (gwDiff !== 0) return gwDiff;

    const dateDiff = String(a.date || '').localeCompare(String(b.date || ''));
    if (dateDiff !== 0) return dateDiff;

    return String(a.id || '').localeCompare(String(b.id || ''));
  };

  const duplicateFixtureIds = [];
  const validFixtures = [];
  const unplayedFixtures = [];

  if (league.format === 'bracket') {
    const seenKeys = new Set();
    const sorted = [...leagueFixtures].sort((a, b) => sortFixtureCandidates(a, b, null));
    for (const fx of sorted) {
      if (!fx.homeId || !fx.awayId || fx.homeId === fx.awayId) {
        duplicateFixtureIds.push(fx.id);
        continue;
      }
      if (rosterSet && (!rosterSet.has(String(fx.homeId)) || !rosterSet.has(String(fx.awayId)))) {
        duplicateFixtureIds.push(fx.id);
        continue;
      }
      const key = `${Number(fx.gw) || 1}::${unorderedKey(fx.homeId, fx.awayId)}`;
      if (seenKeys.has(key)) {
        duplicateFixtureIds.push(fx.id);
        continue;
      }
      seenKeys.add(key);
      validFixtures.push(fx);
      const played = leagueMatches.some(
        (mt) =>
          Number(mt.gw) === Number(fx.gw) &&
          unorderedKey(mt.homeId, mt.awayId) === unorderedKey(fx.homeId, fx.awayId)
      );
      if (!played) {
        unplayedFixtures.push(fx);
      }
    }
    return { validFixtures, unplayedFixtures, duplicateFixtureIds };
  }

  // Separate playoff fixtures (gw >= 1000) cleanly for league_playoffs so they never
  // collide with regular-season round-robin pair limits!
  const isHybrid = league.format === 'league_playoffs';
  const regularSeasonFixtures = isHybrid
    ? leagueFixtures.filter((fx) => !isPlayoffMatchGw(fx.gw))
    : leagueFixtures;
  const playoffStageFixtures = isHybrid
    ? leagueFixtures.filter((fx) => isPlayoffMatchGw(fx.gw))
    : [];
  const regularSeasonMatches = isHybrid
    ? leagueMatches.filter((mt) => !isPlayoffMatchGw(mt.gw))
    : leagueMatches;
  const playoffStageMatches = isHybrid
    ? leagueMatches.filter((mt) => isPlayoffMatchGw(mt.gw))
    : [];

  if (playoffStageFixtures.length > 0) {
    const seenPlayoffKeys = new Set();
    const sortedPlayoff = [...playoffStageFixtures].sort((a, b) =>
      sortFixtureCandidates(a, b, null)
    );
    for (const fx of sortedPlayoff) {
      if (!fx.homeId || !fx.awayId || fx.homeId === fx.awayId) {
        duplicateFixtureIds.push(fx.id);
        continue;
      }
      if (rosterSet && (!rosterSet.has(String(fx.homeId)) || !rosterSet.has(String(fx.awayId)))) {
        duplicateFixtureIds.push(fx.id);
        continue;
      }
      const key = `${Number(fx.gw)}::${unorderedKey(fx.homeId, fx.awayId)}`;
      if (seenPlayoffKeys.has(key)) {
        duplicateFixtureIds.push(fx.id);
        continue;
      }
      seenPlayoffKeys.add(key);
      validFixtures.push(fx);
      const played = playoffStageMatches.some(
        (mt) =>
          Number(mt.gw) === Number(fx.gw) &&
          unorderedKey(mt.homeId, mt.awayId) === unorderedKey(fx.homeId, fx.awayId)
      );
      if (!played) {
        unplayedFixtures.push(fx);
      }
    }
  }

  // Round Robin: strictly enforce max 1 fixture per pair (single) or max 2 (home_away: 1 per direction)
  const isHomeAway = league.matchLegs === 'home_away';
  const maxPerPair = isHomeAway ? 2 : 1;

  const matchesByPair = new Map();
  for (const mt of regularSeasonMatches) {
    if (!mt.homeId || !mt.awayId || mt.homeId === mt.awayId) continue;
    const uKey = unorderedKey(mt.homeId, mt.awayId);
    if (!matchesByPair.has(uKey)) matchesByPair.set(uKey, []);
    matchesByPair.get(uKey).push(mt);
  }

  const fixturesByPair = new Map();
  for (const fx of regularSeasonFixtures) {
    if (!fx.homeId || !fx.awayId || fx.homeId === fx.awayId) {
      duplicateFixtureIds.push(fx.id);
      continue;
    }
    if (rosterSet && (!rosterSet.has(String(fx.homeId)) || !rosterSet.has(String(fx.awayId)))) {
      duplicateFixtureIds.push(fx.id);
      continue;
    }
    const uKey = unorderedKey(fx.homeId, fx.awayId);
    if (!fixturesByPair.has(uKey)) fixturesByPair.set(uKey, []);
    fixturesByPair.get(uKey).push(fx);
  }

  for (const [uKey, pairFixtures] of fixturesByPair.entries()) {
    const pairMatches = matchesByPair.get(uKey) || [];
    const matchedGwSet = new Set(pairMatches.map((mt) => Number(mt.gw)));
    const sorted = [...pairFixtures].sort((a, b) => sortFixtureCandidates(a, b, matchedGwSet));

    const kept = [];
    const seenDirections = new Set();

    for (const fx of sorted) {
      if (kept.length >= maxPerPair) {
        duplicateFixtureIds.push(fx.id);
        continue;
      }
      if (isHomeAway) {
        const dirKey = `${fx.homeId}::${fx.awayId}`;
        if (seenDirections.has(dirKey)) {
          duplicateFixtureIds.push(fx.id);
          continue;
        }
        seenDirections.add(dirKey);
      }
      kept.push(fx);
    }

    validFixtures.push(...kept);

    // Subtract already-played/submitted matches for this pair (exact GW first, then remaining played games)
    const remainingKept = [...kept];
    const unmatchedPlayed = [];

    for (const mt of pairMatches) {
      const exactIdx = remainingKept.findIndex((fx) => Number(fx.gw) === Number(mt.gw));
      if (exactIdx !== -1) {
        remainingKept.splice(exactIdx, 1);
      } else {
        unmatchedPlayed.push(mt);
      }
    }

    for (const mt of unmatchedPlayed) {
      if (remainingKept.length === 0) break;
      const sameDirIdx = remainingKept.findIndex(
        (fx) => fx.homeId === mt.homeId && fx.awayId === mt.awayId
      );
      if (sameDirIdx !== -1) {
        remainingKept.splice(sameDirIdx, 1);
      } else {
        remainingKept.shift();
      }
    }

    unplayedFixtures.push(...remainingKept);
  }

  const byScheduleOrder = (a, b) =>
    (Number(a.gw) || 0) - (Number(b.gw) || 0) ||
    String(a.date || '').localeCompare(String(b.date || '')) ||
    String(a.id || '').localeCompare(String(b.id || ''));

  validFixtures.sort(byScheduleOrder);
  unplayedFixtures.sort(byScheduleOrder);

  return { validFixtures, unplayedFixtures, duplicateFixtureIds };
}

export const CAREER_MILESTONES = [
  {
    id: 'first_victory',
    en: 'First Victory',
    es: 'Primera Victoria',
    descEn: 'Win at least 1 approved tournament match.',
    descEs: 'Ganar al menos 1 partido aprobado en torneos.',
    target: 1,
    metric: 'w',
    unitEn: 'win',
    unitEs: 'victoria',
  },
  {
    id: 'ten_win_club',
    en: '10-Win Club',
    es: 'Club de 10 Victorias',
    descEn: 'Reach 10 career approved wins across all leagues.',
    descEs: 'Alcanzar 10 victorias aprobadas en tu carrera.',
    target: 10,
    metric: 'w',
    unitEn: 'wins',
    unitEs: 'victorias',
  },
  {
    id: 'goal_25',
    en: '25-Goal Scorer',
    es: 'Goleador de 25',
    descEn: 'Score 25 career goals in official matches.',
    descEs: 'Anotar 25 goles en partidos oficiales.',
    target: 25,
    metric: 'gf',
    unitEn: 'goals',
    unitEs: 'goles',
  },
  {
    id: 'goal_50',
    en: '50-Goal Centurion',
    es: 'Artillero de 50',
    descEn: 'Score 50 career goals across all tournaments.',
    descEs: 'Anotar 50 goles en todos los torneos.',
    target: 50,
    metric: 'gf',
    unitEn: 'goals',
    unitEs: 'goles',
  },
  {
    id: 'clean_sheets_5',
    en: 'Iron Defense (5 CS)',
    es: 'Defensa de Hierro (5 CS)',
    descEn: 'Keep 5 career clean sheets.',
    descEs: 'Lograr 5 arcos en cero en tu carrera.',
    target: 5,
    metric: 'cleanSheets',
    unitEn: 'CS',
    unitEs: 'CS',
  },
  {
    id: 'clean_sheets_10',
    en: 'Golden Gloves (10 CS)',
    es: 'Guante de Oro (10 CS)',
    descEn: 'Keep 10 career clean sheets.',
    descEs: 'Lograr 10 arcos en cero en tu carrera.',
    target: 10,
    metric: 'cleanSheets',
    unitEn: 'CS',
    unitEs: 'CS',
  },
  {
    id: 'hot_streak_3',
    en: 'Hat-Trick Streak',
    es: 'Racha de 3 Victorias',
    descEn: 'Win 3 or more consecutive matches.',
    descEs: 'Ganar 3 o más partidos consecutivos.',
    target: 3,
    metric: 'bestWinStreak',
    unitEn: 'W streak',
    unitEs: 'victorias seguidas',
  },
  {
    id: 'big_win_4',
    en: 'Statement Win (+4 GD)',
    es: 'Goleada Histórica (+4 DG)',
    descEn: 'Win a single match by 4 or more goals.',
    descEs: 'Ganar un partido por 4 o más goles de diferencia.',
    target: 4,
    metric: 'biggestWin',
    unitEn: 'GD',
    unitEs: 'DG',
  },
];

function computeBestWinStreakForMember(memberId, approvedMatches) {
  let current = 0;
  let best = 0;
  for (const mt of approvedMatches) {
    if (mt.homeId !== memberId && mt.awayId !== memberId) continue;
    const isHome = mt.homeId === memberId;
    const scored = Number(isHome ? mt.homeScore : mt.awayScore) || 0;
    const conceded = Number(isHome ? mt.awayScore : mt.homeScore) || 0;
    if (scored > conceded) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }
  return best;
}

export function formatRecord(w = 0, d = 0, l = 0, lang = 'en') {
  return lang === 'es' ? `${w}G-${d}E-${l}P` : `${w}W-${d}D-${l}L`;
}

export function formatFormLetter(res, lang = 'en') {
  if (lang === 'es') {
    if (res === 'W') return 'G';
    if (res === 'D') return 'E';
    return 'P';
  }
  return res;
}

export function formatFormLabel(res, lang = 'en') {
  if (lang === 'es') {
    if (res === 'W') return 'Gane';
    if (res === 'D') return 'Empate';
    return 'Perdido';
  }
  if (res === 'W') return 'Win';
  if (res === 'D') return 'Draw';
  return 'Loss';
}

/**
 * Computes live or final winners for all 8 standard awards in a given league
 * (or across all leagues when `targetLeague` is null / 'all').
 */
export function computeLeagueAwards(
  targetLeague,
  allMatches,
  members,
  allLeagues = [],
  lang = 'en'
) {
  const isAllTime = !targetLeague || targetLeague === 'all';
  const rosterByLeagueId = new Map(
    (allLeagues || []).map((lg) => [
      lg.id,
      new Set((lg.memberIds || []).map(String).filter(Boolean)),
    ])
  );
  const targetRosterSet =
    !isAllTime && Array.isArray(targetLeague?.memberIds) && targetLeague.memberIds.length > 0
      ? new Set(targetLeague.memberIds.map(String).filter(Boolean))
      : null;

  const isMatchActiveInRoster = (mt) => {
    const rosterSet = isAllTime ? rosterByLeagueId.get(mt.leagueId) : targetRosterSet;
    if (!rosterSet || rosterSet.size === 0) return true;
    return rosterSet.has(String(mt.homeId)) && rosterSet.has(String(mt.awayId));
  };

  const scopedMatches = (allMatches || [])
    .filter((mt) => (isAllTime ? true : mt.leagueId === targetLeague.id))
    .filter(isMatchActiveInRoster)
    .sort((a, b) => Number(a.gw) - Number(b.gw) || String(a.date).localeCompare(String(b.date)));

  const approved = scopedMatches.filter((mt) => mt.status === 'approved');
  const pending = scopedMatches.filter((mt) => mt.status === 'pending');

  const memberMap = new Map((members || []).map((m) => [m.id, m]));
  const rowsMap = new Map();

  const ensureRow = (id) => {
    if (!rowsMap.has(id)) {
      const m = memberMap.get(id);
      if (!m || m.id === 'm0') return null;
      rowsMap.set(id, {
        id,
        member: m,
        p: 0,
        w: 0,
        d: 0,
        l: 0,
        gf: 0,
        ga: 0,
        pts: 0,
        cleanSheets: 0,
        biggestWin: 0,
        biggestLoss: 0,
        biggestLossMatch: null,
        bestWinStreak: 0,
        pendingCount: 0,
      });
    }
    return rowsMap.get(id);
  };

  if (!isAllTime && Array.isArray(targetLeague.memberIds)) {
    targetLeague.memberIds.forEach((id) => ensureRow(id));
  } else {
    (allLeagues || []).forEach((lg) => {
      (lg.memberIds || []).forEach((id) => ensureRow(id));
    });
  }

  approved.forEach((mt) => {
    const h = ensureRow(mt.homeId);
    const a = ensureRow(mt.awayId);
    if (!h || !a) return;
    const hs = Number(mt.homeScore) || 0;
    const as = Number(mt.awayScore) || 0;
    h.p += 1;
    a.p += 1;
    h.gf += hs;
    h.ga += as;
    a.gf += as;
    a.ga += hs;
    if (as === 0) h.cleanSheets += 1;
    if (hs === 0) a.cleanSheets += 1;
    if (hs > as) {
      const margin = hs - as;
      h.w += 1;
      h.pts += 3;
      a.l += 1;
      h.biggestWin = Math.max(h.biggestWin, margin);
      if (
        margin > a.biggestLoss ||
        (margin === a.biggestLoss && !a.biggestLossMatch?.proofUrl && mt.proofUrl)
      ) {
        a.biggestLoss = margin;
        a.biggestLossMatch = mt;
      }
    } else if (hs < as) {
      const margin = as - hs;
      a.w += 1;
      a.pts += 3;
      h.l += 1;
      a.biggestWin = Math.max(a.biggestWin, margin);
      if (
        margin > h.biggestLoss ||
        (margin === h.biggestLoss && !h.biggestLossMatch?.proofUrl && mt.proofUrl)
      ) {
        h.biggestLoss = margin;
        h.biggestLossMatch = mt;
      }
    } else {
      h.d += 1;
      a.d += 1;
      h.pts += 1;
      a.pts += 1;
    }
  });

  pending.forEach((mt) => {
    const h = rowsMap.get(mt.homeId);
    const a = rowsMap.get(mt.awayId);
    if (h) h.pendingCount += 1;
    if (a) a.pendingCount += 1;
  });

  const rows = [...rowsMap.values()].map((r) => ({
    ...r,
    gd: r.gf - r.ga,
    gapg: r.p > 0 ? Number((r.ga / r.p).toFixed(2)) : 99,
    bestWinStreak: computeBestWinStreakForMember(r.id, approved),
  }));

  const playedRows = rows.filter((r) => r.p > 0);
  const isFinal = Boolean(!isAllTime && targetLeague?.status === 'completed');

  const pickFirst = (list, cmp) => {
    if (!list.length) return null;
    return [...list].sort(cmp)[0];
  };

  // 1. League Champion (respects explicit championId if set on completed league)
  let champRow = null;
  if (!isAllTime && targetLeague?.championId && rowsMap.has(targetLeague.championId)) {
    champRow = rows.find((r) => r.id === targetLeague.championId) || null;
  }
  if (!champRow) {
    champRow = pickFirst(
      playedRows,
      (a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || b.w - a.w
    );
  }

  // 2. Unbeaten Hero (0 losses, most played & points)
  const unbeatenRow = pickFirst(
    playedRows.filter((r) => r.l === 0),
    (a, b) => b.p - a.p || b.pts - a.pts || b.gd - a.gd
  );

  // 3. Goal Machine (most GF)
  const goalRow = pickFirst(
    playedRows.filter((r) => r.gf > 0),
    (a, b) => b.gf - a.gf || b.gd - a.gd || a.p - b.p
  );

  // 4. The Wall (fewest GA per game, then fewest GA, most played)
  const wallRow = pickFirst(
    playedRows,
    (a, b) => a.gapg - b.gapg || a.ga - b.ga || b.cleanSheets - a.cleanSheets || b.p - a.p
  );

  // 5. Demolition Man (biggest single-match win margin)
  const demoRow = pickFirst(
    playedRows.filter((r) => r.biggestWin > 0),
    (a, b) => b.biggestWin - a.biggestWin || b.gd - a.gd || b.gf - a.gf
  );

  // 6. Clean Sheet King
  const csRow = pickFirst(
    playedRows.filter((r) => r.cleanSheets > 0),
    (a, b) => b.cleanSheets - a.cleanSheets || a.ga - b.ga || b.p - a.p
  );

  // 7. Hot Streak
  const streakRow = pickFirst(
    playedRows.filter((r) => r.bestWinStreak >= 2),
    (a, b) => b.bestWinStreak - a.bestWinStreak || b.w - a.w || b.pts - a.pts
  );

  // 8. Fair Play Award (most approved games with 0 pending/disputed)
  const fairRow = pickFirst(
    playedRows.filter((r) => r.pendingCount === 0),
    (a, b) => b.p - a.p || b.pts - a.pts
  );

  // 9. Promiscuous (biggest single-match loss margin)
  const promiscuousRow = pickFirst(
    playedRows.filter((r) => r.biggestLoss > 0),
    (a, b) => b.biggestLoss - a.biggestLoss || a.gd - b.gd || b.ga - a.ga || b.l - a.l
  );

  const isEs = lang === 'es';

  return {
    isFinal,
    approvedCount: approved.length,
    awardsByKey: {
      'League Champion': champRow
        ? {
            winner: champRow.member,
            stat: `${champRow.pts} pts · ${formatRecord(champRow.w, champRow.d, champRow.l, lang)}`,
          }
        : null,
      'Unbeaten Hero': unbeatenRow
        ? {
            winner: unbeatenRow.member,
            stat: `${formatRecord(unbeatenRow.w, unbeatenRow.d, 0, lang)} (${unbeatenRow.p} ${isEs ? 'PJ' : 'GP'})`,
          }
        : null,
      'Goal Machine': goalRow
        ? {
            winner: goalRow.member,
            stat: `${goalRow.gf} GF (${goalRow.p > 0 ? (goalRow.gf / goalRow.p).toFixed(1) : '0.0'}/${isEs ? 'partido' : 'game'})`,
          }
        : null,
      'The Wall': wallRow
        ? {
            winner: wallRow.member,
            stat: `${wallRow.ga} ${isEs ? 'GC' : 'GA'} (${wallRow.gapg.toFixed(2)}/${isEs ? 'partido' : 'game'})`,
          }
        : null,
      'Demolition Man': demoRow
        ? {
            winner: demoRow.member,
            stat: isEs
              ? `+${demoRow.biggestWin} DG en un partido`
              : `+${demoRow.biggestWin} GD single-match margin`,
          }
        : null,
      'Clean Sheet King': csRow
        ? {
            winner: csRow.member,
            stat: isEs
              ? `${csRow.cleanSheets} arco${csRow.cleanSheets === 1 ? '' : 's'} en cero`
              : `${csRow.cleanSheets} clean sheet${csRow.cleanSheets === 1 ? '' : 's'}`,
          }
        : null,
      'Hot Streak': streakRow
        ? {
            winner: streakRow.member,
            stat: isEs
              ? `${streakRow.bestWinStreak} ganes consecutivos`
              : `${streakRow.bestWinStreak} consecutive wins`,
          }
        : null,
      'Fair Play Award': fairRow
        ? {
            winner: fairRow.member,
            stat: isEs
              ? `${fairRow.p} partidos verificados · 0 pendientes`
              : `${fairRow.p} verified games · 0 pending`,
          }
        : null,
      Promiscuous: promiscuousRow
        ? {
            winner: promiscuousRow.member,
            stat: isEs
              ? `-${promiscuousRow.biggestLoss} DG en un partido perdido`
              : `-${promiscuousRow.biggestLoss} GD single-match loss`,
            match: promiscuousRow.biggestLossMatch || null,
          }
        : null,
    },
  };
}

/**
 * Aggregates completed-season championships, podiums (1st/2nd/3rd),
 * admin custom plaques, and milestones.
 * When `options.scopeLeagueId` is provided, every calculation is strictly
 * isolated to that single tournament and its enrolled members (no mixing across
 * parallel tournaments).
 */
export function computeTrophyCaseData(
  leagues,
  matches,
  members,
  customAwards = [],
  options = {}
) {
  const scopeLeagueId = String(options?.scopeLeagueId || '').trim();
  const scopedLeagues = scopeLeagueId
    ? (leagues || []).filter((lg) => String(lg.id) === scopeLeagueId)
    : leagues || [];

  const scopedCustomAwards = scopeLeagueId
    ? (customAwards || []).filter((aw) => String(aw.leagueId || '') === scopeLeagueId)
    : customAwards || [];

  const scopedAllowedMemberIds = scopeLeagueId
    ? new Set([
        ...scopedLeagues.flatMap((lg) => (lg.memberIds || []).map(String)),
        ...scopedLeagues.map((lg) => String(lg.championId || '')).filter(Boolean),
        ...scopedCustomAwards.map((aw) => String(aw.memberId || '')).filter(Boolean),
      ])
    : null;

  const memberList = (members || []).filter((m) => {
    if (m.id === 'm0') return false;
    if (scopedAllowedMemberIds) {
      return scopedAllowedMemberIds.has(String(m.id));
    }
    return true;
  });
  const memberMap = new Map(memberList.map((m) => [m.id, m]));
  const rosterByLeagueId = new Map(
    scopedLeagues.map((lg) => [
      lg.id,
      new Set((lg.memberIds || []).map(String).filter(Boolean)),
    ])
  );
  const approvedAll = (matches || [])
    .filter((mt) => {
      if (mt.status !== 'approved') return false;
      if (scopeLeagueId && String(mt.leagueId) !== scopeLeagueId) return false;
      const rosterSet = rosterByLeagueId.get(mt.leagueId);
      if (rosterSet && rosterSet.size > 0) {
        return rosterSet.has(String(mt.homeId)) && rosterSet.has(String(mt.awayId));
      }
      return !scopeLeagueId;
    })
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || Number(a.gw) - Number(b.gw));

  const honorsByMemberId = {};
  memberList.forEach((m) => {
    honorsByMemberId[m.id] = {
      member: m,
      titles: [],
      goldCount: 0,
      silverCount: 0,
      bronzeCount: 0,
      podiums: [],
      customAwards: [],
      careerStats: {
        p: 0,
        w: 0,
        d: 0,
        l: 0,
        pts: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        cleanSheets: 0,
        biggestWin: 0,
        bestWinStreak: 0,
      },
      milestones: [],
    };
  });

  // 1. Stats across approved matches in scope
  approvedAll.forEach((mt) => {
    const h = honorsByMemberId[mt.homeId]?.careerStats;
    const a = honorsByMemberId[mt.awayId]?.careerStats;
    if (!h || !a) return;
    const hs = Number(mt.homeScore) || 0;
    const as = Number(mt.awayScore) || 0;
    h.p += 1;
    a.p += 1;
    h.gf += hs;
    h.ga += as;
    a.gf += as;
    a.ga += hs;
    if (as === 0) h.cleanSheets += 1;
    if (hs === 0) a.cleanSheets += 1;
    if (hs > as) {
      h.w += 1;
      h.pts += 3;
      a.l += 1;
      h.biggestWin = Math.max(h.biggestWin, hs - as);
    } else if (hs < as) {
      a.w += 1;
      a.pts += 3;
      h.l += 1;
      a.biggestWin = Math.max(a.biggestWin, as - hs);
    } else {
      h.d += 1;
      a.d += 1;
      h.pts += 1;
      a.pts += 1;
    }
  });

  Object.values(honorsByMemberId).forEach((entry) => {
    entry.careerStats.gd = entry.careerStats.gf - entry.careerStats.ga;
    entry.careerStats.bestWinStreak = computeBestWinStreakForMember(
      entry.member.id,
      approvedAll
    );
    entry.milestones = CAREER_MILESTONES.filter(
      (ms) => (entry.careerStats[ms.metric] || 0) >= ms.target
    );
  });

  // 2. Completed seasons podiums & championships
  const completedSeasons = [];
  scopedLeagues
    .filter((lg) => lg.status === 'completed')
    .forEach((lg) => {
      const leagueStandings = computeLeagueStandings(lg, matches, members);
      const leagueApprovedCount = approvedAll.filter((mt) => mt.leagueId === lg.id).length;

      // Build ordered podium; honor explicit championId first, then bracket/playoff Final result
      const bracketResult =
        lg.format === 'bracket'
          ? computeTournamentBracket(lg, matches, [], members)
          : lg.format === 'league_playoffs' && lg.playoffConfig?.started
            ? computeLeaguePlayoffBracket(lg, matches, [], members)
            : null;
      const resolvedChampionId = lg.championId || bracketResult?.championId || '';
      const resolvedRunnerUpId = bracketResult?.runnerUpId || '';

      let ordered = [...leagueStandings];
      const promoteMemberToIndex = (targetId, targetIndex) => {
        if (!targetId) return;
        const idx = ordered.findIndex((r) => r.id === targetId);
        if (idx >= 0) {
          const [row] = ordered.splice(idx, 1);
          ordered.splice(Math.min(targetIndex, ordered.length), 0, row);
        } else if (memberMap.has(targetId)) {
          const m = memberMap.get(targetId);
          ordered.splice(Math.min(targetIndex, ordered.length), 0, {
            id: m.id,
            gamertag: m.gamertag,
            country: m.country,
            p: 0,
            w: 0,
            d: 0,
            l: 0,
            gf: 0,
            ga: 0,
            gd: 0,
            pts: 0,
          });
        }
      };

      if (resolvedRunnerUpId && resolvedRunnerUpId !== resolvedChampionId) {
        promoteMemberToIndex(resolvedRunnerUpId, 0);
      }
      if (resolvedChampionId) {
        promoteMemberToIndex(resolvedChampionId, 0);
      }

      // Only crown podiums if matches were played OR an explicit champion was engraved
      const canCrown = leagueApprovedCount > 0 || Boolean(resolvedChampionId);
      const podiumRows = canCrown ? ordered.slice(0, 3) : [];

      podiumRows.forEach((row, index) => {
        const rank = index + 1;
        const honor = honorsByMemberId[row.id];
        if (!honor) return;

        const recordStr = `${row.w}W-${row.d}D-${row.l}L`;
        honor.podiums.push({
          rank,
          leagueId: lg.id,
          leagueName: lg.name,
          season: lg.season,
          pts: row.pts,
          w: row.w,
          d: row.d,
          l: row.l,
          record: recordStr,
        });

        if (rank === 1) {
          honor.goldCount += 1;
          honor.titles.push({
            leagueId: lg.id,
            leagueName: lg.name,
            season: lg.season,
            game: lg.game,
            endDate: lg.endDate || lg.startDate || '',
            pts: row.pts,
            gd: row.gd,
            w: row.w,
            d: row.d,
            l: row.l,
            record: recordStr,
          });
        } else if (rank === 2) {
          honor.silverCount += 1;
        } else if (rank === 3) {
          honor.bronzeCount += 1;
        }
      });

      completedSeasons.push({
        league: lg,
        approvedMatchCount: leagueApprovedCount,
        champion: podiumRows[0] ? { ...podiumRows[0], member: memberMap.get(podiumRows[0].id) } : null,
        runnerUp: podiumRows[1] ? { ...podiumRows[1], member: memberMap.get(podiumRows[1].id) } : null,
        thirdPlace: podiumRows[2] ? { ...podiumRows[2], member: memberMap.get(podiumRows[2].id) } : null,
      });
    });

  // 3. Attach admin-granted custom plaques for this scope
  scopedCustomAwards.forEach((aw) => {
    if (honorsByMemberId[aw.memberId]) {
      honorsByMemberId[aw.memberId].customAwards.push(aw);
    }
  });

  // 4. Ranked Hall of Fame Champions Plaque
  const championsPlaque = Object.values(honorsByMemberId)
    .filter((h) => h.goldCount > 0 || h.silverCount > 0 || h.bronzeCount > 0)
    .sort(
      (a, b) =>
        b.goldCount - a.goldCount ||
        b.silverCount - a.silverCount ||
        b.bronzeCount - a.bronzeCount ||
        b.careerStats.pts - a.careerStats.pts ||
        a.member.gamertag.localeCompare(b.member.gamertag)
    );

  // 5. Milestone ledger across scoped players
  const milestoneSummary = CAREER_MILESTONES.map((ms) => {
    const entries = Object.values(honorsByMemberId).map((h) => ({
      member: h.member,
      value: h.careerStats[ms.metric] || 0,
      unlocked: (h.careerStats[ms.metric] || 0) >= ms.target,
    }));
    const unlockedMembers = entries
      .filter((e) => e.unlocked)
      .sort((a, b) => b.value - a.value);
    const topProgress = [...entries]
      .filter((e) => e.value > 0)
      .sort((a, b) => b.value - a.value)[0] || null;
    return {
      ...ms,
      unlockedMembers,
      topProgress,
    };
  });

  return {
    scopeLeagueId,
    completedSeasons,
    honorsByMemberId,
    championsPlaque,
    milestoneSummary,
    customAwards: scopedCustomAwards,
    totalTitlesAwarded: completedSeasons.filter((s) => s.champion).length,
  };
}


