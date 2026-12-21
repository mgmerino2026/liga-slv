import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Loader2,
  LogOut,
  Mail,
  Send,
  X,
} from 'lucide-react';
import Flag from './Flag';
import WhatsAppIcon from './WhatsAppIcon';
import {
  detectLocalTimezone,
  formatDateTimeInTimezone,
  getShortTimezoneLabel,
  isoToLocalDateAndTime,
  localDateTimeToUtcIso,
  normalizeTimezone,
} from '../lib/timezones';
import { buildLeagueWhatsAppMessage, buildWhatsAppUrl } from '../lib/whatsapp';
import {
  createMatchCalendarInvite,
  downloadMatchCalendarIcs,
  getGoogleCalendarAccessToken,
  initGoogleCalendarAuth,
  isValidInviteEmail,
  signInWithGoogleCalendar,
  signOutGoogleCalendar,
} from '../lib/googleCalendar';

function GoogleSignInButton({ onClick, disabled, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center gap-2.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-100 text-[#1f1f1f] border border-[#747775]/50 shadow-sm text-xs font-semibold transition-colors disabled:opacity-60"
    >
      <svg
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        className="w-4 h-4 shrink-0 block"
        aria-hidden="true"
      >
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
        <path fill="none" d="M0 0h48v48H0z" />
      </svg>
      <span>{label}</span>
    </button>
  );
}

export function ScheduleMatchModal({
  fixture,
  league,
  currentUser,
  isAdmin = false,
  getMember,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onSaveSchedule,
  onAcceptSchedule,
  onNotify,
  onClose,
}) {
  const viewerTz = normalizeTimezone(
    currentUser?.timezone || detectLocalTimezone(),
    currentUser?.country || 'SV'
  );

  const [dateValue, setDateValue] = useState('');
  const [timeValue, setTimeValue] = useState('20:00');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Google Calendar invite state
  const [googleUser, setGoogleUser] = useState(null);
  const [googleToken, setGoogleToken] = useState(() => getGoogleCalendarAccessToken());
  const [googleConnecting, setGoogleConnecting] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [homeEmail, setHomeEmail] = useState('');
  const [awayEmail, setAwayEmail] = useState('');
  const [sendInviteAfterSave, setSendInviteAfterSave] = useState(false);
  const [pendingInviteConfirm, setPendingInviteConfirm] = useState(null);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [sentInviteResult, setSentInviteResult] = useState(null);

  useEffect(() => {
    const unsubscribe = initGoogleCalendarAuth(
      (user, accessToken) => {
        setGoogleUser(user);
        setGoogleToken(accessToken);
        setSendInviteAfterSave(true);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!fixture) return;
    if (fixture.scheduledAt) {
      const local = isoToLocalDateAndTime(fixture.scheduledAt, viewerTz);
      setDateValue(local.date || fixture.date || new Date().toISOString().slice(0, 10));
      setTimeValue(local.time || '20:00');
    } else {
      setDateValue(fixture.date || new Date().toISOString().slice(0, 10));
      setTimeValue('20:00');
    }
    setNote(fixture.scheduleNote || '');
    const hm = getMember(fixture.homeId);
    const am = getMember(fixture.awayId);
    setHomeEmail(hm?.email || '');
    setAwayEmail(am?.email || '');
    setGoogleError('');
    setPendingInviteConfirm(null);
    setSentInviteResult(null);
    setSendInviteAfterSave(Boolean(getGoogleCalendarAccessToken()));
  }, [fixture, viewerTz, getMember]);

  if (!fixture) return null;

  const homeMember = getMember(fixture.homeId);
  const awayMember = getMember(fixture.awayId);
  const homeTz = normalizeTimezone(homeMember?.timezone, homeMember?.country);
  const awayTz = normalizeTimezone(awayMember?.timezone, awayMember?.country);

  const previewIso = localDateTimeToUtcIso(dateValue, timeValue, viewerTz);
  const opponentProposed =
    fixture.scheduleStatus === 'proposed' &&
    Boolean(fixture.scheduledAt) &&
    fixture.scheduledBy &&
    fixture.scheduledBy !== currentUser?.gamertag;

  const validEmails = Array.from(
    new Set(
      [homeEmail, awayEmail]
        .map((e) => String(e || '').trim().toLowerCase())
        .filter((e) => isValidInviteEmail(e))
    )
  );
  const isGoogleConnected = Boolean(googleToken);

  const handleConnectGoogle = async () => {
    setGoogleConnecting(true);
    setGoogleError('');
    try {
      const res = await signInWithGoogleCalendar();
      if (res?.accessToken) {
        setGoogleUser(res.user);
        setGoogleToken(res.accessToken);
        setSendInviteAfterSave(true);
      }
    } catch (err) {
      console.error('Google Calendar sign-in error:', err);
      setGoogleError(
        lang === 'es'
          ? 'No se pudo conectar Google Calendar. Permite las ventanas emergentes e intenta de nuevo.'
          : 'Google Calendar sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setGoogleConnecting(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    await signOutGoogleCalendar();
    setGoogleUser(null);
    setGoogleToken(null);
    setSendInviteAfterSave(false);
    setPendingInviteConfirm(null);
  };

  const openInviteConfirmation = (targetIso, targetNote) => {
    setGoogleError('');
    if (!targetIso) return;
    if (!isGoogleConnected) {
      setGoogleError(
        lang === 'es'
          ? 'Conecta tu cuenta de Google Calendar primero para enviar la invitación.'
          : 'Please sign in with Google Calendar first to send the invite.'
      );
      return;
    }
    if (validEmails.length === 0) {
      setGoogleError(
        lang === 'es'
          ? 'Agrega al menos un correo válido de los jugadores para enviar la invitación.'
          : 'Enter at least one valid player email address to send the calendar invite.'
      );
      return;
    }
    setPendingInviteConfirm({
      scheduledAt: targetIso,
      scheduleNote: targetNote,
      emails: validEmails,
    });
  };

  const handleConfirmSendInvite = async () => {
    if (!pendingInviteConfirm) return;
    setSendingInvite(true);
    setGoogleError('');
    try {
      const result = await createMatchCalendarInvite({
        accessToken: googleToken,
        fixture,
        league,
        homeMember,
        awayMember,
        homeEmail,
        awayEmail,
        scheduledAt: pendingInviteConfirm.scheduledAt,
        scheduleNote: pendingInviteConfirm.scheduleNote,
        lang,
      });
      setSentInviteResult(result);
      setPendingInviteConfirm(null);
      onNotify?.(
        lang === 'es'
          ? `Invitación de calendario enviada a ${result.invitedEmails.join(', ')}.`
          : `Calendar invite sent to ${result.invitedEmails.join(', ')}!`
      );
    } catch (err) {
      console.error('Google Calendar invite failed:', err);
      if (err?.code === 'AUTH_EXPIRED' || err?.code === 'AUTH_REQUIRED') {
        setGoogleToken(null);
        setGoogleUser(null);
        setPendingInviteConfirm(null);
        setGoogleError(
          lang === 'es'
            ? 'Tu sesión de Google Calendar expiró. Inicia sesión con Google nuevamente.'
            : 'Your Google Calendar session expired. Please sign in with Google again.'
        );
      } else {
        setGoogleError(
          err?.message ||
            (lang === 'es'
              ? 'No se pudo enviar la invitación de Google Calendar.'
              : 'Could not send Google Calendar invite.')
        );
      }
    } finally {
      setSendingInvite(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!previewIso) return;
    setSaving(true);
    try {
      const ok = await onSaveSchedule?.(fixture, {
        scheduledAt: previewIso,
        scheduledBy: currentUser?.gamertag || 'Player',
        scheduleStatus: isAdmin ? 'confirmed' : 'proposed',
        scheduleNote: note.trim(),
      });
      if (ok !== false) {
        if (sendInviteAfterSave && isGoogleConnected && validEmails.length > 0) {
          openInviteConfirmation(previewIso, note.trim());
        } else {
          onClose?.();
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAccept = async () => {
    setSaving(true);
    try {
      const ok = await onAcceptSchedule?.(fixture);
      if (ok !== false) {
        if (sendInviteAfterSave && isGoogleConnected && validEmails.length > 0) {
          openInviteConfirmation(fixture.scheduledAt, fixture.scheduleNote || '');
        } else {
          onClose?.();
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadIcs = () => {
    if (!previewIso) return;
    downloadMatchCalendarIcs({
      fixture,
      league,
      homeMember,
      awayMember,
      homeEmail,
      awayEmail,
      scheduledAt: previewIso,
      scheduleNote: note.trim(),
      lang,
    });
  };

  const inputClass = `w-full px-3 py-2 rounded-xl border text-xs font-medium ${
    isLight
      ? 'bg-slate-50 border-slate-300 text-slate-900'
      : 'bg-slate-950 border-slate-700 text-slate-100'
  }`;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl p-5 sm:p-6 space-y-4 ${surfaceBg}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-black flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              {lang === 'es' ? 'Programar Partido' : 'Schedule Match'}
            </h3>
            <p className={`text-xs mt-1 flex items-center gap-1.5 flex-wrap font-bold ${mutedText}`}>
              <span>{homeMember?.gamertag || fixture.homeId}</span>
              {homeMember && <Flag country={homeMember.country} />}
              <span className="font-normal">vs</span>
              <span>{awayMember?.gamertag || fixture.awayId}</span>
              {awayMember && <Flag country={awayMember.country} />}
              <span>• {lang === 'es' ? `Jornada ${fixture.gw}` : `Matchday ${fixture.gw}`}</span>
            </p>
            {(() => {
              const targets = [homeMember, awayMember].filter(
                (p) => p && p.phone && (!currentUser || p.id !== currentUser.id)
              );
              const links = targets
                .map((p) => ({
                  member: p,
                  url: buildWhatsAppUrl(
                    p.phone,
                    buildLeagueWhatsAppMessage({
                      targetGamertag: p.gamertag,
                      leagueName: league?.name || 'Liga Salvadoreña',
                      matchday: fixture.gw,
                      lang,
                    })
                  ),
                }))
                .filter((item) => Boolean(item.url));
              if (links.length === 0) return null;
              return (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {links.map(({ member: target, url }) => (
                    <a
                      key={target.id}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                        isLight
                          ? 'bg-[#128C7E]/12 hover:bg-[#128C7E]/20 border-[#128C7E]/35 text-[#0d6e62]'
                          : 'bg-[#25D366]/15 hover:bg-[#25D366]/25 border-[#25D366]/35 text-[#25D366]'
                      }`}
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {lang === 'es'
                          ? `WhatsApp a ${target.gamertag}`
                          : `WhatsApp ${target.gamertag}`}
                      </span>
                    </a>
                  ))}
                </div>
              );
            })()}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Explicit Confirmation Step Before Sending Google Calendar Invite */}
        {pendingInviteConfirm && (
          <div
            className={`p-4 rounded-xl border space-y-3 text-xs ${
              isLight
                ? 'bg-emerald-50 border-emerald-300 text-slate-900'
                : 'bg-emerald-500/10 border-emerald-500/40 text-slate-100'
            }`}
          >
            <div className="flex items-start gap-2">
              <Send className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-black text-sm">
                  {lang === 'es'
                    ? '¿Confirmar envío de invitación de Google Calendar?'
                    : 'Confirm Google Calendar Invite?'}
                </p>
                <p className={mutedText}>
                  {lang === 'es'
                    ? 'Se creará el evento en tu Google Calendar y se enviará una invitación por correo a ambos jugadores:'
                    : 'This will create a match event on your Google Calendar and email a calendar invite to:'}
                </p>
              </div>
            </div>

            <div
              className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
                isLight ? 'bg-white border-emerald-200' : 'bg-slate-950/70 border-slate-800'
              }`}
            >
              <p className="font-bold">
                {homeMember?.gamertag || fixture.homeId} vs {awayMember?.gamertag || fixture.awayId}
              </p>
              <p className={mutedText}>
                {formatDateTimeInTimezone(pendingInviteConfirm.scheduledAt, viewerTz, lang)}
              </p>
              <p className="font-semibold text-emerald-400 break-all">
                {pendingInviteConfirm.emails.join(', ')}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={sendingInvite}
                onClick={() => setPendingInviteConfirm(null)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                  isLight ? 'border-slate-300 bg-white' : 'border-slate-700 bg-slate-900'
                }`}
              >
                {lang === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={sendingInvite}
                onClick={handleConfirmSendInvite}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
              >
                {sendingInvite ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                {sendingInvite
                  ? lang === 'es'
                    ? 'Enviando...'
                    : 'Sending...'
                  : lang === 'es'
                    ? 'Confirmar y Enviar Invitación'
                    : 'Confirm & Send Invite'}
              </button>
            </div>
          </div>
        )}

        {/* Calendar Invite Success Confirmation */}
        {sentInviteResult && (
          <div
            className={`p-3.5 rounded-xl border space-y-2 text-xs ${
              isLight
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <p className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              {lang === 'es'
                ? '¡Invitación de Google Calendar enviada!'
                : 'Google Calendar invite sent to both players!'}
            </p>
            <p className="text-[11px] opacity-90 break-all">
              {sentInviteResult.invitedEmails.join(', ')}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {sentInviteResult.htmlLink && (
                <a
                  href={sentInviteResult.htmlLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                >
                  <ExternalLink className="w-3 h-3" />
                  {lang === 'es' ? 'Ver en Google Calendar' : 'Open in Google Calendar'}
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                  isLight ? 'border-emerald-300 bg-white text-slate-800' : 'border-emerald-500/40 text-slate-200'
                }`}
              >
                {lang === 'es' ? 'Listo' : 'Done'}
              </button>
            </div>
          </div>
        )}

        {/* Opponent's active proposal banner */}
        {opponentProposed && (
          <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2.5 text-xs">
            <p className="font-bold text-amber-300">
              {lang === 'es'
                ? `${fixture.scheduledBy} propuso este horario:`
                : `${fixture.scheduledBy} proposed this kickoff time:`}
            </p>
            <p className="font-black text-sm">
              {formatDateTimeInTimezone(fixture.scheduledAt, viewerTz, lang)}
            </p>
            {fixture.scheduleNote && (
              <p className={`italic ${mutedText}`}>&ldquo;{fixture.scheduleNote}&rdquo;</p>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={handleAccept}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Aceptar Horario Propuesto' : 'Accept Proposed Time'}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={`block font-bold mb-1 ${mutedText}`}>
                {lang === 'es' ? 'Fecha del Partido' : 'Match Date'}
              </label>
              <input
                type="date"
                required
                min={league?.startDate || undefined}
                max={league?.endDate || undefined}
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={`block font-bold mb-1 ${mutedText}`}>
                {lang === 'es' ? 'Hora (Tu Zona Horaria)' : 'Kickoff Time (Your Timezone)'}
              </label>
              <input
                type="time"
                required
                value={timeValue}
                onChange={(e) => setTimeValue(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <p className={`text-[11px] flex items-center gap-1.5 ${mutedText}`}>
            <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              {lang === 'es' ? 'Tu zona horaria:' : 'Your profile timezone:'}{' '}
              <strong className={isLight ? 'text-slate-800' : 'text-slate-200'}>
                {getShortTimezoneLabel(viewerTz)}
              </strong>
            </span>
          </p>

          {/* Live cross-timezone comparison for both players */}
          {previewIso && (
            <div
              className={`p-3.5 rounded-xl border space-y-2 ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <p className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
                {lang === 'es'
                  ? 'Hora convertida para ambos jugadores'
                  : 'Kickoff in Both Players’ Timezones'}
              </p>
              <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold flex items-center gap-1">
                    {homeMember?.gamertag || fixture.homeId}
                    {homeMember && <Flag country={homeMember.country} />}
                  </span>
                  <span className="font-semibold text-emerald-400">
                    {formatDateTimeInTimezone(previewIso, homeTz, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold flex items-center gap-1">
                    {awayMember?.gamertag || fixture.awayId}
                    {awayMember && <Flag country={awayMember.country} />}
                  </span>
                  <span className="font-semibold text-sky-400">
                    {formatDateTimeInTimezone(previewIso, awayTz, lang)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Calendar Invite for Both Players */}
          <div
            className={`p-3.5 rounded-xl border space-y-3 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 text-sky-400">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                {lang === 'es'
                  ? 'Invitación de Calendario (Ambos Jugadores)'
                  : 'Calendar Invite (Both Players)'}
              </p>
              <button
                type="button"
                disabled={!previewIso}
                onClick={handleDownloadIcs}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors disabled:opacity-50 ${
                  isLight
                    ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                    : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                }`}
              >
                <Download className="w-3 h-3" />
                {lang === 'es' ? 'Descargar .ics' : 'Download .ics'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className={`block text-[10px] font-bold mb-1 ${mutedText}`}>
                  {homeMember?.gamertag || fixture.homeId}{' '}
                  {lang === 'es' ? '(Correo)' : '(Email)'}
                </label>
                <input
                  type="email"
                  value={homeEmail}
                  onChange={(e) => setHomeEmail(e.target.value)}
                  placeholder={lang === 'es' ? 'correo@ejemplo.com' : 'player@example.com'}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={`block text-[10px] font-bold mb-1 ${mutedText}`}>
                  {awayMember?.gamertag || fixture.awayId}{' '}
                  {lang === 'es' ? '(Correo)' : '(Email)'}
                </label>
                <input
                  type="email"
                  value={awayEmail}
                  onChange={(e) => setAwayEmail(e.target.value)}
                  placeholder={lang === 'es' ? 'correo@ejemplo.com' : 'player@example.com'}
                  className={inputClass}
                />
              </div>
            </div>

            {!isGoogleConnected ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <p className={`text-[11px] flex-1 min-w-[180px] ${mutedText}`}>
                  {lang === 'es'
                    ? 'Conecta Google Calendar para enviar la invitación automática por correo a ambos jugadores.'
                    : 'Connect Google Calendar to email a calendar invite directly to both players.'}
                </p>
                <GoogleSignInButton
                  onClick={handleConnectGoogle}
                  disabled={googleConnecting}
                  label={
                    googleConnecting
                      ? lang === 'es'
                        ? 'Conectando...'
                        : 'Connecting...'
                      : lang === 'es'
                        ? 'Iniciar sesión con Google'
                        : 'Sign in with Google'
                  }
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendInviteAfterSave}
                      onChange={(e) => setSendInviteAfterSave(e.target.checked)}
                      className="rounded border-slate-500 text-emerald-500 focus:ring-emerald-500"
                    />
                    <span>
                      {lang === 'es'
                        ? 'Enviar invitación de Google Calendar al guardar'
                        : 'Send Google Calendar invite when saving'}
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={handleDisconnectGoogle}
                    className={`inline-flex items-center gap-1 text-[10px] font-bold hover:underline ${mutedText}`}
                  >
                    <LogOut className="w-3 h-3" />
                    {lang === 'es' ? 'Desconectar' : 'Disconnect'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-[10px] truncate ${mutedText}`}>
                    {lang === 'es' ? 'Google Calendar conectado:' : 'Google Calendar connected:'}{' '}
                    <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>
                      {googleUser?.email || 'Google Account'}
                    </strong>
                  </span>
                  {previewIso && validEmails.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openInviteConfirmation(previewIso, note.trim())}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600 text-sky-400 hover:text-white text-[11px] font-bold transition-colors"
                    >
                      <Send className="w-3 h-3" />
                      {lang === 'es' ? 'Enviar Invitación Ahora' : 'Send Invite Now'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {googleError && (
              <p className="text-[11px] font-semibold text-rose-400">{googleError}</p>
            )}
          </div>

          <div>
            <label className={`block font-bold mb-1 ${mutedText}`}>
              {lang === 'es' ? 'Nota para tu rival (opcional)' : 'Note for Opponent (Optional)'}
            </label>
            <input
              type="text"
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                lang === 'es'
                  ? 'Ej. Te envío invitación 5 min antes por PSN'
                  : 'e.g. I will send the invite 5 mins before kickoff'
              }
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                isLight ? 'border-slate-300' : 'border-slate-700'
              }`}
            >
              {lang === 'es' ? 'Cancelar' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving || !previewIso}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
            >
              <Calendar className="w-3.5 h-3.5" />
              {saving
                ? lang === 'es'
                  ? 'Guardando...'
                  : 'Saving...'
                : opponentProposed
                  ? lang === 'es'
                    ? 'Proponer Nuevo Horario'
                    : 'Propose Different Time'
                  : isAdmin
                    ? lang === 'es'
                      ? 'Confirmar Horario'
                      : 'Set & Confirm Time'
                    : lang === 'es'
                      ? 'Proponer Horario'
                      : 'Propose Kickoff Time'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ScheduleMatchModal;
