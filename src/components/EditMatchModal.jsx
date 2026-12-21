import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  Pencil,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import Flag from './Flag';
import ScoreWheelPicker from './ScoreWheelPicker';
import { fetchMatchProofById, sanitizeProofUrl } from '../lib/supabase';

function compressProofImage(rawDataUrl) {
  return new Promise((resolve) => {
    if (!rawDataUrl || !rawDataUrl.startsWith('data:image/') || rawDataUrl.length < 360_000) {
      resolve(rawDataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

function isVideoProof(url) {
  return /^data:video\//i.test(String(url || '')) || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(String(url || ''));
}

export function EditMatchModal({
  match,
  leagues = [],
  fixtures = [],
  matches = [],
  members = [],
  getMember,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onSaveMatch,
  onDeleteMatch,
  onClose,
}) {
  const [leagueId, setLeagueId] = useState('');
  const [gw, setGw] = useState(1);
  const [homeId, setHomeId] = useState('');
  const [awayId, setAwayId] = useState('');
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [status, setStatus] = useState('approved');
  const [date, setDate] = useState('');

  // Proof picture state
  const [originalProofUrl, setOriginalProofUrl] = useState('');
  const [proofPreview, setProofPreview] = useState('');
  const [proofLinkInput, setProofLinkInput] = useState('');
  const [proofChanged, setProofChanged] = useState(false);
  const [loadingProof, setLoadingProof] = useState(false);
  const [processingFile, setProcessingFile] = useState(false);
  const fileInputRef = useRef(null);

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!match) return;
    let cancelled = false;
    setLeagueId(String(match.leagueId || ''));
    setGw(Math.max(1, Number(match.gw) || 1));
    setHomeId(String(match.homeId || ''));
    setAwayId(String(match.awayId || ''));
    setHomeScore(Math.max(0, Number(match.homeScore) || 0));
    setAwayScore(Math.max(0, Number(match.awayScore) || 0));
    setStatus(match.status === 'approved' ? 'approved' : 'pending');
    setDate(String(match.date || ''));

    const existingUrl = String(match.proofUrl || '');
    setOriginalProofUrl(existingUrl);
    setProofPreview(existingUrl);
    setProofLinkInput(existingUrl && !existingUrl.startsWith('data:') ? existingUrl : '');
    setProofChanged(false);
    setProcessingFile(false);
    if (fileInputRef.current) fileInputRef.current.value = '';

    setSaving(false);
    setConfirmDelete(false);
    setDeleting(false);
    setFormError('');

    if (!existingUrl && match.proofLoaded === false) {
      setLoadingProof(true);
      fetchMatchProofById(match.id)
        .then(({ proofUrl }) => {
          if (cancelled) return;
          const loaded = String(proofUrl || '');
          setOriginalProofUrl(loaded);
          setProofPreview((prev) => prev || loaded);
          if (loaded && !loaded.startsWith('data:')) {
            setProofLinkInput((prev) => prev || loaded);
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingProof(false);
        });
    } else {
      setLoadingProof(false);
    }

    return () => {
      cancelled = true;
    };
  }, [match]);

  const selectedLeague = useMemo(
    () => leagues.find((lg) => lg.id === leagueId) || leagues[0] || null,
    [leagues, leagueId]
  );

  // Roster players for the selected league (plus current match players if removed from roster)
  const rosterMembers = useMemo(() => {
    const idSet = new Set(selectedLeague?.memberIds || []);
    if (homeId) idSet.add(homeId);
    if (awayId) idSet.add(awayId);
    const list = members.filter((m) => idSet.has(m.id));
    return list.length > 0 ? list : members;
  }, [selectedLeague, members, homeId, awayId]);

  // Fixtures for the selected league so admins can reassign a mis-submitted game in one click
  const leagueFixtures = useMemo(() => {
    if (!leagueId) return [];
    const otherSubmittedKeys = new Set(
      (matches || [])
        .filter((mt) => mt.leagueId === leagueId && mt.id !== match?.id)
        .map((mt) => `${mt.gw}:${mt.homeId}:${mt.awayId}`)
    );
    return (fixtures || [])
      .filter((fx) => fx.leagueId === leagueId)
      .map((fx) => ({
        ...fx,
        alreadySubmitted: otherSubmittedKeys.has(`${fx.gw}:${fx.homeId}:${fx.awayId}`),
      }))
      .sort((a, b) => {
        if (a.alreadySubmitted !== b.alreadySubmitted) {
          return a.alreadySubmitted ? 1 : -1;
        }
        return (Number(a.gw) || 0) - (Number(b.gw) || 0);
      });
  }, [fixtures, matches, leagueId, match?.id]);

  const matchingFixtureId = useMemo(() => {
    const found = leagueFixtures.find(
      (fx) =>
        Number(fx.gw) === Number(gw) &&
        fx.homeId === homeId &&
        fx.awayId === awayId
    );
    return found ? found.id : '';
  }, [leagueFixtures, gw, homeId, awayId]);

  if (!match) return null;

  const homeMember = getMember(homeId);
  const awayMember = getMember(awayId);

  const handleSelectFixture = (fixtureId) => {
    if (!fixtureId) return;
    const fx = leagueFixtures.find((f) => f.id === fixtureId);
    if (!fx) return;
    setHomeId(fx.homeId);
    setAwayId(fx.awayId);
    setGw(Math.max(1, Number(fx.gw) || 1));
    if (fx.date) setDate(fx.date);
    setFormError('');
  };

  const handleSwapSides = () => {
    setHomeId(awayId);
    setAwayId(homeId);
    setHomeScore(awayScore);
    setAwayScore(homeScore);
    setFormError('');
  };

  const handleProofFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');

    if (file.type.startsWith('image/')) {
      setProcessingFile(true);
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const raw = String(reader.result || '');
          const optimized = await compressProofImage(raw);
          setProofPreview(optimized);
          setProofLinkInput('');
          setProofChanged(true);
        } finally {
          setProcessingFile(false);
        }
      };
      reader.onerror = () => {
        setProcessingFile(false);
        setFormError(
          lang === 'es'
            ? 'No se pudo leer la imagen seleccionada.'
            : 'Could not read the selected image file.'
        );
      };
      reader.readAsDataURL(file);
      return;
    }

    if (file.type.startsWith('video/')) {
      const maxVideoBytes = 8 * 1024 * 1024;
      if (file.size > maxVideoBytes) {
        setFormError(
          lang === 'es'
            ? 'El video supera 8 MB. Pega un enlace de video en su lugar.'
            : 'Video exceeds 8 MB. Paste a video link instead.'
        );
        return;
      }
      setProcessingFile(true);
      const reader = new FileReader();
      reader.onload = () => {
        setProofPreview(String(reader.result || ''));
        setProofLinkInput('');
        setProofChanged(true);
        setProcessingFile(false);
      };
      reader.onerror = () => {
        setProcessingFile(false);
        setFormError(
          lang === 'es'
            ? 'No se pudo leer el video seleccionado.'
            : 'Could not read the selected video file.'
        );
      };
      reader.readAsDataURL(file);
      return;
    }

    setFormError(
      lang === 'es'
        ? 'Selecciona una imagen o video válido (PNG, JPG, WEBP, MP4).'
        : 'Please select a valid image or video file (PNG, JPG, WEBP, MP4).'
    );
  };

  const handleProofLinkChange = (value) => {
    setProofLinkInput(value);
    const trimmed = value.trim();
    if (!trimmed) {
      setProofPreview(originalProofUrl);
      setProofChanged(false);
    } else {
      setProofPreview(trimmed);
      setProofChanged(true);
    }
    setFormError('');
  };

  const handleRevertProof = () => {
    setProofPreview(originalProofUrl);
    setProofLinkInput(
      originalProofUrl && !originalProofUrl.startsWith('data:') ? originalProofUrl : ''
    );
    setProofChanged(false);
    setFormError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!homeId || !awayId) {
      setFormError(
        lang === 'es'
          ? 'Selecciona ambos jugadores.'
          : 'Please select both Home and Away players.'
      );
      return;
    }
    if (homeId === awayId) {
      setFormError(
        lang === 'es'
          ? 'El jugador local y visitante deben ser diferentes.'
          : 'Home and Away players must be different.'
      );
      return;
    }

    let nextProofUrl;
    if (proofChanged) {
      const candidate = proofPreview.trim();
      const sanitized = sanitizeProofUrl(candidate);
      if (!sanitized) {
        setFormError(
          lang === 'es'
            ? 'Imagen o enlace de prueba inválido (sube una foto o usa un enlace https://).'
            : 'Invalid proof picture or link (upload an image or use an https:// URL).'
        );
        return;
      }
      nextProofUrl = sanitized;
    }

    setFormError('');
    setSaving(true);
    try {
      const ok = await onSaveMatch(match.id, {
        leagueId,
        gw: Math.max(1, Math.round(Number(gw) || 1)),
        homeId,
        awayId,
        homeScore: Math.min(99, Math.max(0, Math.round(Number(homeScore) || 0))),
        awayScore: Math.min(99, Math.max(0, Math.round(Number(awayScore) || 0))),
        status,
        date: date || match.date,
        ...(proofChanged ? { proofUrl: nextProofUrl } : {}),
      });
      if (ok !== false) {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const ok = await onDeleteMatch(match.id);
      if (ok !== false) {
        onClose();
      }
    } finally {
      setDeleting(false);
    }
  };

  const inputClass = `w-full px-3 py-2 rounded-xl border text-xs font-bold ${
    isLight
      ? 'bg-slate-50 border-slate-300 text-slate-900'
      : 'bg-slate-950 border-slate-700 text-slate-100'
  }`;

  const sanitizedPreview = sanitizeProofUrl(proofPreview);

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surfaceBg}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-800/40">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-400">
              <Shield className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Moderación de Administrador' : 'Admin Match Moderation'}
            </div>
            <h3 className="text-base font-black flex items-center gap-2">
              <Pencil className="w-4 h-4 text-emerald-400" />
              {lang === 'es' ? 'Editar o Eliminar Resultado' : 'Modify or Delete Submission'}
            </h3>
            <p className={`text-[11px] ${mutedText}`}>
              {lang === 'es'
                ? 'Corrige el marcador, actualiza la foto de prueba, reasigna el partido o elimina el envío.'
                : 'Fix the score, replace the proof picture, reassign the fixture, or delete the submission.'}
            </p>
          </div>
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Live Scoreboard Preview */}
          <div
            className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2 flex-wrap text-sm font-black">
              <span>{homeMember?.gamertag || homeId}</span>
              {homeMember && <Flag country={homeMember.country} />}
              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-400 tabular-nums">
                {homeScore} - {awayScore}
              </span>
              <span>{awayMember?.gamertag || awayId}</span>
              {awayMember && <Flag country={awayMember.country} />}
            </div>
            <button
              type="button"
              onClick={handleSwapSides}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                isLight
                  ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                  : 'border-slate-700 hover:bg-slate-800 text-slate-300'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
              {lang === 'es' ? 'Invertir Local/Visita' : 'Swap Home/Away'}
            </button>
          </div>

          {/* League & Quick Fixture Reassignment */}
          <div className="space-y-3">
            {leagues.length > 1 && (
              <div>
                <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                  {lang === 'es' ? 'Liga / Torneo' : 'League / Tournament'}
                </label>
                <select
                  value={leagueId}
                  onChange={(e) => {
                    setLeagueId(e.target.value);
                    setFormError('');
                  }}
                  className={inputClass}
                >
                  {leagues.map((lg) => (
                    <option key={lg.id} value={lg.id}>
                      {lg.name} ({lg.season})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {leagueFixtures.length > 0 && (
              <div>
                <label className={`block text-[11px] font-bold mb-1 flex items-center gap-1.5 ${mutedText}`}>
                  <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                  {lang === 'es'
                    ? 'Reasignar a otro partido del calendario (si se envió en el juego equivocado)'
                    : 'Reassign to Correct Fixture (if entered under the wrong game)'}
                </label>
                <select
                  value={matchingFixtureId}
                  onChange={(e) => handleSelectFixture(e.target.value)}
                  className={inputClass}
                >
                  <option value="">
                    {lang === 'es'
                      ? '— Selección manual de jugadores —'
                      : '— Custom / Manual player selection —'}
                  </option>
                  {leagueFixtures.map((fx) => {
                    const hTag = getMember(fx.homeId)?.gamertag || fx.homeId;
                    const aTag = getMember(fx.awayId)?.gamertag || fx.awayId;
                    const tag = fx.alreadySubmitted
                      ? lang === 'es'
                        ? ' [Ya tiene resultado]'
                        : ' [Already submitted]'
                      : lang === 'es'
                        ? ' [Pendiente]'
                        : ' [Open]';
                    return (
                      <option key={fx.id} value={fx.id}>
                        GW {fx.gw}: {hTag} vs {aTag}
                        {tag}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}
          </div>

          {/* Players & Scores Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2.5 flex flex-col items-center">
              <div className="w-full space-y-1">
                <label className={`block text-[11px] font-bold ${mutedText}`}>
                  {lang === 'es' ? 'Jugador Local' : 'Home Player'}
                </label>
                <select
                  value={homeId}
                  onChange={(e) => {
                    setHomeId(e.target.value);
                    setFormError('');
                  }}
                  className={inputClass}
                >
                  {rosterMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.gamertag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-1 flex flex-col items-center gap-1">
                <span className={`text-[11px] font-bold ${mutedText}`}>
                  {lang === 'es' ? 'Goles Local' : 'Home Score'}
                </span>
                <ScoreWheelPicker
                  value={homeScore}
                  onChange={setHomeScore}
                  label={lang === 'es' ? 'Goles Local' : 'Home Score'}
                  isLight={isLight}
                  mutedText={mutedText}
                  lang={lang}
                />
              </div>
            </div>

            <div className="space-y-2.5 flex flex-col items-center">
              <div className="w-full space-y-1">
                <label className={`block text-[11px] font-bold ${mutedText}`}>
                  {lang === 'es' ? 'Jugador Visitante' : 'Away Player'}
                </label>
                <select
                  value={awayId}
                  onChange={(e) => {
                    setAwayId(e.target.value);
                    setFormError('');
                  }}
                  className={inputClass}
                >
                  {rosterMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.gamertag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-1 flex flex-col items-center gap-1">
                <span className={`text-[11px] font-bold ${mutedText}`}>
                  {lang === 'es' ? 'Goles Visitante' : 'Away Score'}
                </span>
                <ScoreWheelPicker
                  value={awayScore}
                  onChange={setAwayScore}
                  label={lang === 'es' ? 'Goles Visitante' : 'Away Score'}
                  isLight={isLight}
                  mutedText={mutedText}
                  lang={lang}
                />
              </div>
            </div>
          </div>

          {/* Read-only Matchday & Verification Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                {lang === 'es' ? 'Jornada (Matchday)' : 'Matchday (GW)'}
              </span>
              <div
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between cursor-default ${
                  isLight
                    ? 'bg-slate-100 border-slate-200 text-slate-700'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300'
                }`}
              >
                <span className="tabular-nums">
                  {lang === 'es' ? `Jornada ${gw}` : `Matchday ${gw}`}
                </span>
                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${mutedText}`}>
                  <Lock className="w-3 h-3" />
                  {lang === 'es' ? 'Fijo' : 'Locked'}
                </span>
              </div>
            </div>

            <div>
              <span className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                {lang === 'es' ? 'Estado del Resultado' : 'Verification Status'}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setStatus('approved')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                    status === 'approved'
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-600'
                        : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Aprobado' : 'Approved'}
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('pending')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                    status === 'pending'
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-600'
                        : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Pendiente' : 'Pending'}
                </button>
              </div>
            </div>
          </div>

          {/* Match Proof Picture / Media Editor */}
          <div
            className={`p-3.5 rounded-xl border space-y-3 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-sky-400 shrink-0" />
                {lang === 'es' ? 'Foto / Prueba del Partido' : 'Match Proof Picture'}
                {proofChanged && (
                  <span className="text-[10px] font-extrabold text-emerald-400">
                    · {lang === 'es' ? 'Modificada' : 'Updated'}
                  </span>
                )}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={processingFile}
                  onClick={() => fileInputRef.current?.click()}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors disabled:opacity-50 ${
                    isLight
                      ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                      : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  {processingFile ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                  ) : (
                    <Camera className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  {lang === 'es' ? 'Cambiar Foto' : 'Replace Picture'}
                </button>

                {proofChanged && (
                  <button
                    type="button"
                    onClick={handleRevertProof}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                      isLight
                        ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-600'
                        : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <RotateCcw className="w-3 h-3" />
                    {lang === 'es' ? 'Restaurar' : 'Revert'}
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleProofFileSelect}
                  className="hidden"
                />
              </div>
            </div>

            {/* Current / New Proof Preview */}
            {loadingProof ? (
              <div
                className={`h-32 rounded-xl border flex items-center justify-center gap-2 text-xs ${mutedText} ${
                  isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-900/50'
                }`}
              >
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                <span>{lang === 'es' ? 'Cargando foto actual...' : 'Loading current proof...'}</span>
              </div>
            ) : sanitizedPreview ? (
              <div
                className={`relative rounded-xl overflow-hidden border flex items-center justify-center max-h-48 ${
                  isLight ? 'border-slate-200 bg-slate-100' : 'border-slate-800 bg-black/50'
                }`}
              >
                {isVideoProof(sanitizedPreview) ? (
                  <video
                    src={sanitizedPreview}
                    controls
                    className="w-full max-h-48 object-contain"
                  />
                ) : (
                  <img
                    src={sanitizedPreview}
                    alt={lang === 'es' ? 'Prueba del partido' : 'Match proof'}
                    className="w-full max-h-48 object-contain"
                  />
                )}
              </div>
            ) : (
              <div
                className={`py-5 rounded-xl border border-dashed text-center text-xs ${mutedText} ${
                  isLight ? 'border-slate-300' : 'border-slate-700'
                }`}
              >
                {lang === 'es'
                  ? 'Sin foto cargada. Haz clic en "Cambiar Foto" para subir una imagen.'
                  : 'No picture attached. Click "Replace Picture" to upload one.'}
              </div>
            )}

            {/* Optional external URL input */}
            <div>
              <label
                className={`block text-[10px] font-bold mb-1 flex items-center gap-1 ${mutedText}`}
              >
                <Link2 className="w-3 h-3 text-sky-400" />
                {lang === 'es'
                  ? 'O pega un enlace de imagen / clip (opcional)'
                  : 'Or paste an image / clip link (optional)'}
              </label>
              <input
                type="url"
                value={proofLinkInput}
                onChange={(e) => handleProofLinkChange(e.target.value)}
                placeholder="https://..."
                className={inputClass}
              />
            </div>
          </div>

          {formError && (
            <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-400 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Danger Zone: Delete Submission */}
          <div
            className={`p-3.5 rounded-xl border ${
              confirmDelete
                ? 'border-rose-500/60 bg-rose-500/10'
                : isLight
                  ? 'border-rose-200 bg-rose-50/60'
                  : 'border-rose-500/25 bg-rose-500/5'
            }`}
          >
            {!confirmDelete ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-black text-rose-400">
                    {lang === 'es' ? 'Eliminar este envío' : 'Delete This Submission'}
                  </p>
                  <p className={`text-[11px] ${mutedText}`}>
                    {lang === 'es'
                      ? 'Quita el resultado de la tabla y devuelve el partido a Próximos Partidos.'
                      : 'Removes the result from standings and returns the fixture to Upcoming Fixtures.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white text-xs font-bold transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Eliminar' : 'Delete'}
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {lang === 'es'
                    ? '¿Confirmas eliminar este resultado permanentemente? La tabla se recalculará al instante.'
                    : 'Permanently delete this match submission? Standings and player stats will recalculate immediately.'}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${
                      isLight ? 'border-slate-300 bg-white' : 'border-slate-700 bg-slate-900'
                    }`}
                  >
                    {lang === 'es' ? 'Cancelar' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deleting
                      ? lang === 'es'
                        ? 'Eliminando...'
                        : 'Deleting...'
                      : lang === 'es'
                        ? 'Sí, Eliminar Resultado'
                        : 'Yes, Delete Submission'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer Save / Cancel */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/40">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'
              }`}
            >
              {lang === 'es' ? 'Cancelar' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving || deleting || processingFile}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving
                ? lang === 'es'
                  ? 'Guardando...'
                  : 'Saving...'
                : lang === 'es'
                  ? 'Guardar Cambios'
                  : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditMatchModal;
