import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  FileImage,
  Layers,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import Flag from './Flag';
import ScoreWheelPicker from './ScoreWheelPicker';
import {
  applyEarlyQuitScore,
  calculateEarlyQuitPenalty,
} from '../lib/earlyQuit';

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isSupportedProofFile(file) {
  if (!file) return false;
  if (file.type && (file.type.startsWith('image/') || file.type.startsWith('video/'))) {
    return true;
  }
  const name = String(file.name || '').toLowerCase();
  return /\.(png|jpe?g|webp|gif|bmp|heic|heif|mp4|mov|webm|mkv)$/.test(name);
}

function MatchScoreAndProofSection({
  badgeLabel,
  league,
  lang,
  isLight,
  mutedText,
  gw,
  fixtureDate,
  homeMember,
  awayMember,
  homeClub,
  awayClub,
  homeScore,
  setHomeScore,
  awayScore,
  setAwayScore,
  proofFile = null,
  proofPreview,
  proofLink,
  setProofLink,
  ocrLoading,
  ocrStatus,
  ocrMeta,
  aiOcrEnabled = true,
  onProofFileChange,
  onAutoDetectOCR,
  earlyQuit = false,
  setEarlyQuit,
  quitSide = 'away',
  setQuitSide,
  quitMinute = '45',
  setQuitMinute,
}) {
  const fileInputRef = useRef(null);
  const dragDepthRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dropError, setDropError] = useState('');

  const handleIncomingFile = (file) => {
    if (!file) return;
    if (!isSupportedProofFile(file)) {
      setDropError(
        lang === 'es'
          ? 'Archivo no compatible. Arrastra una imagen (PNG, JPG, WEBP) o video (MP4, MOV).'
          : 'Unsupported file type. Drop an image (PNG, JPG, WEBP) or video (MP4, MOV).'
      );
      return;
    }
    setDropError('');
    onProofFileChange({ target: { files: [file] } });
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      handleIncomingFile(droppedFile);
    }
  };

  const handlePaste = (e) => {
    const pastedFile =
      e.clipboardData?.files?.[0] ||
      Array.from(e.clipboardData?.items || [])
        .find((item) => item.kind === 'file')
        ?.getAsFile();
    if (pastedFile) {
      e.preventDefault();
      handleIncomingFile(pastedFile);
    }
  };

  const penaltyInfo = earlyQuit
    ? calculateEarlyQuitPenalty(quitMinute)
    : { valid: true, quitMinute: null, minutesRemaining: 0, penaltyGoals: 0 };

  const effectiveScores =
    earlyQuit && penaltyInfo.valid
      ? applyEarlyQuitScore(homeScore, awayScore, quitSide, penaltyInfo.penaltyGoals)
      : {
          finalHomeScore: Math.max(0, Number(homeScore) || 0),
          finalAwayScore: Math.max(0, Number(awayScore) || 0),
        };

  const homePointsPreview =
    effectiveScores.finalHomeScore > effectiveScores.finalAwayScore
      ? 3
      : effectiveScores.finalHomeScore === effectiveScores.finalAwayScore
        ? 1
        : 0;
  const awayPointsPreview =
    effectiveScores.finalAwayScore > effectiveScores.finalHomeScore
      ? 3
      : effectiveScores.finalHomeScore === effectiveScores.finalAwayScore
        ? 1
        : 0;

  const quitterMember = quitSide === 'home' ? homeMember : awayMember;
  const beneficiaryMember = quitSide === 'home' ? awayMember : homeMember;

  return (
    <div className="space-y-4">
      {/* Locked Fixture Scoreboard Banner */}
      <div
        className={`p-4 rounded-xl border flex flex-col items-center gap-2.5 text-center ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
        }`}
      >
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {badgeLabel && (
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 text-[10px] font-black uppercase tracking-wider">
              {badgeLabel}
            </span>
          )}
          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
            {league.game} • {lang === 'es' ? `Jornada ${gw}` : `Matchday ${gw}`}
            {fixtureDate ? ` • ${fixtureDate}` : ''}
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5 w-full pt-1">
          {/* Home Column */}
          <div className="flex flex-col items-center gap-2 min-w-0">
            <div className="text-center min-w-0 max-w-full">
              <div className="font-black text-sm flex items-center justify-center gap-1.5 flex-wrap">
                <span className="truncate">{homeMember?.gamertag}</span>
                <Flag country={homeMember?.country} />
              </div>
              {homeClub && <p className={`text-[10px] truncate ${mutedText}`}>{homeClub}</p>}
            </div>
            <ScoreWheelPicker
              value={homeScore}
              onChange={setHomeScore}
              label={homeMember?.gamertag ? `${homeMember.gamertag} score` : 'Home score'}
              isLight={isLight}
              mutedText={mutedText}
              lang={lang}
            />
          </div>

          <div className="flex flex-col items-center justify-center">
            <span className="font-black text-2xl text-slate-500">–</span>
          </div>

          {/* Away Column */}
          <div className="flex flex-col items-center gap-2 min-w-0">
            <div className="text-center min-w-0 max-w-full">
              <div className="font-black text-sm flex items-center justify-center gap-1.5 flex-wrap">
                <Flag country={awayMember?.country} />
                <span className="truncate">{awayMember?.gamertag}</span>
              </div>
              {awayClub && <p className={`text-[10px] truncate ${mutedText}`}>{awayClub}</p>}
            </div>
            <ScoreWheelPicker
              value={awayScore}
              onChange={setAwayScore}
              label={awayMember?.gamertag ? `${awayMember.gamertag} score` : 'Away score'}
              isLight={isLight}
              mutedText={mutedText}
              lang={lang}
            />
          </div>
        </div>

        {/* Standard Soccer Points Preview */}
        <div className={`text-[11px] font-bold flex items-center gap-3 pt-1 ${mutedText}`}>
          <span>
            {homeMember?.gamertag}:{' '}
            <strong className="text-emerald-400">+{homePointsPreview} pts</strong>
          </span>
          <span>•</span>
          <span>
            {awayMember?.gamertag}:{' '}
            <strong className="text-emerald-400">+{awayPointsPreview} pts</strong>
          </span>
        </div>
      </div>

      {/* Early Quit / Rage Quit Option (+1 goal per 10 minutes remaining) */}
      {setEarlyQuit && (
        <div
          className={`p-4 rounded-xl border space-y-3 transition-colors ${
            earlyQuit
              ? isLight
                ? 'bg-rose-50/80 border-rose-300'
                : 'bg-rose-500/10 border-rose-500/40'
              : isLight
                ? 'bg-slate-50 border-slate-200'
                : 'bg-slate-950/60 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                  earlyQuit
                    ? 'bg-rose-500/20 text-rose-400'
                    : isLight
                      ? 'bg-slate-200/80 text-slate-600'
                      : 'bg-slate-800 text-slate-400'
                }`}
              >
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black">
                  {lang === 'es'
                    ? '¿Un jugador abandonó el partido antes de terminar?'
                    : 'Did a player quit the game early?'}
                </p>
                <p className={`text-[11px] ${mutedText}`}>
                  {lang === 'es'
                    ? 'Se suma +1 gol por cada 10 min restantes y se envía alerta a los admins para revisión.'
                    : 'Adds +1 goal per 10 min left (90 min match) and alerts admins to review.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={earlyQuit}
              onClick={() => setEarlyQuit((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                earlyQuit
                  ? 'bg-rose-600'
                  : isLight
                    ? 'bg-slate-300'
                    : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  earlyQuit ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {earlyQuit && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Who quit */}
                <div className="space-y-1.5">
                  <label className={`block text-[11px] font-bold ${mutedText}`}>
                    {lang === 'es' ? '¿Quién abandonó?' : 'Who quit early?'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { side: 'home', member: homeMember },
                      { side: 'away', member: awayMember },
                    ].map(({ side, member }) => {
                      const active = quitSide === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setQuitSide?.(side)}
                          className={`px-2.5 py-2 rounded-xl border text-xs font-bold truncate transition-colors ${
                            active
                              ? 'bg-rose-600 border-rose-500 text-white'
                              : isLight
                                ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {member?.gamertag || (side === 'home' ? 'Home' : 'Away')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Minute left */}
                <div className="space-y-1.5">
                  <label className={`block text-[11px] font-bold ${mutedText}`}>
                    {lang === 'es'
                      ? 'Minuto en que abandonó (0–90)'
                      : 'Match minute player left (0–90)'}
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Clock
                        className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={90}
                        required
                        value={quitMinute}
                        onChange={(e) => setQuitMinute?.(e.target.value)}
                        placeholder="45"
                        className={`w-full pl-8 pr-8 py-2 rounded-xl border text-xs font-bold tabular-nums ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-900'
                            : 'bg-slate-900 border-slate-700 text-slate-100'
                        }`}
                      />
                      <span
                        className={`absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold ${mutedText}`}
                      >
                        min
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {[
                      { label: lang === 'es' ? "MT (45')" : "HT (45')", val: '45' },
                      { label: "30'", val: '30' },
                      { label: "60'", val: '60' },
                      { label: "75'", val: '75' },
                    ].map((preset) => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() => setQuitMinute?.(preset.val)}
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold tabular-nums transition-colors ${
                          String(quitMinute) === preset.val
                            ? 'bg-rose-600/20 border-rose-500/60 text-rose-400'
                            : isLight
                              ? 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
                              : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Penalty Calculation Box */}
              {penaltyInfo.valid ? (
                <div
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    isLight
                      ? 'bg-white border-rose-200 text-slate-800'
                      : 'bg-slate-950/75 border-rose-500/30 text-slate-200'
                  }`}
                >
                  <p className="font-bold flex items-center justify-between gap-2 flex-wrap">
                    <span>
                      {lang === 'es'
                        ? `${quitterMember?.gamertag || 'Jugador'} salió al min ${penaltyInfo.quitMinute}' (${penaltyInfo.minutesRemaining} min restantes)`
                        : `${quitterMember?.gamertag || 'Player'} left at ${penaltyInfo.quitMinute}' (${penaltyInfo.minutesRemaining} min left)`}
                    </span>
                    <span className="text-emerald-400 font-black tabular-nums">
                      +{penaltyInfo.penaltyGoals}{' '}
                      {lang === 'es'
                        ? penaltyInfo.penaltyGoals === 1
                          ? 'gol'
                          : 'goles'
                        : penaltyInfo.penaltyGoals === 1
                          ? 'goal'
                          : 'goals'}{' '}
                      → {beneficiaryMember?.gamertag}
                    </span>
                  </p>
                  <p className={`text-[11px] flex items-center justify-between gap-2 flex-wrap ${mutedText}`}>
                    <span>
                      {lang === 'es'
                        ? 'Marcador al abandonar (arriba):'
                        : 'Score at quit (above):'}{' '}
                      <strong className="tabular-nums">
                        {homeScore} – {awayScore}
                      </strong>
                    </span>
                    <span>
                      {lang === 'es' ? 'Marcador final enviado:' : 'Final submitted score:'}{' '}
                      <strong className="text-emerald-400 font-black text-xs tabular-nums">
                        {effectiveScores.finalHomeScore} – {effectiveScores.finalAwayScore}
                      </strong>
                    </span>
                  </p>
                </div>
              ) : (
                <p className="text-[11px] font-bold text-rose-400">
                  {lang === 'es'
                    ? 'Ingresa un minuto válido entre 0 y 90.'
                    : 'Enter a valid match minute between 0 and 90.'}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Proof Upload + Real Gemini AI Score Reader */}
      <div
        className={`p-4 rounded-xl border space-y-3 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-bold flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-emerald-400" />
            {badgeLabel
              ? lang === 'es'
                ? `Evidencia — ${badgeLabel} (Captura / Video)`
                : `Match Proof — ${badgeLabel} (Screenshot / Video)`
              : lang === 'es'
                ? 'Evidencia del Partido (Captura / Video)'
                : 'Match Proof (Screenshot / Video)'}
          </label>
          {aiOcrEnabled ? (
            <button
              type="button"
              onClick={() => onAutoDetectOCR()}
              disabled={ocrLoading || !proofPreview}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-[11px] font-bold disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {ocrLoading
                ? lang === 'es'
                  ? 'Leyendo marcador con IA...'
                  : 'Reading Scoreboard with AI...'
                : lang === 'es'
                  ? 'Leer Marcador con IA'
                  : 'Read Score with AI'}
            </button>
          ) : (
            <span className={`text-[11px] font-bold ${mutedText}`}>
              {lang === 'es' ? 'Marcador Manual' : 'Manual Score Entry'}
            </span>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) {
              handleIncomingFile(picked);
            }
            e.target.value = '';
          }}
          className="hidden"
        />

        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onPaste={handlePaste}
          aria-label={
            lang === 'es'
              ? 'Arrastra y suelta captura o video aquí, o haz clic para seleccionar archivo'
              : 'Drag and drop screenshot or video here, or click to browse files'
          }
          className={`group rounded-xl border-2 border-dashed transition-all cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-emerald-500/60 ${
            proofPreview ? 'p-3.5' : 'p-5 sm:p-6'
          } ${
            isDragging
              ? 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-500/30 scale-[1.01]'
              : isLight
                ? 'border-slate-300 bg-white/80 hover:border-emerald-500/70 hover:bg-emerald-50/40'
                : 'border-slate-700 bg-slate-900/60 hover:border-emerald-500/60 hover:bg-emerald-500/5'
          }`}
        >
          {proofPreview || proofFile ? (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <FileImage className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {isDragging
                      ? lang === 'es'
                        ? 'Suelta para reemplazar la evidencia'
                        : 'Drop file to replace proof'
                      : proofFile?.name ||
                        (lang === 'es' ? 'Evidencia cargada' : 'Proof uploaded')}
                  </p>
                  <p className={`text-[11px] ${mutedText}`}>
                    {proofFile?.size ? `${formatFileSize(proofFile.size)} · ` : ''}
                    {lang === 'es'
                      ? 'Arrastra otro archivo o haz clic para reemplazar'
                      : 'Drag & drop another file or click to replace'}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-600/20 text-emerald-400 text-[11px] font-bold shrink-0">
                {lang === 'es' ? 'Cambiar Archivo' : 'Replace File'}
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center gap-2">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-colors ${
                  isDragging
                    ? 'bg-emerald-500 text-white'
                    : 'bg-emerald-500/15 text-emerald-400 group-hover:bg-emerald-500/25'
                }`}
              >
                <Upload className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-black">
                  {isDragging
                    ? lang === 'es'
                      ? 'Suelta la captura o video aquí'
                      : 'Drop screenshot or video here'
                    : lang === 'es'
                      ? 'Arrastra y suelta tu captura o video aquí'
                      : 'Drag & drop screenshot or video here'}
                </p>
                <p className={`text-[11px] ${mutedText}`}>
                  {lang === 'es'
                    ? 'o haz clic para seleccionar desde tu PC/celular · Ctrl+V para pegar'
                    : 'or click to browse from your PC/device · Ctrl+V to paste'}
                </p>
              </div>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                  isLight
                    ? 'bg-slate-100 text-slate-500'
                    : 'bg-slate-800/80 text-slate-400'
                }`}
              >
                PNG · JPG · WEBP · MP4 · MOV
              </span>
            </div>
          )}
        </div>

        {dropError && (
          <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{dropError}</span>
          </div>
        )}

        {aiOcrEnabled && ocrStatus && (
          <div
            className={`p-3 rounded-xl border text-xs space-y-1.5 ${
              ocrMeta?.error
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                : ocrMeta?.matchesExpectedFixture === false
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                  : 'border-blue-500/30 bg-blue-500/10 text-blue-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold flex items-center gap-1.5">
                {ocrMeta?.error || ocrMeta?.matchesExpectedFixture === false ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                )}
                {ocrStatus}
              </span>
              {ocrMeta?.confidence && (
                <span className="px-2 py-0.5 rounded bg-black/25 text-[10px] font-black uppercase">
                  {lang === 'es' ? 'Confianza' : 'Confidence'}: {ocrMeta.confidence}
                </span>
              )}
            </div>
            {(ocrMeta?.detectedHomeTeam || ocrMeta?.detectedAwayTeam) && (
              <p className="text-[11px] opacity-90">
                {lang === 'es' ? 'Equipos leídos en pantalla:' : 'Detected on screen:'}{' '}
                <strong>{ocrMeta.detectedHomeTeam || '?'}</strong> vs{' '}
                <strong>{ocrMeta.detectedAwayTeam || '?'}</strong>
              </p>
            )}
            {ocrMeta?.notes && <p className="text-[11px] opacity-90">{ocrMeta.notes}</p>}
          </div>
        )}

        {proofPreview &&
          (proofPreview.startsWith('data:video/') ? (
            <video
              src={proofPreview}
              controls
              className="max-h-56 w-full rounded-xl border border-slate-800 bg-black/40"
            />
          ) : (
            <img
              src={proofPreview}
              alt="Proof preview"
              className="max-h-56 w-full rounded-xl border border-slate-800 object-contain bg-black/30"
            />
          ))}

        <div>
          <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
            {lang === 'es'
              ? 'O pega un enlace de transmisión (Twitch / YouTube):'
              : 'Or paste a stream link (Twitch / YouTube):'}
          </label>
          <input
            type="url"
            placeholder="https://twitch.tv/..."
            value={proofLink}
            onChange={(e) => setProofLink(e.target.value)}
            className={`w-full px-3 py-2 rounded-xl border text-xs ${
              isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
            }`}
          />
        </div>
      </div>
    </div>
  );
}

export function SubmitResultView({
  league,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  unplayedFixtures,
  currentUser,
  isAdmin = false,
  fixtureLocked = false,
  aiOcrEnabled = true,
  getMember,
  subHomeId,
  subAwayId,
  subGw,
  subHomeScore,
  setSubHomeScore,
  subAwayScore,
  setSubAwayScore,
  subProofFile,
  subProofPreview,
  subProofLink,
  setSubProofLink,
  ocrLoading,
  ocrStatus,
  ocrMeta,
  pairedSecondFixture = null,
  includeSecondGame = false,
  setIncludeSecondGame,
  sub2HomeScore = 0,
  setSub2HomeScore,
  sub2AwayScore = 0,
  setSub2AwayScore,
  sub2ProofFile = null,
  sub2ProofPreview = '',
  sub2ProofLink = '',
  setSub2ProofLink,
  ocr2Loading = false,
  ocr2Status = '',
  ocr2Meta = null,
  subEarlyQuit = false,
  setSubEarlyQuit,
  subQuitSide = 'away',
  setSubQuitSide,
  subQuitMinute = '45',
  setSubQuitMinute,
  sub2EarlyQuit = false,
  setSub2EarlyQuit,
  sub2QuitSide = 'away',
  setSub2QuitSide,
  sub2QuitMinute = '45',
  setSub2QuitMinute,
  onSelectFixture,
  onProofFileChange,
  onAutoDetectOCR,
  onSecondProofFileChange,
  onAutoDetectOCR2,
  onSubmitMatch,
  submittingMatch = false,
  onBack,
}) {
  const [fixtureSearch, setFixtureSearch] = useState('');
  const [onlyMyGames, setOnlyMyGames] = useState(false);

  const homeMember = getMember(subHomeId);
  const awayMember = getMember(subAwayId);
  const homeClub = league.teamNames?.[subHomeId] || '';
  const awayClub = league.teamNames?.[subAwayId] || '';

  const currentFixtureKey = `${subGw}:${subHomeId}:${subAwayId}`;
  const activeFixture = unplayedFixtures.find(
    (fx) => `${fx.gw}:${fx.homeId}:${fx.awayId}` === currentFixtureKey
  );

  const myUnplayedFixtures = useMemo(
    () =>
      currentUser
        ? unplayedFixtures.filter(
            (fx) => fx.homeId === currentUser.id || fx.awayId === currentUser.id
          )
        : unplayedFixtures,
    [unplayedFixtures, currentUser]
  );

  const baseSelectableFixtures = useMemo(() => {
    if (isAdmin) {
      return onlyMyGames && myUnplayedFixtures.length > 0
        ? myUnplayedFixtures
        : unplayedFixtures;
    }
    return myUnplayedFixtures.length > 0 ? myUnplayedFixtures : unplayedFixtures;
  }, [isAdmin, onlyMyGames, myUnplayedFixtures, unplayedFixtures]);

  const selectableFixtures = useMemo(
    () =>
      activeFixture &&
      !baseSelectableFixtures.some((fx) => fx.id === activeFixture.id)
        ? [activeFixture, ...baseSelectableFixtures]
        : baseSelectableFixtures,
    [activeFixture, baseSelectableFixtures]
  );

  const trimmedFixtureSearch = fixtureSearch.trim().toLowerCase();
  const filteredSelectableFixtures = useMemo(() => {
    const tokens = trimmedFixtureSearch.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return selectableFixtures;
    return selectableFixtures.filter((fx) => {
      const h = getMember(fx.homeId);
      const a = getMember(fx.awayId);
      const hClub = league.teamNames?.[fx.homeId] || '';
      const aClub = league.teamNames?.[fx.awayId] || '';
      const haystack = [
        h?.gamertag,
        h?.displayName,
        h?.firstName,
        h?.lastName,
        a?.gamertag,
        a?.displayName,
        a?.firstName,
        a?.lastName,
        hClub,
        aClub,
        fx.date,
        `gw${fx.gw} gw ${fx.gw} j${fx.gw} jornada ${fx.gw} matchday ${fx.gw}`,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return tokens.every((t) => haystack.includes(t));
    });
  }, [selectableFixtures, trimmedFixtureSearch, getMember, league.teamNames]);

  const secondHomeMember = pairedSecondFixture
    ? getMember(pairedSecondFixture.homeId)
    : null;
  const secondAwayMember = pairedSecondFixture
    ? getMember(pairedSecondFixture.awayId)
    : null;
  const secondHomeClub = pairedSecondFixture
    ? league.teamNames?.[pairedSecondFixture.homeId] || ''
    : '';
  const secondAwayClub = pairedSecondFixture
    ? league.teamNames?.[pairedSecondFixture.awayId] || ''
    : '';

  const secondGameActive = Boolean(includeSecondGame && pairedSecondFixture);
  const missingGame1Proof = !subProofFile && !subProofLink.trim();
  const missingGame2Proof = secondGameActive && !sub2ProofFile && !sub2ProofLink.trim();
  const invalidGame1Quit = subEarlyQuit && !calculateEarlyQuitPenalty(subQuitMinute).valid;
  const invalidGame2Quit =
    secondGameActive && sub2EarlyQuit && !calculateEarlyQuitPenalty(sub2QuitMinute).valid;

  return (
    <div className={`p-6 rounded-2xl border max-w-2xl mx-auto space-y-5 ${surfaceBg}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black flex items-center gap-2">
            <Upload className="w-5 h-5 text-emerald-400" />
            {lang === 'es' ? 'Enviar Resultado con Prueba' : 'Submit Match Result & Proof'}
          </h2>
          <p className={`text-[11px] ${mutedText}`}>
            {aiOcrEnabled
              ? lang === 'es'
                ? 'Sube una captura del marcador final para que la IA lea el resultado automáticamente.'
                : 'Upload a match scoreboard screenshot and AI will read the score for this specific game.'
              : lang === 'es'
                ? 'Sube la captura del marcador final y selecciona el resultado manualmente arriba.'
                : 'Upload a match scoreboard screenshot and set the final score manually above.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold shrink-0 ${
            isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {lang === 'es' ? 'Volver a Pendientes' : 'Back to Pending Games'}
        </button>
      </div>

      {/* Match selector only shown when opening the general Submit tab (hidden when opened from a specific fixture) */}
      {!fixtureLocked && selectableFixtures.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className={`block text-[11px] font-bold ${mutedText}`}>
              {lang === 'es'
                ? `Partido Programado (${filteredSelectableFixtures.length}${
                    trimmedFixtureSearch ? ` de ${selectableFixtures.length}` : ''
                  })`
                : `Select Pending Fixture (${filteredSelectableFixtures.length}${
                    trimmedFixtureSearch ? ` of ${selectableFixtures.length}` : ''
                  })`}
            </label>
            {isAdmin && currentUser && myUnplayedFixtures.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const next = !onlyMyGames;
                  setOnlyMyGames(next);
                  if (
                    next &&
                    myUnplayedFixtures[0] &&
                    activeFixture &&
                    activeFixture.homeId !== currentUser.id &&
                    activeFixture.awayId !== currentUser.id
                  ) {
                    onSelectFixture(myUnplayedFixtures[0]);
                  }
                }}
                className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-colors ${
                  onlyMyGames
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                      : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {onlyMyGames
                  ? lang === 'es'
                    ? `Solo Mis Partidos (${myUnplayedFixtures.length})`
                    : `Only My Games (${myUnplayedFixtures.length})`
                  : lang === 'es'
                    ? `Filtrar: Mis Partidos (${myUnplayedFixtures.length})`
                    : `Filter: My Games (${myUnplayedFixtures.length})`}
              </button>
            )}
          </div>

          <div className="relative">
            <Search
              className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`}
            />
            <input
              type="text"
              value={fixtureSearch}
              onChange={(e) => setFixtureSearch(e.target.value)}
              placeholder={
                lang === 'es'
                  ? 'Buscar tu rival, equipo o jornada (ej. gamertag, J5)...'
                  : 'Search opponent, club, or matchday (e.g. gamertag, GW 5)...'
              }
              aria-label={
                lang === 'es' ? 'Buscar partido programado' : 'Search pending fixture'
              }
              className={`w-full pl-9 pr-16 py-2 rounded-xl border text-xs font-medium transition-colors ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-emerald-500'
                  : 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500'
              } focus:outline-none`}
            />
            {fixtureSearch && (
              <button
                type="button"
                onClick={() => setFixtureSearch('')}
                className={`absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-bold ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <X className="w-3 h-3" />
                {lang === 'es' ? 'Limpiar' : 'Clear'}
              </button>
            )}
          </div>

          {trimmedFixtureSearch ? (
            filteredSelectableFixtures.length > 0 ? (
              <div
                className={`max-h-44 overflow-y-auto rounded-xl border divide-y ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 divide-slate-200'
                    : 'bg-slate-950/70 border-slate-800 divide-slate-800/80'
                }`}
              >
                {filteredSelectableFixtures.map((fx) => {
                  const key = `${fx.gw}:${fx.homeId}:${fx.awayId}`;
                  const selected = key === currentFixtureKey;
                  return (
                    <button
                      key={fx.id}
                      type="button"
                      onClick={() => onSelectFixture(fx)}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                        selected
                          ? 'bg-emerald-600/20 text-emerald-400 font-black'
                          : isLight
                            ? 'hover:bg-white text-slate-800 font-bold'
                            : 'hover:bg-slate-900 text-slate-200 font-bold'
                      }`}
                    >
                      <span className="truncate">
                        {lang === 'es' ? `J${fx.gw}` : `GW ${fx.gw}`} •{' '}
                        {getMember(fx.homeId)?.gamertag}{' '}
                        <span className={`font-normal ${mutedText}`}>vs</span>{' '}
                        {getMember(fx.awayId)?.gamertag}
                      </span>
                      <span className={`text-[10px] shrink-0 tabular-nums ${mutedText}`}>
                        {selected
                          ? lang === 'es'
                            ? 'Seleccionado'
                            : 'Selected'
                          : fx.date}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className={`text-xs py-1 ${mutedText}`}>
                {lang === 'es'
                  ? `No se encontró ningún partido pendiente para "${fixtureSearch.trim()}".`
                  : `No pending fixtures matching "${fixtureSearch.trim()}".`}
              </p>
            )
          ) : (
            <select
              value={currentFixtureKey}
              onChange={(e) => {
                const found = selectableFixtures.find(
                  (fx) => `${fx.gw}:${fx.homeId}:${fx.awayId}` === e.target.value
                );
                if (found) onSelectFixture(found);
              }}
              className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${
                isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
              }`}
            >
              {selectableFixtures.map((fx) => {
                const key = `${fx.gw}:${fx.homeId}:${fx.awayId}`;
                return (
                  <option key={fx.id} value={key}>
                    {lang === 'es' ? `Jornada ${fx.gw}` : `Matchday ${fx.gw}`} •{' '}
                    {getMember(fx.homeId)?.gamertag} vs {getMember(fx.awayId)?.gamertag} ({fx.date})
                  </option>
                );
              })}
            </select>
          )}
        </div>
      )}

      <form onSubmit={onSubmitMatch} className="space-y-5">
        {/* Game 1 Section */}
        <MatchScoreAndProofSection
          badgeLabel={
            secondGameActive ? (lang === 'es' ? 'Partido 1' : 'Game 1') : ''
          }
          league={league}
          lang={lang}
          isLight={isLight}
          mutedText={mutedText}
          gw={subGw}
          fixtureDate={activeFixture?.date}
          homeMember={homeMember}
          awayMember={awayMember}
          homeClub={homeClub}
          awayClub={awayClub}
          homeScore={subHomeScore}
          setHomeScore={setSubHomeScore}
          awayScore={subAwayScore}
          setAwayScore={setSubAwayScore}
          proofFile={subProofFile}
          proofPreview={subProofPreview}
          proofLink={subProofLink}
          setProofLink={setSubProofLink}
          ocrLoading={ocrLoading}
          ocrStatus={ocrStatus}
          ocrMeta={ocrMeta}
          aiOcrEnabled={aiOcrEnabled}
          onProofFileChange={onProofFileChange}
          onAutoDetectOCR={onAutoDetectOCR}
          earlyQuit={subEarlyQuit}
          setEarlyQuit={setSubEarlyQuit}
          quitSide={subQuitSide}
          setQuitSide={setSubQuitSide}
          quitMinute={subQuitMinute}
          setQuitMinute={setSubQuitMinute}
        />

        {/* Optional Paired Second Game (Return Leg) Toggle */}
        {pairedSecondFixture && setIncludeSecondGame && (
          <div
            className={`p-4 rounded-xl border transition-colors space-y-4 ${
              secondGameActive
                ? isLight
                  ? 'bg-emerald-50/50 border-emerald-400/70'
                  : 'bg-emerald-950/20 border-emerald-500/40'
                : isLight
                  ? 'bg-slate-50 border-slate-200'
                  : 'bg-slate-950/40 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Layers className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black">
                    {lang === 'es'
                      ? 'También subir el Partido 2 (Vuelta) ahora'
                      : 'Also upload Game 2 (Return Leg) at the same time'}
                  </p>
                  <p className={`text-[11px] truncate ${mutedText}`}>
                    {lang === 'es'
                      ? `Jornada ${pairedSecondFixture.gw}`
                      : `Matchday ${pairedSecondFixture.gw}`}{' '}
                    • {secondHomeMember?.gamertag} vs {secondAwayMember?.gamertag}
                    {pairedSecondFixture.date ? ` (${pairedSecondFixture.date})` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={secondGameActive}
                onClick={() => setIncludeSecondGame((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  secondGameActive
                    ? 'bg-emerald-600'
                    : isLight
                      ? 'bg-slate-300'
                      : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    secondGameActive ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {secondGameActive && (
              <MatchScoreAndProofSection
                badgeLabel={lang === 'es' ? 'Partido 2' : 'Game 2'}
                league={league}
                lang={lang}
                isLight={isLight}
                mutedText={mutedText}
                gw={pairedSecondFixture.gw}
                fixtureDate={pairedSecondFixture.date}
                homeMember={secondHomeMember}
                awayMember={secondAwayMember}
                homeClub={secondHomeClub}
                awayClub={secondAwayClub}
                homeScore={sub2HomeScore}
                setHomeScore={setSub2HomeScore}
                awayScore={sub2AwayScore}
                setAwayScore={setSub2AwayScore}
                proofFile={sub2ProofFile}
                proofPreview={sub2ProofPreview}
                proofLink={sub2ProofLink}
                setProofLink={setSub2ProofLink}
                ocrLoading={ocr2Loading}
                ocrStatus={ocr2Status}
                ocrMeta={ocr2Meta}
                aiOcrEnabled={aiOcrEnabled}
                onProofFileChange={onSecondProofFileChange}
                onAutoDetectOCR={onAutoDetectOCR2}
                earlyQuit={sub2EarlyQuit}
                setEarlyQuit={setSub2EarlyQuit}
                quitSide={sub2QuitSide}
                setQuitSide={setSub2QuitSide}
                quitMinute={sub2QuitMinute}
                setQuitMinute={setSub2QuitMinute}
              />
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={
            submittingMatch ||
            missingGame1Proof ||
            missingGame2Proof ||
            invalidGame1Quit ||
            invalidGame2Quit
          }
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-black shadow-lg shadow-emerald-900/30"
        >
          {submittingMatch
            ? lang === 'es'
              ? 'Verificando y Enviando...'
              : 'Verifying & Submitting...'
            : secondGameActive
              ? lang === 'es'
                ? 'Enviar Ambos Resultados (2 Partidos)'
                : 'Submit Both Results (2 Games)'
              : lang === 'es'
                ? 'Enviar Resultado Oficial'
                : 'Submit Official Result'}
        </button>
      </form>
    </div>
  );
}

export default SubmitResultView;
