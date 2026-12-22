import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  Film,
  Globe,
  Image as ImageIcon,
  Lock,
  LogIn,
  Pencil,
  Search,
  Trash2,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import Flag from './Flag';
import {
  compareMatchesBySubmittedAsc,
  compareMatchesBySubmittedDesc,
  formatPlayoffRoundBadge,
  isPlayoffMatchGw,
} from '../lib/stats';
import { detectLocalTimezone, formatDateTimeInTimezone } from '../lib/timezones';

export function getProofMediaKind(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return 'none';
  if (
    /^data:image\//i.test(url) ||
    /\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(url) ||
    url.includes('placehold.co')
  ) {
    return 'image';
  }
  if (
    /^data:video\//i.test(url) ||
    /\.(mp4|webm|mov)(\?.*)?$/i.test(url)
  ) {
    return 'video';
  }
  return 'link';
}

export function SubmittedMatchesReview({
  leagues = [],
  activeLeague,
  matches = [],
  currentUser,
  viewerTimezone,
  isAdmin = false,
  isRegisteredUser = false,
  getMember,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onInspectProof,
  onConfirmMatch,
  onEditMatch,
  onDeleteMatch,
  onOpenAuthModal,
  focusedMatchId = '',
  focusNonce = 0,
  mode = 'dashboard',
}) {
  const [selectedLeagueFilter, setSelectedLeagueFilter] = useState(
    activeLeague?.id || 'all_my_leagues'
  );
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlyMyGames, setOnlyMyGames] = useState(false);
  const [playerOneFilter, setPlayerOneFilter] = useState('');
  const [playerTwoFilter, setPlayerTwoFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest'
  const [highlightedMatchId, setHighlightedMatchId] = useState('');

  // Keep match feed aligned with active tournament whenever user switches tournaments
  useEffect(() => {
    if (activeLeague?.id) {
      setSelectedLeagueFilter(activeLeague.id);
    }
  }, [activeLeague?.id]);

  useEffect(() => {
    if (!focusedMatchId) return;
    const target = (matches || []).find((mt) => String(mt.id) === String(focusedMatchId));
    if (!target) return;

    setCollapsed(false);
    setStatusFilter('all');
    setOnlyMyGames(false);
    setPlayerOneFilter('');
    setPlayerTwoFilter('');
    setSearchQuery('');
    if (target.leagueId) {
      setSelectedLeagueFilter(target.leagueId);
    }
    setHighlightedMatchId(String(target.id));

    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`match-card-${target.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 90);

    const clearTimer = window.setTimeout(() => {
      setHighlightedMatchId((prev) => (prev === String(target.id) ? '' : prev));
    }, 6500);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusedMatchId, focusNonce, matches]);

  const leagueById = useMemo(() => {
    const map = new Map();
    (leagues || []).forEach((lg) => {
      if (lg?.id) map.set(lg.id, lg);
    });
    return map;
  }, [leagues]);

  const accessibleLeagues = useMemo(() => {
    if (isAdmin) return leagues || [];
    if (!currentUser) return [];
    return (leagues || []).filter(
      (lg) => Array.isArray(lg.memberIds) && lg.memberIds.includes(currentUser.id)
    );
  }, [leagues, currentUser, isAdmin]);

  const accessibleLeagueIds = useMemo(
    () => new Set(accessibleLeagues.map((lg) => lg.id)),
    [accessibleLeagues]
  );

  // Determine effective league filter cleanly
  const effectiveLeagueFilter = useMemo(() => {
    if (mode === 'dashboard') {
      if (
        selectedLeagueFilter === 'all_my_leagues' &&
        accessibleLeagues.length > 1
      ) {
        return 'all_my_leagues';
      }
      if (
        selectedLeagueFilter !== 'all_my_leagues' &&
        leagueById.has(selectedLeagueFilter)
      ) {
        return selectedLeagueFilter;
      }
      return activeLeague?.id || 'all_my_leagues';
    }
    if (
      selectedLeagueFilter !== 'all_my_leagues' &&
      accessibleLeagueIds.has(selectedLeagueFilter)
    ) {
      return selectedLeagueFilter;
    }
    if (activeLeague?.id && accessibleLeagueIds.has(activeLeague.id)) {
      return activeLeague.id;
    }
    return accessibleLeagues.length === 1
      ? accessibleLeagues[0].id
      : 'all_my_leagues';
  }, [
    mode,
    selectedLeagueFilter,
    accessibleLeagues,
    accessibleLeagueIds,
    leagueById,
    activeLeague?.id,
  ]);

  // Base set of matches scoped to the selected league(s)
  const scopedMatches = useMemo(() => {
    const list = (matches || []).filter((mt) => {
      if (!isRegisteredUser && mt.status !== 'approved') return false;
      if (mode === 'tab') {
        if (!accessibleLeagueIds.has(mt.leagueId)) return false;
        if (effectiveLeagueFilter === 'all_my_leagues') return true;
        return mt.leagueId === effectiveLeagueFilter;
      }
      if (effectiveLeagueFilter === 'all_my_leagues') {
        return accessibleLeagueIds.has(mt.leagueId);
      }
      return mt.leagueId === effectiveLeagueFilter;
    });

    return [...list].sort(
      sortOrder === 'oldest'
        ? compareMatchesBySubmittedAsc
        : compareMatchesBySubmittedDesc
    );
  }, [matches, mode, isRegisteredUser, accessibleLeagueIds, effectiveLeagueFilter, sortOrder]);

  const isMyMatch = (mt) =>
    Boolean(
      currentUser &&
        (String(mt.homeId) === String(currentUser.id) ||
          String(mt.awayId) === String(currentUser.id))
    );

  const counts = useMemo(() => {
    let approved = 0;
    let pending = 0;
    let mine = 0;
    scopedMatches.forEach((mt) => {
      const involved = Boolean(
        currentUser &&
          (String(mt.homeId) === String(currentUser.id) ||
            String(mt.awayId) === String(currentUser.id))
      );
      if (involved) mine += 1;
      if (onlyMyGames && !involved) return;
      if (mt.status === 'approved') approved += 1;
      else pending += 1;
    });
    return { all: scopedMatches.length, mine, approved, pending };
  }, [scopedMatches, currentUser, onlyMyGames]);

  const playerOptions = useMemo(() => {
    const idSet = new Set();
    scopedMatches.forEach((mt) => {
      if (mt.homeId != null && mt.homeId !== '') idSet.add(String(mt.homeId));
      if (mt.awayId != null && mt.awayId !== '') idSet.add(String(mt.awayId));
    });
    if (effectiveLeagueFilter === 'all_my_leagues') {
      accessibleLeagues.forEach((lg) => {
        (lg.memberIds || []).forEach((id) => {
          if (id != null && id !== '') idSet.add(String(id));
        });
      });
    } else {
      const selectedLg = leagueById.get(effectiveLeagueFilter);
      (selectedLg?.memberIds || []).forEach((id) => {
        if (id != null && id !== '') idSet.add(String(id));
      });
    }
    return Array.from(idSet)
      .map((id) => ({
        id,
        label: getMember(id)?.gamertag || id,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  }, [scopedMatches, effectiveLeagueFilter, accessibleLeagues, leagueById, getMember]);

  const hasActivePlayerOrSearchFilter = Boolean(
    playerOneFilter || playerTwoFilter || searchQuery.trim()
  );

  const filteredMatches = useMemo(() => {
    const tokens = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return scopedMatches.filter((mt) => {
      const homeIdStr = String(mt.homeId);
      const awayIdStr = String(mt.awayId);

      if (onlyMyGames && currentUser) {
        const involved =
          homeIdStr === String(currentUser.id) || awayIdStr === String(currentUser.id);
        if (!involved) return false;
      }

      if (playerOneFilter && playerTwoFilter) {
        const isHeadToHead =
          (homeIdStr === playerOneFilter && awayIdStr === playerTwoFilter) ||
          (homeIdStr === playerTwoFilter && awayIdStr === playerOneFilter);
        if (!isHeadToHead) return false;
      } else if (playerOneFilter) {
        if (homeIdStr !== playerOneFilter && awayIdStr !== playerOneFilter) return false;
      } else if (playerTwoFilter) {
        if (homeIdStr !== playerTwoFilter && awayIdStr !== playerTwoFilter) return false;
      }

      if (statusFilter !== 'all' && mt.status !== statusFilter) return false;
      if (tokens.length === 0) return true;
      const home = getMember(mt.homeId)?.gamertag?.toLowerCase() || '';
      const away = getMember(mt.awayId)?.gamertag?.toLowerCase() || '';
      const submittedBy = String(mt.submittedBy || '').toLowerCase();
      const leagueName = String(leagueById.get(mt.leagueId)?.name || '').toLowerCase();
      const gwText = `gw${mt.gw} gw ${mt.gw} j${mt.gw} matchday ${mt.gw} jornada ${mt.gw}`;
      const haystack = `${home} ${away} ${submittedBy} ${leagueName} ${gwText}`;
      return tokens.every((token) => haystack.includes(token));
    });
  }, [
    scopedMatches,
    onlyMyGames,
    currentUser,
    playerOneFilter,
    playerTwoFilter,
    statusFilter,
    searchQuery,
    getMember,
    leagueById,
  ]);

  const canReviewMatch = (mt) =>
    isAdmin || (Boolean(currentUser) && accessibleLeagueIds.has(mt.leagueId));

  // On the dashboard, hide the section only if there are zero matches AND zero accessible leagues in the current view
  const isMemberOfActiveLeague = Boolean(
    isAdmin || (currentUser && activeLeague && accessibleLeagueIds.has(activeLeague.id))
  );

  if (mode === 'dashboard' && scopedMatches.length === 0 && !isMemberOfActiveLeague) {
    return null;
  }

  return (
    <div className={`p-5 rounded-2xl border ${collapsed ? '' : 'space-y-4'} ${surfaceBg}`}>
      {/* Header & League Selector */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-black text-base flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            {lang === 'es'
              ? `Partidos Enviados y Pruebas / Media (${filteredMatches.length})`
              : `Submitted Matches & Proof / Media (${filteredMatches.length})`}
          </h2>
          {!collapsed && (
            <p className={`text-xs mt-0.5 ${mutedText}`}>
              {lang === 'es'
                ? 'Todos los miembros de cada liga o torneo pueden revisar los partidos enviados y sus capturas o videos de prueba.'
                : 'All members of each league or tournament can review submitted matches and inspect their attached proof and media.'}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {/* League switcher when user belongs to > 1 league (or admin has > 1 league) */}
          {!collapsed && accessibleLeagues.length > 1 && (
            <select
              value={effectiveLeagueFilter}
              onChange={(e) => setSelectedLeagueFilter(e.target.value)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
              }`}
            >
              <option value="all_my_leagues">
                {lang === 'es'
                  ? `Todas Mis Ligas (${accessibleLeagues.length})`
                  : `All My Leagues (${accessibleLeagues.length})`}
              </option>
              {accessibleLeagues.map((lg) => (
                <option key={lg.id} value={lg.id}>
                  {lg.name} ({lg.season})
                </option>
              ))}
            </select>
          )}

          {!collapsed && scopedMatches.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                isLight
                  ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                  : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
              }`}
              title={
                lang === 'es'
                  ? 'Cambiar orden por fecha y hora de envío'
                  : 'Toggle sort order by submission time'
              }
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                {sortOrder === 'newest'
                  ? lang === 'es'
                    ? 'Más recientes primero'
                    : 'Newest First'
                  : lang === 'es'
                    ? 'Más antiguos primero'
                    : 'Oldest First'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
              isLight
                ? 'border-slate-300 hover:bg-slate-100 text-slate-600'
                : 'border-slate-700 hover:bg-slate-800 text-slate-300'
            }`}
          >
            {collapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>{lang === 'es' ? 'Mostrar' : 'Expand'}</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>{lang === 'es' ? 'Minimizar' : 'Minimize'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
      {/* Filters Row */}
      {scopedMatches.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setOnlyMyGames(false);
                  setStatusFilter('all');
                  setPlayerOneFilter('');
                  setPlayerTwoFilter('');
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                  !onlyMyGames && statusFilter === 'all' && !playerOneFilter && !playerTwoFilter
                    ? 'bg-emerald-600 text-white'
                    : isLight
                      ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      : 'bg-slate-950/70 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {lang === 'es' ? `Todos (${counts.all})` : `All (${counts.all})`}
              </button>

              {isRegisteredUser && currentUser && (
                <button
                  type="button"
                  onClick={() => setOnlyMyGames((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                    onlyMyGames
                      ? 'bg-blue-600 text-white shadow-sm'
                      : isLight
                        ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        : 'bg-slate-950/70 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  <User className="w-3 h-3 shrink-0" />
                  {lang === 'es'
                    ? `Mis Partidos (${counts.mine})`
                    : `My Games (${counts.mine})`}
                </button>
              )}

              {[
                {
                  id: 'approved',
                  label: lang === 'es' ? `Aprobados (${counts.approved})` : `Approved (${counts.approved})`,
                },
                ...(isRegisteredUser
                  ? [
                      {
                        id: 'pending',
                        label: lang === 'es' ? `Pendientes (${counts.pending})` : `Pending (${counts.pending})`,
                      },
                    ]
                  : []),
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() =>
                    setStatusFilter((prev) => (prev === pill.id ? 'all' : pill.id))
                  }
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                    statusFilter === pill.id
                      ? 'bg-emerald-600 text-white'
                      : isLight
                        ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        : 'bg-slate-950/70 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'es'
                    ? 'Buscar jugador o jornada...'
                    : 'Search player or matchday...'
                }
                className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900'
                    : 'bg-slate-950 border-slate-700 text-slate-100'
                }`}
              />
            </div>
          </div>

          {/* Head-to-Head / Two-Player Filter */}
          {playerOptions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold shrink-0 ${mutedText}`}>
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                {lang === 'es' ? 'Filtrar jugadores:' : 'Find matchup:'}
              </span>

              <select
                value={playerOneFilter}
                aria-label={lang === 'es' ? 'Jugador 1' : 'Player 1'}
                onChange={(e) => {
                  const val = e.target.value;
                  setPlayerOneFilter(val);
                  if (val && val === playerTwoFilter) setPlayerTwoFilter('');
                  if (
                    val &&
                    onlyMyGames &&
                    currentUser &&
                    val !== String(currentUser.id) &&
                    playerTwoFilter !== String(currentUser.id)
                  ) {
                    setOnlyMyGames(false);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold min-w-[140px] flex-1 sm:flex-initial ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900'
                    : 'bg-slate-950 border-slate-700 text-slate-100'
                }`}
              >
                <option value="">
                  {lang === 'es' ? 'Jugador 1 (Todos)' : 'Player 1 (Any)'}
                </option>
                {playerOptions.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.label}
                  </option>
                ))}
              </select>

              <span className={`text-[11px] font-black uppercase ${mutedText}`}>vs</span>

              <select
                value={playerTwoFilter}
                aria-label={lang === 'es' ? 'Jugador 2' : 'Player 2'}
                onChange={(e) => {
                  const val = e.target.value;
                  setPlayerTwoFilter(val);
                  if (val && val === playerOneFilter) setPlayerOneFilter('');
                  if (
                    val &&
                    onlyMyGames &&
                    currentUser &&
                    val !== String(currentUser.id) &&
                    playerOneFilter !== String(currentUser.id)
                  ) {
                    setOnlyMyGames(false);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold min-w-[140px] flex-1 sm:flex-initial ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900'
                    : 'bg-slate-950 border-slate-700 text-slate-100'
                }`}
              >
                <option value="">
                  {lang === 'es' ? 'Jugador 2 (Todos)' : 'Player 2 (Any)'}
                </option>
                {playerOptions
                  .filter((pl) => !playerOneFilter || pl.id !== playerOneFilter)
                  .map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.label}
                    </option>
                  ))}
              </select>

              {hasActivePlayerOrSearchFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setPlayerOneFilter('');
                    setPlayerTwoFilter('');
                    setSearchQuery('');
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
                    isLight
                      ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                      : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                  }`}
                >
                  <X className="w-3 h-3" />
                  {lang === 'es' ? 'Limpiar' : 'Clear'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Non-member notice on dedicated tab */}
      {mode === 'tab' && accessibleLeagues.length === 0 ? (
        <div
          className={`p-6 rounded-2xl border text-center space-y-3 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
          }`}
        >
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-black">
              {currentUser
                ? lang === 'es'
                  ? 'Aún no perteneces a ninguna liga'
                  : 'You are not assigned to a league roster yet'
                : lang === 'es'
                  ? 'Inicia sesión para revisar pruebas de tu liga'
                  : 'Sign in to review your league matches & proof'}
            </p>
            <p className={`text-xs ${mutedText}`}>
              {currentUser
                ? lang === 'es'
                  ? 'Pide a un administrador que te agregue a la plantilla de un torneo para ver los partidos y pruebas.'
                  : 'Ask an admin to add you to a tournament roster to review submitted matches and proof media.'
                : lang === 'es'
                  ? 'Los miembros registrados pueden revisar todos los partidos enviados y sus capturas o videos.'
                  : 'Signed-in league members can inspect all submitted matches and attached proof media.'}
            </p>
          </div>
          {!currentUser && onOpenAuthModal && (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
            >
              <LogIn className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Iniciar Sesión' : 'Sign In'}
            </button>
          )}
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className={`text-xs py-2 flex flex-wrap items-center gap-2 ${mutedText}`}>
          <span>
            {scopedMatches.length === 0
              ? lang === 'es'
                ? 'Todavía no se han enviado resultados en esta liga.'
                : 'No matches have been submitted in this league yet.'
              : lang === 'es'
                ? 'No hay partidos que coincidan con este filtro.'
                : 'No submitted matches match your current filter.'}
          </span>
          {scopedMatches.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setOnlyMyGames(false);
                setStatusFilter('all');
                setPlayerOneFilter('');
                setPlayerTwoFilter('');
                setSearchQuery('');
              }}
              className="px-2.5 py-1 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-400 text-[11px] font-bold transition-colors"
            >
              {lang === 'es' ? 'Limpiar filtros' : 'Clear filters'}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filteredMatches.map((mt) => {
            const homeMember = getMember(mt.homeId);
            const awayMember = getMember(mt.awayId);
            const matchLeague = leagueById.get(mt.leagueId);
            const mediaKind = getProofMediaKind(mt.proofUrl);
            const allowedToInspect = canReviewMatch(mt);
            const isInvolved = isMyMatch(mt);
            const canConfirm =
              mt.status === 'pending' &&
              isRegisteredUser &&
              (isAdmin || (isInvolved && mt.submittedBy !== currentUser?.gamertag));

            // Outcome perspective for the currently signed-in player: Win (Green), Loss (Red), Tie (Yellow)
            let myOutcome = null;
            if (isInvolved) {
              const hs = Number(mt.homeScore) || 0;
              const as = Number(mt.awayScore) || 0;
              const isHomeUser = String(mt.homeId) === String(currentUser.id);
              const myScore = isHomeUser ? hs : as;
              const oppScore = isHomeUser ? as : hs;
              if (myScore > oppScore) myOutcome = 'win';
              else if (myScore < oppScore) myOutcome = 'loss';
              else myOutcome = 'tie';
            }

            const cardOutcomeClass =
              myOutcome === 'win'
                ? isLight
                  ? 'border-emerald-300 border-l-4 border-l-emerald-500 bg-emerald-50/70'
                  : 'border-emerald-500/35 border-l-4 border-l-emerald-500 bg-emerald-500/[0.06]'
                : myOutcome === 'loss'
                  ? isLight
                    ? 'border-rose-300 border-l-4 border-l-rose-500 bg-rose-50/70'
                    : 'border-rose-500/35 border-l-4 border-l-rose-500 bg-rose-500/[0.06]'
                  : myOutcome === 'tie'
                    ? isLight
                      ? 'border-amber-300 border-l-4 border-l-amber-400 bg-amber-50/80'
                      : 'border-amber-400/35 border-l-4 border-l-amber-400 bg-amber-400/[0.06]'
                    : isLight
                      ? 'border-slate-200 bg-slate-50/80'
                      : 'border-slate-800 bg-slate-950/60';

            const scoreBadgeClass =
              myOutcome === 'win'
                ? isLight
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/35'
                : myOutcome === 'loss'
                  ? isLight
                    ? 'bg-rose-100 text-rose-800 border border-rose-300'
                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/35'
                  : myOutcome === 'tie'
                    ? isLight
                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                      : 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
                    : isLight
                      ? 'bg-slate-200/80 text-slate-800 border border-slate-300'
                      : 'bg-slate-800 text-slate-200 border border-slate-700';

            const outcomeTag =
              myOutcome === 'win'
                ? {
                    label: lang === 'es' ? 'Gane' : 'Win',
                    className: isLight
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/35',
                  }
                : myOutcome === 'loss'
                  ? {
                      label: lang === 'es' ? 'Derrota' : 'Loss',
                      className: isLight
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-500/20 text-rose-400 border border-rose-500/35',
                    }
                  : myOutcome === 'tie'
                    ? {
                        label: lang === 'es' ? 'Empate' : 'Tie',
                        className: isLight
                          ? 'bg-amber-500 text-white'
                          : 'bg-amber-400/20 text-amber-300 border border-amber-400/35',
                      }
                    : null;

            const isFocusedCard =
              highlightedMatchId && String(highlightedMatchId) === String(mt.id);
            const focusRingClass = isFocusedCard
              ? mt.earlyQuit
                ? 'ring-2 ring-rose-500 shadow-lg shadow-rose-500/20'
                : 'ring-2 ring-amber-400 shadow-lg shadow-amber-500/20'
              : '';

            return (
              <div
                key={mt.id}
                id={`match-card-${mt.id}`}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all scroll-mt-24 ${cardOutcomeClass} ${focusRingClass}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    {matchLeague && effectiveLeagueFilter === 'all_my_leagues' && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-400">
                        <Trophy className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {matchLeague.name} • {matchLeague.season}
                        </span>
                      </div>
                    )}

                    <p className="text-sm font-black flex items-center gap-1.5 flex-wrap">
                      <span
                        className={
                          currentUser && String(mt.homeId) === String(currentUser.id)
                            ? 'underline decoration-2 underline-offset-4'
                            : ''
                        }
                      >
                        {homeMember?.gamertag || mt.homeId}
                      </span>
                      {homeMember && <Flag country={homeMember.country} />}
                      <span className={`px-2 py-0.5 rounded-lg mx-0.5 font-mono ${scoreBadgeClass}`}>
                        {mt.homeScore} - {mt.awayScore}
                      </span>
                      <span
                        className={
                          currentUser && String(mt.awayId) === String(currentUser.id)
                            ? 'underline decoration-2 underline-offset-4'
                            : ''
                        }
                      >
                        {awayMember?.gamertag || mt.awayId}
                      </span>
                      {awayMember && <Flag country={awayMember.country} />}
                    </p>

                    <p className={`text-[11px] flex items-center gap-1.5 flex-wrap ${mutedText}`}>
                      <span>
                        {isPlayoffMatchGw(mt.gw)
                          ? formatPlayoffRoundBadge(mt.gw, lang)
                          : lang === 'es'
                            ? `Jornada ${mt.gw}`
                            : `Matchday ${mt.gw}`}
                      </span>
                      <span>•</span>
                      <span>
                        {mt.submittedAt
                          ? formatDateTimeInTimezone(
                              mt.submittedAt,
                              viewerTimezone || currentUser?.timezone || detectLocalTimezone(),
                              lang
                            )
                          : mt.date}
                      </span>
                      <span>•</span>
                      <span>
                        {lang === 'es' ? 'Enviado por' : 'Submitted by'}{' '}
                        <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>
                          {mt.submittedBy || 'Player'}
                        </strong>
                      </span>
                    </p>
                    {allowedToInspect && mt.uploadIp && (
                      <p className={`text-[10px] flex items-center gap-1 font-mono ${mutedText}`}>
                        <Globe className="w-3 h-3 text-sky-400 shrink-0" />
                        <span>
                          {lang === 'es' ? 'IP de carga:' : 'Upload IP:'} {mt.uploadIp}
                        </span>
                      </p>
                    )}
                    {mt.earlyQuit && (
                      <p className="text-[11px] font-bold text-rose-400 flex items-center gap-1.5 flex-wrap pt-0.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {lang === 'es'
                            ? `Abandono al min ${mt.quitMinute}' (${
                                mt.quitSide === 'home'
                                  ? homeMember?.gamertag || mt.homeId
                                  : awayMember?.gamertag || mt.awayId
                              }) · +${mt.penaltyGoals} ${
                                mt.penaltyGoals === 1 ? 'gol' : 'goles'
                              } de penalización`
                            : `Early Quit at ${mt.quitMinute}' (${
                                mt.quitSide === 'home'
                                  ? homeMember?.gamertag || mt.homeId
                                  : awayMember?.gamertag || mt.awayId
                              }) · +${mt.penaltyGoals} penalty ${
                                mt.penaltyGoals === 1 ? 'goal' : 'goals'
                              }`}
                        </span>
                        {mt.adminReviewStatus === 'pending' && (
                          <span className="text-amber-400">
                            · {lang === 'es' ? 'Revisión Admin Pendiente' : 'Admin Review Pending'}
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    {outcomeTag && (
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider ${outcomeTag.className}`}
                      >
                        {outcomeTag.label}
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase inline-flex items-center gap-1 ${
                        mt.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      {mt.status === 'approved' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {mt.status === 'approved'
                        ? lang === 'es'
                          ? 'Aprobado'
                          : 'Approved'
                        : lang === 'es'
                          ? 'Pendiente'
                          : 'Pending'}
                    </span>
                  </div>
                </div>

                {/* Inline Proof / Media Preview Strip */}
                {mt.proofUrl ? (
                  allowedToInspect ? (
                    <div
                      className={`rounded-xl border overflow-hidden flex items-center justify-between gap-3 p-2.5 ${
                        isLight
                          ? 'bg-white border-slate-200'
                          : 'bg-slate-900/90 border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onInspectProof?.(mt, filteredMatches)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                      >
                        {mediaKind === 'image' ? (
                          <img
                            src={mt.proofUrl}
                            alt={`${homeMember?.gamertag || 'Home'} vs ${awayMember?.gamertag || 'Away'} proof`}
                            className="w-16 h-11 rounded-lg object-cover border border-slate-700/60 shrink-0 bg-black/40 group-hover:opacity-90 transition-opacity"
                          />
                        ) : mediaKind === 'video' ? (
                          <div className="w-16 h-11 rounded-lg bg-blue-500/15 border border-blue-500/30 flex items-center justify-center shrink-0">
                            <Film className="w-5 h-5 text-blue-400" />
                          </div>
                        ) : (
                          <div className="w-16 h-11 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0">
                            <ExternalLink className="w-5 h-5 text-indigo-400" />
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="text-xs font-bold flex items-center gap-1.5 group-hover:text-emerald-400 transition-colors">
                            {mediaKind === 'image' ? (
                              <>
                                <ImageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <span className="truncate">
                                  {lang === 'es' ? 'Captura del Marcador' : 'Match Screenshot Proof'}
                                </span>
                              </>
                            ) : mediaKind === 'video' ? (
                              <>
                                <Film className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                <span className="truncate">
                                  {lang === 'es' ? 'Video de Prueba' : 'Match Video Proof'}
                                </span>
                              </>
                            ) : (
                              <>
                                <ExternalLink className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                <span className="truncate">
                                  {lang === 'es' ? 'Enlace de Prueba / Stream' : 'Stream / External Proof'}
                                </span>
                              </>
                            )}
                          </p>
                          <p className={`text-[10px] truncate ${mutedText}`}>
                            {lang === 'es'
                              ? 'Clic para revisar en pantalla completa'
                              : 'Click to inspect full proof & media'}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onInspectProof?.(mt, filteredMatches)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white text-[11px] font-bold transition-colors shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {lang === 'es' ? 'Revisar' : 'Review'}
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[11px] ${
                        isLight
                          ? 'bg-slate-100 border-slate-200 text-slate-600'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        {lang === 'es'
                          ? 'Prueba disponible solo para miembros de esta liga.'
                          : 'Proof/media review is available to members of this league.'}
                      </span>
                      {!currentUser && onOpenAuthModal && (
                        <button
                          type="button"
                          onClick={onOpenAuthModal}
                          className="text-blue-400 hover:underline font-bold shrink-0"
                        >
                          {lang === 'es' ? 'Iniciar Sesión' : 'Sign In'}
                        </button>
                      )}
                    </div>
                  )
                ) : mt.proofLoaded === false ? (
                  allowedToInspect ? (
                    <button
                      type="button"
                      onClick={() => onInspectProof?.(mt, filteredMatches)}
                      className={`w-full rounded-xl border px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors group ${
                        isLight
                          ? 'bg-white border-slate-200 hover:bg-slate-50 hover:border-blue-300'
                          : 'bg-slate-900/80 border-slate-800 hover:bg-slate-900 hover:border-blue-500/40'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center shrink-0">
                          <ImageIcon className="w-4 h-4 text-emerald-400" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold group-hover:text-emerald-400 transition-colors truncate">
                            {lang === 'es' ? 'Prueba / Captura del Partido' : 'Match Proof / Screenshot'}
                          </span>
                          <span className={`block text-[10px] truncate ${mutedText}`}>
                            {lang === 'es'
                              ? 'Clic para cargar y revisar la imagen'
                              : 'Click to load & inspect proof image'}
                          </span>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600/20 group-hover:bg-blue-600 text-blue-400 group-hover:text-white text-[11px] font-bold transition-colors shrink-0">
                        <Eye className="w-3.5 h-3.5" />
                        {lang === 'es' ? 'Ver Prueba' : 'View Proof'}
                      </span>
                    </button>
                  ) : (
                    <div
                      className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[11px] ${
                        isLight
                          ? 'bg-slate-100 border-slate-200 text-slate-600'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        {lang === 'es'
                          ? 'Prueba disponible solo para miembros de esta liga.'
                          : 'Proof/media review is available to members of this league.'}
                      </span>
                      {!currentUser && onOpenAuthModal && (
                        <button
                          type="button"
                          onClick={onOpenAuthModal}
                          className="text-blue-400 hover:underline font-bold shrink-0"
                        >
                          {lang === 'es' ? 'Iniciar Sesión' : 'Sign In'}
                        </button>
                      )}
                    </div>
                  )
                ) : (
                  <p className={`text-[11px] italic ${mutedText}`}>
                    {lang === 'es'
                      ? 'Sin archivo de prueba adjunto.'
                      : 'No proof media attached.'}
                  </p>
                )}

                {/* Footer Action Bar: Confirm / Dispute + Admin Edit / Delete */}
                {((canConfirm && onConfirmMatch) || (isAdmin && (onEditMatch || onDeleteMatch))) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/30">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isAdmin && onEditMatch && (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onEditMatch(mt);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                            isLight
                              ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                              : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                          }`}
                        >
                          <Pencil className="w-3 h-3 text-amber-400" />
                          {lang === 'es' ? 'Editar' : 'Edit'}
                        </button>
                      )}
                      {isAdmin && onDeleteMatch && (
                        confirmDeleteId === mt.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                onDeleteMatch(mt.id);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
                            >
                              <Trash2 className="w-3 h-3" />
                              {lang === 'es' ? 'Confirmar Eliminar' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold ${
                                isLight
                                  ? 'border-slate-300 text-slate-600'
                                  : 'border-slate-700 text-slate-300'
                              }`}
                            >
                              {lang === 'es' ? 'Cancelar' : 'Cancel'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(mt.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600 text-rose-400 hover:text-white text-[11px] font-bold transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                            {lang === 'es' ? 'Eliminar' : 'Delete'}
                          </button>
                        )
                      )}
                    </div>

                    {canConfirm && onConfirmMatch && (
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          onClick={() => onConfirmMatch(mt.id, true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {lang === 'es' ? 'Confirmar' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onConfirmMatch(mt.id, false)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                        >
                          <X className="w-3.5 h-3.5" />
                          {lang === 'es' ? 'Disputar' : 'Dispute'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}

export default SubmittedMatchesReview;
