import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Sparkles,
  Upload,
} from 'lucide-react';
import Flag from './Flag';
import ScoreWheelPicker from './ScoreWheelPicker';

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
  onSelectFixture,
  onProofFileChange,
  onAutoDetectOCR,
  onSubmitMatch,
  onBack,
}) {
  const homeMember = getMember(subHomeId);
  const awayMember = getMember(subAwayId);
  const homeClub = league.teamNames?.[subHomeId] || '';
  const awayClub = league.teamNames?.[subAwayId] || '';

  const currentFixtureKey = `${subGw}:${subHomeId}:${subAwayId}`;
  const activeFixture = unplayedFixtures.find(
    (fx) => `${fx.gw}:${fx.homeId}:${fx.awayId}` === currentFixtureKey
  );

  const myUnplayedFixtures = currentUser
    ? unplayedFixtures.filter(
        (fx) => fx.homeId === currentUser.id || fx.awayId === currentUser.id
      )
    : unplayedFixtures;

  const baseSelectableFixtures = isAdmin
    ? unplayedFixtures
    : myUnplayedFixtures.length > 0
      ? myUnplayedFixtures
      : unplayedFixtures;

  const selectableFixtures =
    activeFixture &&
    !baseSelectableFixtures.some((fx) => fx.id === activeFixture.id)
      ? [activeFixture, ...baseSelectableFixtures]
      : baseSelectableFixtures;

  const homePointsPreview =
    Number(subHomeScore) > Number(subAwayScore)
      ? 3
      : Number(subHomeScore) === Number(subAwayScore)
        ? 1
        : 0;
  const awayPointsPreview =
    Number(subAwayScore) > Number(subHomeScore)
      ? 3
      : Number(subHomeScore) === Number(subAwayScore)
        ? 1
        : 0;

  return (
    <div className={`p-6 rounded-2xl border max-w-2xl mx-auto space-y-5 ${surfaceBg}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black flex items-center gap-2">
            <Upload className="w-5 h-5 text-emerald-400" />
            {lang === 'es' ? 'Enviar Resultado con Prueba' : 'Submit Match Result & Proof'}
          </h2>
          <p className={`text-[11px] ${mutedText}`}>
            {lang === 'es'
              ? 'Sube una captura del marcador final para que la IA lea el resultado automáticamente.'
              : 'Upload a match scoreboard screenshot and AI will read the score for this specific game.'}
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
          {lang === 'es' ? 'Volver' : 'Back to Fixtures'}
        </button>
      </div>

      {/* Match selector only shown when opening the general Submit tab (hidden when opened from a specific fixture) */}
      {!fixtureLocked && selectableFixtures.length > 0 && (
        <div>
          <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
            {lang === 'es' ? 'Partido Programado' : 'Select Pending Fixture'}
          </label>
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
        </div>
      )}

      <form onSubmit={onSubmitMatch} className="space-y-4">
        {/* Locked Fixture Scoreboard Banner */}
        <div
          className={`p-4 rounded-xl border flex flex-col items-center gap-2.5 text-center ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
          }`}
        >
          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
            {league.game} • {lang === 'es' ? `Jornada ${subGw}` : `Matchday ${subGw}`}
            {activeFixture?.date ? ` • ${activeFixture.date}` : ''}
          </span>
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
                value={subHomeScore}
                onChange={setSubHomeScore}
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
                value={subAwayScore}
                onChange={setSubAwayScore}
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

        {/* Proof Upload + Real Gemini AI Score Reader */}
        <div
          className={`p-4 rounded-xl border space-y-3 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-emerald-400" />
              {lang === 'es'
                ? 'Evidencia del Partido (Captura / Video)'
                : 'Match Proof (Screenshot / Video)'}
            </label>
            <button
              type="button"
              onClick={() => onAutoDetectOCR()}
              disabled={ocrLoading || !subProofPreview}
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
          </div>

          <input
            type="file"
            accept="image/*,video/*"
            onChange={onProofFileChange}
            className="block w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-600/20 file:text-emerald-400 hover:file:bg-emerald-600/30"
          />

          {ocrStatus && (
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

          {subProofPreview && (
            <img
              src={subProofPreview}
              alt="Proof preview"
              className="max-h-56 w-full rounded-xl border border-slate-800 object-contain bg-black/30"
            />
          )}

          <div>
            <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
              {lang === 'es'
                ? 'O pega un enlace de transmisión (Twitch / YouTube):'
                : 'Or paste a stream link (Twitch / YouTube):'}
            </label>
            <input
              type="url"
              placeholder="https://twitch.tv/..."
              value={subProofLink}
              onChange={(e) => setSubProofLink(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border text-xs ${
                isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
              }`}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={!subProofFile && !subProofLink.trim()}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-black shadow-lg shadow-emerald-900/30"
        >
          {lang === 'es' ? 'Enviar Resultado Oficial' : 'Submit Official Result'}
        </button>
      </form>
    </div>
  );
}

export default SubmitResultView;
