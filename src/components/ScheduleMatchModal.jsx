import React, { useEffect, useState } from 'react';
import { Calendar, Check, Clock, X } from 'lucide-react';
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
  }, [fixture, viewerTz]);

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
        onClose?.();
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
        onClose?.();
      }
    } finally {
      setSaving(false);
    }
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
