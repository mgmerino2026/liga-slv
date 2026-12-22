import React, { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  GitBranch,
  Send,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { formatLeagueFormatSummary } from '../lib/stats';

function formatFlag(country) {
  if (country === 'SV') return '🇸🇻';
  if (country === 'US') return '🇺🇸';
  return '🌎';
}

function BracketPlayerRow({
  player,
  seed,
  teamName,
  isWinner,
  isLoser,
  isByeSlot,
  isTbd,
  tbdLabel = '',
  legsCount,
  leg1Score,
  leg2Score,
  aggScore,
  isPending,
  onSelectMember,
  lang,
  isLight,
}) {
  const rowHighlight = isWinner
    ? 'bg-emerald-500/12'
    : isLoser
      ? 'opacity-55'
      : '';

  const legBoxCls = isLight
    ? 'bg-slate-100 border-slate-200 text-slate-600'
    : 'bg-slate-950/70 border-slate-800/80 text-slate-400';

  const neutralScoreCls = isLight
    ? 'bg-slate-100 border-slate-300 text-slate-900'
    : 'bg-slate-950 border-slate-700 text-slate-200';

  const winnerScoreCls = isLight
    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700'
    : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300';

  const pendingScoreCls = isLight
    ? 'bg-amber-500/15 border-amber-500/40 text-amber-700'
    : 'bg-amber-500/15 border-amber-500/35 text-amber-300';

  return (
    <div
      className={`flex items-center justify-between gap-2 px-3 py-2 transition-colors ${rowHighlight}`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span
          className={`w-5 shrink-0 text-[10px] font-mono text-center tabular-nums ${
            isLight ? 'text-slate-500' : 'text-slate-500'
          }`}
        >
          {seed ? `#${seed}` : '—'}
        </span>

        {isByeSlot ? (
          <span className="text-[11px] font-bold uppercase tracking-wide text-amber-400">
            {lang === 'es' ? 'BYE → Semifinal' : 'BYE → Semifinal'}
          </span>
        ) : isTbd || !player ? (
          <span className="text-xs italic text-slate-500 truncate">
            {tbdLabel || (lang === 'es' ? 'Por definir' : 'TBD')}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onSelectMember?.(player.id)}
            className="min-w-0 flex-1 text-left group flex items-center gap-1.5"
          >
            <span className="text-xs shrink-0">{formatFlag(player.country)}</span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-xs font-semibold truncate group-hover:text-emerald-400 transition-colors ${
                    isWinner
                      ? isLight
                        ? 'text-slate-950'
                        : 'text-white'
                      : isLight
                        ? 'text-slate-800'
                        : 'text-slate-100'
                  }`}
                >
                  {player.gamertag}
                </span>
                {isWinner && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
              </div>
              {teamName && (
                <div className="text-[10px] text-slate-500 truncate">{teamName}</div>
              )}
            </div>
          </button>
        )}
      </div>

      {/* Score columns */}
      {!isByeSlot && !isTbd && (
        <div className="flex items-center gap-1 shrink-0 font-mono tabular-nums">
          {legsCount === 2 ? (
            <>
              <span
                className={`w-6 text-center text-[11px] py-0.5 rounded border ${legBoxCls}`}
                title={lang === 'es' ? 'Ida' : 'Leg 1'}
              >
                {leg1Score !== null ? leg1Score : '·'}
              </span>
              <span
                className={`w-6 text-center text-[11px] py-0.5 rounded border ${legBoxCls}`}
                title={lang === 'es' ? 'Vuelta' : 'Leg 2'}
              >
                {leg2Score !== null ? leg2Score : '·'}
              </span>
              <span
                className={`w-7 text-center text-xs font-bold py-0.5 rounded border ${
                  isWinner
                    ? winnerScoreCls
                    : isPending
                      ? pendingScoreCls
                      : neutralScoreCls
                }`}
                title={lang === 'es' ? 'Global' : 'Aggregate'}
              >
                {aggScore !== null ? aggScore : '—'}
              </span>
            </>
          ) : (
            <span
              className={`w-7 text-center text-xs font-bold py-0.5 rounded border ${
                isWinner
                  ? winnerScoreCls
                  : isPending
                    ? pendingScoreCls
                    : neutralScoreCls
              }`}
            >
              {leg1Score !== null ? leg1Score : '—'}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default function TournamentBracketView({
  league,
  bracket,
  members = [],
  currentUser,
  isAdmin,
  lang = 'en',
  isLight = false,
  surfaceBg = 'bg-slate-900 border-slate-800',
  mutedText = 'text-slate-400',
  onSelectMember,
  onSubmitFixture,
  onOpenSchedule,
  onGenerateFixtures,
  onCompleteLeague,
  onStartPlayoffs,
  onUnlockPlayoffs,
  onTogglePlayoffSeedingMode,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [confirmingStart, setConfirmingStart] = useState(false);
  const [startingPlayoffs, setStartingPlayoffs] = useState(false);

  if (!league) return null;

  const memberMap = new Map(members.map((m) => [String(m.id), m]));
  const isHybrid = Boolean(bracket?.isHybridPlayoffs);
  const isProjected = Boolean(isHybrid && bracket?.isProjected);
  const isReseed = bracket?.seedingMode === 'reseed';
  const effectiveChampionId =
    !isProjected ? league.championId || bracket?.championId || null : null;
  const championMember = effectiveChampionId
    ? memberMap.get(String(effectiveChampionId))
    : null;
  const isCompleted = league.status === 'completed';

  const canActOnTie = (tie) => {
    if (isCompleted || isProjected) return false;
    if (isAdmin) return true;
    if (!currentUser) return false;
    return (
      String(currentUser.id) === String(tie.playerAId) ||
      String(currentUser.id) === String(tie.playerBId)
    );
  };

  // Semifinal seeding mode can be toggled freely until any semifinal match is played
  const semifinalHasMatches = Boolean(
    isHybrid &&
      bracket?.rounds?.[1]?.ties?.some((t) => Boolean(t.leg1Match || t.leg2Match))
  );
  const canToggleSeedingMode = Boolean(
    isAdmin && isHybrid && !isCompleted && !semifinalHasMatches && onTogglePlayoffSeedingMode
  );

  const projectedSeeds = bracket?.qualification?.qualifiedSeeds || [];

  const handleConfirmStartPlayoffs = async () => {
    if (!onStartPlayoffs || startingPlayoffs) return;
    setStartingPlayoffs(true);
    try {
      const ok = await onStartPlayoffs(league.id);
      if (ok !== false) {
        setConfirmingStart(false);
      }
    } finally {
      setStartingPlayoffs(false);
    }
  };

  return (
    <div className={`border rounded-2xl overflow-hidden ${surfaceBg}`}>
      {/* Header */}
      <div
        className={`px-4 sm:px-5 py-4 ${collapsed ? '' : 'border-b'} flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isLight ? 'border-slate-200' : 'border-slate-800'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <GitBranch
              className={`w-4 h-4 shrink-0 ${isHybrid ? 'text-amber-400' : 'text-emerald-400'}`}
            />
            <h2 className="text-sm sm:text-base font-bold tracking-tight">
              {isHybrid
                ? isProjected
                  ? lang === 'es'
                    ? 'Cuadro de Playoffs Top 6 (Vista Previa en Vivo)'
                    : 'Top-6 Playoff Bracket (Live Projected Picture)'
                  : lang === 'es'
                    ? 'Playoffs Oficiales — Top 6'
                    : 'Official Playoffs — Top 6 Bracket'
                : lang === 'es'
                  ? 'Llaves del Torneo'
                  : 'Tournament Bracket'}
            </h2>
            {isHybrid && (
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                  isProjected
                    ? 'text-sky-400 bg-sky-500/10 border-sky-500/30'
                    : 'text-amber-400 bg-amber-500/15 border-amber-500/35'
                }`}
              >
                {isProjected
                  ? lang === 'es'
                    ? 'Fase de Liga Activa'
                    : 'League Phase Active'
                  : lang === 'es'
                    ? 'Playoffs en Curso'
                    : 'Playoffs Live'}
              </span>
            )}
            <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded-md">
              {formatLeagueFormatSummary(league, lang)}
            </span>
          </div>
          <p className={`text-xs mt-1 ${mutedText}`}>
            {isHybrid
              ? isProjected
                ? lang === 'es'
                  ? '#1 y #2 descansan directo a Semifinales (Bye) · #3 vs #6 y #4 vs #5 disputan el Play-In. El cuadro se actualiza en vivo según la tabla.'
                  : '#1 & #2 receive a direct Semifinal Bye · #3 vs #6 and #4 vs #5 face off in the Play-In. Updates live with the standings table.'
                : isReseed
                  ? lang === 'es'
                    ? 'Playoffs fijados (Top 6) · Semifinales Re-Sembradas: #1 enfrenta al peor clasificado restante y #2 al mejor restante.'
                    : 'Playoffs locked (Top 6) · Re-Seeded Semifinals: #1 plays the lowest remaining seed and #2 plays the highest.'
                  : lang === 'es'
                    ? 'Playoffs fijados (Top 6) · Semifinales Fijas: #1 vs Ganador (#4 vs #5) y #2 vs Ganador (#3 vs #6).'
                    : 'Playoffs locked (Top 6) · Fixed Semifinals: #1 vs Winner (#4 vs #5) and #2 vs Winner (#3 vs #6).'
              : bracket?.valid
                ? lang === 'es'
                  ? `Cuadro de ${bracket.bracketSize} puestos · Los ganadores avanzan automáticamente al aprobarse el marcador.`
                  : `${bracket.bracketSize}-slot knockout tree · Winners advance automatically once match results are approved.`
                : lang === 'es'
                  ? 'Inscribe al menos 2 jugadores para construir las llaves.'
                  : 'Enroll at least 2 players to build the knockout bracket.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {/* Admin Fixed vs Re-Seeded quick switcher */}
          {canToggleSeedingMode && (
            <div
              className={`inline-flex rounded-xl border p-0.5 text-[11px] font-bold ${
                isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-950 border-slate-700'
              }`}
            >
              <button
                type="button"
                onClick={() => onTogglePlayoffSeedingMode(league.id, 'fixed')}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  !isReseed
                    ? 'bg-emerald-600 text-white'
                    : mutedText
                }`}
              >
                {lang === 'es' ? 'Semis Fijas' : 'Fixed Semis'}
              </button>
              <button
                type="button"
                onClick={() => onTogglePlayoffSeedingMode(league.id, 'reseed')}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  isReseed
                    ? 'bg-amber-600 text-white'
                    : mutedText
                }`}
              >
                {lang === 'es' ? 'Re-Siembra' : 'Re-Seeded'}
              </button>
            </div>
          )}

          {/* Admin Start Playoffs CTA (during League Phase) */}
          {isAdmin && isHybrid && isProjected && !isCompleted && bracket?.valid && onStartPlayoffs && (
            <button
              type="button"
              onClick={() => {
                setCollapsed(false);
                setConfirmingStart((prev) => !prev);
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-lg shadow-amber-900/20"
            >
              <Trophy className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Iniciar Playoffs (Fijar Top 6)' : 'Start Playoffs (Lock Top 6)'}
            </button>
          )}

          {/* Admin Unlock Playoffs CTA (only before any playoff matches are submitted) */}
          {isAdmin &&
            isHybrid &&
            !isProjected &&
            !isCompleted &&
            !bracket?.hasAnyPlayoffMatches &&
            onUnlockPlayoffs && (
              <button
                type="button"
                onClick={() => onUnlockPlayoffs(league.id)}
                className={`px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                  isLight
                    ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                    : 'border-slate-700 hover:bg-slate-800 text-slate-300'
                }`}
              >
                {lang === 'es' ? 'Volver a Fase de Liga' : 'Unlock League Phase'}
              </button>
            )}

          {isAdmin && !isCompleted && !isProjected && bracket?.readyFixturesToGenerate > 0 && onGenerateFixtures && (
            <button
              type="button"
              onClick={() => onGenerateFixtures(league.id)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {lang === 'es'
                ? `Generar Partidos (+${bracket.readyFixturesToGenerate})`
                : `Generate Fixtures (+${bracket.readyFixturesToGenerate})`}
            </button>
          )}

          {isAdmin && !isCompleted && !isProjected && bracket?.championId && onCompleteLeague && (
            <button
              type="button"
              onClick={() => onCompleteLeague(league.id, bracket.championId)}
              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <Crown className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Coronar Campeón' : 'Crown Champion'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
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

      {/* Inline Start Playoffs Confirmation Drawer */}
      {!collapsed && confirmingStart && isAdmin && isHybrid && isProjected && (
        <div
          className={`px-4 sm:px-5 py-3.5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isLight
              ? 'bg-amber-50 border-amber-200 text-slate-900'
              : 'bg-amber-500/10 border-amber-500/30 text-slate-100'
          }`}
        >
          <div className="space-y-1 text-xs">
            <p className="font-black text-amber-400">
              {lang === 'es'
                ? '¿Confirmar inicio de Playoffs con estos 6 clasificados?'
                : 'Confirm starting Playoffs with these Top 6 seeds?'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {projectedSeeds.map((row) => (
                <span
                  key={row.id}
                  className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                    row.playoffSeed <= 2
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                      : isLight
                        ? 'border-slate-300 bg-white text-slate-800'
                        : 'border-slate-700 bg-slate-900 text-slate-200'
                  }`}
                >
                  #{row.playoffSeed} {row.gamertag}
                  {row.playoffSeed <= 2 ? ' (BYE)' : ''}
                </span>
              ))}
            </div>
            <p className={`text-[11px] ${mutedText}`}>
              {lang === 'es'
                ? 'Esto fijará las posiciones del Top 6 y generará automáticamente los partidos de Play-In (#4 vs #5 y #3 vs #6).'
                : 'This locks the Top-6 seeds and immediately generates the Play-In fixtures (#4 vs #5 and #3 vs #6).'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={startingPlayoffs}
              onClick={handleConfirmStartPlayoffs}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold"
            >
              {startingPlayoffs
                ? lang === 'es'
                  ? 'Iniciando...'
                  : 'Starting...'
                : lang === 'es'
                  ? 'Confirmar e Iniciar Playoffs'
                  : 'Confirm & Start Playoffs'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingStart(false)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold ${
                isLight ? 'border-slate-300 bg-white' : 'border-slate-700 bg-slate-900'
              }`}
            >
              {lang === 'es' ? 'Cancelar' : 'Cancel'}
            </button>
          </div>
        </div>
      )}

      {/* Body */}
      {!collapsed && (!bracket?.valid ? (
        <div className="p-8 text-center">
          <Trophy className={`w-8 h-8 mx-auto mb-2 ${mutedText}`} />
          <p className="text-sm font-semibold">
            {lang === 'es'
              ? 'Se necesitan al menos 2 jugadores en este torneo.'
              : 'At least 2 enrolled players are required for a bracket.'}
          </p>
          <p className={`text-xs mt-1 ${mutedText}`}>
            {lang === 'es'
              ? 'Agrega participantes desde el Panel Admin para generar las llaves.'
              : 'Add participants from Admin Controls to seed and generate the bracket.'}
          </p>
        </div>
      ) : (
        <div className="p-4 sm:p-5 overflow-x-auto">
          <div className="flex items-stretch gap-5 min-w-max">
            {bracket.rounds.map((round) => (
              <div
                key={`round-${round.roundIndex}`}
                className="w-[272px] sm:w-[288px] flex flex-col shrink-0"
              >
                {/* Round Column Header */}
                <div
                  className={`mb-3 px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                    isLight
                      ? 'bg-slate-50 border-slate-200'
                      : 'bg-slate-950/80 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider">
                      {lang === 'es' ? round.nameEs : round.nameEn}
                    </div>
                    <div className={`text-[10px] font-mono mt-0.5 ${mutedText}`}>
                      {isHybrid
                        ? round.legsCount === 2
                          ? lang === 'es'
                            ? 'Ida y Vuelta · Marcador Global'
                            : 'Home & Away · Aggregate'
                          : lang === 'es'
                            ? 'Partido Único'
                            : 'Single Knockout'
                        : round.legsCount === 2
                          ? lang === 'es'
                            ? `Ida y Vuelta · J${round.leg1Gw}–J${round.leg2Gw}`
                            : `2 Legs · GW ${round.leg1Gw}–${round.leg2Gw}`
                          : lang === 'es'
                            ? `Partido Único · J${round.leg1Gw}`
                            : `Single Game · GW ${round.leg1Gw}`}
                    </div>
                  </div>
                  {round.isFinal && (
                    <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                </div>

                {/* Ties Stack */}
                <div className="flex-1 flex flex-col justify-around gap-3.5">
                  {round.ties.map((tie) => {
                    const actionable = canActOnTie(tie);
                    const leg1Playable =
                      actionable &&
                      tie.leg1Fixture &&
                      !tie.leg1Match;
                    const leg2Playable =
                      actionable &&
                      tie.legsCount === 2 &&
                      tie.leg2Fixture &&
                      !tie.leg2Match;

                    const borderStyle = tie.isFinal
                      ? 'border-amber-500/40'
                      : tie.isTied
                        ? 'border-amber-500/45'
                        : tie.winnerId && !tie.isBye
                          ? 'border-emerald-500/35'
                          : isLight
                            ? 'border-slate-200'
                            : 'border-slate-800';

                    return (
                      <div
                        key={tie.id}
                        className={`rounded-xl border overflow-hidden ${
                          isLight ? 'bg-white' : 'bg-slate-950/60'
                        } ${borderStyle}`}
                      >
                        {/* Tie Micro-Header for 2-leg legend */}
                        {tie.legsCount === 2 && !tie.isBye && tie.playerAId && tie.playerBId && (
                          <div
                            className={`px-3 py-1 border-b flex items-center justify-between text-[10px] font-mono ${
                              isLight
                                ? 'bg-slate-50 border-slate-200 text-slate-500'
                                : 'bg-slate-900/70 border-slate-800/70 text-slate-500'
                            }`}
                          >
                            <span>
                              {lang === 'es' ? `Llave ${tie.tieIndex + 1}` : `Tie ${tie.tieIndex + 1}`}
                            </span>
                            <div className="flex items-center gap-1">
                              <span className="w-6 text-center">{lang === 'es' ? 'IDA' : 'L1'}</span>
                              <span className="w-6 text-center">{lang === 'es' ? 'VTA' : 'L2'}</span>
                              <span
                                className={`w-7 text-center font-semibold ${
                                  isLight ? 'text-slate-700' : 'text-slate-300'
                                }`}
                              >
                                {lang === 'es' ? 'GLB' : 'AGG'}
                              </span>
                            </div>
                          </div>
                        )}

                        <div
                          className={`divide-y ${
                            isLight ? 'divide-slate-200' : 'divide-slate-800/70'
                          }`}
                        >
                          <BracketPlayerRow
                            player={tie.playerA}
                            seed={tie.seedA}
                            teamName={tie.playerAId ? league.teamNames?.[tie.playerAId] : ''}
                            isWinner={Boolean(tie.winnerId && tie.winnerId === tie.playerAId)}
                            isLoser={Boolean(tie.loserId && tie.loserId === tie.playerAId)}
                            isByeSlot={tie.isBye && !tie.playerAId}
                            isTbd={!tie.isBye && !tie.playerAId}
                            tbdLabel={
                              tie.tbdLabelA
                                ? lang === 'es'
                                  ? tie.tbdLabelA.es
                                  : tie.tbdLabelA.en
                                : ''
                            }
                            legsCount={tie.legsCount}
                            leg1Score={tie.leg1ScoreA}
                            leg2Score={tie.leg2ScoreA}
                            aggScore={tie.aggA}
                            isPending={tie.hasPending}
                            onSelectMember={onSelectMember}
                            lang={lang}
                            isLight={isLight}
                          />
                          <BracketPlayerRow
                            player={tie.playerB}
                            seed={tie.seedB}
                            teamName={tie.playerBId ? league.teamNames?.[tie.playerBId] : ''}
                            isWinner={Boolean(tie.winnerId && tie.winnerId === tie.playerBId)}
                            isLoser={Boolean(tie.loserId && tie.loserId === tie.playerBId)}
                            isByeSlot={tie.isBye && !tie.playerBId}
                            isTbd={!tie.isBye && !tie.playerBId}
                            tbdLabel={
                              tie.tbdLabelB
                                ? lang === 'es'
                                  ? tie.tbdLabelB.es
                                  : tie.tbdLabelB.en
                                : ''
                            }
                            legsCount={tie.legsCount}
                            leg1Score={tie.leg1ScoreB}
                            leg2Score={tie.leg2ScoreB}
                            aggScore={tie.aggB}
                            isPending={tie.hasPending}
                            onSelectMember={onSelectMember}
                            lang={lang}
                            isLight={isLight}
                          />
                        </div>

                        {/* Contextual Tie Footer */}
                        {(tie.isTied ||
                          tie.hasPending ||
                          leg1Playable ||
                          leg2Playable ||
                          (tie.status === 'ready' && !tie.isBye)) && (
                          <div
                            className={`px-3 py-1.5 border-t flex flex-wrap items-center justify-between gap-1.5 ${
                              isLight
                                ? 'bg-slate-50 border-slate-200'
                                : 'bg-slate-900/50 border-slate-800/70'
                            }`}
                          >
                            {tie.isTied ? (
                              <div className="flex items-center gap-1.5 text-[10px] text-amber-400 font-medium">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>
                                  {lang === 'es'
                                    ? 'Empate: edita el marcador tras tiempo extra/penales'
                                    : 'Tied: edit score to include ET/penalties winner'}
                                </span>
                              </div>
                            ) : tie.hasPending ? (
                              <div className="flex items-center gap-1 text-[10px] text-amber-400 font-medium">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>
                                  {lang === 'es'
                                    ? 'Pendiente de aprobación'
                                    : 'Pending verification'}
                                </span>
                              </div>
                            ) : tie.status === 'ready' ? (
                              <span className={`text-[10px] ${mutedText}`}>
                                {lang === 'es'
                                  ? 'Listo para generar partido'
                                  : 'Ready to generate fixture'}
                              </span>
                            ) : (
                              <span className={`text-[10px] ${mutedText}`}>
                                {tie.legsCount === 2
                                  ? lang === 'es'
                                    ? 'Partidos activos'
                                    : 'Active legs'
                                  : lang === 'es'
                                    ? 'Partido activo'
                                    : 'Active match'}
                              </span>
                            )}

                            {(leg1Playable || leg2Playable) && (
                              <div className="flex items-center gap-1 ml-auto">
                                {leg1Playable && (
                                  <>
                                    {onOpenSchedule && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenSchedule(tie.leg1Fixture)}
                                        title={
                                          lang === 'es'
                                            ? 'Agendar Ida'
                                            : tie.legsCount === 2
                                              ? 'Schedule Leg 1'
                                              : 'Schedule Match'
                                        }
                                        className={`p-1 rounded-md transition-colors ${
                                          isLight
                                            ? 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                                        }`}
                                      >
                                        <CalendarClock className="w-3 h-3" />
                                      </button>
                                    )}
                                    {onSubmitFixture && (
                                      <button
                                        type="button"
                                        onClick={() => onSubmitFixture(tie.leg1Fixture)}
                                        className="px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-400 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                                      >
                                        <Send className="w-2.5 h-2.5" />
                                        {tie.legsCount === 2
                                          ? lang === 'es'
                                            ? 'Ida'
                                            : 'Leg 1'
                                          : lang === 'es'
                                            ? 'Reportar'
                                            : 'Submit'}
                                      </button>
                                    )}
                                  </>
                                )}
                                {leg2Playable && (
                                  <>
                                    {onOpenSchedule && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenSchedule(tie.leg2Fixture)}
                                        title={
                                          lang === 'es' ? 'Agendar Vuelta' : 'Schedule Leg 2'
                                        }
                                        className={`p-1 rounded-md transition-colors ${
                                          isLight
                                            ? 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                                        }`}
                                      >
                                        <CalendarClock className="w-3 h-3" />
                                      </button>
                                    )}
                                    {onSubmitFixture && (
                                      <button
                                        type="button"
                                        onClick={() => onSubmitFixture(tie.leg2Fixture)}
                                        className="px-2 py-0.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-400 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                                      >
                                        <Send className="w-2.5 h-2.5" />
                                        {lang === 'es' ? 'Vuelta' : 'Leg 2'}
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Champion Showcase Column */}
            <div className="w-[220px] flex flex-col shrink-0">
              <div className="mb-3 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                    {lang === 'es' ? 'Campeón' : 'Champion'}
                  </div>
                  <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                    {isCompleted
                      ? lang === 'es'
                        ? 'Torneo Finalizado'
                        : 'Tournament Complete'
                      : lang === 'es'
                        ? 'Ganador de la Final'
                        : 'Final Winner'}
                  </div>
                </div>
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
              </div>

              <div className="flex-1 flex flex-col justify-center">
                <div
                  className={`rounded-2xl p-5 text-center border ${
                    championMember
                      ? 'bg-amber-500/10 border-amber-500/35'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 border-dashed'
                        : 'bg-slate-950/50 border-slate-800 border-dashed'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center ${
                      championMember
                        ? 'bg-amber-500/20 border border-amber-400/40 text-amber-400'
                        : isLight
                          ? 'bg-white border border-slate-200 text-slate-400'
                          : 'bg-slate-900 border border-slate-800 text-slate-600'
                    }`}
                  >
                    <Trophy className="w-6 h-6" />
                  </div>
                  {championMember ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onSelectMember?.(championMember.id)}
                        className="text-base font-bold hover:text-amber-400 transition-colors inline-flex items-center gap-1.5"
                      >
                        <span>{formatFlag(championMember.country)}</span>
                        <span>{championMember.gamertag}</span>
                      </button>
                      {league.teamNames?.[championMember.id] && (
                        <div className="text-xs text-amber-400 mt-0.5">
                          {league.teamNames[championMember.id]}
                        </div>
                      )}
                      <div className={`text-[11px] mt-2 ${mutedText}`}>
                        {league.name} · {league.season}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-xs font-semibold">
                        {lang === 'es' ? 'Aún por coronar' : 'Awaiting Champion'}
                      </div>
                      <p className={`text-[11px] mt-1 ${mutedText}`}>
                        {lang === 'es'
                          ? 'El ganador de la Final aparecerá aquí automáticamente.'
                          : 'The Final winner will be crowned here automatically.'}
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
