import React from 'react';
import {
  Trophy,
  Users,
  Shield,
  Globe,
  LogOut,
  LogIn,
  Award,
  BookOpen,
  Film,
  Palette,
  Dices,
  Calendar,
  Upload,
  Info,
  Sparkles,
} from 'lucide-react';
import { APP_THEMES, getThemeConfig } from '../lib/themes';
import { formatLeagueOptionLabel, isUltimateTeamLeague } from '../lib/gameEditions';

export function Sidebar({
  league,
  leagues = [],
  onSelectLeague,
  lang,
  setLang,
  theme = 'dark',
  setTheme,
  isLight,
  mutedText,
  activeTab,
  setActiveTab,
  isAdmin,
  isRegisteredUser = false,
  currentUser,
  setCurrentUserId,
  isSupabaseConfigured = false,
  supabaseUser = null,
  onOpenAuthModal,
  onSignOut,
  myUpcomingPendingCount = 0,
  totalUpcomingPendingCount = 0,
  submittedMatchesBadgeCount = 0,
}) {
  const activeThemeConfig = getThemeConfig(theme);

  const cycleTheme = () => {
    const idx = APP_THEMES.findIndex((t) => t.id === activeThemeConfig.id);
    const next = APP_THEMES[(idx + 1) % APP_THEMES.length];
    setTheme(next.id);
  };

  return (
    <aside
      className={`w-full md:w-64 md:min-h-screen md:sticky md:top-0 md:h-screen shrink-0 border-b md:border-b-0 md:border-r flex flex-col transition-colors duration-200 ${activeThemeConfig.sidebarClass}`}
    >
      {/* Brand Header (+ compact mobile theme/lang controls) */}
      <div
        className={`p-4 border-b flex items-center justify-between gap-3 ${
          isLight ? 'border-slate-200' : 'border-slate-800/70'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shrink-0">
            <Trophy className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h1 className="text-sm font-extrabold tracking-tight truncate">{league.name}</h1>
              {isUltimateTeamLeague(league) && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-400 text-[9px] font-black uppercase shrink-0">
                  <Sparkles className="w-2.5 h-2.5" />
                  UT
                </span>
              )}
            </div>
            <p className={`text-[10px] truncate ${mutedText}`}>
              {league.season} · {league.game}
            </p>
            {(league.startDate || league.endDate) && (
              <p className={`text-[10px] truncate ${mutedText}`}>
                {league.startDate || 'TBD'} → {league.endDate || 'TBD'}
              </p>
            )}
          </div>
        </div>

        {/* Mobile quick controls (Theme, Language & prominent Sign In / Account) */}
        <div className="flex md:hidden items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={
              lang === 'es'
                ? `Tema: ${activeThemeConfig.labelEs}`
                : `Theme: ${activeThemeConfig.labelEn}`
            }
            title={
              lang === 'es'
                ? `Tema: ${activeThemeConfig.labelEs} (toca para cambiar)`
                : `Theme: ${activeThemeConfig.labelEn} (tap to switch)`
            }
            className={`inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl border transition-colors ${
              isLight
                ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                : 'border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full border border-slate-500/40 flex items-center justify-center shrink-0 ${activeThemeConfig.swatchBg}`}
            >
              <span className={`w-2 h-2 rounded-full ${activeThemeConfig.swatchAccent}`} />
            </span>
          </button>
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'en' ? 'es' : 'en'))}
            aria-label="Toggle language"
            className={`min-h-[40px] px-2.5 rounded-xl border text-[11px] font-bold transition-colors ${
              isLight
                ? 'border-slate-300 bg-white text-slate-700'
                : 'border-slate-800 bg-slate-900 text-slate-200'
            }`}
          >
            {lang.toUpperCase()}
          </button>

          {currentUser && (!isSupabaseConfigured || supabaseUser) ? (
            <button
              type="button"
              onClick={() => (onSignOut ? onSignOut() : setCurrentUserId(null))}
              title={lang === 'es' ? 'Cerrar Sesión' : 'Sign Out'}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors ${
                isLight
                  ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                  : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100'
              }`}
            >
              <span className="text-emerald-400 truncate max-w-[82px]">
                {currentUser.gamertag}
              </span>
              <LogOut className="w-3.5 h-3.5 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                isSupabaseConfigured && onOpenAuthModal
                  ? onOpenAuthModal()
                  : setCurrentUserId('m1')
              }
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap shadow-md shadow-emerald-900/30 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'es' ? 'Entrar' : 'Sign In'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Parallel Tournament Switcher (when multiple tournaments exist) */}
      {leagues.length > 1 && onSelectLeague && (
        <div
          className={`px-3 py-2.5 border-b ${
            isLight ? 'border-slate-200 bg-slate-50/70' : 'border-slate-800/70 bg-slate-950/40'
          }`}
        >
          <label
            htmlFor="sidebar-tournament-select"
            className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${mutedText}`}
          >
            {lang === 'es' ? 'Torneo Activo' : 'Active Tournament'}
          </label>
          <select
            id="sidebar-tournament-select"
            value={league?.id || ''}
            onChange={(e) => onSelectLeague(e.target.value)}
            className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-bold truncate ${
              isLight
                ? 'bg-white border-slate-300 text-slate-900'
                : 'bg-slate-900 border-slate-700 text-slate-100'
            }`}
          >
            {leagues.map((lg) => (
              <option key={lg.id} value={lg.id}>
                {formatLeagueOptionLabel(lg, lang)}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Navigation */}
      <nav className="p-3 flex-1 flex flex-row md:flex-col gap-1.5 overflow-x-auto md:overflow-x-visible">
        {[
          { id: 'dashboard', label: lang === 'es' ? 'Tabla & Panel' : 'Dashboard & Table', icon: Trophy },
          ...(isRegisteredUser && league?.status !== 'completed'
            ? [
                {
                  id: 'submit',
                  label: lang === 'es' ? 'Enviar Resultados' : 'Submit Results',
                  icon: Upload,
                },
                {
                  id: 'fixtures',
                  label: lang === 'es' ? 'Próximos Partidos' : 'Upcoming Fixtures',
                  icon: Calendar,
                  badges: [
                    ...(myUpcomingPendingCount > 0
                      ? [
                          {
                            key: 'mine',
                            value: myUpcomingPendingCount,
                            tone: 'amber',
                            title:
                              lang === 'es'
                                ? `Tus partidos pendientes (${myUpcomingPendingCount})`
                                : `Your pending games (${myUpcomingPendingCount})`,
                          },
                        ]
                      : []),
                    ...(totalUpcomingPendingCount > 0
                      ? [
                          {
                            key: 'total',
                            value: totalUpcomingPendingCount,
                            tone: 'slate',
                            title:
                              lang === 'es'
                                ? `Total de partidos pendientes en la liga (${totalUpcomingPendingCount})`
                                : `Total league pending games (${totalUpcomingPendingCount})`,
                          },
                        ]
                      : []),
                  ],
                },
              ]
            : []),
          {
            id: 'matches',
            label: lang === 'es' ? 'Pruebas y Media' : 'Matches & Proof',
            icon: Film,
            badges:
              isRegisteredUser && submittedMatchesBadgeCount > 0
                ? [
                    {
                      key: 'submitted',
                      value: submittedMatchesBadgeCount,
                      tone: 'emerald',
                      title:
                        lang === 'es'
                          ? `Tus partidos enviados (${submittedMatchesBadgeCount})`
                          : `Your submitted games (${submittedMatchesBadgeCount})`,
                    },
                  ]
                : [],
          },
          { id: 'members', label: lang === 'es' ? 'Jugadores' : 'Members & Profiles', icon: Users },
          { id: 'teams', label: lang === 'es' ? 'Equipos y Sorteo' : 'Teams & Draft', icon: Dices },
          { id: 'awards', label: lang === 'es' ? 'Vitrina y Premios' : 'Trophy Case', icon: Award },
          { id: 'rules', label: lang === 'es' ? 'Reglamento Oficial' : 'Official Rules', icon: BookOpen },
          ...(isAdmin
            ? [{ id: 'leagues', label: lang === 'es' ? 'Gestionar Ligas' : 'Manage Leagues', icon: Shield }]
            : []),
          { id: 'about', label: lang === 'es' ? 'Acerca de' : 'About', icon: Info },
        ].map((tab) => {
          const Icon = tab.icon;
          const active =
            activeTab === tab.id || (tab.id === 'fixtures' && activeTab === 'pending');
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors md:w-full ${
                active
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/25'
                  : isLight
                    ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </span>
              {Array.isArray(tab.badges) && tab.badges.length > 0 && (
                <span className="inline-flex items-center gap-1 shrink-0">
                  {tab.badges.map((badge) => (
                    <span
                      key={badge.key}
                      title={badge.title}
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black tabular-nums shrink-0 ${
                        active
                          ? badge.tone === 'amber'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/20 text-white'
                          : badge.tone === 'amber'
                            ? isLight
                              ? 'bg-amber-500/15 text-amber-700'
                              : 'bg-amber-500/15 text-amber-400'
                            : badge.tone === 'slate'
                              ? isLight
                                ? 'bg-slate-200/80 text-slate-700'
                                : 'bg-slate-800 text-slate-300'
                              : isLight
                                ? 'bg-emerald-500/15 text-emerald-700'
                                : 'bg-emerald-500/15 text-emerald-400'
                      }`}
                    >
                      {badge.value}
                    </span>
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Desktop Footer Controls */}
      <div
        className={`p-3 border-t space-y-2.5 hidden md:block ${
          isLight ? 'border-slate-200' : 'border-slate-800/70'
        }`}
      >
        {/* 3-Theme Curated Palette Selector */}
        <div
          className={`p-2 rounded-xl border space-y-1.5 ${
            isLight
              ? 'bg-slate-50 border-slate-200'
              : 'bg-slate-900/70 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between px-1">
            <span className={`text-[10px] font-bold flex items-center gap-1 ${mutedText}`}>
              <Palette className="w-3 h-3 text-emerald-400" />
              {lang === 'es' ? 'Tema Visual' : 'Theme'}
            </span>
            <span className={`text-[10px] font-semibold ${mutedText}`}>
              {lang === 'es' ? activeThemeConfig.subtitleEs : activeThemeConfig.subtitleEn}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {APP_THEMES.map((item) => {
              const selected = activeThemeConfig.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTheme(item.id)}
                  title={lang === 'es' ? item.subtitleEs : item.subtitleEn}
                  className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-lg border text-[10px] font-bold transition-all ${
                    selected
                      ? 'bg-emerald-600/15 border-emerald-500/70 text-emerald-400 shadow-xs'
                      : isLight
                        ? 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border border-slate-500/40 flex items-center justify-center shrink-0 ${item.swatchBg}`}
                  >
                    <span className={`w-2 h-2 rounded-full ${item.swatchAccent}`} />
                  </span>
                  <span className="truncate max-w-full">
                    {lang === 'es' ? item.labelEs : item.labelEn}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Language Toggle */}
        <button
          onClick={() => setLang((l) => (l === 'en' ? 'es' : 'en'))}
          className={`w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
            isLight
              ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
              : 'border-slate-800 hover:bg-slate-900 text-slate-200'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          {lang === 'es' ? 'Idioma: Español' : 'Language: English'}
        </button>

        {/* Auth / Account */}
        {currentUser ? (
          <div className="space-y-1.5">
            <button
              onClick={() => (onSignOut ? onSignOut() : setCurrentUserId(null))}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                isLight
                  ? 'border-slate-300 hover:bg-slate-100 text-slate-800'
                  : 'border-slate-800 hover:bg-slate-900 text-slate-100'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="text-emerald-400 truncate">{currentUser.gamertag}</span>
                {isAdmin && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[9px] font-black uppercase shrink-0">
                    Admin
                  </span>
                )}
              </span>
              <LogOut className="w-3.5 h-3.5 shrink-0" />
            </button>
            {isSupabaseConfigured && !supabaseUser && onOpenAuthModal && (
              <button
                onClick={onOpenAuthModal}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold"
              >
                <LogIn className="w-3.5 h-3.5" />
                {lang === 'es' ? 'Conectar Cuenta Supabase' : 'Sign In to Supabase'}
              </button>
            )}
          </div>
        ) : (
          <button
            onClick={() =>
              isSupabaseConfigured && onOpenAuthModal
                ? onOpenAuthModal()
                : setCurrentUserId('m1')
            }
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
          >
            <LogIn className="w-3.5 h-3.5" />
            {isSupabaseConfigured
              ? lang === 'es'
                ? 'Iniciar Sesión'
                : 'Sign In'
              : lang === 'es'
                ? 'Iniciar Sesión (MrMerino)'
                : 'Sign In (MrMerino)'}
          </button>
        )}

        {/* Legal Links (About) */}
        <div
          className={`pt-2 border-t flex items-center justify-center gap-3 text-[10px] font-semibold ${
            isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800/80 text-slate-500'
          }`}
        >
          <a href="/privacy" className="hover:text-emerald-400 transition-colors">
            {lang === 'es' ? 'Privacidad' : 'Privacy'}
          </a>
          <span>·</span>
          <a href="/terms" className="hover:text-emerald-400 transition-colors">
            {lang === 'es' ? 'Términos' : 'Terms'}
          </a>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
