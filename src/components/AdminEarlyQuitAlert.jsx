import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Pencil,
  ShieldAlert,
  X,
} from 'lucide-react';
import Flag from './Flag';
import { FULL_MATCH_MINUTES } from '../lib/earlyQuit';

export function AdminEarlyQuitAlert({
  flaggedMatches = [],
  leagues = [],
  getMember,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onViewProof,
  onEditMatch,
  onConfirmMatch,
  onMarkReviewed,
}) {
  const [collapsed, setCollapsed] = useState(false);

  if (!Array.isArray(flaggedMatches) || flaggedMatches.length === 0) {
    return null;
  }

  const leagueNameById = new Map((leagues || []).map((lg) => [lg.id, lg.name]));

  return (
    <div
      role="alert"
      className={`p-4 sm:p-5 rounded-2xl border ${
        isLight
          ? 'border-rose-300 bg-rose-50/90'
          : 'border-rose-500/45 bg-rose-500/10'
      } ${collapsed ? '' : 'space-y-3.5'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isLight
                ? 'bg-rose-100 text-rose-700'
                : 'bg-rose-500/20 text-rose-400'
            }`}
          >
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p
              className={`text-sm font-black ${
                isLight ? 'text-rose-800' : 'text-rose-300'
              }`}
            >
              {lang === 'es'
                ? `Alerta Admin: Revisión por Abandono Temprano (${flaggedMatches.length})`
                : `Admin Alert: Early Quit Match Review Required (${flaggedMatches.length})`}
            </p>
            <p className={`text-xs ${mutedText}`}>
              {lang === 'es'
                ? 'Se reportó un abandono antes de finalizar el partido con goles de penalización (+1 gol por cada 10 min restantes). Revisa la prueba y aprueba o edita el marcador.'
                : 'A player was reported for quitting early with automatic penalty goals (+1 goal per 10 min remaining). Review proof and approve, edit, or dispute.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={!collapsed}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors shrink-0 ${
            isLight
              ? 'border-rose-300 bg-white hover:bg-rose-50 text-rose-800'
              : 'border-rose-500/35 bg-slate-950/60 hover:bg-slate-900 text-rose-200'
          }`}
        >
          {collapsed ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>{lang === 'es' ? 'Mostrar' : 'Show'}</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>{lang === 'es' ? 'Ocultar' : 'Hide'}</span>
            </>
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="space-y-2.5">
          {flaggedMatches.map((mt) => {
            const homeMember = getMember(mt.homeId);
            const awayMember = getMember(mt.awayId);
            const quitter = mt.quitSide === 'home' ? homeMember : awayMember;
            const beneficiary = mt.quitSide === 'home' ? awayMember : homeMember;
            const minutesLeft = Math.max(
              0,
              FULL_MATCH_MINUTES - (Number(mt.quitMinute) || 0)
            );
            const leagueName = leagueNameById.get(mt.leagueId) || '';

            return (
              <div
                key={mt.id}
                className={`p-3.5 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${surfaceBg}`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap text-sm font-black">
                    <span>{homeMember?.gamertag || mt.homeId}</span>
                    {homeMember && <Flag country={homeMember.country} />}
                    <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-400 font-mono text-xs tabular-nums">
                      {mt.homeScore} - {mt.awayScore}
                    </span>
                    <span>{awayMember?.gamertag || mt.awayId}</span>
                    {awayMember && <Flag country={awayMember.country} />}
                  </div>

                  <p className="text-xs font-bold text-amber-400 flex items-center gap-1.5 flex-wrap">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {lang === 'es'
                        ? `${quitter?.gamertag || 'Jugador'} abandonó al min ${mt.quitMinute}' (${minutesLeft} min restantes) → +${mt.penaltyGoals} ${
                            mt.penaltyGoals === 1 ? 'gol' : 'goles'
                          } para ${beneficiary?.gamertag || 'rival'}`
                        : `${quitter?.gamertag || 'Player'} quit at ${mt.quitMinute}' (${minutesLeft} min left) → +${mt.penaltyGoals} penalty ${
                            mt.penaltyGoals === 1 ? 'goal' : 'goals'
                          } awarded to ${beneficiary?.gamertag || 'opponent'}`}
                    </span>
                  </p>

                  <p className={`text-[11px] ${mutedText}`}>
                    {leagueName ? `${leagueName} · ` : ''}
                    {lang === 'es' ? `Jornada ${mt.gw}` : `Matchday ${mt.gw}`} ·{' '}
                    {lang === 'es'
                      ? `Enviado por ${mt.submittedBy}`
                      : `Submitted by ${mt.submittedBy}`}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  {(mt.proofUrl || mt.proofLoaded === false) && onViewProof && (
                    <button
                      type="button"
                      onClick={() => onViewProof(mt, flaggedMatches)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                        isLight
                          ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                          : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5 text-sky-400" />
                      {lang === 'es' ? 'Ver Prueba' : 'View Proof'}
                    </button>
                  )}

                  {onEditMatch && (
                    <button
                      type="button"
                      onClick={() => onEditMatch(mt)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                        isLight
                          ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                          : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5 text-amber-400" />
                      {lang === 'es' ? 'Editar' : 'Edit'}
                    </button>
                  )}

                  {mt.status === 'pending' && onConfirmMatch ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onConfirmMatch(mt.id, true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {lang === 'es' ? 'Aprobar y Revisar' : 'Approve & Clear'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onConfirmMatch(mt.id, false)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                      >
                        <X className="w-3.5 h-3.5" />
                        {lang === 'es' ? 'Rechazar' : 'Dispute'}
                      </button>
                    </>
                  ) : (
                    onMarkReviewed && (
                      <button
                        type="button"
                        onClick={() => onMarkReviewed(mt)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {lang === 'es' ? 'Marcar Revisado' : 'Mark Reviewed'}
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default AdminEarlyQuitAlert;
