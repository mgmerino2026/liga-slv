import React, { useState } from 'react';
import { BarChart3, ChevronDown, ChevronUp } from 'lucide-react';
import Flag from './Flag';
import { ClubCrest } from './TeamSquadModal';
import { useFcTeamsCatalog } from '../lib/fcTeamsCatalog';

export function StandingsTable({
  standings,
  leagueTitle = '',
  leagueSeason = '',
  isActiveLeague = true,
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

  return (
    <div className={`p-5 rounded-2xl border ${collapsed ? '' : 'space-y-4'} ${surfaceBg}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h2 className="font-bold text-base flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {leagueTitle
                ? leagueTitle
                : lang === 'es'
                  ? 'Tabla de Posiciones'
                  : 'League Standings'}
            </span>
          </h2>
          {leagueSeason && (
            <span className={`text-xs font-semibold ${mutedText}`}>
              • {leagueSeason}
            </span>
          )}
          {leagueTitle && isActiveLeague && (
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 text-[10px] font-black uppercase">
              {lang === 'es' ? 'Activa' : 'Active View'}
            </span>
          )}
          {collapsed && standings.length > 0 && (
            <span className={`text-[11px] font-semibold ${mutedText}`}>
              • {standings.length} {lang === 'es' ? 'jugadores' : 'players'}
              {leader ? ` · #1 ${leader.gamertag} (${leader.pts} pts)` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
              {lang === 'es' ? 'Ver Partidos de Esta Liga' : 'Switch to League'}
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
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] table-fixed text-left">
            <colgroup>
              <col className="w-[4%]" />
              <col className="w-[28%]" />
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
                <th className="py-2.5 pr-2">#</th>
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
                  return (
                    <tr
                      key={row.id}
                      onDoubleClick={() => onInspectMember(row.id)}
                      title={
                        lang === 'es'
                          ? 'Doble clic para ver estadísticas'
                          : 'Double-click to inspect player stats'
                      }
                      className={`border-b transition-colors cursor-pointer ${
                        isLight
                          ? 'border-slate-100 hover:bg-slate-50'
                          : 'border-slate-800/60 hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-3 pr-2 font-bold text-slate-400 tabular-nums">
                        {idx + 1}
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
                          <span className="truncate">{row.gamertag}</span>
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
                      <td className="py-3 px-2 text-center text-emerald-400 font-bold tabular-nums">
                        {row.w}
                      </td>
                      <td className="py-3 px-2 text-center text-amber-400 font-semibold tabular-nums">
                        {row.d}
                      </td>
                      <td className="py-3 px-2 text-center text-rose-400 font-semibold tabular-nums">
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
                      <td className="py-3 px-2 text-center text-base font-black text-emerald-400 tabular-nums">
                        {row.pts}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default StandingsTable;
