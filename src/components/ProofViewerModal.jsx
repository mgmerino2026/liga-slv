import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  Pencil,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import Flag from './Flag';
import WhatsAppIcon from './WhatsAppIcon';
import { detectLocalTimezone, formatDateTimeInTimezone } from '../lib/timezones';
import { buildMatchResultWhatsAppText, buildWhatsAppShareUrl } from '../lib/whatsapp';

function extractYouTubeId(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed') && /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || '')) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function ProofViewerModal({
  match,
  leagueName = '',
  viewerTimezone = '',
  matchList = [],
  onSelectMatch,
  isAdmin = false,
  canConfirm = false,
  onConfirmMatch,
  onEditMatch,
  onDeleteMatch,
  getMember,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onClose,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
  }, [match?.id]);

  if (!match) return null;

  const url = String(match.proofUrl || '');
  const isImage =
    /\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(url) ||
    url.startsWith('data:image/') ||
    url.includes('placehold.co');
  const isVideo =
    /\.(mp4|webm|mov)(\?.*)?$/i.test(url) || url.startsWith('data:video/');
  const isHttpLink = /^https?:\/\//i.test(url);
  const youtubeId = isHttpLink ? extractYouTubeId(url) : null;

  const homeMember = getMember(match.homeId);
  const awayMember = getMember(match.awayId);

  const shareMessage = buildMatchResultWhatsAppText({
    leagueName: leagueName || 'Liga Salvadoreña',
    gw: match.gw,
    homePlayer: homeMember?.gamertag || match.homeId,
    awayPlayer: awayMember?.gamertag || match.awayId,
    homeScore: match.homeScore,
    awayScore: match.awayScore,
    date: match.date || '',
    proofUrl: isHttpLink ? url : '',
    lang,
  });
  const whatsAppShareUrl = buildWhatsAppShareUrl(shareMessage);

  const handleShareToWhatsApp = async (e) => {
    // On mobile browsers that support sharing image files natively, attach the match screenshot too
    if (
      isImage &&
      url.startsWith('data:image/') &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function'
    ) {
      try {
        const res = await fetch(url);
        const blob = await res.blob();
        const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg';
        const file = new File([blob], `match-gw${match.gw || 1}.${ext}`, {
          type: blob.type || 'image/jpeg',
        });
        if (navigator.canShare({ files: [file] })) {
          e.preventDefault();
          await navigator.share({
            text: shareMessage,
            files: [file],
          });
        }
      } catch {
        // Fall through to standard WhatsApp link if user cancels or browser blocks
      }
    }
  };

  const currentIndex = Array.isArray(matchList)
    ? matchList.findIndex((item) => item.id === match.id)
    : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < matchList.length - 1;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surfaceBg}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-800/40">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {leagueName && (
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-400">
                  <Trophy className="w-3 h-3" />
                  {leagueName}
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase inline-flex items-center gap-1 ${
                  match.status === 'approved'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                {match.status === 'approved' ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <Clock className="w-3 h-3" />
                )}
                {match.status === 'approved'
                  ? lang === 'es'
                    ? 'Aprobado'
                    : 'Approved'
                  : lang === 'es'
                    ? 'Pendiente'
                    : 'Pending'}
              </span>
            </div>

            <h3 className="text-base font-black flex items-center gap-1.5 flex-wrap">
              <span>{homeMember?.gamertag || match.homeId}</span>
              {homeMember && <Flag country={homeMember.country} />}
              <span className="text-emerald-400 mx-1">
                {match.homeScore} - {match.awayScore}
              </span>
              <span>{awayMember?.gamertag || match.awayId}</span>
              {awayMember && <Flag country={awayMember.country} />}
            </h3>

            <p className={`text-[11px] ${mutedText}`}>
              {lang === 'es' ? `Jornada ${match.gw}` : `Matchday ${match.gw}`}
              {' • '}
              {match.submittedAt
                ? formatDateTimeInTimezone(
                    match.submittedAt,
                    viewerTimezone || detectLocalTimezone(),
                    lang
                  )
                : match.date}
              {' • '}
              {lang === 'es' ? 'Enviado por' : 'Submitted by'} {match.submittedBy || 'Player'}
            </p>
            {match.uploadIp && (
              <p className={`text-[10px] font-mono flex items-center gap-1 ${mutedText}`}>
                <Globe className="w-3 h-3 text-sky-400 shrink-0" />
                <span>
                  {lang === 'es' ? 'IP de carga de imagen:' : 'Proof Upload IP:'} {match.uploadIp}
                </span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {matchList.length > 1 && onSelectMatch && (
              <>
                <button
                  type="button"
                  disabled={!hasPrev}
                  onClick={() => hasPrev && onSelectMatch(matchList[currentIndex - 1])}
                  title={lang === 'es' ? 'Partido anterior' : 'Previous match'}
                  className={`p-2 rounded-xl border disabled:opacity-35 ${
                    isLight
                      ? 'border-slate-200 hover:bg-slate-100'
                      : 'border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className={`text-[11px] font-bold px-1 ${mutedText}`}>
                  {currentIndex + 1}/{matchList.length}
                </span>
                <button
                  type="button"
                  disabled={!hasNext}
                  onClick={() => hasNext && onSelectMatch(matchList[currentIndex + 1])}
                  title={lang === 'es' ? 'Siguiente partido' : 'Next match'}
                  className={`p-2 rounded-xl border disabled:opacity-35 ${
                    isLight
                      ? 'border-slate-200 hover:bg-slate-100'
                      : 'border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`p-2 rounded-xl border ${
                isLight
                  ? 'border-slate-200 hover:bg-slate-100'
                  : 'border-slate-700 hover:bg-slate-800'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Media Viewport */}
        <div className="p-5 flex-1 overflow-y-auto flex flex-col items-center justify-center gap-4 bg-black/35">
          {!url && match.proofLoaded === false ? (
            <div className={`py-10 flex flex-col items-center gap-2.5 text-xs ${mutedText}`}>
              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
              <span>
                {lang === 'es' ? 'Cargando prueba del partido...' : 'Loading match proof...'}
              </span>
            </div>
          ) : !url ? (
            <p className={`text-xs py-8 ${mutedText}`}>
              {lang === 'es'
                ? 'Este partido no tiene prueba o archivo multimedia adjunto.'
                : 'No proof or media file was attached to this match.'}
            </p>
          ) : isImage ? (
            <img
              src={url}
              alt="Match proof"
              className="max-h-[62vh] w-auto rounded-xl border border-slate-800 object-contain"
            />
          ) : isVideo ? (
            <video
              src={url}
              controls
              playsInline
              className="max-h-[62vh] w-full rounded-xl border border-slate-800 bg-black"
            />
          ) : youtubeId ? (
            <div className="w-full space-y-3">
              <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-800 bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
                  title="Match video proof"
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          ) : (
            <div className="py-6 text-center space-y-3 max-w-md">
              <p className={`text-xs ${mutedText}`}>
                {lang === 'es'
                  ? 'Enlace externo de evidencia / transmisión:'
                  : 'External proof / stream link:'}
              </p>
              <p className="text-xs break-all font-mono px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800 text-slate-300">
                {url}
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-800/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={whatsAppShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleShareToWhatsApp}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 text-xs font-extrabold transition-colors"
            >
              <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
              {lang === 'es' ? 'Compartir en WhatsApp' : 'Share to WhatsApp'}
            </a>
            {isHttpLink && (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {lang === 'es' ? 'Abrir Media en Nueva Pestaña' : 'Open Media in New Tab'}
              </a>
            )}
            {isAdmin && onEditMatch && (
              <button
                type="button"
                onClick={() => {
                  const target = match;
                  onClose();
                  onEditMatch(target);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${
                  isLight
                    ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                    : 'border-slate-700 hover:bg-slate-800 text-slate-200'
                }`}
              >
                <Pencil className="w-3.5 h-3.5 text-amber-400" />
                {lang === 'es' ? 'Editar Resultado' : 'Edit Result'}
              </button>
            )}
            {isAdmin && onDeleteMatch && (
              confirmDelete ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = match.id;
                      onClose();
                      onDeleteMatch(targetId);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {lang === 'es' ? 'Confirmar Eliminar' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className={`px-2.5 py-2 rounded-xl border text-xs font-bold ${
                      isLight ? 'border-slate-300' : 'border-slate-700'
                    }`}
                  >
                    {lang === 'es' ? 'Cancelar' : 'Cancel'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600/15 hover:bg-rose-600 text-rose-400 hover:text-white text-xs font-bold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Eliminar' : 'Delete'}
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-2">
            {canConfirm && match.status === 'pending' && onConfirmMatch && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onConfirmMatch(match.id, true);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  <Check className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Confirmar Resultado' : 'Confirm Match'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onConfirmMatch(match.id, false);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                >
                  <X className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Disputar' : 'Dispute'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold ${
                isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'
              }`}
            >
              {lang === 'es' ? 'Cerrar' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProofViewerModal;
