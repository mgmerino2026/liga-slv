import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Dices,
  Eye,
  Filter,
  Loader2,
  Lock,
  LogIn,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import TeamDraftWheel from './TeamDraftWheel';
import TeamSquadModal, { ClubCrest, StarRating } from './TeamSquadModal';

const MAX_WHEEL_CLUBS = 32;

function ratingBadgeTone(ovr) {
  const n = Number(ovr) || 0;
  if (n >= 84) return 'text-emerald-400';
  if (n >= 79) return 'text-cyan-400';
  if (n >= 74) return 'text-amber-400';
  return 'text-slate-400';
}

export function TeamsDraftView({
  league,
  members = [],
  isAdmin = false,
  isRegisteredUser = false,
  onOpenAuthModal,
  onSaveDraftedTeams,
  showToast,
  lang = 'en',
  isLight = false,
  surfaceBg = '',
  mutedText = '',
}) {
  const [subView, setSubView] = useState('browse'); // 'browse' | 'wheel'
  const [loading, setLoading] = useState(true);
  const [enrichingLeague, setEnrichingLeague] = useState(false);
  const [error, setError] = useState('');
  const [fetchedAt, setFetchedAt] = useState('');
  const [leaguesCatalog, setLeaguesCatalog] = useState([]);
  const [teamsById, setTeamsById] = useState(() => new Map());
  const [allTeamIds, setAllTeamIds] = useState([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLeagueId, setSelectedLeagueId] = useState('top'); // 'top' | 'all' | '<leagueId>'
  const [starFilter, setStarFilter] = useState('all'); // 'all' | '5' | '4.5' | '4' | '3.5'
  const [sortBy, setSortBy] = useState('ovr'); // 'ovr' | 'att' | 'mid' | 'def' | 'name'
  const [visibleCount, setVisibleCount] = useState(24);

  // Draft Pool & Squad Inspector
  const [draftPoolIds, setDraftPoolIds] = useState([]);
  const poolInitializedRef = useRef(false);
  const [inspectTeam, setInspectTeam] = useState(null);

  const loadCatalog = useCallback(
    async ({ refresh = false } = {}) => {
      setLoading(true);
      setError('');
      try {
        const url = `/api/fc-teams?gender=0${refresh ? '&refresh=1' : ''}`;
        const res = await fetch(url);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || `HTTP ${res.status}`);
        }
        const incomingTeams = Array.isArray(data.teams) ? data.teams : [];
        const nextMap = new Map();
        const ids = [];
        for (const t of incomingTeams) {
          nextMap.set(t.id, t);
          ids.push(t.id);
        }
        setTeamsById(nextMap);
        setAllTeamIds(ids);
        setLeaguesCatalog(Array.isArray(data.leagues) ? data.leagues : []);
        setFetchedAt(data.fetchedAt || '');

        // Seed the Draft Wheel automatically with the Top 16 rated clubs on first load
        if (!poolInitializedRef.current) {
          poolInitializedRef.current = true;
          const rated = incomingTeams.filter((t) => Number(t.ovr) > 0);
          const seed = rated.slice(0, 16).map((t) => t.id);
          if (seed.length >= 2) {
            setDraftPoolIds(seed);
          }
        }
      } catch (err) {
        setError(
          err?.message ||
            (lang === 'es'
              ? 'No se pudieron cargar los clubes de EA Sports FC.'
              : 'Unable to load EA Sports FC clubs right now.')
        );
      } finally {
        setLoading(false);
      }
    },
    [lang]
  );

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  // When a specific league is picked, fetch enriched full-squad ratings for every club in that league
  useEffect(() => {
    if (
      !selectedLeagueId ||
      selectedLeagueId === 'top' ||
      selectedLeagueId === 'all'
    ) {
      return;
    }
    let cancelled = false;
    setEnrichingLeague(true);
    fetch(`/api/fc-teams?leagueId=${encodeURIComponent(selectedLeagueId)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        const enriched = Array.isArray(data.teams) ? data.teams : [];
        if (enriched.length === 0) return;
        setTeamsById((prev) => {
          const next = new Map(prev);
          for (const t of enriched) {
            const existing = next.get(t.id) || {};
            next.set(t.id, { ...existing, ...t });
          }
          return next;
        });
      })
      .catch(() => {
        // Non-fatal: catalog clubs remain visible and individually inspectable
      })
      .finally(() => {
        if (!cancelled) setEnrichingLeague(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLeagueId]);

  const allTeams = useMemo(
    () => allTeamIds.map((id) => teamsById.get(id)).filter(Boolean),
    [allTeamIds, teamsById]
  );

  const draftPoolSet = useMemo(() => new Set(draftPoolIds), [draftPoolIds]);

  const draftPool = useMemo(
    () => draftPoolIds.map((id) => teamsById.get(id)).filter(Boolean),
    [draftPoolIds, teamsById]
  );

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allTeams.filter((t) => {
      if (selectedLeagueId === 'top') {
        if (!t.isPopularLeague && (t.ovr || 0) < 77) return false;
      } else if (selectedLeagueId !== 'all') {
        if (String(t.leagueId) !== String(selectedLeagueId)) return false;
      }

      if (starFilter === '5' && Number(t.stars) < 5) return false;
      if (starFilter === '4.5' && Number(t.stars) !== 4.5) return false;
      if (starFilter === '4' && Number(t.stars) !== 4) return false;
      if (starFilter === '3.5' && (Number(t.stars) === 0 || Number(t.stars) > 3.5))
        return false;

      if (q) {
        const matchName = t.name.toLowerCase().includes(q);
        const matchLeague = t.leagueName.toLowerCase().includes(q);
        const matchPlayer = (t.topPlayers || []).some((p) =>
          p.name.toLowerCase().includes(q)
        );
        if (!matchName && !matchLeague && !matchPlayer) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'att') {
      sorted.sort((a, b) => (b.att ?? 0) - (a.att ?? 0) || a.name.localeCompare(b.name));
    } else if (sortBy === 'mid') {
      sorted.sort((a, b) => (b.mid ?? 0) - (a.mid ?? 0) || a.name.localeCompare(b.name));
    } else if (sortBy === 'def') {
      sorted.sort((a, b) => (b.def ?? 0) - (a.def ?? 0) || a.name.localeCompare(b.name));
    } else {
      sorted.sort(
        (a, b) =>
          (b.ovr ?? 0) - (a.ovr ?? 0) ||
          Number(b.isPopularLeague) - Number(a.isPopularLeague) ||
          a.name.localeCompare(b.name)
      );
    }
    return sorted;
  }, [allTeams, selectedLeagueId, starFilter, searchQuery, sortBy]);

  useEffect(() => {
    setVisibleCount(24);
  }, [selectedLeagueId, starFilter, searchQuery, sortBy]);

  const handleTogglePool = (team) => {
    if (!isRegisteredUser || !team?.id) return;
    setDraftPoolIds((prev) => {
      if (prev.includes(team.id)) {
        return prev.filter((id) => id !== team.id);
      }
      if (prev.length >= MAX_WHEEL_CLUBS) {
        showToast?.(
          lang === 'es'
            ? `Máximo ${MAX_WHEEL_CLUBS} clubes en la ruleta a la vez.`
            : `Maximum ${MAX_WHEEL_CLUBS} clubs on the wheel at once.`
        );
        return prev;
      }
      return [...prev, team.id];
    });
  };

  const handleRemoveFromPool = (teamId) => {
    if (!isRegisteredUser) return;
    setDraftPoolIds((prev) => prev.filter((id) => id !== teamId));
  };

  const handleShufflePool = () => {
    if (!isRegisteredUser) return;
    setDraftPoolIds((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
  };

  const applyPoolPreset = (preset) => {
    if (!isRegisteredUser) return;
    let picked = [];
    if (preset === 'top16') {
      picked = allTeams.filter((t) => Number(t.ovr) > 0).slice(0, 16);
    } else if (preset === '5star') {
      picked = allTeams.filter((t) => Number(t.stars) >= 5).slice(0, MAX_WHEEL_CLUBS);
    } else if (preset === '4.5star') {
      picked = allTeams.filter((t) => Number(t.stars) === 4.5).slice(0, 24);
    } else if (preset === 'filtered') {
      picked = filteredTeams.slice(0, 24);
    } else if (preset === 'clear') {
      setDraftPoolIds([]);
      return;
    }

    if (picked.length < 2) {
      showToast?.(
        lang === 'es'
          ? 'Se necesitan al menos 2 clubes para cargar este preset.'
          : 'Need at least 2 clubs to load this preset.'
      );
      return;
    }
    setDraftPoolIds(picked.map((t) => t.id));
    showToast?.(
      lang === 'es'
        ? `${picked.length} clubes cargados en la Ruleta de Sorteo.`
        : `Loaded ${picked.length} clubs into the Draft Wheel!`
    );
  };

  const handleTeamHydrated = useCallback((hydratedTeam, players) => {
    if (!hydratedTeam?.id) return;
    setTeamsById((prev) => {
      const next = new Map(prev);
      const existing = next.get(hydratedTeam.id) || {};
      next.set(hydratedTeam.id, {
        ...existing,
        ovr: hydratedTeam.ovr ?? existing.ovr,
        att: hydratedTeam.att ?? existing.att,
        mid: hydratedTeam.mid ?? existing.mid,
        def: hydratedTeam.def ?? existing.def,
        stars: hydratedTeam.stars ?? existing.stars,
        sampledPlayers: players.length || existing.sampledPlayers,
        topPlayers:
          players.length > 0
            ? players.slice(0, 3).map((p) => ({
                id: p.id,
                name: p.name,
                ovr: p.ovr,
                pos: p.pos,
                avatarUrl: p.avatarUrl,
              }))
            : existing.topPlayers,
      });
      return next;
    });
  }, []);

  const popularLeagues = useMemo(
    () => leaguesCatalog.filter((l) => l.isPopular),
    [leaguesCatalog]
  );
  const otherLeagues = useMemo(
    () => leaguesCatalog.filter((l) => !l.isPopular),
    [leaguesCatalog]
  );

  return (
    <div className="space-y-5">
      {/* Header Banner + Sub-View Segmented Switcher */}
      <div
        className={`p-5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${surfaceBg}`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-400" />
              {lang === 'es'
                ? 'Equipos EA Sports FC y Ruleta de Sorteo'
                : 'EA Sports FC Teams & Draft Wheel'}
            </h2>
            {!loading && allTeams.length > 0 && (
              <span
                className={`text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-lg border ${
                  isLight
                    ? 'bg-slate-100 border-slate-200 text-slate-600'
                    : 'bg-slate-950/70 border-slate-800 text-slate-300'
                }`}
              >
                {allTeams.length} {lang === 'es' ? 'clubes' : 'clubs'}
              </span>
            )}
          </div>
          <p className={`text-xs ${mutedText}`}>
            {lang === 'es'
              ? 'Explora ratings oficiales en vivo (OVR, ATT, MID, DEF y plantillas completas) y sortea clubes para tu liga.'
              : 'Scout live official ratings (OVR, ATT, MID, DEF & full squads) and spin the lottery wheel to draft clubs for your league.'}
          </p>
        </div>

        {/* Segmented Sub-View Controls + Refresh */}
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className={`p-1 rounded-xl border inline-flex items-center gap-1 ${
              isLight
                ? 'bg-slate-100 border-slate-200'
                : 'bg-slate-950/70 border-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={() => setSubView('browse')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                subView === 'browse'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Explorar Equipos' : 'Review Teams'}
            </button>
            <button
              type="button"
              onClick={() => setSubView('wheel')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                subView === 'wheel'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {isRegisteredUser ? (
                <Dices className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              {lang === 'es' ? 'Ruleta de Sorteo' : 'Draft Wheel'}
              {isRegisteredUser && (
                <span
                  className={`ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black tabular-nums ${
                    subView === 'wheel'
                      ? 'bg-white/20 text-white'
                      : isLight
                        ? 'bg-slate-200 text-slate-700'
                        : 'bg-slate-800 text-emerald-400'
                  }`}
                >
                  {draftPool.length}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => loadCatalog({ refresh: true })}
            title={
              fetchedAt
                ? `${lang === 'es' ? 'Actualizado' : 'Synced'}: ${new Date(
                    fetchedAt
                  ).toLocaleTimeString()}`
                : lang === 'es'
                  ? 'Actualizar datos de EA'
                  : 'Refresh live EA data'
            }
            className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors disabled:opacity-50 ${
              isLight
                ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                : 'border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Loading / Error States */}
      {loading && allTeams.length === 0 ? (
        <div className={`p-14 rounded-2xl border text-center space-y-3 ${surfaceBg}`}>
          <Loader2 className="w-8 h-8 animate-spin text-emerald-400 mx-auto" />
          <p className="text-sm font-bold">
            {lang === 'es'
              ? 'Conectando con la base de datos oficial de EA Sports FC...'
              : 'Syncing live clubs & ratings from EA Sports FC...'}
          </p>
          <p className={`text-xs ${mutedText}`}>
            {lang === 'es'
              ? 'Cargando ligas, escudos y calificaciones de los mejores clubes.'
              : 'Fetching official leagues, crests, and top club ratings.'}
          </p>
        </div>
      ) : error && allTeams.length === 0 ? (
        <div className={`p-12 rounded-2xl border text-center space-y-3 ${surfaceBg}`}>
          <p className="text-sm font-bold text-rose-400">{error}</p>
          <button
            type="button"
            onClick={() => loadCatalog({ refresh: true })}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {lang === 'es' ? 'Reintentar Conexión' : 'Retry Live Sync'}
          </button>
        </div>
      ) : subView === 'wheel' ? (
        isRegisteredUser ? (
          <TeamDraftWheel
            draftPool={draftPool}
            onRemoveFromPool={handleRemoveFromPool}
            onShufflePool={handleShufflePool}
            onOpenBrowser={() => setSubView('browse')}
            onInspectTeam={(club) => setInspectTeam(club)}
            league={league}
            members={members}
            isAdmin={isAdmin}
            onSaveDraftedTeams={onSaveDraftedTeams}
            lang={lang}
            isLight={isLight}
            surfaceBg={surfaceBg}
            mutedText={mutedText}
          />
        ) : (
          <div className={`p-10 rounded-2xl border text-center space-y-4 ${surfaceBg}`}>
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base font-black">
                {lang === 'es'
                  ? 'Inicia Sesión para Usar la Ruleta de Sorteo'
                  : 'Sign In to Use the Draft Wheel'}
              </h3>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                {lang === 'es'
                  ? 'Cualquier visitante puede explorar los equipos de EA Sports FC y revisar las plantillas completas. Inicia sesión para armar el sorteo y girar la ruleta.'
                  : 'Anyone can browse EA Sports FC clubs and inspect full player squads. Sign in to build a draft pool and spin the Draft Wheel.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {onOpenAuthModal && (
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/25 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Iniciar Sesión' : 'Sign In'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSubView('browse')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                  isLight
                    ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                    : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                {lang === 'es' ? 'Volver a Explorar Equipos' : 'Back to Review Teams'}
              </button>
            </div>
          </div>
        )
      ) : (
        /* ==================== REVIEW TEAMS BROWSER ==================== */
        <div className="space-y-4">
          {/* Search, League, Stars, Sort + Draft Pool Presets */}
          <div className={`p-4 rounded-2xl border space-y-3.5 ${surfaceBg}`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
              {/* Search */}
              <div className="relative lg:col-span-4">
                <Search
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    lang === 'es'
                      ? 'Buscar club, liga o jugador estrella...'
                      : 'Search club, league, or star player...'
                  }
                  className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs outline-none focus:border-emerald-500 ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                      : 'bg-slate-950/70 border-slate-800 text-slate-100 placeholder:text-slate-500'
                  }`}
                />
              </div>

              {/* League Select */}
              <div className="lg:col-span-4">
                <select
                  value={selectedLeagueId}
                  onChange={(e) => setSelectedLeagueId(e.target.value)}
                  aria-label={lang === 'es' ? 'Filtrar por liga' : 'Filter by league'}
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold outline-none focus:border-emerald-500 ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900'
                      : 'bg-slate-950/70 border-slate-800 text-slate-100'
                  }`}
                >
                  <option value="top">
                    {lang === 'es'
                      ? 'Ligas Principales y Top Clubes'
                      : 'Popular Leagues & Top Clubs'}
                  </option>
                  <option value="all">
                    {lang === 'es'
                      ? `Todos los Clubes (${allTeams.length})`
                      : `All Clubs (${allTeams.length})`}
                  </option>
                  {popularLeagues.length > 0 && (
                    <optgroup label={lang === 'es' ? 'Ligas Top' : 'Top Leagues'}>
                      {popularLeagues.map((lg) => (
                        <option key={lg.id} value={lg.id}>
                          {lg.label} ({lg.teamCount})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherLeagues.length > 0 && (
                    <optgroup label={lang === 'es' ? 'Otras Ligas' : 'More Leagues'}>
                      {otherLeagues.map((lg) => (
                        <option key={lg.id} value={lg.id}>
                          {lg.label} ({lg.teamCount})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              {/* Stars Filter */}
              <div className="lg:col-span-2">
                <select
                  value={starFilter}
                  onChange={(e) => setStarFilter(e.target.value)}
                  aria-label={lang === 'es' ? 'Estrellas' : 'Star rating'}
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold outline-none focus:border-emerald-500 ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900'
                      : 'bg-slate-950/70 border-slate-800 text-slate-100'
                  }`}
                >
                  <option value="all">
                    {lang === 'es' ? 'Todas ★' : 'All Stars'}
                  </option>
                  <option value="5">5.0 ★</option>
                  <option value="4.5">4.5 ★</option>
                  <option value="4">4.0 ★</option>
                  <option value="3.5">≤ 3.5 ★</option>
                </select>
              </div>

              {/* Sort */}
              <div className="lg:col-span-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label={lang === 'es' ? 'Ordenar por' : 'Sort by'}
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold outline-none focus:border-emerald-500 ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900'
                      : 'bg-slate-950/70 border-slate-800 text-slate-100'
                  }`}
                >
                  <option value="ovr">
                    {lang === 'es' ? 'Orden: OVR' : 'Sort: OVR'}
                  </option>
                  <option value="att">
                    {lang === 'es' ? 'Orden: ATT' : 'Sort: ATT'}
                  </option>
                  <option value="mid">
                    {lang === 'es' ? 'Orden: MID' : 'Sort: MID'}
                  </option>
                  <option value="def">
                    {lang === 'es' ? 'Orden: DEF' : 'Sort: DEF'}
                  </option>
                  <option value="name">
                    {lang === 'es' ? 'Orden: A–Z' : 'Sort: A–Z'}
                  </option>
                </select>
              </div>
            </div>

            {/* Quick Draft Pool Builder Bar (Logged-in Users) or Sign-In Hint (Guests) */}
            {isRegisteredUser ? (
              <div
                className={`pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  isLight ? 'border-slate-200' : 'border-slate-800/80'
                }`}
              >
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`text-[11px] font-bold flex items-center gap-1 mr-1 ${mutedText}`}>
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    {lang === 'es' ? 'Cargar a Ruleta:' : 'Wheel Presets:'}
                  </span>
                  {[
                    { id: 'top16', label: lang === 'es' ? 'Top 16' : 'Top 16' },
                    { id: '5star', label: '5★ Clubs' },
                    { id: '4.5star', label: '4.5★ Clubs' },
                    {
                      id: 'filtered',
                      label: lang === 'es' ? 'Filtrados (máx 24)' : 'Filtered (max 24)',
                    },
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPoolPreset(preset.id)}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                        isLight
                          ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
                          : 'bg-slate-950/60 border-slate-800 hover:border-emerald-500/50 text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  {draftPool.length > 0 && (
                    <button
                      type="button"
                      onClick={() => applyPoolPreset('clear')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold hover:text-rose-400 transition-colors ${mutedText}`}
                    >
                      <Trash2 className="w-3 h-3" />
                      {lang === 'es' ? 'Limpiar' : 'Clear'}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSubView('wheel')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md shadow-emerald-900/25 transition-colors shrink-0"
                >
                  <Dices className="w-3.5 h-3.5" />
                  {lang === 'es'
                    ? `Ir a la Ruleta (${draftPool.length})`
                    : `Open Draft Wheel (${draftPool.length})`}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                className={`pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  isLight ? 'border-slate-200' : 'border-slate-800/80'
                }`}
              >
                <p className={`text-xs flex items-center gap-2 ${mutedText}`}>
                  <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  {lang === 'es'
                    ? 'Modo público: explora todos los clubes y plantillas. Inicia sesión para usar la Ruleta de Sorteo.'
                    : 'Public scout mode: browse all clubs and player squads. Sign in to run the Draft & Wheel.'}
                </p>
                {onOpenAuthModal && (
                  <button
                    type="button"
                    onClick={onOpenAuthModal}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {lang === 'es' ? 'Iniciar Sesión para Sortear' : 'Sign In to Draft'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Results Summary Row */}
          <div className="flex items-center justify-between px-1">
            <p className={`text-xs font-semibold flex items-center gap-2 ${mutedText}`}>
              <Filter className="w-3.5 h-3.5" />
              {filteredTeams.length}{' '}
              {lang === 'es' ? 'equipos encontrados' : 'clubs matched'}
              {enrichingLeague && (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  {lang === 'es'
                    ? 'Cargando ratings completos de la liga...'
                    : 'Loading full league ratings...'}
                </span>
              )}
            </p>
            <p className={`text-[11px] hidden sm:block ${mutedText}`}>
              {lang === 'es'
                ? 'Haz clic en "Ver Plantilla" para revisar todos los jugadores y PlayStyles.'
                : 'Click "Squad" on any club to inspect full roster ratings & PlayStyles.'}
            </p>
          </div>

          {/* Clubs Grid */}
          {filteredTeams.length === 0 ? (
            <div className={`p-12 rounded-2xl border text-center space-y-2 ${surfaceBg}`}>
              <p className="text-sm font-bold">
                {lang === 'es'
                  ? 'No hay clubes que coincidan con estos filtros.'
                  : 'No clubs match your current filters.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedLeagueId('top');
                  setStarFilter('all');
                }}
                className="text-xs font-bold text-emerald-400 hover:underline"
              >
                {lang === 'es' ? 'Restablecer filtros' : 'Reset filters'}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredTeams.slice(0, visibleCount).map((club) => {
                  const inPool = isRegisteredUser && draftPoolSet.has(club.id);
                  return (
                    <div
                      key={club.id}
                      className={`p-4 rounded-2xl border flex flex-col justify-between gap-3.5 transition-all ${
                        inPool
                          ? isLight
                            ? 'bg-emerald-50/40 border-emerald-400/70'
                            : 'bg-slate-900/90 border-emerald-500/50'
                          : surfaceBg
                      }`}
                    >
                      {/* Top: Crest + Club Name + Overall */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <ClubCrest
                            src={club.crestUrl}
                            name={club.name}
                            size="md"
                            isLight={isLight}
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-black tracking-tight truncate">
                              {club.name}
                            </h3>
                            <p className={`text-[11px] truncate ${mutedText}`}>
                              {club.leagueName}
                            </p>
                            <div className="mt-1">
                              {club.stars > 0 ? (
                                <StarRating stars={club.stars} size="sm" />
                              ) : (
                                <span className={`text-[10px] ${mutedText}`}>
                                  {lang === 'es'
                                    ? 'Toca "Plantilla" para ratings'
                                    : 'Tap Squad for live ratings'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`block text-[9px] font-bold uppercase ${mutedText}`}>
                            OVR
                          </span>
                          <span
                            className={`text-xl font-black font-mono tabular-nums ${ratingBadgeTone(
                              club.ovr
                            )}`}
                          >
                            {club.ovr ?? '—'}
                          </span>
                        </div>
                      </div>

                      {/* Middle: ATT / MID / DEF + Top Players */}
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { label: 'ATT', val: club.att },
                            { label: 'MID', val: club.mid },
                            { label: 'DEF', val: club.def },
                          ].map((s) => (
                            <div
                              key={s.label}
                              className={`py-1.5 px-2 rounded-xl border flex items-center justify-between ${
                                isLight
                                  ? 'bg-slate-50 border-slate-200'
                                  : 'bg-slate-950/60 border-slate-800/90'
                              }`}
                            >
                              <span className={`text-[10px] font-bold ${mutedText}`}>
                                {s.label}
                              </span>
                              <span className="text-xs font-black font-mono tabular-nums">
                                {s.val ?? '—'}
                              </span>
                            </div>
                          ))}
                        </div>

                        {club.topPlayers && club.topPlayers.length > 0 && (
                          <div className={`text-[11px] truncate ${mutedText}`}>
                            {club.topPlayers
                              .slice(0, 3)
                              .map((p) => `${p.name} (${p.ovr})`)
                              .join(' · ')}
                          </div>
                        )}
                      </div>

                      {/* Bottom Actions */}
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setInspectTeam(club)}
                          className={`flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                            isLight
                              ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-800'
                              : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800 text-slate-200'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {lang === 'es' ? 'Ver Plantilla' : 'Inspect Squad'}
                        </button>
                        {isRegisteredUser && (
                          <button
                            type="button"
                            onClick={() => handleTogglePool(club)}
                            className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-bold transition-colors ${
                              inPool
                                ? 'bg-emerald-600/15 border border-emerald-500/60 text-emerald-400 hover:bg-emerald-600/25'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            }`}
                          >
                            {inPool ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                {lang === 'es' ? 'En Ruleta' : 'In Wheel'}
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                {lang === 'es' ? 'Ruleta' : 'Draft Pool'}
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {visibleCount < filteredTeams.length && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 24)}
                    className={`px-5 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                      isLight
                        ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-800'
                        : 'bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    {lang === 'es'
                      ? `Mostrar más (${filteredTeams.length - visibleCount} restantes)`
                      : `Show More (${filteredTeams.length - visibleCount} remaining)`}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Full Live Squad Inspection Modal */}
      <TeamSquadModal
        team={inspectTeam}
        inDraftPool={Boolean(isRegisteredUser && inspectTeam && draftPoolSet.has(inspectTeam.id))}
        onToggleDraftPool={isRegisteredUser ? handleTogglePool : undefined}
        onTeamHydrated={handleTeamHydrated}
        lang={lang}
        isLight={isLight}
        surfaceBg={surfaceBg}
        mutedText={mutedText}
        onClose={() => setInspectTeam(null)}
      />
    </div>
  );
}

export default TeamsDraftView;
