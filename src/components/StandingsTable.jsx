import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Medal,
  Scale,
  Trophy,
} from 'lucide-react';
import DivisionBadge from './DivisionBadge';
import Flag from './Flag';
import { ClubCrest } from './TeamSquadModal';
import { useFcTeamsCatalog } from '../lib/fcTeamsCatalog';

export function StandingsTable({
  standings,
  leagueTitle = '',
  leagueSeason = '',
  leagueStatus = 'active',
  isActiveLeague = true,
  isHybridPlayoffs = false,
  playoffQualification = null,
  currentUserId = null,
  onOpenSeasonOutcome = null,
  defaultCollapsed = false,
  onSelectLeague,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onInspectMember,
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const { findTeamByName } = useFcTeamsCatalog();
  const leader = standings[0];
  const hasAnyTeam = standings.some((row) => Boolean(row.team));
  const totalDeductedPlayers = standings.filter((row) => (row.penaltyPts || 0) > 0).length;
  const hasAppliedDeductions = totalDeductedPlayers > 0;
  const myDeductionRow =
    currentUserId && hasAppliedDeductions
      ? standings.find(
          (row) => String(row.id) === String(currentUserId) && (row.penaltyPts || 0) > 0
        ) || null
      : null;

  const winText = isLight ? 'text-emerald-700' : 'text-emerald-400';
  const drawText = isLight ? 'text-amber-700' : 'text-amber-400';
  const lossText = isLight ? 'text-rose-700' : 'text-rose-400';
  const playInText = isLight ? 'text-sky-700 font-black' : 'text-sky-400 font-black';

  const firstPlaceRowBg = isLight
    ? 'bg-gradient-to-r from-yellow-200/75 via-amber-100/75 to-yellow-50/60 hover:from-yellow-200/95 hover:via-amber-100/90 hover:to-yellow-100/75 shadow-[inset_0_1px_0_rgba(245,158,11,0.35),inset_0_-1px_0_rgba(245,158,11,0.28)]'
    : 'bg-gradient-to-r from-[#ffd84d]/[0.24] via-[#facc15]/[0.15] to-[#fde047]/[0.06] hover:from-[#ffd84d]/[0.32] hover:via-[#facc15]/[0.22] hover:to-[#fde047]/[0.11] shadow-[inset_0_1px_0_rgba(255,224,102,0.38),inset_0_-1px_0_rgba(255,216,77,0.24)]';
  const secondPlaceRowBg = isLight
    ? 'bg-slate-200/65 hover:bg-slate-200/90'
    : 'bg-slate-400/[0.11] hover:bg-slate-400/[0.17]';
  const playInRowBg = isLight
    ? 'bg-sky-50/65 hover:bg-sky-100/70'
    : 'bg-sky-500/[0.06] hover:bg-sky-500/[0.12]';
  const standardRowBg = isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-800/50';
  const rowBorder = isLight ? 'border-slate-100' : 'border-slate-800/60';

  const firstPlaceText = isLight
    ? 'text-amber-600 font-black'
    : 'text-[#ffe066] font-black drop-shadow-[0_0_8px_rgba(255,216,77,0.45)]';
  const firstPlaceNameText = isLight ? 'text-slate-950' : 'text-[#fff4bf]';
  const secondPlaceText = isLight ? 'text-slate-700 font-black' : 'text-slate-200 font-black';

  const seedByMemberId = React.useMemo(() => {
    const map = new Map();
    if (playoffQualification?.seeds) {
      playoffQualification.seeds.forEach((s) => map.set(String(s.id), s));
    }
    return map;
  }, [playoffQualification]);

  const getRowTone = (idx, rowId) => {
    if (isHybridPlayoffs && seedByMemberId.size > 0) {
      const seedInfo = seedByMemberId.get(String(rowId));
      if (seedInfo?.seed === 1) return firstPlaceRowBg;
      if (seedInfo?.seed === 2) return secondPlaceRowBg;
      if (seedInfo && seedInfo.seed >= 3 && seedInfo.seed <= 6) return playInRowBg;
      return standardRowBg;
    }
    if (idx === 0) return firstPlaceRowBg;
    if (idx === 1) return secondPlaceRowBg;
    if (isHybridPlayoffs && idx >= 2 && idx <= 5) return playInRowBg;
    return standardRowBg;
  };

  const getRankLabel = (idx, rowId) => {
    if (isHybridPlayoffs) {
      const seedInfo = seedByMemberId.size > 0 ? seedByMemberId.get(String(rowId)) : null;
      const effectiveSeed = seedInfo ? seedInfo.seed : idx + 1;
      if (effectiveSeed === 1 || effectiveSeed === 2) {
        return lang === 'es' ? 'Pase Directo a Semifinal (BYE)' : 'Direct Semifinal Bye';
      }
      if (effectiveSeed >= 3 && effectiveSeed <= 6) {
        return lang === 'es' ? 'Zona de Play-In (#3–#6)' : 'Play-In Qualification (#3–#6)';
      }
      return '';
    }
    if (idx === 0) {
      return lang === 'es' ? '1.° Lugar · Premio' : '1st Place · Prize';
    }
    if (idx === 1) {
      return lang === 'es' ? '2.° Lugar · Premio' : '2nd Place · Prize';
    }
    return '';
  };

  return (
    <div className={`p-3 sm:p-5 rounded-2xl border ${collapsed ? '' : 'space-y-3 sm:space-y-4'} ${surfaceBg}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <h2 className="font-bold text-sm sm:text-base flex items-center gap-2">
            <BarChart3 className={`w-4 h-4 shrink-0 ${winText}`} />
            <span className="truncate">
              {leagueTitle
                ? leagueTitle
                : lang === 'es'
                  ? 'Tabla de Posiciones'
                  : 'League Standings'}
            </span>
          </h2>
          {leagueSeason && (
            <span className={`text-xs font-semibold ${mutedText}`}>
              · {leagueSeason}
            </span>
          )}
          {leagueTitle && isActiveLeague && (
            <span className={`text-[11px] font-extrabold uppercase tracking-wider ${winText}`}>
              · {lang === 'es' ? 'Activa' : 'Active'}
            </span>
          )}
          {!collapsed && standings.length > 0 && (
            isHybridPlayoffs ? (
              <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className={mutedText} aria-hidden="true">·</span>
                <span className={`inline-flex items-center gap-1 ${firstPlaceText}`}>
                  <Trophy className="w-3 h-3 shrink-0" />
                  <span>{lang === 'es' ? '#1–#2 Semifinal (BYE)' : '#1–#2 Semifinal Bye'}</span>
                </span>
                <span className={mutedText} aria-hidden="true">·</span>
                <span className={`inline-flex items-center gap-1 ${playInText}`}>
                  <span>{lang === 'es' ? '#3–#6 Play-In' : '#3–#6 Play-In'}</span>
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                <span className={mutedText} aria-hidden="true">·</span>
                <span className={`inline-flex items-center gap-1 ${firstPlaceText}`}>
                  <Trophy className="w-3 h-3 shrink-0" />
                  <span>{lang === 'es' ? '1.°' : '1st'}</span>
                </span>
                <span className={mutedText} aria-hidden="true">&amp;</span>
                <span className={`inline-flex items-center gap-1 ${secondPlaceText}`}>
                  <Medal className="w-3 h-3 shrink-0" />
                  <span>{lang === 'es' ? '2.°' : '2nd'}</span>
                </span>
                <span className={mutedText}>
                  {lang === 'es' ? 'Premios' : 'Prize Spots'}
                </span>
              </span>
            )
          )}
          {collapsed && standings.length > 0 && (
            <span className={`text-[11px] font-semibold ${mutedText}`}>
              · {standings.length} {lang === 'es' ? 'jugadores' : 'players'}
              {leader ? ` · #1 ${leader.gamertag} (${leader.pts} pts)` : ''}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenSeasonOutcome && standings.length > 0 && (
            <button
              type="button"
              onClick={onOpenSeasonOutcome}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                hasAppliedDeductions
                  ? isLight
                    ? 'border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700'
                    : 'border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300'
                  : isLight
                    ? 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800'
                    : 'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300'
              }`}
            >
              <Scale className="w-3.5 h-3.5 shrink-0" />
              <span>
                {hasAppliedDeductions
                  ? lang === 'es'
                    ? 'Ver Deducciones'
                    : 'View Deductions'
                  : leagueStatus === 'completed'
                    ? lang === 'es'
                      ? 'Resultado Final'
                      : 'Final Outcome'
                    : lang === 'es'
                      ? 'Resultado Esperado'
                      : 'Expected Outcome'}
              </span>
            </button>
          )}
          {leagueTitle && !isActiveLeague && onSelectLeague && (
            <button
              type="button"
              onClick={onSelectLeague}
              className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                isLight
                  ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                  : 'border-slate-700 hover:bg-slate-800 text-slate-200'
              }`}
            >
              {lang === 'es' ? 'Ver Liga' : 'Switch League'}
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

      {!collapsed && hasAppliedDeductions && (
        <div
          className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
            myDeductionRow
              ? isLight
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
              : isLight
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                myDeductionRow ? 'text-rose-400' : 'text-amber-400'
              }`}
            />
            <div className="min-w-0 space-y-0.5">
              {myDeductionRow ? (
                <>
                  <p className="font-black">
                    {lang === 'es'
                      ? `Ajuste de Cierre: Se dedujeron -${myDeductionRow.penaltyPts} pt(s) a tu puntaje (${myDeductionRow.basePts} → ${myDeductionRow.pts} pts)`
                      : `Final Season Adjustment: -${myDeductionRow.penaltyPts} pt(s) deducted from your total (${myDeductionRow.basePts} → ${myDeductionRow.pts} pts)`}
                  </p>
                  {myDeductionRow.penaltyItems?.length > 0 && (
                    <p className="text-[11px] opacity-90">
                      {lang === 'es' ? 'Partidos sin completar: ' : 'Uncompleted rivals: '}
                      {myDeductionRow.penaltyItems
                        .map((it) => {
                          const gwTxt =
                            it.gws?.length > 0
                              ? lang === 'es'
                                ? ` (J${it.gws.join(', J')})`
                                : ` (GW ${it.gws.join(', ')})`
                              : '';
                          return `vs ${it.opponentGamertag}${gwTxt}`;
                        })
                        .join(' · ')}
                    </p>
                  )}
                </>
              ) : (
                <p className="font-bold">
                  {lang === 'es'
                    ? `Deducciones oficiales aplicadas a ${totalDeductedPlayers} jugador(es) por partidos sin completar (-1 pt por rival).`
                    : `Official end-of-season deductions applied to ${totalDeductedPlayers} player(s) for unplayed opponents (-1 pt per rival).`}
                </p>
              )}
            </div>
          </div>
          {onOpenSeasonOutcome && (
            <button
              type="button"
              onClick={onOpenSeasonOutcome}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 self-start sm:self-center transition-colors ${
                myDeductionRow
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-amber-600 hover:bg-amber-500 text-white'
              }`}
            >
              {lang === 'es' ? 'Ver Detalle Completo' : 'Inspect All Deductions'}
            </button>
          )}
        </div>
      )}

      {!collapsed && (
        <>
          {/* Mobile Full-Visibility Standings (< md): zero horizontal scrolling, every stat visible */}
          <div className="md:hidden">
            {standings.length === 0 ? (
              <div className={`py-6 text-center text-xs ${mutedText}`}>
                {lang === 'es'
                  ? 'Aún no hay jugadores asignados a esta liga.'
                  : 'No players assigned to this league roster yet.'}
              </div>
            ) : (
              <div>
                <div
                  className={`grid grid-cols-[22px_minmax(0,1fr)_20px_50px_26px_28px] sm:grid-cols-[28px_minmax(0,1fr)_28px_64px_34px_36px] items-center gap-1 sm:gap-2 pb-2 px-1.5 border-b text-[10px] font-bold uppercase tracking-wider ${
                    isLight
                      ? 'border-slate-200 text-slate-500'
                      : 'border-slate-800 text-slate-400'
                  }`}
                >
                  <span>#</span>
                  <span>{lang === 'es' ? 'Jugador' : 'Player'}</span>
                  <span className="text-center">{lang === 'es' ? 'PJ' : 'P'}</span>
                  <span className="text-center">{lang === 'es' ? 'G-E-P' : 'W-D-L'}</span>
                  <span className="text-center">{lang === 'es' ? 'DG' : 'GD'}</span>
                  <span className="text-right font-black">PTS</span>
                </div>

                <div>
                  {standings.map((row, idx) => {
                    const matchedTeam = row.team ? findTeamByName(row.team) : null;
                    const prizeLabel = getRankLabel(idx, row.id);
                    const isPlayInSpot = isHybridPlayoffs && idx >= 2 && idx <= 5;

                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => onInspectMember(row.id)}
                        className={`w-full text-left px-1.5 py-2.5 min-h-[52px] border-b transition-colors active:scale-[0.995] ${rowBorder} ${getRowTone(
                          idx,
                          row.id
                        )}`}
                      >
                        <div className="grid grid-cols-[22px_minmax(0,1fr)_20px_50px_26px_28px] sm:grid-cols-[28px_minmax(0,1fr)_28px_64px_34px_36px] items-center gap-1 sm:gap-2">
                          <span
                            className={`text-xs tabular-nums inline-flex items-center gap-0.5 ${
                              idx === 0
                                ? firstPlaceText
                                : idx === 1
                                  ? secondPlaceText
                                  : isPlayInSpot
                                    ? playInText
                                    : `font-bold ${mutedText}`
                            }`}
                          >
                            {idx === 0 && (
                              <Trophy className="w-3 h-3 shrink-0" aria-hidden="true" />
                            )}
                            {idx === 1 && (
                              <Medal className="w-3 h-3 shrink-0" aria-hidden="true" />
                            )}
                            <span>{idx + 1}</span>
                          </span>

                          <div className="flex items-center gap-1.5 min-w-0">
                            {row.team ? (
                              <span title={row.team} className="shrink-0 inline-flex">
                                <ClubCrest
                                  src={matchedTeam?.crestUrl}
                                  name={row.team}
                                  size="xs"
                                  isLight={isLight}
                                  className="!w-5 !h-5 !p-0.5 !rounded"
                                />
                              </span>
                            ) : hasAnyTeam ? (
                              <span className="w-5 h-5 shrink-0" aria-hidden="true" />
                            ) : null}
                            <span
                              className={`text-[13px] font-bold truncate leading-tight ${
                                idx === 0 ? firstPlaceNameText : ''
                              }`}
                            >
                              {row.gamertag}
                            </span>
                          </div>

                          <span className="text-xs font-medium text-center tabular-nums">
                            {row.p}
                          </span>

                          <span className="text-[11px] font-bold text-center tabular-nums whitespace-nowrap">
                            <span className={winText}>{row.w}</span>
                            <span className={`${mutedText} mx-[1px]`}>-</span>
                            <span className={drawText}>{row.d}</span>
                            <span className={`${mutedText} mx-[1px]`}>-</span>
                            <span className={lossText}>{row.l}</span>
                          </span>

                          <span className="text-xs font-semibold text-center tabular-nums">
                            {row.gd > 0 ? `+${row.gd}` : row.gd}
                          </span>

                          <span className={`text-sm font-black text-right tabular-nums leading-tight ${winText}`}>
                            {row.pts}
                            {(row.penaltyPts || 0) > 0 && (
                              <span className="block text-[9px] font-black text-rose-400">
                                -{row.penaltyPts}
                              </span>
                            )}
                          </span>
                        </div>

                        <div
                          className={`mt-1 pl-[26px] sm:pl-[36px] flex items-center justify-between gap-2 text-[10.5px] tabular-nums ${mutedText}`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="shrink-0 inline-flex">
                              <Flag country={row.country} />
                            </span>
                            {row.division && (
                              <DivisionBadge
                                division={row.division}
                                lang={lang}
                                isLight={isLight}
                                size="xs"
                                compact
                              />
                            )}
                            <span
                              className={`truncate min-w-0 ${
                                !row.team && idx === 0
                                  ? firstPlaceText
                                  : !row.team && idx === 1
                                    ? secondPlaceText
                                    : ''
                              }`}
                            >
                              {row.team || prizeLabel}
                            </span>
                          </div>
                          <span className="shrink-0 whitespace-nowrap font-medium">
                            GF {row.gf} · {lang === 'es' ? 'GC' : 'GA'} {row.ga} · {row.winPct}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <p className={`mt-2.5 text-[11px] ${mutedText}`}>
                  {lang === 'es'
                    ? 'Toca cualquier jugador para ver sus estadísticas completas.'
                    : 'Tap any player row to view full stats.'}
                </p>
              </div>
            )}
          </div>

          {/* Desktop & Tablet Full 11-Column Standings Table (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[700px] table-fixed text-left">
              <colgroup>
                <col className="w-[6%]" />
                <col className="w-[26%]" />
                <col className="w-[7%]" />
                <col className="w-[7%]" />
                <col className="w-[7%]" />
                <col className="w-[7%]" />
                <col className="w-[7.5%]" />
                <col className="w-[7.5%]" />
                <col className="w-[8%]" />
                <col className="w-[8.5%]" />
                <col className="w-[8.5%]" />
              </colgroup>
              <thead>
                <tr
                  className={`border-b text-xs font-bold uppercase tracking-wider ${
                    isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800 text-slate-400'
                  }`}
                >
                  <th className="py-2.5 px-2">#</th>
                  <th className="py-2.5 pr-3">{lang === 'es' ? 'Jugador' : 'Player'}</th>
                  <th
                    className="py-2.5 px-2 text-center"
                    title={lang === 'es' ? 'Partidos Jugados' : 'Games Played'}
                  >
                    {lang === 'es' ? 'PJ' : 'P'}
                  </th>
                  <th
                    className="py-2.5 px-2 text-center"
                    title={lang === 'es' ? 'Ganes' : 'Wins'}
                  >
                    {lang === 'es' ? 'G' : 'W'}
                  </th>
                  <th
                    className="py-2.5 px-2 text-center"
                    title={lang === 'es' ? 'Empates' : 'Draws'}
                  >
                    {lang === 'es' ? 'E' : 'D'}
                  </th>
                  <th
                    className="py-2.5 px-2 text-center"
                    title={lang === 'es' ? 'Perdidos' : 'Losses'}
                  >
                    {lang === 'es' ? 'P' : 'L'}
                  </th>
                  <th
                    className="py-2.5 px-2 text-center"
                    title={lang === 'es' ? 'Goles a Favor' : 'Goals For'}
                  >
                    GF
                  </th>
                  <th
                    className="py-2.5 px-2 text-center"
                    title={lang === 'es' ? 'Goles en Contra' : 'Goals Against'}
                  >
                    {lang === 'es' ? 'GC' : 'GA'}
                  </th>
                  <th
                    className="py-2.5 px-2 text-center"
                    title={lang === 'es' ? 'Diferencia de Goles' : 'Goal Difference'}
                  >
                    {lang === 'es' ? 'DG' : 'GD'}
                  </th>
                  <th
                    className="py-2.5 px-2 text-center"
                    title={lang === 'es' ? 'Porcentaje de Ganes' : 'Win Percentage'}
                  >
                    {lang === 'es' ? '% G' : 'Win%'}
                  </th>
                  <th
                    className="py-2.5 px-2 text-center font-black"
                    title={lang === 'es' ? 'Puntos' : 'Points'}
                  >
                    PTS
                  </th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {standings.length === 0 ? (
                  <tr>
                    <td colSpan={11} className={`py-6 text-center text-xs ${mutedText}`}>
                      {lang === 'es'
                        ? 'Aún no hay jugadores asignados a esta liga.'
                        : 'No players assigned to this league roster yet.'}
                    </td>
                  </tr>
                ) : (
                  standings.map((row, idx) => {
                    const matchedTeam = row.team ? findTeamByName(row.team) : null;
                    const prizeLabel = getRankLabel(idx, row.id);
                    const isPlayInSpot = isHybridPlayoffs && idx >= 2 && idx <= 5;

                    return (
                      <tr
                        key={row.id}
                        onDoubleClick={() => onInspectMember(row.id)}
                        title={
                          prizeLabel
                            ? `${prizeLabel} · ${
                                lang === 'es'
                                  ? 'Doble clic para ver estadísticas'
                                  : 'Double-click to inspect player stats'
                              }`
                            : lang === 'es'
                              ? 'Doble clic para ver estadísticas'
                              : 'Double-click to inspect player stats'
                        }
                        className={`border-b transition-colors cursor-pointer ${rowBorder} ${getRowTone(
                          idx,
                          row.id
                        )}`}
                      >
                        <td
                          className={`py-3 px-2 tabular-nums ${
                            idx === 0
                              ? firstPlaceText
                              : idx === 1
                                ? secondPlaceText
                                : isPlayInSpot
                                  ? playInText
                                  : 'font-bold text-slate-400'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1">
                            {idx === 0 && (
                              <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            {idx === 1 && (
                              <Medal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>{idx + 1}</span>
                          </span>
                        </td>
                        <td className="py-3 pr-3 font-bold">
                          <div className="flex items-center gap-2 min-w-0">
                            {row.team ? (
                              <span title={row.team} className="shrink-0 inline-flex">
                                <ClubCrest
                                  src={matchedTeam?.crestUrl}
                                  name={row.team}
                                  size="xs"
                                  isLight={isLight}
                                  className="!w-6 !h-6 !p-0.5 !rounded-md"
                                />
                              </span>
                            ) : hasAnyTeam ? (
                              <span className="w-6 h-6 shrink-0" aria-hidden="true" />
                            ) : null}
                            <button
                              type="button"
                              onClick={() => onInspectMember(row.id)}
                              className={`truncate text-left hover:underline focus:outline-none ${
                                idx === 0 ? firstPlaceNameText : ''
                              }`}
                            >
                              {row.gamertag}
                            </button>
                            {row.division && (
                              <DivisionBadge
                                division={row.division}
                                lang={lang}
                                isLight={isLight}
                                size="xs"
                              />
                            )}
                            <span className="shrink-0 inline-flex">
                              <Flag country={row.country} />
                            </span>
                            {row.team && (
                              <span
                                title={row.team}
                                className={`text-xs font-normal truncate ${mutedText}`}
                              >
                                ({row.team})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-center font-medium tabular-nums">{row.p}</td>
                        <td className={`py-3 px-2 text-center font-bold tabular-nums ${winText}`}>
                          {row.w}
                        </td>
                        <td className={`py-3 px-2 text-center font-semibold tabular-nums ${drawText}`}>
                          {row.d}
                        </td>
                        <td className={`py-3 px-2 text-center font-semibold tabular-nums ${lossText}`}>
                          {row.l}
                        </td>
                        <td className="py-3 px-2 text-center font-medium tabular-nums">{row.gf}</td>
                        <td className="py-3 px-2 text-center font-medium tabular-nums">{row.ga}</td>
                        <td className="py-3 px-2 text-center font-semibold tabular-nums">
                          {row.gd > 0 ? `+${row.gd}` : row.gd}
                        </td>
                        <td className="py-3 px-2 text-center font-medium tabular-nums">
                          {row.winPct}%
                        </td>
                        <td className={`py-3 px-2 text-center text-base font-black tabular-nums ${winText}`}>
                          <div className="inline-flex items-center justify-center gap-1">
                            <span>{row.pts}</span>
                            {(row.penaltyPts || 0) > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (onOpenSeasonOutcome) {
                                    onOpenSeasonOutcome();
                                  } else {
                                    onInspectMember(row.id);
                                  }
                                }}
                                title={
                                  row.penaltyItems?.length > 0
                                    ? `${lang === 'es' ? 'Deducción por rivales sin completar' : 'Deducted for unplayed opponents'}: ${row.penaltyItems
                                        .map((it) => `vs ${it.opponentGamertag}`)
                                        .join(', ')}`
                                    : lang === 'es'
                                      ? `-${row.penaltyPts} pt(s) deducidos`
                                      : `-${row.penaltyPts} pt(s) deducted`
                                }
                                className="px-1 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-400 text-[10px] font-black leading-none hover:bg-rose-500/25 transition-colors"
                              >
                                -{row.penaltyPts}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export default StandingsTable;
