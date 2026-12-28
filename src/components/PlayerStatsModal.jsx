import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Camera,
  Check,
  Shield,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import DivisionBadge from './DivisionBadge';
import Flag from './Flag';
import WhatsAppIcon from './WhatsAppIcon';
import { AWARDS_LIST } from '../data/seed';
import {
  BASE_PLAYER_OVR,
  computePlayerDetailedStats,
  formatFormLabel,
  formatFormLetter,
  formatRecord,
} from '../lib/stats';
import { isUltimateTeamLeague } from '../lib/gameEditions';
import { getShortTimezoneLabel } from '../lib/timezones';
import { compressAvatarDataUrl } from '../lib/imageCompression';
import { buildLeagueWhatsAppMessage, buildWhatsAppUrl } from '../lib/whatsapp';

export function PlayerStatsModal({
  member,
  standings,
  completedLeagueMatches,
  league,
  allLeagues,
  unplayedFixtures,
  playerHonors = null,
  getMember,
  statsTab,
  setStatsTab,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  currentUser = null,
  isRegisteredUser = false,
  canEditAvatar,
  onUpdateAvatar,
  onViewProof,
  onClose,
}) {
  const [avatarPreview, setAvatarPreview] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    setAvatarPreview('');
    setUploadError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [member?.id]);

  const detailed = useMemo(
    () =>
      member
        ? computePlayerDetailedStats(
            member,
            completedLeagueMatches,
            allLeagues && allLeagues.length > 0 ? allLeagues : [league],
            unplayedFixtures || []
          )
        : null,
    [member, completedLeagueMatches, allLeagues, league, unplayedFixtures]
  );

  if (!member || !detailed) return null;

  const pRow = standings.find((s) => s.id === member.id) || {
    p: detailed.p,
    w: detailed.w,
    d: detailed.d,
    l: detailed.l,
    gf: detailed.gf,
    ga: detailed.ga,
    gd: detailed.gd,
    winPct: detailed.winPct,
    pts: detailed.pts,
  };

  const pMatches = completedLeagueMatches.filter(
    (mt) => mt.homeId === member.id || mt.awayId === member.id
  );

  const displayedAvatar = avatarPreview || member.avatarUrl || '';
  const isMemberAdmin = member.role === 'admin' || member.id === 'm1';
  const isViewingSelf = Boolean(currentUser && currentUser.id === member.id);
  const whatsAppUrl =
    isRegisteredUser && member.phone
      ? buildWhatsAppUrl(
          member.phone,
          buildLeagueWhatsAppMessage({
            targetGamertag: member.gamertag,
            leagueName: league?.name || 'Liga Salvadoreña',
            lang,
          })
        )
      : '';

  const handleAvatarFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError(
        lang === 'es'
          ? 'Por favor selecciona una imagen válida (PNG, JPG, WEBP).'
          : 'Please select a valid image file (PNG, JPG, WEBP).'
      );
      return;
    }
    setUploadError('');
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = String(reader.result || '');
      const optimized = await compressAvatarDataUrl(raw);
      setAvatarPreview(optimized);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAvatar = () => {
    if (!avatarPreview) return;
    onUpdateAvatar?.(member.id, avatarPreview);
    setAvatarPreview('');
    setUploadError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCancelPreview = () => {
    setAvatarPreview('');
    setUploadError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = () => {
    onUpdateAvatar?.(member.id, '');
    setAvatarPreview('');
    setUploadError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Compute SVG trend points from real approved match history
  const chartPoints = (() => {
    const series = detailed.ratingSeries;
    if (!series || series.length === 0) {
      const y = Math.max(10, Math.min(70, 72 - BASE_PLAYER_OVR * 6));
      return [
        { x: 0, y },
        { x: 400, y },
      ];
    }
    if (series.length === 1) {
      const y0 = Math.max(10, Math.min(70, 72 - BASE_PLAYER_OVR * 6));
      const y1 = Math.max(10, Math.min(70, 72 - series[0].rating * 6));
      return [
        { x: 0, y: y0 },
        { x: 400, y: y1 },
      ];
    }
    return series.map((pt, idx) => ({
      x: Math.round((idx / (series.length - 1)) * 400),
      y: Math.max(10, Math.min(70, Math.round(72 - pt.rating * 6))),
    }));
  })();

  const polylineStr = chartPoints.map((pt) => `${pt.x},${pt.y}`).join(' ');

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl ${surfaceBg}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Hero Banner */}
        <div className="relative p-6 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white text-center space-y-3">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl bg-black/30 hover:bg-black/50 text-white"
          >
            <X className="w-4 h-4" />
          </button>

          <h3 className="text-xl font-black flex items-center justify-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded-md bg-white/15 border border-white/20 text-[11px] font-bold">
              {member.platform === 'PC' ? 'Computer (PC)' : member.platform || 'PlayStation'}
            </span>
            {member.division && (
              <DivisionBadge division={member.division} lang={lang} variant="hero" />
            )}
            <span>{member.gamertag}</span>
            <Flag country={member.country} />
            {isMemberAdmin && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-black uppercase">
                <Shield className="w-3 h-3" />
                Admin
              </span>
            )}
          </h3>
          <p className="text-xs text-emerald-100/85">
            {[member.firstName, member.lastName].filter(Boolean).join(' ') || member.displayName}
          </p>

          {member.quote && (
            <p className="text-xs italic text-emerald-100/80 max-w-md mx-auto">
              &ldquo;{member.quote}&rdquo;
            </p>
          )}

          {(member.timezone ||
            member.discordUsername ||
            member.twitchUsername ||
            (isRegisteredUser && member.phone)) && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
              {member.timezone && (
                <span className="px-2.5 py-1 rounded-lg bg-sky-500/25 border border-sky-400/30 text-sky-100 font-bold">
                  🕒 {getShortTimezoneLabel(member.timezone)}
                </span>
              )}
              {member.discordUsername && (
                <span className="px-2.5 py-1 rounded-lg bg-indigo-500/25 border border-indigo-400/30 text-indigo-100 font-bold">
                  Discord: {member.discordUsername}
                </span>
              )}
              {member.twitchUsername && (
                <a
                  href={`https://twitch.tv/${encodeURIComponent(member.twitchUsername)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/30 text-purple-100 font-bold transition-colors"
                >
                  Twitch: {member.twitchUsername}
                </a>
              )}
              {isRegisteredUser && member.phone && whatsAppUrl && !isViewingSelf && (
                <a
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 font-extrabold shadow-md transition-colors"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'es' ? 'WhatsApp' : 'WhatsApp'} · {member.phone}
                  </span>
                </a>
              )}
              {isRegisteredUser && member.phone && isViewingSelf && (
                <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/20 text-emerald-100 font-bold">
                  Tel: {member.phone}
                </span>
              )}
            </div>
          )}

          {/* Avatar with Profile Picture / Icon Upload */}
          <div className="flex flex-col items-center gap-2">
            <div className="relative inline-block">
              <div
                className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-2xl font-black shadow-xl border-2 border-white/20 overflow-hidden"
                style={{ backgroundColor: member.color }}
              >
                {displayedAvatar ? (
                  <img
                    src={displayedAvatar}
                    alt={member.gamertag}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (member.gamertag || '?')[0]
                )}
              </div>

              {canEditAvatar && (
                <label
                  title={
                    lang === 'es'
                      ? 'Subir foto o icono de perfil'
                      : 'Upload profile picture or icon'
                  }
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shadow-lg border border-white/20 cursor-pointer transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {canEditAvatar && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {avatarPreview ? (
                  <>
                    <button
                      type="button"
                      onClick={handleSaveAvatar}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors"
                    >
                      <Check className="w-3 h-3" />
                      {lang === 'es' ? 'Guardar Foto' : 'Save Avatar'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelPreview}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/30 hover:bg-black/50 text-white/90 text-[11px] font-bold transition-colors"
                    >
                      <X className="w-3 h-3" />
                      {lang === 'es' ? 'Cancelar' : 'Cancel'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-100 text-[11px] font-bold transition-colors"
                    >
                      <Camera className="w-3 h-3" />
                      {lang === 'es' ? 'Cambiar Foto / Icono' : 'Upload Avatar'}
                    </button>
                    {member.avatarUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        {lang === 'es' ? 'Quitar' : 'Remove'}
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            {uploadError && <p className="text-[11px] font-bold text-rose-300">{uploadError}</p>}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-emerald-100/90 tabular-nums">
            <span>
              ⚡ {pRow.p} {lang === 'es' ? 'Partidos Jugados' : 'Games Played'}
            </span>
            <span>
              🏅 <strong>{pRow.pts}</strong> {lang === 'es' ? 'Pts (3G/1E/0P)' : 'Pts (3W/1T/0L)'}
            </span>
            <span>
              🛡️ {lang === 'es' ? 'Integridad:' : 'Integrity:'}{' '}
              <strong>{detailed.integrity}%</strong>
            </span>
            <span>
              🏆 <strong>{playerHonors?.goldCount || 0}</strong>{' '}
              {lang === 'es' ? 'Títulos' : 'Titles'}
            </span>
          </div>

          <div className="pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold">
              <Award className="w-3.5 h-3.5" />
              {pRow.p >= 5
                ? lang === 'es'
                  ? 'Veterano de Torneo'
                  : 'Tournament Veteran'
                : pRow.p > 0
                  ? lang === 'es'
                    ? 'Jugador Activo'
                    : 'First Steps'
                  : lang === 'es'
                    ? 'Novato'
                    : 'Rookie'}
            </span>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 border-b border-slate-800/40 overflow-x-auto">
          {[
            { id: 'ratings', label: lang === 'es' ? 'Ratings y Estadísticas' : 'Game Ratings' },
            { id: 'history', label: lang === 'es' ? `Historial (${pMatches.length})` : `Match History (${pMatches.length})` },
            { id: 'leagues', label: lang === 'es' ? 'Ligas' : 'Leagues' },
            { id: 'achievements', label: lang === 'es' ? 'Trofeos y Logros' : 'Trophies & Honours' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setStatsTab(t.id)}
              className={`px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                statsTab === t.id
                  ? 'border-emerald-500 text-emerald-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="p-6 space-y-5">
          {statsTab === 'ratings' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  className={`p-5 rounded-2xl border space-y-2.5 ${
                    isLight
                      ? 'bg-slate-50 border-slate-200'
                      : 'bg-slate-950/70 border-emerald-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black uppercase tracking-wider">{league.game}</p>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                      {pRow.p >= 5 ? 'Pro' : lang === 'es' ? 'Novato' : 'Rookie'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedText}>Rating (OVR)</span>
                    <span className="text-xl font-black text-emerald-400 tabular-nums">
                      {Number(detailed.ovr ?? BASE_PLAYER_OVR).toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedText}>
                      {lang === 'es' ? 'Puntos de Liga' : 'League Points'}
                    </span>
                    <span className="font-black text-emerald-300">
                      {pRow.pts} ({detailed.ppg} {lang === 'es' ? 'PPJ' : 'PPG'})
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedText}>
                      {lang === 'es' ? 'Partidos Jugados' : 'Games Played'}
                    </span>
                    <span className="font-bold">{pRow.p}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedText}>
                      {lang === 'es' ? 'Récord (G-E-P)' : 'Record (W-D-L)'}
                    </span>
                    <span className="font-bold tabular-nums">
                      <span
                        className="text-emerald-400"
                        title={lang === 'es' ? 'Ganes' : 'Wins'}
                      >
                        {pRow.w}
                        {lang === 'es' ? 'G' : 'W'}
                      </span>{' '}
                      -{' '}
                      <span
                        className="text-amber-400"
                        title={lang === 'es' ? 'Empates' : 'Draws'}
                      >
                        {pRow.d}
                        {lang === 'es' ? 'E' : 'D'}
                      </span>{' '}
                      -{' '}
                      <span
                        className="text-rose-400"
                        title={lang === 'es' ? 'Perdidos' : 'Losses'}
                      >
                        {pRow.l}
                        {lang === 'es' ? 'P' : 'L'}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedText}>
                      {lang === 'es' ? 'Porcentaje de Ganes' : 'Win Rate'}
                    </span>
                    <span className="font-bold">{pRow.winPct.toFixed(1)}%</span>
                  </div>
                </div>

                {/* Detailed Soccer Performance Card */}
                <div
                  className={`p-5 rounded-2xl border space-y-2.5 ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'
                  }`}
                >
                  <p className="text-xs font-black uppercase tracking-wider">
                    {lang === 'es' ? 'Rendimiento en Cancha' : 'Match Statistics'}
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedText}>
                      {lang === 'es' ? 'Goles a Favor / En Contra' : 'Goals For / Against'}
                    </span>
                    <span className="font-bold">
                      {pRow.gf} GF / {pRow.ga} {lang === 'es' ? 'GC' : 'GA'}{' '}
                      <span
                        className={
                          pRow.gd > 0
                            ? 'text-emerald-400'
                            : pRow.gd < 0
                              ? 'text-rose-400'
                              : mutedText
                        }
                      >
                        ({pRow.gd > 0 ? `+${pRow.gd}` : pRow.gd})
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedText}>
                      {lang === 'es' ? 'Promedio de Goles' : 'Goals / Game'}
                    </span>
                    <span className="font-bold">
                      {detailed.gpg} GF • {detailed.gapg} {lang === 'es' ? 'GC' : 'GA'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedText}>
                      {lang === 'es' ? 'Arcos en Cero' : 'Clean Sheets'}
                    </span>
                    <span className="font-bold text-blue-400">{detailed.cleanSheets}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedText}>
                      {lang === 'es' ? 'Mejor Racha / Mayor Gane' : 'Best Streak / Biggest Win'}
                    </span>
                    <span className="font-bold">
                      {detailed.bestWinStreak}
                      {lang === 'es' ? 'G' : 'W'} / +{detailed.biggestWin}{' '}
                      {lang === 'es' ? 'DG' : 'GD'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedText}>
                      {lang === 'es' ? 'Pendientes / Por Jugar' : 'Pending / Upcoming'}
                    </span>
                    <span className="font-bold text-amber-400">
                      {detailed.pendingCount} / {detailed.upcomingCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className={mutedText}>{lang === 'es' ? 'Forma Reciente' : 'Recent Form'}</span>
                    <div className="flex items-center gap-1">
                      {detailed.recentForm.length > 0 ? (
                        detailed.recentForm.map((res, idx) => (
                          <span
                            key={idx}
                            title={formatFormLabel(res, lang)}
                            className={`w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center ${
                              res === 'W'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : res === 'D'
                                  ? 'bg-amber-500/20 text-amber-400'
                                  : 'bg-rose-500/20 text-rose-400'
                            }`}
                          >
                            {formatFormLetter(res, lang)}
                          </span>
                        ))
                      ) : (
                        <span className={mutedText}>—</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {(pRow.penaltyPts || 0) > 0 && (
                <div
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    isLight
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-black inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      {lang === 'es'
                        ? 'Deducciones Oficiales de Temporada'
                        : 'Official Season Point Deductions'}
                    </span>
                    <span className="font-black text-rose-400 tabular-nums">
                      -{pRow.penaltyPts} pts ({pRow.basePts} → {pRow.pts})
                    </span>
                  </div>
                  {Array.isArray(pRow.penaltyItems) && pRow.penaltyItems.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] opacity-85">
                        {lang === 'es'
                          ? 'Partidos sin completar que generaron deducción (-1 pt por rival):'
                          : 'Uncompleted opponent series that resulted in a deduction (-1 pt per rival):'}
                      </p>
                      {pRow.penaltyItems.map((it) => (
                        <div
                          key={it.opponentId}
                          className={`flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg border ${
                            isLight
                              ? 'bg-white border-rose-200/80'
                              : 'bg-slate-950/70 border-rose-500/20'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0 truncate">
                            <span className="font-bold truncate">vs {it.opponentGamertag}</span>
                            <Flag country={it.opponentCountry} />
                            {it.gws?.length > 0 && (
                              <span className={`font-mono text-[10px] ${mutedText}`}>
                                {lang === 'es'
                                  ? `J${it.gws.join(', J')}`
                                  : `GW ${it.gws.join(', ')}`}
                              </span>
                            )}
                          </span>
                          <span className="font-bold text-rose-400 shrink-0 tabular-nums">
                            {it.playedCount}/{it.requiredCount}{' '}
                            {lang === 'es' ? 'jugado(s)' : 'played'} · -{it.pointsDeducted} pt
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Rating Trend SVG */}
              <div
                className={`p-4 rounded-2xl border space-y-2 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
                    {lang === 'es' ? 'Tendencia de Rating' : 'Rating Trend'}
                  </span>
                  <span className={mutedText}>
                    {pRow.p} {lang === 'es' ? 'partidos' : 'events'}
                  </span>
                </div>
                <svg viewBox="0 0 400 80" className="w-full h-20">
                  <line
                    x1="0"
                    y1="40"
                    x2="400"
                    y2="40"
                    stroke="var(--color-slate-700, #43516a)"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  <polyline
                    fill="none"
                    stroke="var(--color-emerald-400, #cf8862)"
                    strokeWidth="2.5"
                    points={polylineStr}
                  />
                  {chartPoints.map((pt, idx) => (
                    <circle
                      key={idx}
                      cx={pt.x}
                      cy={pt.y}
                      r="3.5"
                      fill="var(--color-emerald-400, #cf8862)"
                    />
                  ))}
                </svg>
              </div>
            </>
          )}

          {statsTab === 'history' && (
            <div className="space-y-2">
              {pMatches.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>
                  {lang === 'es' ? 'Sin partidos aún.' : 'No matches played yet.'}
                </p>
              ) : (
                pMatches.map((mt) => {
                  const isHome = mt.homeId === member.id;
                  const myGoals = isHome ? mt.homeScore : mt.awayScore;
                  const oppGoals = isHome ? mt.awayScore : mt.homeScore;
                  const outcomeType =
                    mt.status !== 'approved'
                      ? 'pending'
                      : myGoals > oppGoals
                        ? 'win'
                        : myGoals < oppGoals
                          ? 'loss'
                          : 'draw';
                  const outcomeLabel =
                    outcomeType === 'pending'
                      ? lang === 'es'
                        ? 'PENDIENTE'
                        : 'PENDING'
                      : outcomeType === 'win'
                        ? lang === 'es'
                          ? 'G (+3)'
                          : 'W (+3)'
                        : outcomeType === 'loss'
                          ? lang === 'es'
                            ? 'P (0)'
                            : 'L (0)'
                          : lang === 'es'
                            ? 'E (+1)'
                            : 'D (+1)';
                  return (
                    <div
                      key={mt.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                        isLight
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-slate-950/60 border-slate-800'
                      }`}
                    >
                      <div>
                        <p className="font-bold">
                          {getMember(mt.homeId)?.gamertag}{' '}
                          <span className="text-emerald-400 mx-1">
                            {mt.homeScore} - {mt.awayScore}
                          </span>{' '}
                          {getMember(mt.awayId)?.gamertag}
                        </p>
                        <p className={`text-[10px] ${mutedText}`}>
                          {lang === 'es' ? `J${mt.gw}` : `GW ${mt.gw}`} • {mt.date}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                            outcomeType === 'win'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : outcomeType === 'draw'
                                ? 'bg-amber-500/15 text-amber-400'
                                : outcomeType === 'pending'
                                  ? 'bg-blue-500/15 text-blue-400'
                                  : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {outcomeLabel}
                        </span>
                        {(mt.proofUrl || mt.proofLoaded === false) && (
                          <button
                            onClick={() => onViewProof(mt)}
                            className="px-2.5 py-1 rounded-lg bg-blue-600/20 text-blue-400 text-[10px] font-bold"
                          >
                            {lang === 'es' ? 'Ver Prueba' : 'View Proof'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {statsTab === 'leagues' && (
            <div className="space-y-2.5">
              {detailed.memberLeagues.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>
                  {lang === 'es'
                    ? 'Aún no está inscrito en ninguna liga.'
                    : 'Not enrolled in any leagues yet.'}
                </p>
              ) : (
                detailed.memberLeagues.map((lg) => (
                  <div
                    key={lg.id}
                    className={`p-4 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                      isLight
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <div>
                      <p className="font-black text-sm">{lg.name}</p>
                      <p className={mutedText}>
                        {lg.season} • {lg.game} •{' '}
                        {lg.teamNames?.[member.id] ||
                          (lang === 'es' ? 'Sin club asignado' : 'No club assigned')}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 text-[10px] font-black uppercase">
                      {lg.status || 'active'}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {statsTab === 'achievements' && (
            <div className="space-y-5">
              {/* Engraved Titles & Podium Summary */}
              <div
                className={`p-4 rounded-2xl border space-y-3 ${
                  isLight
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-amber-500/5 border-amber-500/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-black text-amber-400">
                      {lang === 'es' ? 'Placa de Títulos y Podios' : 'Championships & Podium Plaque'}
                    </p>
                    {league?.name && (
                      <span className={`text-[11px] font-bold ${mutedText}`}>
                        · {league.name} ({league.season})
                      </span>
                    )}
                    {isUltimateTeamLeague(league) && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 text-amber-400 text-[9px] font-black uppercase">
                        <Sparkles className="w-2.5 h-2.5" />
                        Ultimate Team
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                    <span className="text-amber-400">
                      🏆 {playerHonors?.goldCount || 0} {lang === 'es' ? '1.º' : '1st'}
                    </span>
                    <span className={mutedText}>
                      🥈 {playerHonors?.silverCount || 0} {lang === 'es' ? '2.º' : '2nd'}
                    </span>
                    <span className="text-amber-600">
                      🥉 {playerHonors?.bronzeCount || 0} {lang === 'es' ? '3.º' : '3rd'}
                    </span>
                  </div>
                </div>

                {playerHonors?.titles && playerHonors.titles.length > 0 ? (
                  <div className="space-y-1.5 text-xs">
                    {playerHonors.titles.map((t) => (
                      <div
                        key={t.leagueId}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="font-bold">
                          🏆 {t.leagueName} · <span className={mutedText}>{t.season}</span>
                        </span>
                        <span className={`tabular-nums ${mutedText}`}>
                          {typeof t.w === 'number'
                            ? formatRecord(t.w, t.d, t.l, lang)
                            : t.record}{' '}
                          ({t.pts} pts)
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={`text-xs ${mutedText}`}>
                    {lang === 'es'
                      ? 'Sin títulos grabados todavía en este torneo.'
                      : 'No completed titles engraved yet for this tournament.'}
                  </p>
                )}
              </div>

              {/* Admin Special Plaques */}
              {playerHonors?.customAwards && playerHonors.customAwards.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-black">
                    {lang === 'es' ? 'Placas Especiales del Torneo' : 'Tournament Special Plaques'}
                  </p>
                  <div className="space-y-2">
                    {playerHonors.customAwards.map((aw) => (
                      <div
                        key={aw.id}
                        className={`p-3 rounded-xl border text-xs space-y-0.5 ${
                          isLight
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-slate-950/60 border-slate-800'
                        }`}
                      >
                        <p className="font-black text-amber-400">★ {aw.title}</p>
                        {aw.note && <p className={`italic ${mutedText}`}>&ldquo;{aw.note}&rdquo;</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tournament Milestones */}
              {playerHonors?.milestones && playerHonors.milestones.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-black">
                    {lang === 'es' ? 'Hitos del Torneo Desbloqueados' : 'Unlocked Tournament Milestones'}
                  </p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {playerHonors.milestones.map((ms) => (
                      <span
                        key={ms.id}
                        className={`px-2.5 py-1 rounded-lg border font-bold ${
                          isLight
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                        }`}
                      >
                        {lang === 'es' ? ms.es : ms.en}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Season Badges */}
              <div className="space-y-2">
                <p className="text-xs font-black">
                  {lang === 'es' ? 'Insignias de Temporada' : 'Season Badges'}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {AWARDS_LIST.slice(0, 6).map((aw) => {
                    const unlocked = detailed.unlockedAwards.has(aw.en);
                    return (
                      <div
                        key={aw.en}
                        className={`p-3 rounded-xl border text-xs space-y-1 transition-opacity ${
                          unlocked
                            ? isLight
                              ? 'bg-emerald-50 border-emerald-300'
                              : 'bg-emerald-500/10 border-emerald-500/40'
                            : isLight
                              ? 'bg-slate-50 border-slate-200 opacity-60'
                              : 'bg-slate-950/60 border-slate-800 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xl">{aw.icon}</span>
                          {unlocked && (
                            <span className="text-[10px] font-black text-emerald-400">
                              {lang === 'es' ? 'Logrado' : 'Earned'}
                            </span>
                          )}
                        </div>
                        <p className="font-bold">{lang === 'es' ? aw.es : aw.en}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PlayerStatsModal;
