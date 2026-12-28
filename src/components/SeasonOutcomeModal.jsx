import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Medal,
  Minus,
  Scale,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import Flag from './Flag';
import { computeExpectedSeasonOutcome } from '../lib/stats';

export function SeasonOutcomeModal({
  open,
  league,
  matches = [],
  fixtures = [],
  members = [],
  currentUser = null,
  isAdmin = false,
  lang = 'en',
  isLight = false,
  surfaceBg = '',
  mutedText = '',
  onConfirmCompleteSeason,
  onSaveSeasonOutcome,
  onInspectMember,
  onClose,
}) {
  const isCompleted = league?.status === 'completed';
  const existingOutcome = league?.seasonOutcome || null;

  const [applyDeductions, setApplyDeductions] = useState(true);
  const [exemptKeys, setExemptKeys] = useState([]);
  const [expandedIds, setExpandedIds] = useState({});
  const [showOnlyAffected, setShowOnlyAffected] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !league) return;
    if (existingOutcome?.applied) {
      setApplyDeductions(existingOutcome.deductionsEnabled !== false);
      setExemptKeys(Array.isArray(existingOutcome.exemptKeys) ? existingOutcome.exemptKeys : []);
    } else {
      setApplyDeductions(league.noShowPenalty !== false);
      setExemptKeys([]);
    }
    setShowOnlyAffected(false);
    setCopiedSummary(false);
    setSaving(false);
    // Auto-expand current user's row if they have deductions
    if (currentUser?.id) {
      setExpandedIds({ [String(currentUser.id)]: true });
    } else {
      setExpandedIds({});
    }
  }, [open, league?.id, existingOutcome, league, currentUser?.id]);

  const outcome = useMemo(() => {
    if (!open || !league) return null;
    return computeExpectedSeasonOutcome(league, matches, fixtures, members, {
      applyDeductions,
      exemptKeys,
    });
  }, [open, league, matches, fixtures, members, applyDeductions, exemptKeys]);

  if (!open || !league || !outcome) return null;

  const myRow = currentUser
    ? outcome.rows.find((r) => String(r.id) === String(currentUser.id)) || null
    : null;

  const displayedRows = showOnlyAffected
    ? outcome.rows.filter((r) => r.unplayedOpponents.length > 0)
    : outcome.rows;

  const toggleExpand = (memberId) => {
    const key = String(memberId);
    setExpandedIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleExemptKey = (exemptKey) => {
    if (!isAdmin) return;
    setExemptKeys((prev) =>
      prev.includes(exemptKey)
        ? prev.filter((k) => k !== exemptKey)
        : [...prev, exemptKey]
    );
  };

  const handleCopySummary = async () => {
    const lines = [];
    const header =
      lang === 'es'
        ? `📊 ${league.name} (${league.season}) — ${
            isCompleted ? 'Resultado Final y Deducciones' : 'Proyección de Tabla Final'
          }`
        : `📊 ${league.name} (${league.season}) — ${
            isCompleted ? 'Final Table & Point Deductions' : 'Expected Final Table Outcome'
          }`;
    lines.push(header);
    if (league.endDate) {
      lines.push(
        lang === 'es' ? `Fecha de cierre: ${league.endDate}` : `Deadline: ${league.endDate}`
      );
    }
    lines.push('');

    outcome.rows.forEach((row) => {
      const penTag =
        row.deductedPoints > 0
          ? ` (${row.basePts} - ${row.deductedPoints} = ${row.finalPts} pts)`
          : ` (${row.finalPts} pts)`;
      lines.push(`#${row.projectedRank} ${row.gamertag}${penTag}`);
    });

    const affected = outcome.rows.filter((r) => r.deductedPoints > 0);
    if (affected.length > 0) {
      lines.push('');
      lines.push(
        lang === 'es'
          ? '⚠️ Detalle de deducciones (-1 pt por rival sin completar):'
          : '⚠️ Point Deductions Breakdown (-1 pt per unplayed opponent):'
      );
      affected.forEach((row) => {
        const rivals = row.unplayedOpponents
          .filter((op) => !op.exempt && op.pointsDeducted > 0)
          .map((op) => {
            const gwPart =
              op.gws.length > 0
                ? lang === 'es'
                  ? ` [J${op.gws.join(', J')}]`
                  : ` [GW ${op.gws.join(', ')}]`
                : '';
            return `${op.opponentGamertag}${gwPart}`;
          })
          .join(', ');
        lines.push(`• ${row.gamertag} (-${row.deductedPoints} pts): ${rivals}`);
      });
    } else {
      lines.push('');
      lines.push(
        lang === 'es'
          ? '✅ Sin deducciones pendientes.'
          : '✅ No point deductions applied.'
      );
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2400);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  const handleConfirmComplete = async () => {
    if (!isAdmin || !onConfirmCompleteSeason || saving) return;
    setSaving(true);
    try {
      const champId = outcome.projectedChampion?.id || '';
      const ok = await onConfirmCompleteSeason(
        league,
        champId,
        outcome.seasonOutcomePayload
      );
      if (ok) {
        onClose?.();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDeductionsOnly = async () => {
    if (!isAdmin || !onSaveSeasonOutcome || saving) return;
    setSaving(true);
    try {
      const champId = outcome.projectedChampion?.id || '';
      const ok = await onSaveSeasonOutcome(
        league,
        outcome.seasonOutcomePayload,
        champId
      );
      if (ok) {
        onClose?.();
      }
    } finally {
      setSaving(false);
    }
  };

  const cardBg = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-950/60 border-slate-800';

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surfaceBg}`}
      >
        {/* Header */}
        <div
          className={`p-4 sm:p-5 border-b flex items-start justify-between gap-3 ${
            isLight ? 'border-slate-200' : 'border-slate-800'
          }`}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-black flex items-center gap-2">
                <Scale className="w-5 h-5 text-amber-400 shrink-0" />
                <span>
                  {isCompleted
                    ? lang === 'es'
                      ? 'Resultado Final y Deducciones Oficiales'
                      : 'Final Table & Official Point Deductions'
                    : lang === 'es'
                      ? 'Revisar Resultado Esperado de Temporada'
                      : 'Review Expected Season Outcome'}
                </span>
              </h3>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                  isCompleted
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                    : 'bg-amber-500/15 border-amber-500/35 text-amber-400'
                }`}
              >
                {isCompleted
                  ? lang === 'es'
                    ? 'Temporada Cerrada'
                    : 'Season Completed'
                  : lang === 'es'
                    ? 'Vista Previa en Vivo'
                    : 'Live Projection'}
              </span>
            </div>
            <p className={`mt-1 text-xs ${mutedText}`}>
              {league.name} · {league.season}
              {league.endDate
                ? lang === 'es'
                  ? ` · Fecha límite: ${league.endDate}`
                  : ` · Deadline: ${league.endDate}`
                : ''}
              {' · '}
              {lang === 'es'
                ? 'Regla 6: -1 pt por cada rival con partidos sin completar.'
                : 'Rule 6: -1 pt deducted per opponent with uncompleted matches.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'es' ? 'Cerrar' : 'Close'}
            className="p-1.5 rounded-lg hover:bg-slate-800/40 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Pending Unapproved Matches Warning */}
          {outcome.totalPendingMatches > 0 && (
            <div
              className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
              }`}
            >
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">
                  {lang === 'es'
                    ? `Hay ${outcome.totalPendingMatches} partido(s) enviado(s) pendiente(s) de aprobación.`
                    : `There are ${outcome.totalPendingMatches} submitted match(es) still pending approval.`}
                </p>
                <p className="opacity-90">
                  {lang === 'es'
                    ? 'Si apruebas esos partidos antes de cerrar la temporada, esas deducciones desaparecerán automáticamente.'
                    : 'Approving those matches before closing the season will automatically remove their pending deductions.'}
                </p>
              </div>
            </div>
          )}

          {/* Personal Callout for Logged-In Player */}
          {myRow && myRow.unplayedOpponents.length > 0 && (
            <div
              className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                myRow.deductedPoints > 0
                  ? isLight
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                  : cardBg
              }`}
            >
              <div className="space-y-0.5">
                <p className="font-black">
                  {myRow.deductedPoints > 0
                    ? lang === 'es'
                      ? `Tu resumen (${myRow.gamertag}): -${myRow.deductedPoints} pt(s) por ${myRow.deductedPoints} rival(es) sin completar`
                      : `Your summary (${myRow.gamertag}): -${myRow.deductedPoints} pt(s) for ${myRow.deductedPoints} unplayed opponent(s)`
                    : lang === 'es'
                      ? `Tu resumen (${myRow.gamertag}): 0 pts deducidos`
                      : `Your summary (${myRow.gamertag}): 0 pts deducted`}
                </p>
                <p className="opacity-85">
                  {lang === 'es'
                    ? `Puntos actuales: ${myRow.basePts} → Proyectado final: ${myRow.finalPts} (#${myRow.projectedRank}). Toca tu fila abajo para ver exactamente qué partidos faltaron.`
                    : `Current pts: ${myRow.basePts} → Projected final: ${myRow.finalPts} (#${myRow.projectedRank}). Expand your row below to see the exact missing matches.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setExpandedIds((prev) => ({ ...prev, [String(myRow.id)]: true }))
                }
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold shrink-0 self-start sm:self-center"
              >
                {lang === 'es' ? 'Ver Mis Partidos' : 'Show My Games'}
              </button>
            </div>
          )}

          {/* Top Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className={`p-3.5 rounded-xl border ${cardBg}`}>
              <p className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
                {lang === 'es' ? 'Campeón Esperado (#1)' : 'Expected Champion (#1)'}
              </p>
              {outcome.projectedChampion ? (
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-amber-400 flex items-center gap-1.5 truncate">
                      <Trophy className="w-4 h-4 shrink-0" />
                      <span className="truncate">{outcome.projectedChampion.gamertag}</span>
                      <Flag country={outcome.projectedChampion.country} />
                    </p>
                    <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                      {outcome.projectedChampion.finalPts} pts
                      {outcome.projectedChampion.deductedPoints > 0
                        ? ` (${outcome.projectedChampion.basePts} - ${outcome.projectedChampion.deductedPoints})`
                        : ''}
                      {outcome.projectedChampion.rankDelta > 0
                        ? lang === 'es'
                          ? ` · Sube desde #${outcome.projectedChampion.currentRank}`
                          : ` · Moves up from #${outcome.projectedChampion.currentRank}`
                        : ''}
                    </p>
                  </div>
                </div>
              ) : (
                <p className={`mt-1 text-xs ${mutedText}`}>—</p>
              )}
            </div>

            <div className={`p-3.5 rounded-xl border ${cardBg}`}>
              <p className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
                {lang === 'es' ? 'Subcampeón Esperado (#2)' : 'Expected Runner-Up (#2)'}
              </p>
              {outcome.projectedRunnerUp ? (
                <div className="mt-1.5 min-w-0">
                  <p className="text-sm font-black flex items-center gap-1.5 truncate">
                    <Medal className="w-4 h-4 text-slate-300 shrink-0" />
                    <span className="truncate">{outcome.projectedRunnerUp.gamertag}</span>
                    <Flag country={outcome.projectedRunnerUp.country} />
                  </p>
                  <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                    {outcome.projectedRunnerUp.finalPts} pts
                    {outcome.projectedRunnerUp.deductedPoints > 0
                      ? ` (${outcome.projectedRunnerUp.basePts} - ${outcome.projectedRunnerUp.deductedPoints})`
                      : ''}
                    {outcome.projectedRunnerUp.rankDelta !== 0
                      ? lang === 'es'
                        ? ` · Antes #${outcome.projectedRunnerUp.currentRank}`
                        : ` · Was #${outcome.projectedRunnerUp.currentRank}`
                      : ''}
                  </p>
                </div>
              ) : (
                <p className={`mt-1 text-xs ${mutedText}`}>—</p>
              )}
            </div>

            <div className={`p-3.5 rounded-xl border ${cardBg}`}>
              <p className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
                {lang === 'es' ? 'Impacto de Deducciones' : 'Deduction Impact'}
              </p>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-lg font-black text-rose-400 tabular-nums">
                  -{outcome.totalDeductedPoints}
                </span>
                <span className={`text-xs font-semibold ${mutedText}`}>
                  {lang === 'es'
                    ? `pts en ${outcome.totalAffectedPlayers} jugador(es)`
                    : `pts across ${outcome.totalAffectedPlayers} player(s)`}
                </span>
              </div>
              <p className={`text-[10px] mt-0.5 ${mutedText}`}>
                {lang === 'es'
                  ? `Cada serie requiere ${outcome.requiredGamesPerOpponent} partido(s) aprobado(s) por rival.`
                  : `Each rival series requires ${outcome.requiredGamesPerOpponent} approved match(es).`}
              </p>
            </div>
          </div>

          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {isAdmin ? (
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={applyDeductions}
                  onChange={(e) => setApplyDeductions(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <span>
                  {lang === 'es'
                    ? 'Aplicar penalización oficial (-1 pt por rival sin completar)'
                    : 'Apply official penalty (-1 pt per unplayed opponent)'}
                </span>
              </label>
            ) : (
              <span className={`text-xs font-bold ${mutedText}`}>
                {applyDeductions
                  ? lang === 'es'
                    ? 'Penalización activa: -1 pt por cada rival con partidos incompletos'
                    : 'Penalty active: -1 pt per opponent with incomplete matches'
                  : lang === 'es'
                    ? 'Penalización desactivada en este torneo'
                    : 'Penalty disabled for this tournament'}
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowOnlyAffected((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                  showOnlyAffected
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                    : isLight
                      ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {showOnlyAffected
                  ? lang === 'es'
                    ? 'Mostrando solo con pendientes'
                    : 'Showing incomplete only'
                  : lang === 'es'
                    ? 'Solo con partidos faltantes'
                    : 'Only missing games'}
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                  copiedSummary
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                    : isLight
                      ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {copiedSummary ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{lang === 'es' ? '¡Copiado!' : 'Copied!'}</span>
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    <span>{lang === 'es' ? 'Copiar Resumen' : 'Copy Summary'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Projected Final Standings Table with Expandable Per-Player Missing Games */}
          <div
            className={`rounded-xl border overflow-hidden ${
              isLight ? 'border-slate-200' : 'border-slate-800'
            }`}
          >
            <div
              className={`grid grid-cols-[54px_minmax(0,1fr)_52px_54px_62px_32px] sm:grid-cols-[72px_minmax(0,1fr)_76px_64px_70px_72px_36px] items-center gap-1.5 px-3 py-2 text-[10px] font-bold uppercase tracking-wider border-b ${
                isLight
                  ? 'bg-slate-100 border-slate-200 text-slate-600'
                  : 'bg-slate-950/90 border-slate-800 text-slate-400'
              }`}
            >
              <span>{lang === 'es' ? 'Final' : 'Final'}</span>
              <span>{lang === 'es' ? 'Jugador' : 'Player'}</span>
              <span className="hidden sm:block text-center">
                {lang === 'es' ? 'Rivales' : 'Rivals'}
              </span>
              <span className="text-center">{lang === 'es' ? 'Base' : 'Base'}</span>
              <span className="text-center text-rose-400">
                {lang === 'es' ? 'Penal.' : 'Deduct'}
              </span>
              <span className="text-right text-emerald-400">
                {lang === 'es' ? 'Final' : 'Final'}
              </span>
              <span aria-hidden="true" />
            </div>

            <div className="divide-y divide-slate-800/40">
              {displayedRows.length === 0 ? (
                <div className={`p-6 text-center text-xs ${mutedText}`}>
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto mb-1.5" />
                  {lang === 'es'
                    ? '¡Todos los jugadores completaron todos sus partidos!'
                    : 'All players have completed every scheduled opponent!'}
                </div>
              ) : (
                displayedRows.map((row) => {
                  const hasMissing = row.unplayedOpponents.length > 0;
                  const isExpanded = Boolean(expandedIds[String(row.id)]);
                  const isSelf = currentUser && String(currentUser.id) === String(row.id);

                  return (
                    <div
                      key={row.id}
                      className={
                        isSelf
                          ? isLight
                            ? 'bg-emerald-50/70'
                            : 'bg-emerald-500/[0.06]'
                          : ''
                      }
                    >
                      <div
                        role={hasMissing ? 'button' : undefined}
                        tabIndex={hasMissing ? 0 : undefined}
                        onClick={() => hasMissing && toggleExpand(row.id)}
                        onKeyDown={(e) => {
                          if (hasMissing && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            toggleExpand(row.id);
                          }
                        }}
                        className={`grid grid-cols-[54px_minmax(0,1fr)_52px_54px_62px_32px] sm:grid-cols-[72px_minmax(0,1fr)_76px_64px_70px_72px_36px] items-center gap-1.5 px-3 py-2.5 text-xs ${
                          hasMissing
                            ? isLight
                              ? 'cursor-pointer hover:bg-slate-100/80'
                              : 'cursor-pointer hover:bg-slate-800/40'
                            : ''
                        }`}
                      >
                        {/* Final Rank + Delta */}
                        <div className="flex items-center gap-1 font-black tabular-nums">
                          <span
                            className={
                              row.projectedRank === 1
                                ? 'text-amber-400'
                                : row.projectedRank === 2
                                  ? isLight
                                    ? 'text-slate-700'
                                    : 'text-slate-200'
                                  : mutedText
                            }
                          >
                            #{row.projectedRank}
                          </span>
                          {row.rankDelta > 0 ? (
                            <span
                              title={
                                lang === 'es'
                                  ? `Sube desde #${row.currentRank}`
                                  : `Up from #${row.currentRank}`
                              }
                              className="inline-flex items-center text-[10px] font-extrabold text-emerald-400"
                            >
                              <ArrowUp className="w-2.5 h-2.5" />
                              {row.rankDelta}
                            </span>
                          ) : row.rankDelta < 0 ? (
                            <span
                              title={
                                lang === 'es'
                                  ? `Baja desde #${row.currentRank}`
                                  : `Down from #${row.currentRank}`
                              }
                              className="inline-flex items-center text-[10px] font-extrabold text-rose-400"
                            >
                              <ArrowDown className="w-2.5 h-2.5" />
                              {Math.abs(row.rankDelta)}
                            </span>
                          ) : (
                            <Minus className={`w-2.5 h-2.5 opacity-40 ${mutedText}`} />
                          )}
                        </div>

                        {/* Player */}
                        <div className="min-w-0 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectMember?.(row.id);
                            }}
                            className="font-bold truncate hover:underline text-left"
                          >
                            {row.gamertag}
                          </button>
                          <Flag country={row.country} />
                          {row.team && (
                            <span className={`hidden md:inline text-[11px] truncate ${mutedText}`}>
                              ({row.team})
                            </span>
                          )}
                        </div>

                        {/* Rivals completed */}
                        <span className={`hidden sm:block text-center text-[11px] tabular-nums ${mutedText}`}>
                          {row.completedOpponentsCount}/{row.totalOpponentsCount}
                        </span>

                        {/* Base Points */}
                        <span className="text-center font-semibold tabular-nums">
                          {row.basePts}
                        </span>

                        {/* Deducted Points */}
                        <span
                          className={`text-center font-black tabular-nums ${
                            row.deductedPoints > 0 ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {row.deductedPoints > 0 ? `-${row.deductedPoints}` : '0'}
                        </span>

                        {/* Projected Final Points */}
                        <span className="text-right font-black text-sm tabular-nums text-emerald-400">
                          {row.finalPts}
                        </span>

                        {/* Expand chevron */}
                        <div className="flex justify-end">
                          {hasMissing ? (
                            isExpanded ? (
                              <ChevronUp className={`w-4 h-4 ${mutedText}`} />
                            ) : (
                              <ChevronDown className={`w-4 h-4 ${mutedText}`} />
                            )
                          ) : (
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-emerald-500/70"
                              title={lang === 'es' ? 'Todo completado' : 'All completed'}
                            />
                          )}
                        </div>
                      </div>

                      {/* Expanded Unplayed Opponents List */}
                      {hasMissing && isExpanded && (
                        <div
                          className={`px-3 pb-3 pt-1 border-t ${
                            isLight
                              ? 'bg-slate-50/90 border-slate-200/80'
                              : 'bg-slate-950/75 border-slate-800/70'
                          }`}
                        >
                          <p className={`text-[11px] font-bold mb-2 ${mutedText}`}>
                            {lang === 'es'
                              ? `Partidos sin completar para ${row.gamertag} (${row.unplayedOpponents.length} rival(es)):`
                              : `Uncompleted opponent series for ${row.gamertag} (${row.unplayedOpponents.length} rival(s)):`}
                          </p>
                          <div className="space-y-1.5">
                            {row.unplayedOpponents.map((op) => (
                              <div
                                key={op.key}
                                className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-[11px] ${
                                  op.exempt || !applyDeductions
                                    ? isLight
                                      ? 'bg-white border-slate-200 opacity-75'
                                      : 'bg-slate-900/60 border-slate-800 opacity-75'
                                    : isLight
                                      ? 'bg-rose-50/80 border-rose-200'
                                      : 'bg-rose-500/[0.08] border-rose-500/25'
                                }`}
                              >
                                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                  <span className="font-bold">vs {op.opponentGamertag}</span>
                                  <Flag country={op.opponentCountry} />
                                  {op.gws.length > 0 && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                                        isLight
                                          ? 'bg-slate-200/80 text-slate-700'
                                          : 'bg-slate-800 text-slate-300'
                                      }`}
                                    >
                                      {lang === 'es'
                                        ? `J${op.gws.join(', J')}`
                                        : `GW ${op.gws.join(', ')}`}
                                    </span>
                                  )}
                                  <span className={mutedText}>
                                    ·{' '}
                                    {lang === 'es'
                                      ? `${op.playedCount}/${op.requiredCount} jugado(s)`
                                      : `${op.playedCount}/${op.requiredCount} played`}
                                  </span>
                                  {op.pendingCount > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-400 text-[10px] font-bold">
                                      {lang === 'es'
                                        ? `${op.pendingCount} pendiente de aprobar`
                                        : `${op.pendingCount} pending approval`}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {op.exempt ? (
                                    <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                      {lang === 'es' ? 'Exonerado (0)' : 'Excused (0)'}
                                    </span>
                                  ) : applyDeductions ? (
                                    <span className="font-black text-rose-400 tabular-nums">
                                      -1 pt
                                    </span>
                                  ) : (
                                    <span className={mutedText}>0 pts</span>
                                  )}

                                  {isAdmin && applyDeductions && (
                                    <button
                                      type="button"
                                      onClick={() => toggleExemptKey(op.key)}
                                      className={`px-2 py-1 rounded-md border text-[10px] font-bold transition-colors ${
                                        op.exempt
                                          ? isLight
                                            ? 'border-rose-300 text-rose-700 hover:bg-rose-50'
                                            : 'border-rose-500/40 text-rose-300 hover:bg-rose-500/15'
                                          : isLight
                                            ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                                            : 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/15'
                                      }`}
                                    >
                                      {op.exempt
                                        ? lang === 'es'
                                          ? 'Aplicar -1'
                                          : 'Apply -1'
                                        : lang === 'es'
                                          ? 'Exonerar'
                                          : 'Excuse'}
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`p-4 border-t flex flex-wrap items-center justify-between gap-2 ${
            isLight ? 'border-slate-200 bg-slate-50/80' : 'border-slate-800 bg-slate-950/60'
          }`}
        >
          <p className={`text-[11px] ${mutedText}`}>
            {isCompleted
              ? lang === 'es'
                ? 'Las deducciones aplicadas son visibles para todos los jugadores en la Tabla y en su Tarjeta de Jugador.'
                : 'Applied deductions are visible to all players in the Standings Table and their Player Card.'
              : lang === 'es'
                ? 'Al finalizar, las deducciones y los partidos faltantes quedarán publicados en la tabla para que cada jugador los vea.'
                : 'When completed, deductions and exact missing matches are published on the standings so every player can inspect them.'}
          </p>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                isLight
                  ? 'border-slate-300 hover:bg-slate-100'
                  : 'border-slate-700 hover:bg-slate-800'
              }`}
            >
              {lang === 'es' ? 'Cerrar' : 'Close'}
            </button>

            {isAdmin && !isCompleted && onConfirmCompleteSeason && (
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmComplete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold shadow-md"
              >
                <Trophy className="w-3.5 h-3.5" />
                {saving
                  ? lang === 'es'
                    ? 'Finalizando...'
                    : 'Completing...'
                  : lang === 'es'
                    ? 'Confirmar y Finalizar Temporada'
                    : 'Confirm & Complete Season'}
              </button>
            )}

            {isAdmin && isCompleted && onSaveSeasonOutcome && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveDeductionsOnly}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold shadow-md"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {saving
                  ? lang === 'es'
                    ? 'Guardando...'
                    : 'Saving...'
                  : lang === 'es'
                    ? 'Guardar Ajustes de Deducción'
                    : 'Save Deduction Adjustments'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default SeasonOutcomeModal;
