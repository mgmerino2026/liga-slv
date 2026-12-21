import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  ShieldAlert,
  X,
} from 'lucide-react';
import Flag from './Flag';
import { FULL_MATCH_MINUTES } from '../lib/earlyQuit';

export function PlayerMatchAlerts({
  alertMatches = [],
  currentUser,
  leagues = [],
  getMember,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onGoToMatch,
  onViewProof,
  onConfirmMatch,
  onDismissAlert,
}) {
  const [collapsed, setCollapsed] = useState(false);

  if (!currentUser || !Array.isArray(alertMatches) || alertMatches.length === 0) {
    return null;
  }

  const leagueNameById = new Map((leagues || []).map((lg) => [lg.id, lg.name]));

  const isReportedQuitterForUser = (mt) => {
    if (!mt?.earlyQuit || !currentUser) return false;
    return (
      (mt.quitSide === 'home' && String(mt.homeId) === String(currentUser.id)) ||
      (mt.quitSide === 'away' && String(mt.awayId) === String(currentUser.id))
    );
  };

  // Sort urgent red alerts (reported as early quitter) first, then pending, then newest
  const sortedAlerts = [...alertMatches].sort((a, b) => {
    const aRed = isReportedQuitterForUser(a) ? 1 : 0;
    const bRed = isReportedQuitterForUser(b) ? 1 : 0;
    if (aRed !== bRed) return bRed - aRed;
    const aPending = a.status === 'pending' ? 1 : 0;
    const bPending = b.status === 'pending' ? 1 : 0;
    if (aPending !== bPending) return bPending - aPending;
    return String(b.submittedAt || b.date || '').localeCompare(
      String(a.submittedAt || a.date || '')
    );
  });

  const urgentCount = sortedAlerts.filter(isReportedQuitterForUser).length;
  const hasUrgent = urgentCount > 0;

  const containerTone = hasUrgent
    ? isLight
      ? 'border-rose-300 bg-rose-50/95'
      : 'border-rose-500/50 bg-rose-500/10'
    : isLight
      ? 'border-amber-300 bg-amber-50/90'
      : 'border-amber-500/45 bg-amber-500/10';

  const iconBoxTone = hasUrgent
    ? isLight
      ? 'bg-rose-100 text-rose-700'
      : 'bg-rose-500/20 text-rose-400'
    : isLight
      ? 'bg-amber-100 text-amber-700'
      : 'bg-amber-500/20 text-amber-400';

  const titleTone = hasUrgent
    ? isLight
      ? 'text-rose-800'
      : 'text-rose-300'
    : isLight
      ? 'text-amber-900'
      : 'text-amber-300';

  const toggleTone = hasUrgent
    ? isLight
      ? 'border-rose-300 bg-white hover:bg-rose-50 text-rose-800'
      : 'border-rose-500/35 bg-slate-950/60 hover:bg-slate-900 text-rose-200'
    : isLight
      ? 'border-amber-300 bg-white hover:bg-amber-50 text-amber-900'
      : 'border-amber-500/35 bg-slate-950/60 hover:bg-slate-900 text-amber-200';

  return (
    <div
      role="alert"
      className={`p-4 sm:p-5 rounded-2xl border ${containerTone} ${
        collapsed ? '' : 'space-y-3.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBoxTone}`}
          >
            {hasUrgent ? (
              <ShieldAlert className="w-5 h-5" />
            ) : (
              <BellRing className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className={`text-sm font-black ${titleTone}`}>
              {hasUrgent
                ? lang === 'es'
                  ? `Alerta Urgente: Se reportó abandono temprano (${sortedAlerts.length})`
                  : `Urgent Alert: Early Quit Reported Against You (${sortedAlerts.length})`
                : lang === 'es'
                  ? `Resultados Enviados para tu Revisión (${sortedAlerts.length})`
                  : `Match Results Submitted for Your Review (${sortedAlerts.length})`}
            </p>
            <p className={`text-xs ${mutedText}`}>
              {hasUrgent
                ? lang === 'es'
                  ? 'Tu rival reportó que abandonaste el partido antes de terminar. Haz clic en el partido para revisar la prueba, aprobar o rechazar el resultado.'
                  : 'Your opponent reported that you left a match early with penalty goals applied. Click the match below to inspect the proof, confirm, or dispute it.'
                : lang === 'es'
                  ? 'Tu rival envió resultados de tus partidos. Haz clic en cualquier alerta para ir directamente al juego y revisar la prueba.'
                  : 'Your opponent submitted results for your fixture. Click any alert below to jump directly to that game and review the proof.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={!collapsed}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors shrink-0 ${toggleTone}`}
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
          {sortedAlerts.map((mt) => {
            const homeMember = getMember(mt.homeId);
            const awayMember = getMember(mt.awayId);
            const homeName = homeMember?.gamertag || mt.homeId;
            const awayName = awayMember?.gamertag || mt.awayId;
            const isRedAlert = isReportedQuitterForUser(mt);
            const isPending = mt.status === 'pending';
            const leagueName = leagueNameById.get(mt.leagueId) || '';
            const minutesLeft = Math.max(
              0,
              FULL_MATCH_MINUTES - (Number(mt.quitMinute) || 0)
            );
            const opponentName =
              String(mt.homeId) === String(currentUser.id) ? awayName : homeName;

            const cardBorderClass = isRedAlert
              ? isLight
                ? 'border-rose-300 bg-white'
                : 'border-rose-500/50 bg-rose-950/35'
              : surfaceBg;

            return (
              <div
                key={mt.id}
                className={`p-3.5 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${cardBorderClass}`}
              >
                <button
                  type="button"
                  onClick={() => onGoToMatch?.(mt)}
                  className="text-left space-y-1 min-w-0 flex-1 group focus:outline-none"
                >
                  <div className="flex items-center gap-1.5 flex-wrap text-sm font-black">
                    <span className="group-hover:underline">
                      {homeName}
                    </span>
                    {homeMember && <Flag country={homeMember.country} />}
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-xs tabular-nums ${
                        isRedAlert
                          ? isLight
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-rose-500/20 text-rose-300'
                          : isLight
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {mt.homeScore} - {mt.awayScore}
                    </span>
                    <span className="group-hover:underline">
                      {awayName}
                    </span>
                    {awayMember && <Flag country={awayMember.country} />}
                    <span
                      className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${
                        isPending
                          ? isRedAlert
                            ? 'bg-rose-600 text-white'
                            : 'bg-amber-500/20 text-amber-400'
                          : 'bg-emerald-500/15 text-emerald-400'
                      }`}
                    >
                      {isPending
                        ? lang === 'es'
                          ? 'Pendiente de Revisión'
                          : 'Needs Verification'
                        : lang === 'es'
                          ? 'Nuevo Resultado'
                          : 'Result Submitted'}
                    </span>
                  </div>

                  {isRedAlert ? (
                    <p
                      className={`text-xs font-extrabold flex items-center gap-1.5 flex-wrap ${
                        isLight ? 'text-rose-700' : 'text-rose-400'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {lang === 'es'
                          ? `${mt.submittedBy || opponentName} reportó que abandonaste al min ${mt.quitMinute}' (${minutesLeft} min restantes) · +${mt.penaltyGoals} ${
                              mt.penaltyGoals === 1 ? 'gol' : 'goles'
                            } de penalización`
                          : `${mt.submittedBy || opponentName} reported you left early at ${mt.quitMinute}' (${minutesLeft} min left) · +${mt.penaltyGoals} penalty ${
                              mt.penaltyGoals === 1 ? 'goal' : 'goals'
                            } awarded`}
                      </span>
                    </p>
                  ) : (
                    <p className={`text-xs font-semibold ${mutedText}`}>
                      {lang === 'es'
                        ? `El partido ${homeName} vs ${awayName} fue enviado por ${mt.submittedBy || opponentName}. Haz clic para revisar los resultados.`
                        : `Fixture ${homeName} vs ${awayName} was submitted by ${mt.submittedBy || opponentName}. Click to review the results.`}
                    </p>
                  )}

                  <p className={`text-[11px] flex items-center gap-1.5 flex-wrap ${mutedText}`}>
                    <span>
                      {leagueName ? `${leagueName} · ` : ''}
                      {lang === 'es' ? `Jornada ${mt.gw}` : `Matchday ${mt.gw}`}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 font-bold ${
                        isRedAlert
                          ? isLight
                            ? 'text-rose-700'
                            : 'text-rose-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      · {lang === 'es' ? 'Ir al partido' : 'Go to match'}
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </p>
                </button>

                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => onGoToMatch?.(mt)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                      isRedAlert
                        ? isLight
                          ? 'border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800'
                          : 'border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200'
                        : isLight
                          ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                          : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    {lang === 'es' ? 'Revisar Juego' : 'Review Match'}
                  </button>

                  {(mt.proofUrl || mt.proofLoaded === false) && onViewProof && (
                    <button
                      type="button"
                      onClick={() => onViewProof(mt, sortedAlerts)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                        isLight
                          ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                          : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5 text-sky-400" />
                      {lang === 'es' ? 'Prueba' : 'Proof'}
                    </button>
                  )}

                  {isPending && onConfirmMatch ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onConfirmMatch(mt.id, true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {lang === 'es' ? 'Aprobar' : 'Approve'}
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
                    onDismissAlert && (
                      <button
                        type="button"
                        onClick={() => onDismissAlert(mt.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                          isLight
                            ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-600'
                            : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        {lang === 'es' ? 'Entendido' : 'Got it'}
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

export default PlayerMatchAlerts;
