import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Pencil,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import Flag from './Flag';
import { detectLocalTimezone, formatDateTimeInTimezone } from '../lib/timezones';

export function PendingGamesPanel({
  currentUser,
  viewerTimezone,
  isAdmin,
  isRegisteredUser = false,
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

  const showAllLeague = scope === 'all';
  const totalMyPending = myPendingMatches.length + myUnplayedFixtures.length;

  if (!isRegisteredUser || !currentUser) {
    return null;
  }

  if (totalMyPending === 0 && pendingMatches.length === 0) {
    return null;
  }

  return (
    <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <p className="text-sm font-bold text-amber-400">
            {currentUser
              ? lang === 'es'
                ? `Juegos Pendientes de ${currentUser.gamertag} (${totalMyPending})`
                : `Pending Games for ${currentUser.gamertag} (${totalMyPending})`
              : lang === 'es'
                ? `Resultados Pendientes de la Liga (${pendingMatches.length})`
                : `League Pending Confirmations (${pendingMatches.length})`}
          </p>
        </div>

        {currentUser && (
          <div className="flex items-center gap-1 rounded-xl p-0.5 border border-amber-500/25 bg-black/20">
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                scope === 'mine'
                  ? 'bg-amber-500 text-slate-950'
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
                  : 'text-amber-200/80 hover:text-white'
              }`}
            >
              {lang === 'es'
                ? `Toda la Liga (${pendingMatches.length})`
                : `All League (${pendingMatches.length})`}
            </button>
          </div>
        )}
      </div>

      {!showAllLeague ? (
        <div className="space-y-3">
          {/* 1. Matches awaiting the signed-in player's confirmation */}
          {needsMyConfirmation.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                {lang === 'es'
                  ? `Requiere tu confirmación (${needsMyConfirmation.length})`
                  : `Awaiting Your Confirmation (${needsMyConfirmation.length})`}
              </p>
              {needsMyConfirmation.map((mt) => (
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
                      {lang === 'es' ? `Enviado por ${mt.submittedBy}` : `Submitted by ${mt.submittedBy}`}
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
                  <div className="flex items-center gap-2">
                    {mt.proofUrl && (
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
          {submittedByMe.length > 0 && (
            <div className="space-y-2">
              <p className={`text-[11px] font-black uppercase tracking-wider ${mutedText}`}>
                {lang === 'es'
                  ? `Enviados por ti — Esperando rival (${submittedByMe.length})`
                  : `Submitted by You — Awaiting Opponent (${submittedByMe.length})`}
              </p>
              {submittedByMe.map((mt) => (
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
                      {lang === 'es' ? 'Esperando confirmación del rival' : 'Waiting for opponent confirmation'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {mt.proofUrl && (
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
          {myUnplayedFixtures.length > 0 && (
            <div className="space-y-2">
              <p className={`text-[11px] font-black uppercase tracking-wider ${mutedText}`}>
                {lang === 'es'
                  ? `Tus partidos pendientes por jugar (${myUnplayedFixtures.length})`
                  : `Your Upcoming Games to Play (${myUnplayedFixtures.length})`}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {myUnplayedFixtures.map((fx) => (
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
                        {lang === 'es' ? `Jornada ${fx.gw}` : `Matchday ${fx.gw}`} •{' '}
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
                          {lang === 'es' ? 'Subir Prueba' : 'Upload Proof'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {totalMyPending === 0 && (
            <p className={`text-xs ${mutedText}`}>
              {lang === 'es'
                ? 'No tienes partidos ni confirmaciones pendientes en esta liga.'
                : 'You have no pending games or confirmations in this league.'}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {pendingMatches.length === 0 ? (
            <p className={`text-xs ${mutedText}`}>
              {lang === 'es'
                ? 'No hay resultados esperando confirmación en la liga.'
                : 'No submitted matches awaiting confirmation across the league.'}
            </p>
          ) : (
            pendingMatches.map((mt) => {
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
                      {lang === 'es' ? `Enviado por ${mt.submittedBy}` : `Submitted by ${mt.submittedBy}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {mt.proofUrl && (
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
            })
          )}
        </div>
      )}
    </div>
  );
}

export default PendingGamesPanel;
