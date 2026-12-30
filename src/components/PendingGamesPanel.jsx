import React, { useState, useMemo, useCallback } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Pencil,
  Search,
  Shield,
  Upload,
  Users,
  X,
} from 'lucide-react';
import Flag from './Flag';
import { detectLocalTimezone, formatDateTimeInTimezone } from '../lib/timezones';
import { formatPlayoffRoundBadge, isPlayoffMatchGw } from '../lib/stats';

function CollapsibleSectionHeader({ title, collapsed, onToggle, toneClass = '', isLight }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className={`text-[11px] font-black uppercase tracking-wider ${toneClass}`}>
        {title}
      </p>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!collapsed}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors ${
          isLight
            ? 'border-slate-300 hover:bg-slate-100 text-slate-600'
            : 'border-slate-700/80 hover:bg-slate-800 text-slate-300'
        }`}
      >
        {collapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
      </button>
    </div>
  );
}

export function PendingGamesPanel({
  currentUser,
  viewerTimezone,
  isAdmin,
  isRegisteredUser = false,
  standalone = false,
  pendingMatches,
  unplayedFixtures,
  getMember,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onViewProof,
  onConfirmMatch,
  onEditMatch,
  onOpenSubmitForFixture,
  onOpenScheduleFixture,
}) {
  const [scope, setScope] = useState('mine');
  const [searchQuery, setSearchQuery] = useState('');
  const [playerOneFilter, setPlayerOneFilter] = useState('');
  const [playerTwoFilter, setPlayerTwoFilter] = useState('');
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState({
    confirm: false,
    waiting: false,
    unplayed: false,
    allLeague: false,
    allUnplayed: false,
  });

  const toggleSection = (key) => {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const playerOptions = useMemo(() => {
    const idSet = new Set();
    [...(pendingMatches || []), ...(unplayedFixtures || [])].forEach((item) => {
      if (item.homeId != null && item.homeId !== '') idSet.add(String(item.homeId));
      if (item.awayId != null && item.awayId !== '') idSet.add(String(item.awayId));
    });
    return Array.from(idSet)
      .map((id) => ({
        id,
        label: getMember(id)?.gamertag || id,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  }, [pendingMatches, unplayedFixtures, getMember]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const queryTokens = useMemo(
    () => normalizedQuery.split(/\s+/).filter(Boolean),
    [normalizedQuery]
  );
  const hasActiveFilter = Boolean(normalizedQuery || playerOneFilter || playerTwoFilter);

  const currentUserIdStr = currentUser?.id != null ? String(currentUser.id) : '';

  const applyPlayerFilters = (nextPlayerOne, nextPlayerTwo) => {
    setPlayerOneFilter(nextPlayerOne);
    setPlayerTwoFilter(nextPlayerTwo);
    if (
      nextPlayerOne &&
      nextPlayerTwo &&
      nextPlayerOne !== currentUserIdStr &&
      nextPlayerTwo !== currentUserIdStr
    ) {
      setScope('all');
    }
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setPlayerOneFilter('');
    setPlayerTwoFilter('');
  };

  const matchesSearch = useCallback(
    (item) => {
      const homeIdStr = String(item.homeId);
      const awayIdStr = String(item.awayId);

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

      if (queryTokens.length === 0) return true;
      const home = getMember(item.homeId);
      const away = getMember(item.awayId);
      const haystack = [
        home?.gamertag,
        home?.displayName,
        home?.firstName,
        home?.lastName,
        away?.gamertag,
        away?.displayName,
        away?.firstName,
        away?.lastName,
        item.submittedBy,
        item.date,
        item.gw != null
          ? `gw${item.gw} gw ${item.gw} j${item.gw} jornada ${item.gw} matchday ${item.gw}`
          : '',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return queryTokens.every((token) => haystack.includes(token));
    },
    [playerOneFilter, playerTwoFilter, queryTokens, getMember]
  );

  const myPendingMatches = useMemo(() => {
    if (!currentUser) return [];
    return pendingMatches.filter(
      (mt) => mt.homeId === currentUser.id || mt.awayId === currentUser.id
    );
  }, [pendingMatches, currentUser]);

  const myUnplayedFixtures = useMemo(() => {
    if (!currentUser) return [];
    return unplayedFixtures.filter(
      (fx) => fx.homeId === currentUser.id || fx.awayId === currentUser.id
    );
  }, [unplayedFixtures, currentUser]);

  const needsMyConfirmation = useMemo(() => {
    if (!currentUser) return [];
    return myPendingMatches.filter((mt) => mt.submittedBy !== currentUser.gamertag);
  }, [myPendingMatches, currentUser]);

  const submittedByMe = useMemo(() => {
    if (!currentUser) return [];
    return myPendingMatches.filter((mt) => mt.submittedBy === currentUser.gamertag);
  }, [myPendingMatches, currentUser]);

  const filteredNeedsMyConfirmation = useMemo(
    () => needsMyConfirmation.filter(matchesSearch),
    [needsMyConfirmation, matchesSearch]
  );

  const filteredSubmittedByMe = useMemo(
    () => submittedByMe.filter(matchesSearch),
    [submittedByMe, matchesSearch]
  );

  const filteredMyUnplayedFixtures = useMemo(
    () => myUnplayedFixtures.filter(matchesSearch),
    [myUnplayedFixtures, matchesSearch]
  );

  const filteredAllPendingMatches = useMemo(
    () => pendingMatches.filter(matchesSearch),
    [pendingMatches, matchesSearch]
  );

  const filteredAllUnplayedFixtures = useMemo(
    () => unplayedFixtures.filter(matchesSearch),
    [unplayedFixtures, matchesSearch]
  );

  const showAllLeague = scope === 'all';
  const totalMyPending = myPendingMatches.length + myUnplayedFixtures.length;
  const totalAllLeague = pendingMatches.length + unplayedFixtures.length;
  const filteredMyTotal =
    filteredNeedsMyConfirmation.length +
    filteredSubmittedByMe.length +
    filteredMyUnplayedFixtures.length;
  const filteredAllLeagueTotal =
    filteredAllPendingMatches.length + filteredAllUnplayedFixtures.length;

  if (!isRegisteredUser || !currentUser) {
    return null;
  }

  if (!standalone && totalMyPending === 0 && pendingMatches.length === 0) {
    return null;
  }

  if (standalone && totalMyPending === 0 && totalAllLeague === 0) {
    return (
      <div className={`p-8 rounded-2xl border text-center space-y-2 ${surfaceBg}`}>
        <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <h2 className="text-base font-black">
          {lang === 'es' ? '¡Todo al día!' : 'All Caught Up!'}
        </h2>
        <p className={`text-xs ${mutedText}`}>
          {lang === 'es'
            ? 'No tienes partidos pendientes por jugar ni confirmaciones en espera en esta liga.'
            : 'There are no pending confirmations or unplayed games waiting in this league.'}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`p-4 sm:p-5 rounded-2xl border border-amber-500/30 bg-amber-500/5 ${
        panelCollapsed ? '' : 'space-y-4'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {pendingMatches.length > 0 ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <p
            className={`text-sm font-bold truncate ${
              pendingMatches.length > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {showAllLeague
              ? lang === 'es'
                ? `Próximos Partidos y Pendientes — Toda la Liga (${totalAllLeague})`
                : `Upcoming Fixtures & Pending Games — All League (${totalAllLeague})`
              : lang === 'es'
                ? `Próximos Partidos y Pendientes — ${currentUser.gamertag} (${totalMyPending})`
                : `Upcoming Fixtures & Pending Games — ${currentUser.gamertag} (${totalMyPending})`}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!panelCollapsed && (
            <div className="flex items-center gap-1 rounded-xl p-0.5 border border-amber-500/25 bg-black/20">
              <button
                type="button"
                onClick={() => {
                  setScope('mine');
                  if (
                    playerOneFilter &&
                    playerTwoFilter &&
                    playerOneFilter !== currentUserIdStr &&
                    playerTwoFilter !== currentUserIdStr
                  ) {
                    setPlayerOneFilter('');
                    setPlayerTwoFilter('');
                  }
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  scope === 'mine'
                    ? 'bg-amber-500 text-slate-950'
                    : isLight
                      ? 'text-slate-700 hover:text-slate-950'
                      : 'text-amber-200/80 hover:text-white'
                }`}
              >
                {lang === 'es' ? `Mi Cuenta (${totalMyPending})` : `My Account (${totalMyPending})`}
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  scope === 'all'
                    ? 'bg-amber-500 text-slate-950'
                    : isLight
                      ? 'text-slate-700 hover:text-slate-950'
                      : 'text-amber-200/80 hover:text-white'
                }`}
              >
                {lang === 'es'
                  ? `Toda la Liga (${totalAllLeague})`
                  : `All League (${totalAllLeague})`}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setPanelCollapsed((prev) => !prev)}
            aria-expanded={!panelCollapsed}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
              isLight
                ? 'border-amber-300 bg-white/80 hover:bg-white text-slate-700'
                : 'border-amber-500/30 bg-slate-950/50 hover:bg-slate-900 text-amber-200'
            }`}
          >
            {panelCollapsed ? (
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

      {!panelCollapsed && (
        <div className="space-y-2.5">
          <div className="relative">
            <Search
              className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'es'
                  ? 'Buscar rival, jugador o jornada (ej. gamertag, J5)...'
                  : 'Search opponent, player, or matchday (e.g. gamertag, GW 5)...'
              }
              aria-label={
                lang === 'es' ? 'Buscar partidos pendientes' : 'Search pending games'
              }
              className={`w-full pl-9 pr-20 py-2 rounded-xl border text-xs font-medium transition-colors ${
                isLight
                  ? 'bg-white border-amber-300/80 text-slate-900 placeholder:text-slate-400 focus:border-amber-500'
                  : 'bg-slate-950/70 border-amber-500/25 text-slate-100 placeholder:text-slate-500 focus:border-amber-400/60'
              } focus:outline-none`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className={`absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <X className="w-3 h-3" />
                {lang === 'es' ? 'Limpiar' : 'Clear'}
              </button>
            )}
          </div>

          {playerOptions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold shrink-0 ${mutedText}`}>
                <Users className="w-3.5 h-3.5 text-amber-400" />
                {lang === 'es' ? 'Buscar cruce:' : 'Find matchup:'}
              </span>

              <select
                value={playerOneFilter}
                aria-label={lang === 'es' ? 'Jugador 1' : 'Player 1'}
                onChange={(e) => {
                  const val = e.target.value;
                  const nextP2 = val && val === playerTwoFilter ? '' : playerTwoFilter;
                  applyPlayerFilters(val, nextP2);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold min-w-[140px] flex-1 sm:flex-initial ${
                  isLight
                    ? 'bg-white border-amber-300/80 text-slate-900'
                    : 'bg-slate-950/80 border-amber-500/25 text-slate-100'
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
                  const nextP1 = val && val === playerOneFilter ? '' : playerOneFilter;
                  applyPlayerFilters(nextP1, val);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold min-w-[140px] flex-1 sm:flex-initial ${
                  isLight
                    ? 'bg-white border-amber-300/80 text-slate-900'
                    : 'bg-slate-950/80 border-amber-500/25 text-slate-100'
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

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
                    isLight
                      ? 'border-amber-300 bg-white hover:bg-amber-50 text-slate-700'
                      : 'border-amber-500/30 bg-slate-950/70 hover:bg-slate-900 text-amber-200'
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

      {!panelCollapsed &&
        (!showAllLeague ? (
          <div className="space-y-4">
            {/* 1. Matches awaiting the signed-in player's confirmation */}
            {filteredNeedsMyConfirmation.length > 0 && (
              <div className="space-y-2">
                <CollapsibleSectionHeader
                  title={
                    lang === 'es'
                      ? `Requiere tu confirmación (${filteredNeedsMyConfirmation.length})`
                      : `Awaiting Your Confirmation (${filteredNeedsMyConfirmation.length})`
                  }
                  collapsed={collapsedSections.confirm}
                  onToggle={() => toggleSection('confirm')}
                  toneClass="text-amber-400"
                  isLight={isLight}
                />
                {!collapsedSections.confirm &&
                  filteredNeedsMyConfirmation.map((mt) => (
                    <div
                      key={mt.id}
                      className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${surfaceBg}`}
                    >
                      <div>
                        <p className="font-bold text-sm">
                          {getMember(mt.homeId)?.gamertag}{' '}
                          <span className="text-emerald-400 mx-1">
                            {mt.homeScore} - {mt.awayScore}
                          </span>{' '}
                          {getMember(mt.awayId)?.gamertag}
                        </p>
                        <p className={`text-[11px] ${mutedText}`}>
                          {lang === 'es' ? `Jornada ${mt.gw}` : `Matchday ${mt.gw}`} •{' '}
                          {lang === 'es'
                            ? `Enviado por ${mt.submittedBy}`
                            : `Submitted by ${mt.submittedBy}`}
                          {mt.submittedAt
                            ? ` • ${formatDateTimeInTimezone(
                                mt.submittedAt,
                                viewerTimezone || currentUser?.timezone || detectLocalTimezone(),
                                lang
                              )}`
                            : ''}
                          {mt.uploadIp ? ` • IP: ${mt.uploadIp}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {(mt.proofUrl || mt.proofLoaded === false) && (
                          <button
                            type="button"
                            onClick={() => onViewProof(mt)}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                              isLight
                                ? 'border-slate-300 hover:bg-slate-100'
                                : 'border-slate-700 hover:bg-slate-800'
                            }`}
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                            {lang === 'es' ? 'Ver Prueba' : 'View Proof'}
                          </button>
                        )}
                        {isAdmin && onEditMatch && (
                          <button
                            type="button"
                            onClick={() => onEditMatch(mt)}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                              isLight
                                ? 'border-slate-300 hover:bg-slate-100'
                                : 'border-slate-700 hover:bg-slate-800'
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5 text-amber-400" />
                            {lang === 'es' ? 'Editar' : 'Edit'}
                          </button>
                        )}
                        {isRegisteredUser && (
                          <>
                            <button
                              type="button"
                              onClick={() => onConfirmMatch(mt.id, true)}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {lang === 'es' ? 'Confirmar' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onConfirmMatch(mt.id, false)}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                            >
                              <X className="w-3.5 h-3.5" />
                              {lang === 'es' ? 'Disputar' : 'Dispute'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {/* 2. Matches submitted by this player waiting on their opponent */}
            {filteredSubmittedByMe.length > 0 && (
              <div className="space-y-2">
                <CollapsibleSectionHeader
                  title={
                    lang === 'es'
                      ? `Enviados por ti — Esperando rival (${filteredSubmittedByMe.length})`
                      : `Submitted by You — Awaiting Opponent (${filteredSubmittedByMe.length})`
                  }
                  collapsed={collapsedSections.waiting}
                  onToggle={() => toggleSection('waiting')}
                  toneClass={mutedText}
                  isLight={isLight}
                />
                {!collapsedSections.waiting &&
                  filteredSubmittedByMe.map((mt) => (
                    <div
                      key={mt.id}
                      className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${surfaceBg}`}
                    >
                      <div>
                        <p className="font-bold text-sm">
                          {getMember(mt.homeId)?.gamertag}{' '}
                          <span className="text-emerald-400 mx-1">
                            {mt.homeScore} - {mt.awayScore}
                          </span>{' '}
                          {getMember(mt.awayId)?.gamertag}
                        </p>
                        <p className={`text-[11px] flex items-center gap-1 ${mutedText}`}>
                          <Clock className="w-3 h-3 text-amber-400" />
                          {lang === 'es' ? `Jornada ${mt.gw}` : `Matchday ${mt.gw}`} •{' '}
                          {lang === 'es'
                            ? 'Esperando confirmación del rival'
                            : 'Waiting for opponent confirmation'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {(mt.proofUrl || mt.proofLoaded === false) && (
                          <button
                            type="button"
                            onClick={() => onViewProof(mt)}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                              isLight
                                ? 'border-slate-300 hover:bg-slate-100'
                                : 'border-slate-700 hover:bg-slate-800'
                            }`}
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                            {lang === 'es' ? 'Ver Prueba' : 'View Proof'}
                          </button>
                        )}
                        {isAdmin && onEditMatch && (
                          <button
                            type="button"
                            onClick={() => onEditMatch(mt)}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                              isLight
                                ? 'border-slate-300 hover:bg-slate-100'
                                : 'border-slate-700 hover:bg-slate-800'
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5 text-amber-400" />
                            {lang === 'es' ? 'Editar' : 'Edit'}
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => onConfirmMatch(mt.id, true)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white text-xs font-bold transition-colors"
                          >
                            <Shield className="w-3.5 h-3.5" />
                            {lang === 'es' ? 'Aprobar (Admin)' : 'Admin Approve'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {/* 3. Unplayed scheduled fixtures pending for this user's account */}
            {filteredMyUnplayedFixtures.length > 0 && (
              <div className="space-y-2">
                <CollapsibleSectionHeader
                  title={
                    lang === 'es'
                      ? `Tus partidos pendientes por jugar (${filteredMyUnplayedFixtures.length})`
                      : `Your Upcoming Games to Play (${filteredMyUnplayedFixtures.length})`
                  }
                  collapsed={collapsedSections.unplayed}
                  onToggle={() => toggleSection('unplayed')}
                  toneClass={mutedText}
                  isLight={isLight}
                />
                {!collapsedSections.unplayed && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {filteredMyUnplayedFixtures.map((fx) => (
                      <div
                        key={fx.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${surfaceBg}`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold flex items-center gap-1.5 flex-wrap">
                            <span>{getMember(fx.homeId)?.gamertag}</span>
                            <Flag country={getMember(fx.homeId)?.country} />
                            <span className={`font-normal ${mutedText}`}>vs</span>
                            <span>{getMember(fx.awayId)?.gamertag}</span>
                            <Flag country={getMember(fx.awayId)?.country} />
                          </p>
                          <p className={`text-[10px] ${mutedText}`}>
                            {isPlayoffMatchGw(fx.gw)
                              ? formatPlayoffRoundBadge(fx.gw, lang)
                              : lang === 'es'
                                ? `Jornada ${fx.gw}`
                                : `Matchday ${fx.gw}`}{' '}
                            •{' '}
                            {fx.scheduledAt
                              ? `${formatDateTimeInTimezone(
                                  fx.scheduledAt,
                                  viewerTimezone || currentUser?.timezone || detectLocalTimezone(),
                                  lang
                                )} (${
                                  fx.scheduleStatus === 'confirmed'
                                    ? lang === 'es'
                                      ? 'Confirmado'
                                      : 'Confirmed'
                                    : lang === 'es'
                                      ? 'Propuesto'
                                      : 'Proposed'
                                })`
                              : fx.date}
                          </p>
                          {fx.scheduleNote && (
                            <p className={`text-[10px] italic truncate ${mutedText}`}>
                              &ldquo;{fx.scheduleNote}&rdquo;
                            </p>
                          )}
                        </div>
                        {isRegisteredUser && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {onOpenScheduleFixture && (
                              <button
                                type="button"
                                onClick={() => onOpenScheduleFixture(fx)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600 text-sky-400 hover:text-white text-[11px] font-bold transition-colors"
                              >
                                <Calendar className="w-3 h-3" />
                                {fx.scheduledAt
                                  ? lang === 'es'
                                    ? 'Horario'
                                    : 'Reschedule'
                                  : lang === 'es'
                                    ? 'Programar'
                                    : 'Schedule'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenSubmitForFixture(fx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                            >
                              <Upload className="w-3 h-3" />
                              {lang === 'es' ? 'Enviar Resultado' : 'Submit Result'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {totalMyPending === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={`text-xs ${mutedText}`}>
                  {lang === 'es'
                    ? 'No tienes partidos ni confirmaciones pendientes en esta liga.'
                    : 'You have no pending games or confirmations in this league.'}
                </p>
                {totalAllLeague > 0 && (
                  <button
                    type="button"
                    onClick={() => setScope('all')}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 text-[11px] font-bold transition-colors"
                  >
                    {lang === 'es'
                      ? `Ver Toda la Liga (${totalAllLeague})`
                      : `View All League (${totalAllLeague})`}
                  </button>
                )}
              </div>
            ) : (
              filteredMyTotal === 0 &&
              hasActiveFilter && (
                <div className={`py-4 text-center space-y-2 text-xs ${mutedText}`}>
                  <p>
                    {lang === 'es'
                      ? 'No se encontraron partidos pendientes con este filtro.'
                      : 'No pending games match your current filter.'}
                  </p>
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-3 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 text-[11px] font-bold transition-colors"
                  >
                    {lang === 'es' ? 'Mostrar todos' : 'Clear filters'}
                  </button>
                </div>
              )
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {totalAllLeague === 0 ? (
              <p className={`text-xs ${mutedText}`}>
                {lang === 'es'
                  ? 'No hay partidos pendientes ni resultados esperando confirmación en la liga.'
                  : 'No pending games or submitted matches awaiting confirmation across the league.'}
              </p>
            ) : filteredAllLeagueTotal === 0 && hasActiveFilter ? (
              <div className={`py-4 text-center space-y-2 text-xs ${mutedText}`}>
                <p>
                  {lang === 'es'
                    ? 'No se encontraron partidos de la liga con este filtro.'
                    : 'No league games match your current filter.'}
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-3 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 text-[11px] font-bold transition-colors"
                >
                  {lang === 'es' ? 'Mostrar todos' : 'Clear filters'}
                </button>
              </div>
            ) : (
              <>
                {filteredAllPendingMatches.length > 0 && (
                  <div className="space-y-2">
                    <CollapsibleSectionHeader
                      title={
                        lang === 'es'
                          ? `Resultados esperando confirmación (${filteredAllPendingMatches.length})`
                          : `Awaiting Confirmation Across League (${filteredAllPendingMatches.length})`
                      }
                      collapsed={collapsedSections.allLeague}
                      onToggle={() => toggleSection('allLeague')}
                      toneClass="text-amber-400"
                      isLight={isLight}
                    />
                    {!collapsedSections.allLeague &&
                      filteredAllPendingMatches.map((mt) => {
                        const isInvolved =
                          currentUser &&
                          (mt.homeId === currentUser.id || mt.awayId === currentUser.id);
                        const canReview =
                          isRegisteredUser &&
                          (isAdmin || (isInvolved && mt.submittedBy !== currentUser?.gamertag));

                        return (
                          <div
                            key={mt.id}
                            className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${surfaceBg}`}
                          >
                            <div>
                              <p className="font-bold text-sm">
                                {getMember(mt.homeId)?.gamertag}{' '}
                                <span className="text-emerald-400 mx-1">
                                  {mt.homeScore} - {mt.awayScore}
                                </span>{' '}
                                {getMember(mt.awayId)?.gamertag}
                              </p>
                              <p className={`text-[11px] ${mutedText}`}>
                                {lang === 'es' ? `Jornada ${mt.gw}` : `Matchday ${mt.gw}`} •{' '}
                                {lang === 'es'
                                  ? `Enviado por ${mt.submittedBy}`
                                  : `Submitted by ${mt.submittedBy}`}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {(mt.proofUrl || mt.proofLoaded === false) && (
                                <button
                                  type="button"
                                  onClick={() => onViewProof(mt)}
                                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                                    isLight
                                      ? 'border-slate-300 hover:bg-slate-100'
                                      : 'border-slate-700 hover:bg-slate-800'
                                  }`}
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                                  {lang === 'es' ? 'Ver Prueba' : 'View Proof'}
                                </button>
                              )}
                              {isAdmin && onEditMatch && (
                                <button
                                  type="button"
                                  onClick={() => onEditMatch(mt)}
                                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                                    isLight
                                      ? 'border-slate-300 hover:bg-slate-100'
                                      : 'border-slate-700 hover:bg-slate-800'
                                  }`}
                                >
                                  <Pencil className="w-3.5 h-3.5 text-amber-400" />
                                  {lang === 'es' ? 'Editar' : 'Edit'}
                                </button>
                              )}
                              {canReview && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onConfirmMatch(mt.id, true)}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    {lang === 'es' ? 'Confirmar' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onConfirmMatch(mt.id, false)}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    {lang === 'es' ? 'Disputar' : 'Dispute'}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}

                {filteredAllUnplayedFixtures.length > 0 && (
                  <div className="space-y-2">
                    <CollapsibleSectionHeader
                      title={
                        lang === 'es'
                          ? `Partidos sin jugar de la liga (${filteredAllUnplayedFixtures.length})`
                          : `All League Unplayed Games (${filteredAllUnplayedFixtures.length})`
                      }
                      collapsed={collapsedSections.allUnplayed}
                      onToggle={() => toggleSection('allUnplayed')}
                      toneClass={mutedText}
                      isLight={isLight}
                    />
                    {!collapsedSections.allUnplayed && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {filteredAllUnplayedFixtures.map((fx) => {
                          const canSubmitThis =
                            isRegisteredUser &&
                            (isAdmin ||
                              fx.homeId === currentUser?.id ||
                              fx.awayId === currentUser?.id);
                          return (
                            <div
                              key={fx.id}
                              className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${surfaceBg}`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold flex items-center gap-1.5 flex-wrap">
                                  <span>{getMember(fx.homeId)?.gamertag}</span>
                                  <Flag country={getMember(fx.homeId)?.country} />
                                  <span className={`font-normal ${mutedText}`}>vs</span>
                                  <span>{getMember(fx.awayId)?.gamertag}</span>
                                  <Flag country={getMember(fx.awayId)?.country} />
                                </p>
                                <p className={`text-[10px] ${mutedText}`}>
                                  {isPlayoffMatchGw(fx.gw)
                                    ? formatPlayoffRoundBadge(fx.gw, lang)
                                    : lang === 'es'
                                      ? `Jornada ${fx.gw}`
                                      : `Matchday ${fx.gw}`}{' '}
                                  •{' '}
                                  {fx.scheduledAt
                                    ? `${formatDateTimeInTimezone(
                                        fx.scheduledAt,
                                        viewerTimezone ||
                                          currentUser?.timezone ||
                                          detectLocalTimezone(),
                                        lang
                                      )} (${
                                        fx.scheduleStatus === 'confirmed'
                                          ? lang === 'es'
                                            ? 'Confirmado'
                                            : 'Confirmed'
                                          : lang === 'es'
                                            ? 'Propuesto'
                                            : 'Proposed'
                                      })`
                                    : fx.date}
                                </p>
                                {fx.scheduleNote && (
                                  <p className={`text-[10px] italic truncate ${mutedText}`}>
                                    &ldquo;{fx.scheduleNote}&rdquo;
                                  </p>
                                )}
                              </div>
                              {canSubmitThis && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {onOpenScheduleFixture && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenScheduleFixture(fx)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600 text-sky-400 hover:text-white text-[11px] font-bold transition-colors"
                                    >
                                      <Calendar className="w-3 h-3" />
                                      {fx.scheduledAt
                                        ? lang === 'es'
                                          ? 'Horario'
                                          : 'Reschedule'
                                        : lang === 'es'
                                          ? 'Programar'
                                          : 'Schedule'}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onOpenSubmitForFixture(fx)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                                  >
                                    <Upload className="w-3 h-3" />
                                    {lang === 'es' ? 'Enviar Resultado' : 'Submit Result'}
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        ))}
    </div>
  );
}

export default PendingGamesPanel;
