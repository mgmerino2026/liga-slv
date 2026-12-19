import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  RotateCcw,
  Save,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ClubCrest, StarRating } from './TeamSquadModal';

const WHEEL_SLICE_COLORS_DARK = [
  '#12161f',
  '#191f2b',
  '#141923',
  '#1d2432',
  '#131822',
  '#1a202d',
  '#151b26',
  '#1e2635',
];

const WHEEL_SLICE_ACCENTS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#38bdf8',
  '#34d399',
  '#818cf8',
  '#f87171',
  '#60a5fa',
];

const WHEEL_SLICE_COLORS_LIGHT = [
  '#f8fafc',
  '#eef2f7',
  '#ecfdf5',
  '#f0f9ff',
  '#f1f5f9',
  '#e2e8f0',
  '#ecfeff',
  '#eef2ff',
];

function polarToCartesian(cx, cy, radius, angleInDegrees) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: cx + radius * Math.cos(angleInRadians),
    y: cy + radius * Math.sin(angleInRadians),
  };
}

function describeSlicePath(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x.toFixed(2),
    start.y.toFixed(2),
    'A',
    radius,
    radius,
    0,
    largeArcFlag,
    0,
    end.x.toFixed(2),
    end.y.toFixed(2),
    'Z',
  ].join(' ');
}

function truncateLabel(text, maxLen) {
  const clean = String(text || '').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

export function TeamDraftWheel({
  draftPool = [],
  onRemoveFromPool,
  onShufflePool,
  onOpenBrowser,
  onInspectTeam,
  league,
  members = [],
  isAdmin = false,
  onSaveDraftedTeams,
  lang = 'en',
  isLight = false,
  surfaceBg = '',
  mutedText = '',
}) {
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [removeAfterSpin, setRemoveAfterSpin] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [winnerTeam, setWinnerTeam] = useState(null);
  const [winnerSliceIdx, setWinnerSliceIdx] = useState(null);
  const [assignments, setAssignments] = useState({}); // { [memberId]: teamObject }
  const [draftedClubIds, setDraftedClubIds] = useState(() => new Set());
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const spinTimeoutRef = useRef(null);
  const tickTimersRef = useRef([]);
  const audioCtxRef = useRef(null);

  const leaguePlayers = useMemo(() => {
    const ids = Array.isArray(league?.memberIds) ? league.memberIds : [];
    const byId = new Map(members.map((m) => [m.id, m]));
    return ids.map((id) => byId.get(id)).filter(Boolean);
  }, [league?.memberIds, members]);

  // Keep selectedPlayerId pointing to a valid league player (prefer first unassigned)
  useEffect(() => {
    if (leaguePlayers.length === 0) {
      setSelectedPlayerId('');
      return;
    }
    const stillValid = leaguePlayers.some((p) => p.id === selectedPlayerId);
    if (!stillValid) {
      const firstOpen = leaguePlayers.find((p) => !assignments[p.id]) || leaguePlayers[0];
      setSelectedPlayerId(firstOpen.id);
    }
  }, [leaguePlayers, selectedPlayerId, assignments]);

  // Reset draft session when switching active league
  useEffect(() => {
    setAssignments({});
    setDraftedClubIds(new Set());
    setWinnerTeam(null);
    setWinnerSliceIdx(null);
    setSaveSuccess(false);
  }, [league?.id]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
      tickTimersRef.current.forEach((t) => clearTimeout(t));
      tickTimersRef.current = [];
    };
  }, []);

  // Clubs currently available on the wheel (excluding already drafted clubs if removeAfterSpin)
  const wheelClubs = useMemo(() => {
    const capped = draftPool.slice(0, 32);
    if (!removeAfterSpin) return capped;
    return capped.filter((club) => !draftedClubIds.has(club.id));
  }, [draftPool, removeAfterSpin, draftedClubIds]);

  const activePlayer = useMemo(
    () => leaguePlayers.find((p) => p.id === selectedPlayerId) || null,
    [leaguePlayers, selectedPlayerId]
  );

  const assignedCount = useMemo(
    () => leaguePlayers.filter((p) => Boolean(assignments[p.id])).length,
    [leaguePlayers, assignments]
  );

  const playTick = (freq = 760, duration = 0.025, gainLevel = 0.06) => {
    if (!soundEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(gainLevel, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Audio playback blocked or unavailable
    }
  };

  const playWinChime = () => {
    if (!soundEnabled) return;
    playTick(587.33, 0.14, 0.08);
    setTimeout(() => playTick(880, 0.22, 0.09), 90);
  };

  const scheduleSpinTicks = (durationMs) => {
    tickTimersRef.current.forEach((t) => clearTimeout(t));
    tickTimersRef.current = [];
    if (!soundEnabled) return;

    const totalTicks = 28;
    for (let i = 0; i < totalTicks; i += 1) {
      // Ease-in time distribution matches ease-out wheel deceleration (fast ticks early, slow ticks near stop)
      const progress = i / totalTicks;
      const delay = Math.round(durationMs * Math.pow(progress, 2.35));
      const timer = setTimeout(() => {
        playTick(680 + (i % 2) * 140, 0.022, 0.045);
      }, delay);
      tickTimersRef.current.push(timer);
    }
  };

  const handleSpin = () => {
    if (isSpinning || wheelClubs.length < 2) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const durationMs = reducedMotion ? 450 : 4400;

    const chosenIdx = Math.floor(Math.random() * wheelClubs.length);
    const chosenClub = wheelClubs[chosenIdx];
    const sliceAngle = 360 / wheelClubs.length;
    // Land strictly inside the chosen slice with subtle natural offset (±28% of half-slice)
    const jitter = (Math.random() - 0.5) * sliceAngle * 0.56;
    const targetWheelAngle = (chosenIdx + 0.5) * sliceAngle + jitter;

    const desiredMod = (360 - ((targetWheelAngle % 360) + 360) % 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const extraSpins = reducedMotion ? 360 : (6 + Math.floor(Math.random() * 3)) * 360;
    const nextRotation = rotation + extraSpins + delta;

    setWinnerTeam(null);
    setWinnerSliceIdx(null);
    setSaveSuccess(false);
    setIsSpinning(true);
    setRotation(nextRotation);
    scheduleSpinTicks(durationMs);

    if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
    spinTimeoutRef.current = setTimeout(() => {
      setIsSpinning(false);
      setWinnerTeam(chosenClub);
      setWinnerSliceIdx(chosenIdx);
      playWinChime();
    }, durationMs + 60);
  };

  const handleAssignWinner = () => {
    if (!winnerTeam) return;

    if (activePlayer) {
      const nextAssignments = {
        ...assignments,
        [activePlayer.id]: winnerTeam,
      };
      setAssignments(nextAssignments);

      if (removeAfterSpin) {
        setDraftedClubIds((prev) => {
          const next = new Set(prev);
          next.add(winnerTeam.id);
          return next;
        });
      }

      // Advance to next unassigned player automatically
      const nextOpen = leaguePlayers.find(
        (p) => p.id !== activePlayer.id && !nextAssignments[p.id]
      );
      if (nextOpen) {
        setSelectedPlayerId(nextOpen.id);
      }
    } else if (removeAfterSpin) {
      setDraftedClubIds((prev) => {
        const next = new Set(prev);
        next.add(winnerTeam.id);
        return next;
      });
    }

    setWinnerTeam(null);
    setWinnerSliceIdx(null);
    setSaveSuccess(false);
  };

  const handleClearAssignment = (memberId) => {
    const existing = assignments[memberId];
    setAssignments((prev) => {
      const next = { ...prev };
      delete next[memberId];
      return next;
    });
    if (existing) {
      setDraftedClubIds((prev) => {
        const next = new Set(prev);
        next.delete(existing.id);
        return next;
      });
    }
    setSelectedPlayerId(memberId);
    setSaveSuccess(false);
  };

  const handleAutoDraftRemaining = () => {
    if (isSpinning || leaguePlayers.length === 0) return;
    const unassigned = leaguePlayers.filter((p) => !assignments[p.id]);
    if (unassigned.length === 0) return;

    const available = [...wheelClubs];
    if (available.length === 0) return;

    // Fisher-Yates shuffle
    for (let i = available.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }

    const nextAssignments = { ...assignments };
    const nextDrafted = new Set(draftedClubIds);

    unassigned.forEach((player, idx) => {
      const club = removeAfterSpin
        ? available[idx]
        : available[idx % available.length];
      if (!club) return;
      nextAssignments[player.id] = club;
      if (removeAfterSpin) nextDrafted.add(club.id);
    });

    setAssignments(nextAssignments);
    setDraftedClubIds(nextDrafted);
    setWinnerTeam(null);
    setWinnerSliceIdx(null);
    setSaveSuccess(false);
    playWinChime();
  };

  const handleResetDraft = () => {
    if (isSpinning) return;
    setAssignments({});
    setDraftedClubIds(new Set());
    setWinnerTeam(null);
    setWinnerSliceIdx(null);
    setSaveSuccess(false);
    if (leaguePlayers[0]) {
      setSelectedPlayerId(leaguePlayers[0].id);
    }
  };

  const handleSaveToLeague = async () => {
    if (!isAdmin || !onSaveDraftedTeams || assignedCount === 0 || saving) return;
    const patch = {};
    for (const player of leaguePlayers) {
      if (assignments[player.id]?.name) {
        patch[player.id] = assignments[player.id].name;
      }
    }
    setSaving(true);
    setSaveSuccess(false);
    const ok = await onSaveDraftedTeams(patch);
    setSaving(false);
    if (ok) {
      setSaveSuccess(true);
    }
  };

  // Wheel geometry
  const size = 440;
  const cx = size / 2;
  const cy = size / 2;
  const outerRadius = 204;
  const sliceCount = wheelClubs.length;
  const sliceAngle = sliceCount > 0 ? 360 / sliceCount : 360;
  const labelFontSize =
    sliceCount <= 8 ? 12.5 : sliceCount <= 14 ? 10.5 : sliceCount <= 22 ? 9 : 7.8;
  const maxLabelChars = sliceCount <= 10 ? 17 : sliceCount <= 18 ? 14 : 11;

  return (
    <div className="space-y-5">
      {/* Main 2-Column Draft Arena */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT: Interactive SVG Wheel Stage */}
        <div
          className={`xl:col-span-7 p-4 sm:p-6 rounded-2xl border flex flex-col items-center ${surfaceBg}`}
        >
          {/* Stage Top Bar */}
          <div className="w-full flex items-center justify-between gap-2 flex-wrap mb-4">
            <div>
              <h2 className="text-base font-black tracking-tight flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                {lang === 'es' ? 'Ruleta de Sorteo de Equipos' : 'Team Draft Lottery Wheel'}
              </h2>
              <p className={`text-xs ${mutedText}`}>
                {wheelClubs.length}{' '}
                {lang === 'es' ? 'clubes en la ruleta' : 'clubs on the wheel'}
                {activePlayer && (
                  <>
                    {' · '}
                    <span className="text-emerald-400 font-bold">
                      {lang === 'es' ? 'Turno de:' : 'On the clock:'} {activePlayer.gamertag}
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                title={
                  soundEnabled
                    ? lang === 'es'
                      ? 'Silenciar ticks'
                      : 'Mute wheel sound'
                    : lang === 'es'
                      ? 'Activar sonido'
                      : 'Enable wheel sound'
                }
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
                  isLight
                    ? 'border-slate-200 hover:bg-slate-100 text-slate-700'
                    : 'border-slate-800 hover:bg-slate-800 text-slate-300'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <VolumeX className="w-4 h-4 opacity-50" />
                )}
              </button>
              {onShufflePool && (
                <button
                  type="button"
                  disabled={isSpinning || wheelClubs.length < 2}
                  onClick={onShufflePool}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-bold transition-colors disabled:opacity-40 ${
                    isLight
                      ? 'border-slate-200 hover:bg-slate-100 text-slate-700'
                      : 'border-slate-800 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {lang === 'es' ? 'Mezclar' : 'Shuffle'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {wheelClubs.length < 2 ? (
            <div className="w-full py-16 px-6 rounded-2xl border border-dashed border-slate-700/60 text-center space-y-3">
              <p className="text-sm font-bold">
                {lang === 'es'
                  ? 'Agrega al menos 2 equipos a la ruleta para girar.'
                  : 'Add at least 2 clubs to the draft pool to spin the wheel.'}
              </p>
              <p className={`text-xs max-w-md mx-auto ${mutedText}`}>
                {draftedClubIds.size > 0
                  ? lang === 'es'
                    ? 'Todos los clubes disponibles ya fueron sorteados. Reinicia el sorteo o agrega más equipos.'
                    : 'All remaining clubs in the pool have been drafted. Reset the draft or add more clubs.'
                  : lang === 'es'
                    ? 'Explora los clubes de EA Sports FC y selecciona un preset o agrega clubes manualmente.'
                    : 'Browse EA Sports FC clubs and pick a preset or add teams individually.'}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                {draftedClubIds.size > 0 && (
                  <button
                    type="button"
                    onClick={handleResetDraft}
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-bold ${
                      isLight
                        ? 'border-slate-300 hover:bg-slate-100 text-slate-800'
                        : 'border-slate-700 hover:bg-slate-800 text-slate-100'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {lang === 'es' ? 'Reiniciar Sorteo' : 'Reset Draft'}
                  </button>
                )}
                {onOpenBrowser && (
                  <button
                    type="button"
                    onClick={onOpenBrowser}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    {lang === 'es' ? 'Explorar Equipos' : 'Browse Clubs'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* SVG Wheel Container with Fixed 12-o'clock Pointer */}
              <div className="relative w-full max-w-[430px] aspect-square flex items-center justify-center select-none my-1">
                {/* 12-o'clock Broadcast Pointer */}
                <div
                  className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center"
                  aria-hidden="true"
                >
                  <svg width="34" height="36" viewBox="0 0 34 36" className="drop-shadow-lg">
                    <path
                      d="M17 34 L3 7 C2 4 4 2 7 2 L27 2 C30 2 32 4 31 7 Z"
                      fill="var(--color-emerald-500, #b8734f)"
                      stroke={isLight ? '#ffffff' : 'var(--color-slate-950, #121824)'}
                      strokeWidth="2.5"
                    />
                    <circle cx="17" cy="11" r="3.5" fill="#faf7f2" />
                  </svg>
                </div>

                {/* Ambient Ring Glow */}
                <div
                  className={`absolute inset-3 rounded-full pointer-events-none transition-opacity duration-500 ${
                    isSpinning ? 'opacity-100' : 'opacity-40'
                  }`}
                  style={{
                    boxShadow:
                      '0 0 42px color-mix(in srgb, var(--color-emerald-500, #b8734f) 24%, transparent)',
                  }}
                />

                {/* Rotating Wheel SVG */}
                <svg
                  viewBox={`0 0 ${size} ${size}`}
                  className="w-full h-full drop-shadow-2xl"
                  role="img"
                  aria-label={
                    lang === 'es' ? 'Ruleta de equipos EA FC' : 'EA FC Team Draft Wheel'
                  }
                >
                  {/* Outer Metallic Bezel */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={outerRadius + 10}
                    fill={isLight ? '#e2e8f0' : 'var(--color-slate-950, #121824)'}
                    stroke={isLight ? '#cbd5e1' : 'var(--color-slate-700, #43516a)'}
                    strokeWidth="2.5"
                  />

                  {/* Rotating Slices Group */}
                  <g
                    style={{
                      transformOrigin: `${cx}px ${cy}px`,
                      transform: `rotate(${rotation}deg)`,
                      transition: isSpinning
                        ? 'transform 4.4s cubic-bezier(0.12, 0.86, 0.16, 1)'
                        : 'none',
                    }}
                  >
                    {wheelClubs.map((club, idx) => {
                      const startAngle = idx * sliceAngle;
                      const endAngle = (idx + 1) * sliceAngle;
                      const midAngle = startAngle + sliceAngle / 2;
                      const isWinnerSlice = !isSpinning && winnerSliceIdx === idx;
                      const baseFill = isLight
                        ? WHEEL_SLICE_COLORS_LIGHT[idx % WHEEL_SLICE_COLORS_LIGHT.length]
                        : WHEEL_SLICE_COLORS_DARK[idx % WHEEL_SLICE_COLORS_DARK.length];
                      const accentColor =
                        WHEEL_SLICE_ACCENTS[idx % WHEEL_SLICE_ACCENTS.length];
                      const rimDot = polarToCartesian(cx, cy, outerRadius - 6, midAngle);

                      return (
                        <g key={club.id}>
                          <path
                            d={describeSlicePath(cx, cy, outerRadius, startAngle, endAngle)}
                            fill={
                              isWinnerSlice
                                ? isLight
                                  ? '#d1fae5'
                                  : 'var(--color-emerald-900, #4a2b1b)'
                                : baseFill
                            }
                            stroke={isLight ? '#cbd5e1' : 'var(--color-slate-800, #2e3a50)'}
                            strokeWidth="1.25"
                          />
                          {/* Subtle colored outer rim pip */}
                          <circle
                            cx={rimDot.x}
                            cy={rimDot.y}
                            r={sliceCount <= 18 ? 3.5 : 2.3}
                            fill={
                              isWinnerSlice
                                ? 'var(--color-emerald-400, #cf8862)'
                                : accentColor
                            }
                            opacity={isWinnerSlice ? 1 : 0.85}
                          />
                          {/* Radial Club Name + OVR Label */}
                          <g transform={`rotate(${midAngle - 90} ${cx} ${cy})`}>
                            <text
                              x={cx + outerRadius - 16}
                              y={cy}
                              textAnchor="end"
                              dominantBaseline="central"
                              fill={
                                isWinnerSlice
                                  ? isLight
                                    ? '#065f46'
                                    : '#faf7f2'
                                  : isLight
                                    ? '#0f172a'
                                    : '#dce1e6'
                              }
                              fontSize={labelFontSize}
                              fontWeight="800"
                              fontFamily="system-ui, -apple-system, sans-serif"
                            >
                              {truncateLabel(club.name, maxLabelChars)}
                              {club.ovr ? ` · ${club.ovr}` : ''}
                            </text>
                          </g>
                        </g>
                      );
                    })}

                    {/* Inner Hub Ring */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r="46"
                      fill={isLight ? '#ffffff' : 'var(--color-slate-950, #121824)'}
                      stroke="var(--color-emerald-500, #b8734f)"
                      strokeWidth="3"
                    />
                  </g>
                </svg>

                {/* Center Spin Button Hub */}
                <button
                  type="button"
                  onClick={handleSpin}
                  disabled={isSpinning}
                  className="absolute z-10 w-[82px] h-[82px] rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 active:scale-95 text-white font-black text-xs uppercase tracking-wider shadow-xl shadow-emerald-950/50 border-2 border-white/20 flex flex-col items-center justify-center transition-all disabled:opacity-75 disabled:cursor-wait"
                >
                  <span>{isSpinning ? '...' : lang === 'es' ? 'GIRAR' : 'SPIN'}</span>
                </button>
              </div>

              {/* Primary Spin Action + Controls Row */}
              <div className="w-full mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <label
                  className={`inline-flex items-center gap-2 text-xs font-semibold cursor-pointer select-none ${mutedText}`}
                >
                  <input
                    type="checkbox"
                    checked={removeAfterSpin}
                    disabled={isSpinning}
                    onChange={(e) => setRemoveAfterSpin(e.target.checked)}
                    className="w-4 h-4 rounded accent-emerald-500"
                  />
                  {lang === 'es'
                    ? 'Retirar club tras asignarlo'
                    : 'Remove club after assigning'}
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSpin}
                    disabled={isSpinning}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-black shadow-lg shadow-emerald-900/30 transition-colors disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4" />
                    {isSpinning
                      ? lang === 'es'
                        ? 'Girando...'
                        : 'Spinning...'
                      : lang === 'es'
                        ? 'Girar Ruleta'
                        : 'Spin the Wheel'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* RIGHT: Winner Reveal + League Draft Queue & Save */}
        <div className="xl:col-span-5 space-y-4">
          {/* Winner Reveal Card */}
          {winnerTeam && (
            <div
              className={`p-5 rounded-2xl border-2 border-emerald-500/70 shadow-xl space-y-4 ${
                isLight ? 'bg-emerald-50/70' : 'bg-emerald-950/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-widest text-emerald-400">
                  {lang === 'es' ? '¡Club Seleccionado!' : 'Selected Club!'}
                </span>
                {activePlayer && (
                  <span className={`text-xs font-bold ${mutedText}`}>
                    → {activePlayer.gamertag}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3.5">
                <ClubCrest
                  src={winnerTeam.crestUrl}
                  name={winnerTeam.name}
                  size="lg"
                  isLight={isLight}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="text-lg font-black tracking-tight truncate">
                    {winnerTeam.name}
                  </h3>
                  <p className={`text-xs truncate ${mutedText}`}>
                    {winnerTeam.leagueName}
                  </p>
                  <StarRating stars={winnerTeam.stars} size="sm" />
                </div>
                {winnerTeam.ovr && (
                  <div className="text-right shrink-0">
                    <span className={`block text-[10px] font-bold ${mutedText}`}>OVR</span>
                    <span className="text-2xl font-black font-mono tabular-nums text-emerald-400">
                      {winnerTeam.ovr}
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: 'ATT', val: winnerTeam.att },
                  { label: 'MID', val: winnerTeam.mid },
                  { label: 'DEF', val: winnerTeam.def },
                ].map((s) => (
                  <div
                    key={s.label}
                    className={`py-1.5 rounded-xl border ${
                      isLight
                        ? 'bg-white border-emerald-200'
                        : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <span className={`block text-[9px] font-bold ${mutedText}`}>
                      {s.label}
                    </span>
                    <span className="text-sm font-black font-mono tabular-nums">
                      {s.val ?? '—'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAssignWinner}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md shadow-emerald-900/30 transition-colors"
                >
                  <Check className="w-4 h-4" />
                  {activePlayer
                    ? lang === 'es'
                      ? `Asignar a ${activePlayer.gamertag}`
                      : `Assign to ${activePlayer.gamertag}`
                    : lang === 'es'
                      ? 'Confirmar Selección'
                      : 'Confirm Pick'}
                </button>
                <button
                  type="button"
                  onClick={handleSpin}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border text-xs font-bold transition-colors ${
                    isLight
                      ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-800'
                      : 'bg-slate-900 border-slate-700 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Repetir' : 'Re-Spin'}
                </button>
                {onInspectTeam && (
                  <button
                    type="button"
                    onClick={() => onInspectTeam(winnerTeam)}
                    title={lang === 'es' ? 'Ver plantilla' : 'Inspect Squad'}
                    className={`inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                      isLight
                        ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-700'
                        : 'bg-slate-900 border-slate-700 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* League Draft Order & Assignments Panel */}
          <div className={`p-4 sm:p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-black tracking-tight flex items-center gap-2">
                  <Users className="w-4 h-4 text-cyan-400" />
                  {lang === 'es' ? 'Orden del Sorteo' : 'League Draft Queue'}
                </h3>
                <p className={`text-[11px] ${mutedText}`}>
                  {league?.name} · {assignedCount}/{leaguePlayers.length}{' '}
                  {lang === 'es' ? 'asignados' : 'assigned'}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={
                    isSpinning ||
                    wheelClubs.length === 0 ||
                    assignedCount >= leaguePlayers.length
                  }
                  onClick={handleAutoDraftRemaining}
                  title={
                    lang === 'es'
                      ? 'Sortear automáticamente los jugadores restantes'
                      : 'Auto-draft all remaining players randomly'
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors disabled:opacity-40 ${
                    isLight
                      ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                      : 'border-slate-700 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <Zap className="w-3 h-3 text-amber-400" />
                  {lang === 'es' ? 'Auto' : 'Auto-Draft'}
                </button>
                <button
                  type="button"
                  disabled={isSpinning || (assignedCount === 0 && draftedClubIds.size === 0)}
                  onClick={handleResetDraft}
                  title={lang === 'es' ? 'Reiniciar sorteo' : 'Reset draft'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors disabled:opacity-40 ${
                    isLight
                      ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                      : 'border-slate-700 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  {lang === 'es' ? 'Reiniciar' : 'Reset'}
                </button>
              </div>
            </div>

            {leaguePlayers.length === 0 ? (
              <p className={`text-xs py-4 text-center ${mutedText}`}>
                {lang === 'es'
                  ? 'Esta liga aún no tiene jugadores inscritos. Puedes girar la ruleta libremente.'
                  : 'No players are enrolled in this league yet. You can still spin freely.'}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                {leaguePlayers.map((player, idx) => {
                  const drafted = assignments[player.id];
                  const isOnClock = selectedPlayerId === player.id;
                  const existingClub = league?.teamNames?.[player.id] || '';
                  return (
                    <div
                      key={player.id}
                      onClick={() => !isSpinning && setSelectedPlayerId(player.id)}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 cursor-pointer transition-all ${
                        isOnClock
                          ? isLight
                            ? 'bg-emerald-50 border-emerald-400'
                            : 'bg-emerald-500/10 border-emerald-500/60'
                          : isLight
                            ? 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                            : 'bg-slate-950/50 border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg text-[10px] font-black font-mono flex items-center justify-center shrink-0 ${
                            isOnClock
                              ? 'bg-emerald-600 text-white'
                              : isLight
                                ? 'bg-slate-200 text-slate-600'
                                : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold truncate">
                              {player.gamertag}
                            </span>
                            {isOnClock && (
                              <span className="text-[9px] font-black uppercase tracking-wider text-emerald-400 shrink-0">
                                {lang === 'es' ? 'En Turno' : 'On Clock'}
                              </span>
                            )}
                          </div>
                          {!drafted && existingClub && (
                            <span className={`block text-[10px] truncate ${mutedText}`}>
                              {lang === 'es' ? 'Actual:' : 'Current:'} {existingClub}
                            </span>
                          )}
                        </div>
                      </div>

                      {drafted ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <ClubCrest
                            src={drafted.crestUrl}
                            name={drafted.name}
                            size="xs"
                            isLight={isLight}
                          />
                          <span className="text-xs font-bold max-w-[115px] truncate text-emerald-400">
                            {drafted.name}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleClearAssignment(player.id);
                            }}
                            aria-label={lang === 'es' ? 'Quitar asignación' : 'Clear pick'}
                            className={`p-1 rounded-lg hover:text-rose-400 transition-colors ${mutedText}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className={`text-[11px] font-semibold shrink-0 ${mutedText}`}>
                          {lang === 'es' ? 'Pendiente' : 'Waiting'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Admin Save Draft Results to League Roster */}
            {leaguePlayers.length > 0 && (
              <div
                className={`pt-3 border-t space-y-2 ${
                  isLight ? 'border-slate-200' : 'border-slate-800/80'
                }`}
              >
                {isAdmin && onSaveDraftedTeams ? (
                  <>
                    <button
                      type="button"
                      disabled={assignedCount === 0 || saving}
                      onClick={handleSaveToLeague}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md shadow-emerald-900/25 transition-colors disabled:opacity-45"
                    >
                      {saveSuccess ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          {lang === 'es'
                            ? 'Equipos Guardados en la Liga'
                            : 'Drafted Teams Saved to League'}
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          {saving
                            ? lang === 'es'
                              ? 'Guardando...'
                              : 'Saving...'
                            : lang === 'es'
                              ? `Guardar ${assignedCount} Equipos en ${league?.name || 'la Liga'}`
                              : `Save ${assignedCount} Drafted Teams to League`}
                        </>
                      )}
                    </button>
                    <p className={`text-[10px] text-center ${mutedText}`}>
                      {lang === 'es'
                        ? 'Actualiza el club oficial de cada jugador sorteado en la tabla y partidos.'
                        : 'Updates each drafted player’s official club across standings & fixtures.'}
                    </p>
                  </>
                ) : (
                  <p className={`text-[11px] text-center ${mutedText}`}>
                    {lang === 'es'
                      ? 'Cualquiera puede probar sorteos aquí. Los administradores pueden guardar los clubes oficiales en la liga.'
                      : 'Anyone can run mock drafts here. League admins can save drafted clubs directly to the league roster.'}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Wheel Pool Bar */}
      <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${surfaceBg}`}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider">
              {lang === 'es' ? 'Clubes Cargados en la Ruleta' : 'Clubs Loaded in Wheel Pool'} (
              {wheelClubs.length}/{Math.min(32, draftPool.length)})
            </h3>
            <p className={`text-[11px] ${mutedText}`}>
              {lang === 'es'
                ? 'Haz clic en un club para ver su plantilla o quítalo antes de girar.'
                : 'Click a club to inspect its live squad or remove it before spinning.'}
            </p>
          </div>
          {onOpenBrowser && (
            <button
              type="button"
              onClick={onOpenBrowser}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                isLight
                  ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                  : 'border-slate-700 hover:bg-slate-800 text-slate-200'
              }`}
            >
              {lang === 'es' ? '+ Modificar Clubes' : '+ Edit Pool'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
          {draftPool.slice(0, 32).map((club) => {
            const alreadyDrafted = removeAfterSpin && draftedClubIds.has(club.id);
            return (
              <div
                key={club.id}
                className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 transition-opacity ${
                  alreadyDrafted ? 'opacity-40' : ''
                } ${
                  isLight
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-slate-950/50 border-slate-800/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onInspectTeam?.(club)}
                  className="flex items-center gap-2 min-w-0 text-left flex-1"
                >
                  <ClubCrest
                    src={club.crestUrl}
                    name={club.name}
                    size="xs"
                    isLight={isLight}
                  />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold truncate">
                      {club.name}
                    </span>
                    <span className={`block text-[9px] font-mono tabular-nums ${mutedText}`}>
                      OVR {club.ovr ?? '—'}
                    </span>
                  </div>
                </button>
                {onRemoveFromPool && !isSpinning && (
                  <button
                    type="button"
                    onClick={() => onRemoveFromPool(club.id)}
                    aria-label={`Remove ${club.name}`}
                    className={`p-1 rounded hover:text-rose-400 shrink-0 ${mutedText}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default TeamDraftWheel;
