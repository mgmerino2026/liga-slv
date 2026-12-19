import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Loader2, Search, Shield, X } from 'lucide-react';
import { ClubCrest } from './TeamSquadModal';
import { buildFcTeamLookup, normalizeClubKey } from '../lib/fcTeamsCatalog';

const MAX_VISIBLE_OPTIONS = 80;

export function FcTeamPicker({
  value = '',
  onChange,
  teams = [],
  loading = false,
  takenByMap = null,
  currentMemberId = '',
  lang = 'en',
  isLight = false,
  mutedText = 'text-slate-400',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuStyle, setMenuStyle] = useState(null);

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);

  const findTeamByName = useMemo(() => buildFcTeamLookup(teams), [teams]);
  const selectedTeam = useMemo(
    () => (value ? findTeamByName(value) : null),
    [value, findTeamByName]
  );

  const filteredTeams = useMemo(() => {
    const q = normalizeClubKey(query);
    if (!q) {
      return teams.slice(0, MAX_VISIBLE_OPTIONS);
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const matches = [];
    for (const t of teams) {
      const hay = normalizeClubKey(`${t.name} ${t.leagueName || ''}`);
      if (tokens.every((tok) => hay.includes(tok))) {
        matches.push(t);
        if (matches.length >= MAX_VISIBLE_OPTIONS) break;
      }
    }
    return matches;
  }, [teams, query]);

  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    const norm = normalizeClubKey(trimmedQuery);
    return filteredTeams.some((t) => normalizeClubKey(t.name) === norm);
  }, [filteredTeams, trimmedQuery]);

  // Compute portal dropdown position relative to trigger button
  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight;
      const viewportW = window.innerWidth;
      const dropdownW = Math.min(Math.max(rect.width, 280), viewportW - 24);
      const estimatedH = 310;
      const spaceBelow = viewportH - rect.bottom;
      const openUp = spaceBelow < estimatedH && rect.top > spaceBelow;

      let left = rect.right - dropdownW;
      if (left < 12) left = 12;
      if (left + dropdownW > viewportW - 12) {
        left = Math.max(12, viewportW - 12 - dropdownW);
      }

      setMenuStyle({
        position: 'fixed',
        left: `${left}px`,
        width: `${dropdownW}px`,
        ...(openUp
          ? { bottom: `${viewportH - rect.top + 6}px` }
          : { top: `${rect.bottom + 6}px` }),
        zIndex: 70,
      });
    };

    updatePosition();
    const raf = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    const handleResize = () => updatePosition();
    const handleScroll = (e) => {
      if (menuRef.current?.contains(e.target)) return;
      updatePosition();
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const handlePointerDown = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open]);

  const handleSelect = (teamName) => {
    onChange(teamName);
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <div className="flex items-center gap-1.5">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`inline-flex items-center justify-between gap-2 min-w-[190px] max-w-[240px] px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
            isLight
              ? 'bg-white border-slate-300 hover:border-emerald-500 text-slate-900'
              : 'bg-slate-900 border-slate-700 hover:border-emerald-500/70 text-slate-100'
          }`}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            {value ? (
              <ClubCrest
                src={selectedTeam?.crestUrl}
                name={value}
                size="xs"
                isLight={isLight}
                className="!p-0.5 !rounded-md"
              />
            ) : (
              <Shield className={`w-3.5 h-3.5 shrink-0 ${mutedText}`} />
            )}
            <span className={`truncate ${value ? '' : `font-normal ${mutedText}`}`}>
              {value ||
                (lang === 'es' ? 'Elegir equipo EA FC...' : 'Select EA FC team...')}
            </span>
          </span>
          <ChevronDown className={`w-3.5 h-3.5 shrink-0 ${mutedText}`} />
        </button>

        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            title={lang === 'es' ? 'Quitar equipo' : 'Clear team'}
            className={`p-1 rounded-lg border transition-colors ${
              isLight
                ? 'border-slate-300 hover:bg-slate-100 text-slate-500'
                : 'border-slate-700 hover:bg-slate-800 text-slate-400'
            }`}
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {open &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={menuStyle}
            onClick={(e) => e.stopPropagation()}
            className={`rounded-xl border shadow-2xl overflow-hidden flex flex-col ${
              isLight
                ? 'bg-white border-slate-300 text-slate-900'
                : 'bg-slate-900 border-slate-700 text-slate-100'
            }`}
          >
            {/* Search input */}
            <div
              className={`p-2 border-b ${
                isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/70'
              }`}
            >
              <div className="relative">
                <Search
                  className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    lang === 'es'
                      ? 'Buscar equipo o liga EA FC...'
                      : 'Search EA FC team or league...'
                  }
                  className={`w-full pl-8 pr-7 py-1.5 rounded-lg border text-xs font-medium focus:outline-none ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900 focus:border-emerald-500'
                      : 'bg-slate-900 border-slate-700 text-slate-100 focus:border-emerald-500'
                  }`}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className={`absolute right-2 top-1/2 -translate-y-1/2 ${mutedText} hover:text-emerald-400`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Teams list */}
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-800/40">
              {loading && teams.length === 0 ? (
                <div className={`py-6 flex items-center justify-center gap-2 text-xs ${mutedText}`}>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  {lang === 'es' ? 'Cargando equipos de EA FC...' : 'Loading EA FC teams...'}
                </div>
              ) : filteredTeams.length === 0 ? (
                <div className={`py-4 px-3 text-center text-xs ${mutedText}`}>
                  {lang === 'es'
                    ? 'No se encontró ese club en EA FC.'
                    : 'No matching EA FC club found.'}
                </div>
              ) : (
                filteredTeams.map((team) => {
                  const isSelected =
                    normalizeClubKey(value) === normalizeClubKey(team.name);
                  const takenBy = takenByMap?.get(normalizeClubKey(team.name));
                  const takenByOther =
                    takenBy && takenBy.memberId !== currentMemberId;

                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => handleSelect(team.name)}
                      className={`w-full px-2.5 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : isLight
                            ? 'hover:bg-slate-100'
                            : 'hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ClubCrest
                          src={team.crestUrl}
                          name={team.name}
                          size="xs"
                          isLight={isLight}
                          className="!w-6 !h-6 !p-0.5 !rounded-md"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate leading-tight">
                            {team.name}
                          </p>
                          <p className={`text-[10px] truncate ${mutedText}`}>
                            {team.leagueName}
                            {takenByOther
                              ? ` • ${
                                  lang === 'es' ? 'Usado por' : 'Picked by'
                                } ${takenBy.gamertag}`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {team.ovr ? (
                          <span
                            className={`text-[10px] font-black tabular-nums px-1.5 py-0.5 rounded ${
                              isLight
                                ? 'bg-slate-200/80 text-slate-700'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {team.ovr}
                          </span>
                        ) : null}
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                      </div>
                    </button>
                  );
                })
              )}

              {/* Custom team fallback if admin types a club not in EA FC */}
              {trimmedQuery && !hasExactMatch && (
                <button
                  type="button"
                  onClick={() => handleSelect(trimmedQuery)}
                  className={`w-full px-3 py-2 text-left text-xs font-bold flex items-center gap-2 ${
                    isLight
                      ? 'bg-slate-50 hover:bg-slate-100 text-emerald-700'
                      : 'bg-slate-950/60 hover:bg-slate-800 text-emerald-400'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {lang === 'es'
                      ? `Usar nombre personalizado: "${trimmedQuery}"`
                      : `Use custom team: "${trimmedQuery}"`}
                  </span>
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export default FcTeamPicker;
