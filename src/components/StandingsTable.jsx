import React from 'react';
import { BarChart3 } from 'lucide-react';
import Flag from './Flag';

export function StandingsTable({
  standings,
  leagueTitle = '',
  leagueSeason = '',
  isActiveLeague = true,
  onSelectLeague,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onInspectMember,
}) {
  return (
    <div className={`p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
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
        </div>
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
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className={`border-b ${isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800 text-slate-400'}`}>
              <th className="py-2 pr-3">#</th>
              <th className="py-2 pr-3">{lang === 'es' ? 'Jugador' : 'Player'}</th>
              <th className="py-2 px-2 text-center">P</th>
              <th className="py-2 px-2 text-center">W</th>
              <th className="py-2 px-2 text-center">D</th>
              <th className="py-2 px-2 text-center">L</th>
              <th className="py-2 px-2 text-center">GF</th>
              <th className="py-2 px-2 text-center">GA</th>
              <th className="py-2 px-2 text-center">GD</th>
              <th className="py-2 px-2 text-center">Win%</th>
              <th className="py-2 px-2 text-center font-black">PTS</th>
            </tr>
          </thead>
          <tbody>
            {standings.length === 0 ? (
              <tr>
                <td colSpan={11} className={`py-4 text-center text-xs ${mutedText}`}>
                  {lang === 'es'
                    ? 'Aún no hay jugadores asignados a esta liga.'
                    : 'No players assigned to this league roster yet.'}
                </td>
              </tr>
            ) : (
              standings.map((row, idx) => (
                <tr
                  key={row.id}
                  onDoubleClick={() => onInspectMember(row.id)}
                  title={lang === 'es' ? 'Doble clic para ver estadísticas' : 'Double-click to inspect player stats'}
                  className={`border-b transition-colors cursor-pointer ${
                    isLight ? 'border-slate-100 hover:bg-slate-50' : 'border-slate-800/60 hover:bg-slate-800/50'
                  }`}
                >
                  <td className="py-2.5 pr-3 font-bold text-slate-400">{idx + 1}</td>
                  <td className="py-2.5 pr-3 font-bold flex items-center gap-2">
                    <span>{row.gamertag}</span>
                    <Flag country={row.country} />
                    {row.team && <span className={`text-[10px] font-normal ${mutedText}`}>({row.team})</span>}
                  </td>
                  <td className="py-2.5 px-2 text-center">{row.p}</td>
                  <td className="py-2.5 px-2 text-center text-emerald-400 font-bold">{row.w}</td>
                  <td className="py-2.5 px-2 text-center text-amber-400">{row.d}</td>
                  <td className="py-2.5 px-2 text-center text-rose-400">{row.l}</td>
                  <td className="py-2.5 px-2 text-center">{row.gf}</td>
                  <td className="py-2.5 px-2 text-center">{row.ga}</td>
                  <td className="py-2.5 px-2 text-center">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                  <td className="py-2.5 px-2 text-center">{row.winPct}%</td>
                  <td className="py-2.5 px-2 text-center font-black text-emerald-400">{row.pts}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default StandingsTable;
