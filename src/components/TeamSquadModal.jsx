import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';

const squadCache = new Map();

export function ClubCrest({ src, name = '', size = 'md', isLight = false, className = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeClass =
    size === 'xs'
      ? 'w-5 h-5 text-[9px]'
      : size === 'sm'
        ? 'w-8 h-8 text-[10px]'
        : size === 'lg'
          ? 'w-14 h-14 text-sm'
          : size === 'xl'
            ? 'w-16 h-16 text-base'
            : 'w-10 h-10 text-xs';

  const initials = String(name || 'FC')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} rounded-xl border flex items-center justify-center font-black shrink-0 ${
          isLight
            ? 'bg-slate-100 border-slate-200 text-slate-600'
            : 'bg-slate-900 border-slate-700/80 text-slate-300'
        } ${className}`}
        aria-hidden="true"
      >
        {initials || <Shield className="w-4 h-4 opacity-70" />}
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl flex items-center justify-center shrink-0 overflow-hidden p-1 ${
        isLight ? 'bg-slate-100/80' : 'bg-slate-950/60'
      } ${className}`}
    >
      <img
        src={src}
        alt={name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}

export function StarRating({ stars = 0, size = 'sm', showValue = true }) {
  const val = Number(stars) || 0;
  if (val <= 0) return null;
  const full = Math.floor(val);
  const hasHalf = val - full >= 0.5;
  const iconCls = size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3';

  return (
    <span className="inline-flex items-center gap-0.5 tabular-nums">
      {[0, 1, 2, 3, 4].map((idx) => {
        if (idx < full) {
          return (
            <Star
              key={idx}
              className={`${iconCls} fill-amber-400 text-amber-400`}
            />
          );
        }
        if (idx === full && hasHalf) {
          return (
            <span key={idx} className="relative inline-flex">
              <Star className={`${iconCls} text-slate-500/40`} />
              <span className="absolute inset-0 overflow-hidden w-1/2">
                <Star className={`${iconCls} fill-amber-400 text-amber-400`} />
              </span>
            </span>
          );
        }
        return <Star key={idx} className={`${iconCls} text-slate-500/35`} />;
      })}
      {showValue && (
        <span className="ml-1 text-[11px] font-bold text-amber-400">
          {val.toFixed(1)}
        </span>
      )}
    </span>
  );
}

function PlayerPortrait({ src, name = '', isLight = false }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const initials = String(name || 'P')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  if (!src || failed) {
    return (
      <div
        className={`w-9 h-9 rounded-xl border flex items-center justify-center text-[11px] font-black shrink-0 ${
          isLight
            ? 'bg-slate-100 border-slate-200 text-slate-600'
            : 'bg-slate-900 border-slate-800 text-slate-300'
        }`}
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      className={`w-9 h-9 rounded-xl overflow-hidden border shrink-0 flex items-end justify-center ${
        isLight
          ? 'bg-slate-100 border-slate-200'
          : 'bg-slate-950/80 border-slate-800'
      }`}
    >
      <img
        src={src}
        alt={name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
}

function ratingColorClass(val) {
  const n = Number(val) || 0;
  if (n >= 86) return 'text-emerald-400';
  if (n >= 80) return 'text-cyan-400';
  if (n >= 74) return 'text-amber-400';
  return 'text-slate-400';
}

function posGroupBadgeClass(posType, isLight) {
  if (posType === 'attack') {
    return isLight
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  }
  if (posType === 'midfielder') {
    return isLight
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (posType === 'defense') {
    return isLight
      ? 'bg-sky-50 text-sky-700 border-sky-200'
      : 'bg-sky-500/15 text-sky-300 border-sky-500/30';
  }
  return isLight
    ? 'bg-amber-50 text-amber-700 border-amber-200'
    : 'bg-amber-500/15 text-amber-300 border-amber-500/30';
}

export function TeamSquadModal({
  team,
  inDraftPool = false,
  onToggleDraftPool,
  onTeamHydrated,
  lang = 'en',
  isLight = false,
  surfaceBg = '',
  mutedText = '',
  onClose,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [payload, setPayload] = useState(null);
  const [posFilter, setPosFilter] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!team?.id) return;
    let cancelled = false;
    setPosFilter('all');
    setQuery('');
    setError('');

    const cached = squadCache.get(team.id);
    if (cached) {
      setPayload(cached);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setPayload(null);
    setLoading(true);
    fetch(`/api/fc-teams?teamId=${encodeURIComponent(team.id)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || `HTTP ${res.status}`);
        }
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        squadCache.set(team.id, data);
        setPayload(data);
        if (onTeamHydrated && data?.team) {
          onTeamHydrated(data.team, data.players || []);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err?.message ||
            (lang === 'es'
              ? 'No se pudo cargar la plantilla oficial.'
              : 'Unable to load official club squad right now.')
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [team?.id]);

  useEffect(() => {
    if (!team) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [team, onClose]);

  const mergedTeam = useMemo(() => {
    if (!team) return null;
    if (!payload?.team) return team;
    return {
      ...team,
      ...payload.team,
      leagueName: payload.team.leagueName || team.leagueName,
      crestUrl: payload.team.crestUrl || team.crestUrl,
    };
  }, [team, payload]);

  const players = useMemo(() => payload?.players || [], [payload]);

  const filteredPlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return players.filter((p) => {
      if (posFilter !== 'all' && p.posType !== posFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.pos.toLowerCase().includes(q) ||
        p.nationality.toLowerCase().includes(q)
      );
    });
  }, [players, posFilter, query]);

  if (!team || !mergedTeam) return null;

  const avgAttrs = payload?.team?.avgAttributes || null;

  const handleRetry = () => {
    squadCache.delete(team.id);
    setPayload(null);
    setError('');
    setLoading(true);
    fetch(`/api/fc-teams?teamId=${encodeURIComponent(team.id)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        return data;
      })
      .then((data) => {
        squadCache.set(team.id, data);
        setPayload(data);
        if (onTeamHydrated && data?.team) {
          onTeamHydrated(data.team, data.players || []);
        }
      })
      .catch((err) => setError(err?.message || 'Unable to load squad.'))
      .finally(() => setLoading(false));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`w-full sm:max-w-4xl max-h-[92vh] sm:max-h-[88vh] rounded-t-3xl sm:rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${surfaceBg}`}
      >
        {/* Header */}
        <div
          className={`p-4 sm:p-5 border-b flex items-start justify-between gap-3 ${
            isLight ? 'border-slate-200' : 'border-slate-800/80'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <ClubCrest
              src={mergedTeam.crestUrl}
              name={mergedTeam.name}
              size="lg"
              isLight={isLight}
            />
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black tracking-tight truncate">
                  {mergedTeam.name}
                </h2>
                <StarRating stars={mergedTeam.stars} size="md" />
              </div>
              <p className={`text-xs ${mutedText}`}>
                {mergedTeam.leagueName}
                {mergedTeam.region ? ` · ${mergedTeam.region}` : ''}
                {players.length > 0
                  ? ` · ${players.length} ${lang === 'es' ? 'jugadores' : 'players'}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleDraftPool && (
              <button
                type="button"
                onClick={() => onToggleDraftPool(mergedTeam)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition-colors ${
                  inDraftPool
                    ? 'bg-emerald-600/15 border border-emerald-500/60 text-emerald-400 hover:bg-emerald-600/25'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-900/25'
                }`}
              >
                {inDraftPool ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {lang === 'es' ? 'En la Ruleta' : 'In Draft Pool'}
                    </span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {lang === 'es' ? 'Agregar a Ruleta' : 'Add to Draft Pool'}
                    </span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'es' ? 'Cerrar' : 'Close'}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors ${
                isLight
                  ? 'border-slate-200 hover:bg-slate-100 text-slate-600'
                  : 'border-slate-800 hover:bg-slate-800 text-slate-300'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Team Ratings Strip + Top-11 Averages */}
        <div
          className={`px-4 sm:px-5 py-3.5 border-b space-y-3 ${
            isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-slate-950/40 border-slate-800/80'
          }`}
        >
          <div className="grid grid-cols-4 gap-2.5">
            {[
              { label: 'OVR', val: mergedTeam.ovr, accent: true },
              { label: 'ATT', val: mergedTeam.att },
              { label: 'MID', val: mergedTeam.mid },
              { label: 'DEF', val: mergedTeam.def },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`px-3 py-2 rounded-xl border text-center ${
                  stat.accent
                    ? isLight
                      ? 'bg-emerald-50/80 border-emerald-200'
                      : 'bg-emerald-500/10 border-emerald-500/35'
                    : isLight
                      ? 'bg-white border-slate-200'
                      : 'bg-slate-900/70 border-slate-800'
                }`}
              >
                <span className={`block text-[10px] font-bold tracking-wider ${mutedText}`}>
                  {stat.label}
                </span>
                <span
                  className={`text-lg font-black font-mono tabular-nums ${
                    stat.accent ? 'text-emerald-400' : ratingColorClass(stat.val)
                  }`}
                >
                  {stat.val ?? '—'}
                </span>
              </div>
            ))}
          </div>

          {avgAttrs && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[
                { key: 'pac', label: 'PAC' },
                { key: 'sho', label: 'SHO' },
                { key: 'pas', label: 'PAS' },
                { key: 'dri', label: 'DRI' },
                { key: 'def', label: 'DEF' },
                { key: 'phy', label: 'PHY' },
              ].map((attr) => {
                const v = Number(avgAttrs[attr.key]) || 0;
                return (
                  <div key={attr.key} className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className={mutedText}>{attr.label}</span>
                      <span className="font-mono tabular-nums">{v || '—'}</span>
                    </div>
                    <div
                      className={`h-1.5 rounded-full overflow-hidden ${
                        isLight ? 'bg-slate-200' : 'bg-slate-800'
                      }`}
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                        style={{ width: `${Math.min(100, Math.max(0, v))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Filter Controls */}
        <div
          className={`px-4 sm:px-5 py-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
            isLight ? 'border-slate-200' : 'border-slate-800/80'
          }`}
        >
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            {[
              { id: 'all', label: lang === 'es' ? 'Todos' : 'All' },
              { id: 'attack', label: 'ATT' },
              { id: 'midfielder', label: 'MID' },
              { id: 'defense', label: 'DEF' },
              { id: 'goalkeeper', label: 'GK' },
            ].map((item) => {
              const active = posFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPosFilter(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : isLight
                        ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="relative sm:w-56">
            <Search
              className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'es' ? 'Buscar jugador o posición...' : 'Search player or pos...'
              }
              className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs outline-none focus:border-emerald-500 ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                  : 'bg-slate-950/70 border-slate-800 text-slate-100 placeholder:text-slate-500'
              }`}
            />
          </div>
        </div>

        {/* Squad Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
              <p className={`text-xs font-semibold ${mutedText}`}>
                {lang === 'es'
                  ? 'Consultando plantilla oficial en EA Sports FC...'
                  : 'Fetching live official squad from EA Sports FC...'}
              </p>
            </div>
          ) : error ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
              <p className="text-xs font-bold text-rose-400">{error}</p>
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {lang === 'es' ? 'Reintentar' : 'Retry'}
              </button>
            </div>
          ) : filteredPlayers.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Users className={`w-7 h-7 mx-auto opacity-40 ${mutedText}`} />
              <p className={`text-xs ${mutedText}`}>
                {lang === 'es'
                  ? 'No se encontraron jugadores con este filtro.'
                  : 'No players match your current filter.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredPlayers.map((p) => (
                <div
                  key={p.id}
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isLight
                      ? 'bg-white border-slate-200 hover:border-slate-300'
                      : 'bg-slate-900/50 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 text-center shrink-0">
                      <span
                        className={`text-base font-black font-mono tabular-nums ${ratingColorClass(
                          p.ovr
                        )}`}
                      >
                        {p.ovr}
                      </span>
                      <span
                        className={`block mt-0.5 px-1.5 py-0.5 rounded border text-[9px] font-black uppercase leading-none ${posGroupBadgeClass(
                          p.posType,
                          isLight
                        )}`}
                      >
                        {p.pos || '—'}
                      </span>
                    </div>

                    <PlayerPortrait src={p.avatarUrl} name={p.name} isLight={isLight} />

                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{p.name}</p>
                      <div className={`flex items-center gap-2 text-[11px] flex-wrap ${mutedText}`}>
                        {p.nationality && <span>{p.nationality}</span>}
                        {p.skillMoves > 0 && (
                          <span className="font-mono text-[10px]">
                            SM {p.skillMoves}★ · WF {p.weakFoot}★
                          </span>
                        )}
                      </div>
                      {p.playStyles && p.playStyles.length > 0 && (
                        <div className="mt-1 flex items-center gap-1 flex-wrap">
                          <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />
                          <span className={`text-[10px] truncate ${mutedText}`}>
                            {p.playStyles.slice(0, 3).join(' · ')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 6 Face Attributes */}
                  <div className="grid grid-cols-6 gap-1.5 sm:w-64 shrink-0">
                    {[
                      { k: 'pac', l: 'PAC' },
                      { k: 'sho', l: 'SHO' },
                      { k: 'pas', l: 'PAS' },
                      { k: 'dri', l: 'DRI' },
                      { k: 'def', l: 'DEF' },
                      { k: 'phy', l: 'PHY' },
                    ].map((s) => (
                      <div
                        key={s.k}
                        className={`py-1 rounded-lg text-center ${
                          isLight ? 'bg-slate-100/90' : 'bg-slate-950/70'
                        }`}
                      >
                        <span className={`block text-[8px] font-bold ${mutedText}`}>
                          {s.l}
                        </span>
                        <span
                          className={`text-xs font-black font-mono tabular-nums ${ratingColorClass(
                            p[s.k]
                          )}`}
                        >
                          {p[s.k] || '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default TeamSquadModal;
