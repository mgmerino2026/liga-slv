import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArchiveRestore,
  Calendar,
  CheckCircle2,
  Copy,
  GitBranch,
  HardDrive,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Mail,
  MapPin,
  Repeat,
  RotateCcw,
  Search,
  Send,
  Shield,
  Sparkles,
  Table2,
  Trash2,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import Flag from './Flag';
import FcTeamPicker from './FcTeamPicker';
import { INITIAL_LEAGUE } from '../data/seed';
import { sendDiscordTestMessage } from '../lib/discord';
import { normalizeClubKey, useFcTeamsCatalog } from '../lib/fcTeamsCatalog';
import {
  compressAvatarDataUrl,
  compressProofImageDataUrl,
  estimateStringBytes,
  formatByteSize,
  setCachedMatchProof,
} from '../lib/imageCompression';
import { formatLeagueFormatSummary } from '../lib/stats';
import {
  GAME_EDITION_OPTIONS,
  GAME_EDITION_STANDARD,
  isUltimateTeamLeague,
} from '../lib/gameEditions';
import {
  buildClaimMailtoUrl,
  SUPABASE_BILINGUAL_EMAIL_TEMPLATES,
} from '../lib/claimInvite';
import {
  createLeagueRecord,
  deleteLeagueAndReset,
  deleteLeagueRecord,
  fetchMatchProofById,
  formatSupabaseError,
  resetLeagueMatches,
  sanitizeDiscordWebhook,
  saveLeagueRoster,
  saveLeagueSettings,
  updateMatchProofOnly,
  updateMemberAvatar,
} from '../lib/supabase';

function LeagueFormatSelector({
  format,
  matchLegs,
  finalLegs,
  playoffSeedingMode = 'fixed',
  playoffLegs = 'home_away',
  playoffEnforceMinGames = true,
  onChangeFormat,
  onChangeMatchLegs,
  onChangeFinalLegs,
  onChangePlayoffSeedingMode,
  onChangePlayoffLegs,
  onChangePlayoffEnforceMinGames,
  lang,
  isLight,
  mutedText,
}) {
  const cardClass = (active) =>
    `p-3 rounded-xl border text-left transition-all cursor-pointer ${
      active
        ? 'border-emerald-500 bg-emerald-500/12 ring-1 ring-emerald-500/30'
        : isLight
          ? 'border-slate-200 bg-white hover:border-slate-300'
          : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
    }`;

  const isBracket = format === 'bracket';
  const isLeaguePlayoffs = format === 'league_playoffs';
  const isRoundRobin = !isBracket && !isLeaguePlayoffs;

  return (
    <div
      className={`p-3.5 rounded-xl border space-y-3 ${
        isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
      }`}
    >
      {/* 1. Competition Format */}
      <div>
        <label className={`block text-[11px] font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
          {lang === 'es' ? 'Formato de Competencia' : 'Competition Format'}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onChangeFormat('round_robin')}
            className={cardClass(isRoundRobin)}
          >
            <div className="flex items-center gap-2 font-black text-xs">
              <Table2
                className={`w-4 h-4 shrink-0 ${
                  isRoundRobin ? 'text-emerald-400' : mutedText
                }`}
              />
              <span>{lang === 'es' ? 'Solo Liga' : 'Round Robin'}</span>
            </div>
            <p className={`text-[10px] mt-1 leading-snug ${mutedText}`}>
              {lang === 'es'
                ? 'Todos contra todos; campeón por puntos en la tabla.'
                : 'Everyone plays everyone; champion decided by table points.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChangeFormat('league_playoffs')}
            className={cardClass(isLeaguePlayoffs)}
          >
            <div className="flex items-center gap-2 font-black text-xs">
              <Trophy
                className={`w-4 h-4 shrink-0 ${
                  isLeaguePlayoffs ? 'text-amber-400' : mutedText
                }`}
              />
              <span>{lang === 'es' ? 'Liga + Playoffs' : 'League + Playoffs'}</span>
            </div>
            <p className={`text-[10px] mt-1 leading-snug ${mutedText}`}>
              {lang === 'es'
                ? 'Tabla de liga → Top 6 a llaves (#1 y #2 Bye, #3–#6 Play-In).'
                : 'League table → Top 6 bracket (#1 & #2 Bye, #3–#6 Play-In).'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChangeFormat('bracket')}
            className={cardClass(isBracket)}
          >
            <div className="flex items-center gap-2 font-black text-xs">
              <GitBranch
                className={`w-4 h-4 shrink-0 ${
                  isBracket ? 'text-emerald-400' : mutedText
                }`}
              />
              <span>{lang === 'es' ? 'Solo Llaves' : 'Knockout Bracket'}</span>
            </div>
            <p className={`text-[10px] mt-1 leading-snug ${mutedText}`}>
              {lang === 'es'
                ? 'Eliminación directa desde el inicio con avance automático.'
                : 'Direct knockout elimination tree from round one.'}
            </p>
          </button>
        </div>
      </div>

      {/* 2. Regular Season / Knockout Match Legs */}
      <div>
        <label className={`block text-[11px] font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
          {isBracket
            ? lang === 'es'
              ? 'Partidos por Ronda (Eliminatorias)'
              : 'Knockout Rounds Format'
            : isLeaguePlayoffs
              ? lang === 'es'
                ? 'Fase de Liga (Todos contra Todos)'
                : 'Regular Season League Format'
              : lang === 'es'
                ? 'Formato de Partidos'
                : 'Match Schedule Format'}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChangeMatchLegs('single')}
            className={cardClass(matchLegs !== 'home_away')}
          >
            <div className="flex items-center gap-1.5 font-bold text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span>{lang === 'es' ? '1 Partido (Solo Ida)' : '1-Way (Single Game)'}</span>
            </div>
            <p className={`text-[10px] mt-0.5 ${mutedText}`}>
              {isBracket
                ? lang === 'es'
                  ? 'Eliminación a partido único en cada ronda.'
                  : 'Single-elimination match per round.'
                : lang === 'es'
                  ? 'Cada rival se enfrenta una sola vez.'
                  : 'Each opponent faces each other once.'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChangeMatchLegs('home_away')}
            className={cardClass(matchLegs === 'home_away')}
          >
            <div className="flex items-center gap-1.5 font-bold text-xs">
              <Repeat
                className={`w-3.5 h-3.5 shrink-0 ${
                  matchLegs === 'home_away' ? 'text-emerald-400' : mutedText
                }`}
              />
              <span>{lang === 'es' ? 'Ida y Vuelta (2 Partidos)' : 'Home & Away (2 Legs)'}</span>
            </div>
            <p className={`text-[10px] mt-0.5 ${mutedText}`}>
              {isBracket
                ? lang === 'es'
                  ? 'Cruces a ida y vuelta por marcador global.'
                  : 'Two-legged ties decided on aggregate score.'
                : lang === 'es'
                  ? 'Doble vuelta: un partido en casa y otro de visita.'
                  : 'Double round-robin: one home and one away match.'}
            </p>
          </button>
        </div>
      </div>

      {/* 2B. Top-6 Playoff Bracket Rules (only when League + Playoffs is selected) */}
      {isLeaguePlayoffs && (
        <div className="pt-2.5 border-t border-slate-800/40 space-y-3">
          <div>
            <label className={`block text-[11px] font-black uppercase tracking-wider mb-1.5 flex items-center gap-1.5 ${mutedText}`}>
              <GitBranch className="w-3.5 h-3.5 text-amber-400" />
              {lang === 'es'
                ? 'Cruces de Semifinales (Top 6 · #1 y #2 Bye)'
                : 'Semifinal Seeding Rule (Top 6 · #1 & #2 Bye)'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangePlayoffSeedingMode?.('fixed')}
                className={cardClass(playoffSeedingMode !== 'reseed')}
              >
                <div className="font-bold text-xs">
                  {lang === 'es' ? 'Semifinales Fijas (Por Defecto)' : 'Fixed Semifinals (Default)'}
                </div>
                <p className={`text-[10px] mt-0.5 leading-snug ${mutedText}`}>
                  {lang === 'es'
                    ? '#1 vs Ganador (#4 vs #5) · #2 vs Ganador (#3 vs #6).'
                    : '#1 vs Winner (#4 vs #5) · #2 vs Winner (#3 vs #6).'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => onChangePlayoffSeedingMode?.('reseed')}
                className={cardClass(playoffSeedingMode === 'reseed')}
              >
                <div className="font-bold text-xs">
                  {lang === 'es' ? 'Semifinales Re-Sembradas' : 'Re-Seeded Semifinals'}
                </div>
                <p className={`text-[10px] mt-0.5 leading-snug ${mutedText}`}>
                  {lang === 'es'
                    ? '#1 enfrenta al peor clasificado restante; #2 al mejor restante.'
                    : '#1 always plays the lowest remaining seed; #2 plays the highest.'}
                </p>
              </button>
            </div>
          </div>

          <div>
            <label className={`block text-[11px] font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
              {lang === 'es' ? 'Partidos en Play-In y Semifinales' : 'Play-In & Semifinals Format'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangePlayoffLegs?.('home_away')}
                className={cardClass(playoffLegs !== 'single')}
              >
                <div className="font-bold text-xs">
                  {lang === 'es' ? 'Ida y Vuelta (Global)' : 'Home & Away (Aggregate)'}
                </div>
                <p className={`text-[10px] mt-0.5 ${mutedText}`}>
                  {lang === 'es'
                    ? 'Mejor clasificado cierra de local (regla oficial).'
                    : 'Higher seed hosts the 2nd leg (Official Rules).'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => onChangePlayoffLegs?.('single')}
                className={cardClass(playoffLegs === 'single')}
              >
                <div className="font-bold text-xs">
                  {lang === 'es' ? 'Partido Único' : 'Single-Game Knockout'}
                </div>
                <p className={`text-[10px] mt-0.5 ${mutedText}`}>
                  {lang === 'es'
                    ? 'Eliminatoria directa a 1 solo partido por llave.'
                    : 'One winner-takes-all game per playoff tie.'}
                </p>
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer text-[11px] font-semibold">
            <input
              type="checkbox"
              checked={playoffEnforceMinGames !== false}
              onChange={(e) => onChangePlayoffEnforceMinGames?.(e.target.checked)}
              className="rounded accent-emerald-500"
            />
            <span>
              {lang === 'es'
                ? 'Exigir >50% de partidos de liga jugados para clasificar a Playoffs (Regla Oficial)'
                : 'Require >50% of league matches played to qualify for Playoffs (Official Rule)'}
            </span>
          </label>
        </div>
      )}

      {/* 3. Final Format (when Tournament Bracket or League + Playoffs is selected) */}
      {(isBracket || isLeaguePlayoffs) && (
        <div className="pt-2 border-t border-slate-800/40">
          <label className={`block text-[11px] font-black uppercase tracking-wider mb-1.5 flex items-center gap-1.5 ${mutedText}`}>
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            {lang === 'es' ? 'Formato de la Gran Final' : 'Final Match Format'}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeFinalLegs('single')}
              className={cardClass(finalLegs !== 'home_away')}
            >
              <div className="font-bold text-xs">
                {lang === 'es' ? 'Final a 1 Partido' : '1-Game Final'}
              </div>
              <p className={`text-[10px] mt-0.5 ${mutedText}`}>
                {lang === 'es'
                  ? 'Partido único decisivo por el trofeo.'
                  : 'Single winner-takes-all championship match.'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onChangeFinalLegs('home_away')}
              className={cardClass(finalLegs === 'home_away')}
            >
              <div className="font-bold text-xs">
                {lang === 'es' ? 'Final Ida y Vuelta' : 'Home & Away Final'}
              </div>
              <p className={`text-[10px] mt-0.5 ${mutedText}`}>
                {lang === 'es'
                  ? 'Gran Final a 2 partidos por marcador global.'
                  : 'Two-legged Final decided on aggregate score.'}
              </p>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminControls({
  activeTab,
  setActiveTab,
  league,
  leagues,
  setLeagues,
  setActiveLeagueId,
  members,
  setMembers,
  matches = [],
  fixtures = [],
  setMatches,
  onGenerateFixtures,
  onRemoveMemberFixtures,
  onRemovePlayerFromLeague,
  onForfeitPlayerPoints,
  onRecoverRemovedPlayer,
  onPurgeRemovedPlayerArchive,
  onViewProof,
  generatingFixtures = false,
  duplicateFixtureCount = 0,
  cleaningDuplicates = false,
  onCleanupDuplicateFixtures,
  onCompleteLeagueSeason,
  onReviewSeasonOutcome,
  onToggleAiOcr,
  onPersistAiOcrOverride,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  showToast,
}) {
  const allLeagues = leagues && leagues.length > 0 ? leagues : [league];

  const [showManageLeague, setShowManageLeague] = useState(false);
  const [showManageRoster, setShowManageRoster] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showCreateLeagueModal, setShowCreateLeagueModal] = useState(false);
  const [confirmDeleteLeagueId, setConfirmDeleteLeagueId] = useState(null);
  const [pendingRemovePlayer, setPendingRemovePlayer] = useState(null);
  const [playerActionMode, setPlayerActionMode] = useState('remove'); // 'forfeit' | 'remove'
  const [forfeitScoreOption, setForfeitScoreOption] = useState(3);
  const [forfeitIncludePlayed, setForfeitIncludePlayed] = useState(true);
  const [removingPlayer, setRemovingPlayer] = useState(false);
  const [recoveringArchiveId, setRecoveringArchiveId] = useState(null);
  const [confirmPurgeArchiveId, setConfirmPurgeArchiveId] = useState(null);
  const [modalLeagueId, setModalLeagueId] = useState(null);
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [testingDiscord, setTestingDiscord] = useState(false);
  const [optimizingMode, setOptimizingMode] = useState(''); // '' | 'pageload' | 'proofs'
  const [optimizeProgress, setOptimizeProgress] = useState({ current: 0, total: 0 });
  const [optimizeReport, setOptimizeReport] = useState(null);
  const stopOptimizeRef = useRef(false);

  // Create New League Form State
  const [newLeagueName, setNewLeagueName] = useState('');
  const [newLeagueSeason, setNewLeagueSeason] = useState('Season 2');
  const [newLeagueGame, setNewLeagueGame] = useState('EA Sports FC 27');
  const [newLeagueStartDate, setNewLeagueStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [newLeagueEndDate, setNewLeagueEndDate] = useState('');
  const [newLeagueMaxClubs, setNewLeagueMaxClubs] = useState(20);
  const [newLeagueFormat, setNewLeagueFormat] = useState('round_robin');
  const [newLeagueMatchLegs, setNewLeagueMatchLegs] = useState('single');
  const [newLeagueFinalLegs, setNewLeagueFinalLegs] = useState('single');
  const [newLeaguePlayoffSeeding, setNewLeaguePlayoffSeeding] = useState('fixed');
  const [newLeaguePlayoffLegs, setNewLeaguePlayoffLegs] = useState('home_away');
  const [newLeaguePlayoffMinGames, setNewLeaguePlayoffMinGames] = useState(true);
  const [newLeagueNoShow, setNewLeagueNoShow] = useState(true);
  const [newLeagueTwoParty, setNewLeagueTwoParty] = useState(true);
  const [newLeagueAiOcr, setNewLeagueAiOcr] = useState(true);
  const [newLeagueDiscord, setNewLeagueDiscord] = useState('');
  const [newLeagueMemberIds, setNewLeagueMemberIds] = useState([]);
  const [createLocationFilter, setCreateLocationFilter] = useState('all');
  const [createPlayerSearch, setCreatePlayerSearch] = useState('');
  const [rosterLocationFilter, setRosterLocationFilter] = useState('all');
  const [rosterPlayerSearch, setRosterPlayerSearch] = useState('');
  const [createLeagueError, setCreateLeagueError] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const { teams: fcTeams, loading: fcTeamsLoading } = useFcTeamsCatalog();

  const modalLeague =
    allLeagues.find((item) => item.id === modalLeagueId) || league;

  const updateLeagueInList = (leagueId, updater) => {
    setLeagues((prev) =>
      prev.map((item) => {
        if (item.id !== leagueId) return item;
        return typeof updater === 'function' ? updater(item) : updater;
      })
    );
  };

  const openManageLeagueModal = (target) => {
    const selected = target || league;
    setModalLeagueId(selected.id);
    setSettingsDraft({ ...selected });
    setSettingsError('');
    setShowManageLeague(true);
  };

  const openManageRosterModal = (target) => {
    const selected = target || league;
    setModalLeagueId(selected.id);
    setShowManageRoster(true);
  };

  const openInviteModalFor = (target) => {
    const selected = target || league;
    setModalLeagueId(selected.id);
    setShowInviteModal(true);
  };

  const handleSelectLeague = (target, navigateToDashboard = false) => {
    setActiveLeagueId?.(target.id);
    if (navigateToDashboard) {
      setActiveTab?.('dashboard');
    }
    showToast(
      lang === 'es'
        ? `Liga activa: ${target.name} (${target.season})`
        : `Active league: ${target.name} (${target.season})`
    );
  };

  const handleToggleLeagueStatus = async (target = league) => {
    const nextStatus = target.status === 'active' ? 'paused' : 'active';
    const previousLeague = target;
    const updatedLeague = {
      ...target,
      status: nextStatus,
      ...(target.status === 'completed' && nextStatus === 'active'
        ? { seasonOutcome: null }
        : {}),
    };
    updateLeagueInList(target.id, updatedLeague);

    const { error } = await saveLeagueSettings(updatedLeague);
    if (error) {
      updateLeagueInList(target.id, previousLeague);
      showToast(formatSupabaseError(error, lang));
      return;
    }

    showToast(
      nextStatus === 'active'
        ? (lang === 'es' ? 'Liga iniciada / activa.' : 'League started & active!')
        : (lang === 'es' ? 'Liga pausada.' : 'League paused.')
    );
  };

  const handleSaveLeagueSettings = async () => {
    const draft = settingsDraft || modalLeague;
    if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
      const msg =
        lang === 'es'
          ? 'La fecha de fin debe ser igual o posterior a la fecha de inicio.'
          : 'End date must be on or after the start date.';
      setSettingsError(msg);
      showToast(msg);
      return;
    }
    const webhookCheck = sanitizeDiscordWebhook(draft.discordWebhook);
    if (!webhookCheck.valid) {
      const msg =
        lang === 'es'
          ? 'URL de Discord Webhook inválida (usa https://discord.com/api/webhooks/...).'
          : 'Invalid Discord Webhook URL (use https://discord.com/api/webhooks/...).';
      setSettingsError(msg);
      showToast(msg);
      return;
    }

    setSettingsError('');
    const aiScoreOcrValue = draft.aiScoreOcr !== false;
    const normalizedLeague = {
      ...draft,
      aiScoreOcr: aiScoreOcrValue,
      discordWebhook: webhookCheck.value,
    };
    const previousLeague = modalLeague;
    updateLeagueInList(normalizedLeague.id, normalizedLeague);

    const { data, error } = await saveLeagueSettings(normalizedLeague);
    if (error) {
      updateLeagueInList(normalizedLeague.id, previousLeague);
      const msg = formatSupabaseError(error, lang);
      setSettingsError(msg);
      showToast(msg);
      return;
    }

    onPersistAiOcrOverride?.(normalizedLeague.id, aiScoreOcrValue);
    if (data) {
      updateLeagueInList(normalizedLeague.id, {
        ...data,
        aiScoreOcr: aiScoreOcrValue,
      });
    }
    setShowManageLeague(false);
    setSettingsDraft(null);
    showToast(lang === 'es' ? 'Liga actualizada.' : 'League settings saved!');
  };

  const handleToggleRosterMember = async (memberId, inLeague) => {
    const target = modalLeague;
    const previousLeague = target;

    // Require explicit warning & confirmation before removing a player from the tournament
    if (inLeague) {
      openPlayerRemovalOrForfeitDialog(target, memberId, 'remove');
      return;
    }

    if (target.memberIds.length >= 64) {
      showToast(
        lang === 'es'
          ? 'El máximo permitido por torneo es de 64 jugadores.'
          : 'Maximum roster size per tournament is 64 players.'
      );
      return;
    }

    const nextMemberIds = [...target.memberIds, memberId];
    const nextMaxClubs = Math.min(
      64,
      Math.max(Number(target.maxClubs) || 20, nextMemberIds.length)
    );
    const updatedLeague = {
      ...target,
      memberIds: nextMemberIds,
      maxClubs: nextMaxClubs,
    };

    updateLeagueInList(target.id, (prev) => ({
      ...prev,
      memberIds: nextMemberIds,
      maxClubs: nextMaxClubs,
    }));

    const { error } = await saveLeagueRoster(
      target.id,
      nextMemberIds,
      target.teamNames,
      nextMaxClubs,
      target.removedPlayers
    );
    if (error) {
      updateLeagueInList(target.id, previousLeague);
      showToast(formatSupabaseError(error, lang));
      return;
    }

    // Automatically generate pending games when adding a player to an open round-robin tournament
    if (
      updatedLeague.status !== 'completed' &&
      updatedLeague.format !== 'bracket' &&
      nextMemberIds.length >= 2 &&
      onGenerateFixtures
    ) {
      await onGenerateFixtures(updatedLeague, {
        silentIfNone: true,
        autoFromRoster: true,
      });
    }
  };

  const openPlayerRemovalOrForfeitDialog = (target, memberId, initialMode = 'remove') => {
    const memberObj = members.find((m) => m.id === memberId);
    const targetIdStr = String(memberId);
    const isHybrid = target.format === 'league_playoffs';
    const playedMatches = (matches || []).filter(
      (mt) =>
        mt.leagueId === target.id &&
        (String(mt.homeId) === targetIdStr || String(mt.awayId) === targetIdStr)
    );
    const regularPlayedMatches = isHybrid
      ? playedMatches.filter((mt) => (Number(mt.gw) || 0) < 1000)
      : playedMatches;
    let playedWinsDrawsCount = 0;
    let playedLossesCount = 0;
    regularPlayedMatches.forEach((mt) => {
      const isHome = String(mt.homeId) === targetIdStr;
      const playerScore = Number(isHome ? mt.homeScore : mt.awayScore) || 0;
      const oppScore = Number(isHome ? mt.awayScore : mt.homeScore) || 0;
      if (oppScore > playerScore) {
        playedLossesCount += 1;
      } else {
        playedWinsDrawsCount += 1;
      }
    });
    const pictureCount = playedMatches.filter((mt) => Boolean(mt.proofUrl || mt.hasProof)).length;
    const pendingFixturesCount = (fixtures || []).filter(
      (fx) =>
        fx.leagueId === target.id &&
        (!isHybrid || (Number(fx.gw) || 0) < 1000) &&
        (String(fx.homeId) === targetIdStr || String(fx.awayId) === targetIdStr)
    ).length;

    setPlayerActionMode(initialMode === 'forfeit' ? 'forfeit' : 'remove');
    setForfeitScoreOption(3);
    setForfeitIncludePlayed(true);
    setPendingRemovePlayer({
      league: target,
      member: memberObj || { id: memberId, gamertag: memberId, displayName: '', country: 'SV' },
      teamName: target.teamNames?.[memberId] || '',
      playedMatchesCount: playedMatches.length,
      playedWinsDrawsCount,
      playedLossesCount,
      pictureCount,
      pendingFixturesCount,
    });
  };

  const handleConfirmForfeitPlayer = async () => {
    if (!pendingRemovePlayer || removingPlayer || !onForfeitPlayerPoints) return;
    const { league: target, member } = pendingRemovePlayer;
    setRemovingPlayer(true);
    try {
      const res = await onForfeitPlayerPoints(target, member.id, {
        forfeitGoals: forfeitScoreOption,
        includePlayedMatches: forfeitIncludePlayed,
      });
      if (res?.ok) {
        setPendingRemovePlayer(null);
      }
    } finally {
      setRemovingPlayer(false);
    }
  };

  const handleConfirmRemovePlayer = async () => {
    if (!pendingRemovePlayer || removingPlayer) return;
    setRemovingPlayer(true);
    try {
      const target =
        allLeagues.find((lg) => lg.id === pendingRemovePlayer.league.id) ||
        pendingRemovePlayer.league;
      const memberId = pendingRemovePlayer.member.id;

      if (onRemovePlayerFromLeague) {
        await onRemovePlayerFromLeague(target, memberId);
      } else {
        const nextMemberIds = target.memberIds.filter((id) => id !== memberId);
        updateLeagueInList(target.id, (prev) => ({ ...prev, memberIds: nextMemberIds }));
        const { error } = await saveLeagueRoster(
          target.id,
          nextMemberIds,
          target.teamNames,
          target.maxClubs,
          target.removedPlayers
        );
        if (error) {
          showToast(formatSupabaseError(error, lang));
        } else {
          await onRemoveMemberFixtures?.(target.id, memberId);
        }
      }
      setPendingRemovePlayer(null);
    } finally {
      setRemovingPlayer(false);
    }
  };

  const handleSelectMemberTeam = async (memberId, nextTeamName) => {
    const target = modalLeague;
    const previousLeague = target;
    const nextTeamNames = { ...target.teamNames };
    const trimmed = String(nextTeamName || '').trim();
    if (trimmed) {
      nextTeamNames[memberId] = trimmed;
    } else {
      delete nextTeamNames[memberId];
    }

    updateLeagueInList(target.id, (prev) => ({
      ...prev,
      teamNames: nextTeamNames,
    }));

    const { error } = await saveLeagueRoster(
      target.id,
      target.memberIds,
      nextTeamNames,
      target.maxClubs,
      target.removedPlayers
    );
    if (error) {
      updateLeagueInList(target.id, previousLeague);
      showToast(formatSupabaseError(error, lang));
    }
  };

  const handleSaveRoster = async () => {
    const target = modalLeague;
    const nextMaxClubs = Math.min(
      64,
      Math.max(Number(target.maxClubs) || 20, target.memberIds.length)
    );
    if (nextMaxClubs !== target.maxClubs) {
      updateLeagueInList(target.id, (prev) => ({ ...prev, maxClubs: nextMaxClubs }));
      const { error } = await saveLeagueRoster(
        target.id,
        target.memberIds,
        target.teamNames,
        nextMaxClubs,
        target.removedPlayers
      );
      if (error) {
        showToast(formatSupabaseError(error, lang));
        return;
      }
    }

    setShowManageRoster(false);
  };

  const handleResetLeague = async (target = league) => {
    const { error } = await resetLeagueMatches(target.id);
    if (error) {
      showToast(formatSupabaseError(error, lang));
      return;
    }
    setMatches((prev) => prev.filter((mt) => mt.leagueId !== target.id));
    showToast(
      lang === 'es'
        ? 'Liga reiniciada: partidos y tabla en cero.'
        : 'League reset: matches & standings cleared.'
    );
  };

  const handleDeleteLeague = async (target = league) => {
    if (allLeagues.length > 1) {
      const { error } = await deleteLeagueRecord(target.id);
      if (error) {
        showToast(formatSupabaseError(error, lang));
        return;
      }
      const remaining = allLeagues.filter((item) => item.id !== target.id);
      setMatches((prev) => prev.filter((mt) => mt.leagueId !== target.id));
      setLeagues(remaining);
      if (league.id === target.id && remaining[0]) {
        setActiveLeagueId?.(remaining[0].id);
      }
      setConfirmDeleteLeagueId(null);
      showToast(
        lang === 'es'
          ? `Liga "${target.name}" eliminada.`
          : `League "${target.name}" deleted.`
      );
      return;
    }

    const resetLeague = {
      ...target,
      name: INITIAL_LEAGUE.name,
      season: INITIAL_LEAGUE.season,
      status: 'draft',
      memberIds: [],
      teamNames: {},
    };
    const { error } = await deleteLeagueAndReset(target.id, resetLeague);
    if (error) {
      showToast(formatSupabaseError(error, lang));
      return;
    }
    setMatches((prev) => prev.filter((mt) => mt.leagueId !== target.id));
    updateLeagueInList(target.id, resetLeague);
    setConfirmDeleteLeagueId(null);
    showToast(
      lang === 'es'
        ? 'Liga eliminada y restablecida a borrador.'
        : 'League deleted and reset to draft.'
    );
  };

  const handleCreateNewLeague = async (e) => {
    e.preventDefault();
    setCreateLeagueError('');
    if (!newLeagueName.trim()) {
      const msg = lang === 'es' ? 'Ingresa un nombre para la liga.' : 'Please enter a league name.';
      setCreateLeagueError(msg);
      showToast(msg);
      return;
    }
    if (newLeagueStartDate && newLeagueEndDate && newLeagueEndDate < newLeagueStartDate) {
      const msg =
        lang === 'es'
          ? 'La fecha de fin debe ser igual o posterior a la fecha de inicio.'
          : 'End date must be on or after the start date.';
      setCreateLeagueError(msg);
      showToast(msg);
      return;
    }
    const webhookCheck = sanitizeDiscordWebhook(newLeagueDiscord);
    if (!webhookCheck.valid) {
      const msg =
        lang === 'es'
          ? 'URL de Discord Webhook inválida (usa https://discord.com/api/webhooks/...).'
          : 'Invalid Discord Webhook URL (use https://discord.com/api/webhooks/...).';
      setCreateLeagueError(msg);
      showToast(msg);
      return;
    }
    const maxClubsNum = Math.min(64, Math.max(2, Number(newLeagueMaxClubs) || 20));
    const selectedMembers = newLeagueMemberIds.slice(0, maxClubsNum);
    const createdLeague = {
      id: `lg-${Date.now()}`,
      name: newLeagueName.trim(),
      season: newLeagueSeason.trim() || 'Season 1',
      game: newLeagueGame.trim() || 'EA Sports FC 27',
      startDate: newLeagueStartDate || '',
      endDate: newLeagueEndDate || '',
      maxClubs: maxClubsNum,
      format:
        newLeagueFormat === 'bracket'
          ? 'bracket'
          : newLeagueFormat === 'league_playoffs'
            ? 'league_playoffs'
            : 'round_robin',
      matchLegs: newLeagueMatchLegs === 'home_away' ? 'home_away' : 'single',
      finalLegs: newLeagueFinalLegs === 'home_away' ? 'home_away' : 'single',
      playoffConfig: {
        qualifiers: 6,
        seedingMode: newLeaguePlayoffSeeding === 'reseed' ? 'reseed' : 'fixed',
        playoffLegs: newLeaguePlayoffLegs === 'single' ? 'single' : 'home_away',
        started: false,
        lockedSeeds: [],
        enforceMinGames: newLeaguePlayoffMinGames,
        startedAt: '',
      },
      noShowPenalty: newLeagueNoShow,
      twoPartyVerify: newLeagueTwoParty,
      aiScoreOcr: newLeagueAiOcr,
      discordWebhook: webhookCheck.value,
      status: 'draft',
      memberIds: selectedMembers,
      teamNames: {},
    };
    const { data, error } = await createLeagueRecord(createdLeague);
    if (error) {
      const msg = formatSupabaseError(error, lang);
      setCreateLeagueError(msg);
      showToast(msg);
      return;
    }
    const savedLeague = { ...(data || createdLeague), aiScoreOcr: newLeagueAiOcr };
    onPersistAiOcrOverride?.(savedLeague.id, newLeagueAiOcr);
    setLeagues((prev) => [...prev, savedLeague]);
    setActiveLeagueId?.(savedLeague.id);
    setNewLeagueName('');
    setNewLeagueDiscord('');
    setNewLeagueEndDate('');
    setNewLeagueFormat('round_robin');
    setNewLeagueMatchLegs('single');
    setNewLeagueFinalLegs('single');
    setNewLeaguePlayoffSeeding('fixed');
    setNewLeaguePlayoffLegs('home_away');
    setNewLeaguePlayoffMinGames(true);
    setNewLeagueAiOcr(true);
    setNewLeagueMemberIds([]);
    setCreateLocationFilter('all');
    setCreatePlayerSearch('');
    setCreateLeagueError('');
    setShowCreateLeagueModal(false);
    showToast(
      selectedMembers.length > 0
        ? lang === 'es'
          ? `Nueva liga creada con ${selectedMembers.length} jugadores!`
          : `New league created with ${selectedMembers.length} players!`
        : lang === 'es'
          ? 'Nueva liga creada!'
          : 'New league created!'
    );
  };

  const hasOpenModal =
    showManageLeague ||
    showCreateLeagueModal ||
    showManageRoster ||
    showInviteModal;
  const showDashboardBar = activeTab === 'dashboard';
  const showLeaguesTab = activeTab === 'leagues';

  if (!showDashboardBar && !showLeaguesTab && !hasOpenModal) {
    return null;
  }

  const getStatusBadge = (status) => {
    if (status === 'completed') {
      return {
        label: lang === 'es' ? 'Completada' : 'Completed',
        className: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
      };
    }
    if (status === 'active') {
      return {
        label: lang === 'es' ? 'Activa' : 'Active',
        className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      };
    }
    if (status === 'paused') {
      return {
        label: lang === 'es' ? 'Pausada' : 'Paused',
        className: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      };
    }
    return {
      label: lang === 'es' ? 'Borrador' : 'Draft',
      className: isLight
        ? 'bg-slate-200 text-slate-600 border-slate-300'
        : 'bg-slate-800 text-slate-300 border-slate-700',
    };
  };

  const activeDraft = settingsDraft || modalLeague;

  return (
    <div>
      {/* Admin Controls Bar (Dashboard) */}
      {showDashboardBar && (
        <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${isLight ? 'bg-emerald-50 border-emerald-200' : 'bg-emerald-500/10 border-emerald-500/30'}`}>
          <div className="flex items-center gap-2 text-xs font-black text-emerald-400">
            <Shield className="w-4 h-4" />
            <span>{lang === 'es' ? 'Panel de Administrador' : 'Admin Controls'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => openManageLeagueModal(league)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors"
            >
              {lang === 'es' ? 'Gestionar Liga' : 'Manage League'}
            </button>
            <button
              onClick={() => openManageRosterModal(league)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors"
            >
              {lang === 'es' ? 'Gestionar Plantilla' : 'Manage Roster'}
            </button>
            {league.status !== 'completed' && (
              <button
                disabled={generatingFixtures}
                onClick={() => onGenerateFixtures?.(league)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-bold transition-colors"
              >
                {generatingFixtures
                  ? lang === 'es'
                    ? 'Sincronizando...'
                    : 'Syncing...'
                  : league.format === 'bracket'
                    ? lang === 'es'
                      ? 'Generar Llaves'
                      : 'Generate Bracket'
                    : lang === 'es'
                      ? 'Generar Jornadas'
                      : 'Generate Fixtures'}
              </button>
            )}
            {duplicateFixtureCount > 0 && onCleanupDuplicateFixtures && (
              <button
                type="button"
                disabled={cleaningDuplicates}
                onClick={() => onCleanupDuplicateFixtures(league)}
                className="px-3 py-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-50 text-amber-400 text-[11px] font-bold transition-colors"
              >
                {cleaningDuplicates
                  ? lang === 'es'
                    ? 'Limpiando...'
                    : 'Cleaning...'
                  : lang === 'es'
                    ? `Limpiar Duplicados (${duplicateFixtureCount})`
                    : `Clean Duplicates (${duplicateFixtureCount})`}
              </button>
            )}
            <button
              onClick={() => openInviteModalFor(league)}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold transition-colors"
            >
              {lang === 'es' ? 'Invitar / QR' : 'Invite / QR'}
            </button>
            {onToggleAiOcr && (
              <button
                type="button"
                onClick={() => onToggleAiOcr(league)}
                title={
                  league.aiScoreOcr !== false
                    ? lang === 'es'
                      ? 'Haz clic para desactivar el reconocimiento de marcador con IA'
                      : 'Click to turn OFF AI scoreboard recognition (zero AI API cost)'
                    : lang === 'es'
                      ? 'Haz clic para activar el reconocimiento de marcador con IA'
                      : 'Click to turn ON AI scoreboard recognition'
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                  league.aiScoreOcr !== false
                    ? 'bg-indigo-600 hover:bg-indigo-500 border-indigo-500 text-white'
                    : isLight
                      ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-600'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {league.aiScoreOcr !== false
                  ? lang === 'es'
                    ? 'IA Marcador: ACTIVA'
                    : 'AI Recognition: ON'
                  : lang === 'es'
                    ? 'IA Marcador: APAGADA'
                    : 'AI Recognition: OFF'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Manage My Leagues Tab (Admin) */}
      {showLeaguesTab && (
        <div className={`p-6 rounded-2xl border space-y-5 ${surfaceBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black flex items-center gap-2">
                <Shield className="w-5 h-5 text-emerald-400" />
                {lang === 'es'
                  ? `Gestionar Mis Ligas (${allLeagues.length})`
                  : `Manage My Leagues (${allLeagues.length})`}
              </h2>
              <p className={`text-xs ${mutedText}`}>
                {lang === 'es'
                  ? 'Selecciona una liga para verla en el panel o administra su configuración, plantilla y estado.'
                  : 'Select a league to view on the dashboard, or manage its settings, roster, and status.'}
              </p>
            </div>
            <button
              onClick={() => {
                setCreateLeagueError('');
                setShowCreateLeagueModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              + {lang === 'es' ? 'Crear Nueva Liga' : 'Create New League'}
            </button>
          </div>

          {/* List of Created Leagues */}
          <div className="space-y-4">
            {allLeagues.map((item) => {
              const isSelected = item.id === league.id;
              const statusBadge = getStatusBadge(item.status);
              const isConfirmingDelete = confirmDeleteLeagueId === item.id;

              return (
                <div
                  key={item.id}
                  className={`p-5 rounded-2xl border space-y-4 transition-colors ${
                    isSelected
                      ? isLight
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : 'bg-emerald-500/5 border-emerald-500/40'
                      : isLight
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Trophy className="w-4 h-4 text-emerald-400 shrink-0" />
                        <h3 className="text-base font-black truncate">{item.name}</h3>
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase ${statusBadge.className}`}>
                          {statusBadge.label}
                        </span>
                        {isUltimateTeamLeague(item) && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-400 text-[10px] font-black uppercase">
                            <Sparkles className="w-3 h-3" />
                            Ultimate Team
                          </span>
                        )}
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-400 text-[10px] font-black uppercase">
                            <CheckCircle2 className="w-3 h-3" />
                            {lang === 'es' ? 'Seleccionada' : 'Active View'}
                          </span>
                        )}
                      </div>
                      <p className={`text-xs font-bold ${mutedText}`}>
                        {item.season} • {item.game}
                        {(item.startDate || item.endDate) && (
                          <span>
                            {' '}
                            • {item.startDate || 'TBD'} → {item.endDate || 'TBD'}
                          </span>
                        )}
                      </p>
                      <div className={`flex flex-wrap items-center gap-3 text-[11px] ${mutedText}`}>
                        <span className="font-semibold text-emerald-400">
                          {formatLeagueFormatSummary(item, lang)}
                        </span>
                        <span>•</span>
                        <span>
                          {lang === 'es' ? 'Clubes:' : 'Clubs:'}{' '}
                          <strong className={isLight ? 'text-slate-900' : 'text-slate-200'}>
                            {item.memberIds.length}/{item.maxClubs}
                          </strong>
                        </span>
                        <span>•</span>
                        <span>
                          {item.twoPartyVerify
                            ? (lang === 'es' ? 'Verificación 2-Partes' : '2-Party Verify')
                            : (lang === 'es' ? 'Verificación Directa' : 'Direct Verify')}
                        </span>
                        <span>•</span>
                        <span>
                          {item.noShowPenalty
                            ? (lang === 'es' ? 'No-Show: -1 pt' : 'No-Show: -1 pt')
                            : (lang === 'es' ? 'Sin Penalización' : 'No Penalty')}
                        </span>
                        <span>•</span>
                        <span
                          className={`font-bold ${
                            item.aiScoreOcr !== false ? 'text-indigo-400' : 'text-amber-400'
                          }`}
                        >
                          {item.aiScoreOcr !== false
                            ? lang === 'es'
                              ? 'IA Marcador: Activa'
                              : 'AI Recognition: ON'
                            : lang === 'es'
                              ? 'IA Marcador: Apagada (Manual)'
                              : 'AI Recognition: OFF (Manual)'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isSelected ? (
                        <button
                          onClick={() => handleSelectLeague(item, true)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                        >
                          {lang === 'es' ? 'Abrir Liga' : 'Open League'}
                        </button>
                      ) : (
                        <button
                          onClick={() => setActiveTab?.('dashboard')}
                          className={`px-3.5 py-2 rounded-xl border text-xs font-bold ${
                            isLight
                              ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                              : 'border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10'
                          }`}
                        >
                          {lang === 'es' ? 'Ver Tabla' : 'View Dashboard'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/30">
                    <button
                      onClick={() => handleToggleLeagueStatus(item)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                    >
                      {item.status === 'active'
                        ? (lang === 'es' ? 'Pausar Liga' : 'Pause League')
                        : item.status === 'completed'
                          ? (lang === 'es' ? 'Reabrir Liga' : 'Reopen League')
                          : (lang === 'es' ? 'Iniciar Liga' : 'Start League')}
                    </button>
                    {item.format !== 'bracket' && onReviewSeasonOutcome && (
                      <button
                        onClick={() => onReviewSeasonOutcome(item)}
                        className="px-3.5 py-2 rounded-xl bg-amber-600/90 hover:bg-amber-500 text-white text-xs font-bold"
                      >
                        {item.status === 'completed'
                          ? lang === 'es'
                            ? 'Ver Deducciones'
                            : 'View Deductions'
                          : lang === 'es'
                            ? 'Revisar Resultado Final'
                            : 'Review Expected Outcome'}
                      </button>
                    )}
                    {item.status !== 'completed' && onCompleteLeagueSeason && (
                      <button
                        onClick={() =>
                          item.format !== 'bracket' && onReviewSeasonOutcome
                            ? onReviewSeasonOutcome(item)
                            : onCompleteLeagueSeason(item)
                        }
                        className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold"
                      >
                        {lang === 'es' ? 'Finalizar y Coronar' : 'Complete Season'}
                      </button>
                    )}
                    <button
                      onClick={() => openManageLeagueModal(item)}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                    >
                      {lang === 'es' ? 'Editar Configuración' : 'Edit Settings'}
                    </button>
                    <button
                      onClick={() => openManageRosterModal(item)}
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                    >
                      {lang === 'es' ? 'Plantilla' : 'Manage Roster'}
                    </button>
                    <button
                      disabled={generatingFixtures}
                      onClick={() => onGenerateFixtures?.(item)}
                      className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      {generatingFixtures
                        ? lang === 'es'
                          ? 'Generando...'
                          : 'Generating...'
                        : item.format === 'bracket'
                          ? lang === 'es'
                            ? 'Generar Llaves'
                            : 'Generate Bracket'
                          : lang === 'es'
                            ? 'Generar Jornadas'
                            : 'Generate Fixtures'}
                    </button>
                    {item.id === league.id &&
                      duplicateFixtureCount > 0 &&
                      onCleanupDuplicateFixtures && (
                        <button
                          type="button"
                          disabled={cleaningDuplicates}
                          onClick={() => onCleanupDuplicateFixtures(item)}
                          className="px-3.5 py-2 rounded-xl border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-50 text-amber-400 text-xs font-bold transition-colors"
                        >
                          {cleaningDuplicates
                            ? lang === 'es'
                              ? 'Limpiando...'
                              : 'Cleaning...'
                            : lang === 'es'
                              ? `Limpiar Duplicados (${duplicateFixtureCount})`
                              : `Clean Duplicates (${duplicateFixtureCount})`}
                        </button>
                      )}
                    <button
                      onClick={() => openInviteModalFor(item)}
                      className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                    >
                      {lang === 'es' ? 'Invitar / QR' : 'Invite / QR'}
                    </button>
                    {onToggleAiOcr && (
                      <button
                        type="button"
                        onClick={() => onToggleAiOcr(item)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                          item.aiScoreOcr !== false
                            ? 'bg-indigo-600 hover:bg-indigo-500 border-indigo-500 text-white'
                            : isLight
                              ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {item.aiScoreOcr !== false
                          ? lang === 'es'
                            ? 'IA: Activa'
                            : 'AI OCR: ON'
                          : lang === 'es'
                            ? 'IA: Apagada'
                            : 'AI OCR: OFF'}
                      </button>
                    )}
                    <button
                      onClick={() => handleResetLeague(item)}
                      className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold"
                    >
                      {lang === 'es' ? 'Reiniciar Liga' : 'Reset League'}
                    </button>
                    {!isConfirmingDelete ? (
                      <button
                        onClick={() => setConfirmDeleteLeagueId(item.id)}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                      >
                        {lang === 'es' ? 'Eliminar Liga' : 'Delete League'}
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleDeleteLeague(item)}
                          className="px-3.5 py-2 rounded-xl bg-rose-700 text-white text-xs font-black"
                        >
                          {lang === 'es' ? 'Confirmar Eliminar' : 'Confirm Delete'}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteLeagueId(null)}
                          className={`px-3 py-2 rounded-xl border text-xs font-bold ${isLight ? 'border-slate-300' : 'border-slate-700'}`}
                        >
                          {lang === 'es' ? 'Cancelar' : 'Cancel'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Removed Players & Match Pictures Recovery Section */}
          {(() => {
            const archivedEntries = allLeagues
              .flatMap((lg) =>
                (Array.isArray(lg.removedPlayers) ? lg.removedPlayers : []).map((entry) => ({
                  league: lg,
                  entry,
                }))
              )
              .sort(
                (a, b) =>
                  new Date(b.entry.removedAt || 0).getTime() -
                  new Date(a.entry.removedAt || 0).getTime()
              );

            const getMemberLabel = (id) =>
              members.find((m) => String(m.id) === String(id))?.gamertag || String(id);

            return (
              <div className="pt-5 border-t border-slate-800/40 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-black flex items-center gap-2">
                      <ArchiveRestore className="w-4 h-4 text-amber-400" />
                      {lang === 'es'
                        ? `Jugadores Eliminados y Recuperación (${archivedEntries.length})`
                        : `Removed Players & Recovery (${archivedEntries.length})`}
                    </h3>
                    <p className={`text-xs mt-0.5 ${mutedText}`}>
                      {lang === 'es'
                        ? 'Las fotos de partidos y resultados de jugadores eliminados se guardan aquí para poder recuperarlos si se borraron por accidente.'
                        : 'Match pictures and results from removed players are safely stored here so you can inspect and recover anyone deleted by accident.'}
                    </p>
                  </div>
                </div>

                {archivedEntries.length === 0 ? (
                  <div
                    className={`p-5 rounded-xl border border-dashed text-center text-xs ${
                      isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-500'
                        : 'bg-slate-950/40 border-slate-800 text-slate-400'
                    }`}
                  >
                    {lang === 'es'
                      ? 'No hay jugadores eliminados archivados. Cuando elimines a un jugador de un torneo, sus fotos y partidos aparecerán aquí.'
                      : 'No removed players archived yet. Whenever a player is removed from a tournament, their match pictures and history will appear here for recovery.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {archivedEntries.map(({ league: itemLeague, entry }) => {
                      const savedMatches = Array.isArray(entry.matches) ? entry.matches : [];
                      const pictureMatches = savedMatches.filter((mt) => Boolean(mt.proofUrl));
                      const isRecovering = recoveringArchiveId === entry.id;
                      const isConfirmingPurge = confirmPurgeArchiveId === entry.id;
                      const removedDateLabel = entry.removedAt
                        ? new Date(entry.removedAt).toLocaleString(
                            lang === 'es' ? 'es-SV' : 'en-US',
                            { dateStyle: 'medium', timeStyle: 'short' }
                          )
                        : '';

                      return (
                        <div
                          key={entry.id}
                          className={`p-4 rounded-2xl border space-y-3.5 ${
                            isLight
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-slate-950/60 border-slate-800'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              {entry.avatarUrl ? (
                                <img
                                  src={entry.avatarUrl}
                                  alt={entry.gamertag}
                                  className="w-10 h-10 rounded-full object-cover border border-slate-700 shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 font-black text-sm flex items-center justify-center shrink-0">
                                  {(entry.gamertag || '?').slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-black">{entry.gamertag}</span>
                                  <Flag country={entry.country} />
                                  {entry.teamName && (
                                    <span
                                      className={`text-xs font-semibold ${
                                        isLight ? 'text-slate-600' : 'text-slate-300'
                                      }`}
                                    >
                                      • {entry.teamName}
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-400 text-[10px] font-bold">
                                    {itemLeague.name} ({itemLeague.season})
                                  </span>
                                </div>
                                <div className={`flex flex-wrap items-center gap-2 text-[11px] ${mutedText}`}>
                                  <span>
                                    {lang === 'es' ? 'Eliminado:' : 'Removed:'} {removedDateLabel}
                                  </span>
                                  {entry.removedBy && (
                                    <span>
                                      • {lang === 'es' ? 'Por' : 'By'} {entry.removedBy}
                                    </span>
                                  )}
                                  <span>•</span>
                                  <span className="font-semibold text-rose-400">
                                    {savedMatches.length}{' '}
                                    {lang === 'es'
                                      ? savedMatches.length === 1
                                        ? 'partido anulado'
                                        : 'partidos anulados'
                                      : savedMatches.length === 1
                                        ? 'nulled game'
                                        : 'nulled games'}
                                  </span>
                                  <span>•</span>
                                  <span className="font-semibold text-blue-400">
                                    {pictureMatches.length}{' '}
                                    {lang === 'es'
                                      ? pictureMatches.length === 1
                                        ? 'foto guardada'
                                        : 'fotos guardadas'
                                      : pictureMatches.length === 1
                                        ? 'picture saved'
                                        : 'pictures saved'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={isRecovering}
                                onClick={async () => {
                                  if (!onRecoverRemovedPlayer) return;
                                  setRecoveringArchiveId(entry.id);
                                  try {
                                    await onRecoverRemovedPlayer(itemLeague, entry);
                                  } finally {
                                    setRecoveringArchiveId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                {isRecovering
                                  ? lang === 'es'
                                    ? 'Recuperando...'
                                    : 'Recovering...'
                                  : lang === 'es'
                                    ? 'Recuperar Jugador'
                                    : 'Recover Player'}
                              </button>

                              {!isConfirmingPurge ? (
                                <button
                                  type="button"
                                  onClick={() => setConfirmPurgeArchiveId(entry.id)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                                    isLight
                                      ? 'border-slate-300 text-slate-600 hover:text-rose-600 hover:border-rose-300'
                                      : 'border-slate-700 text-slate-400 hover:text-rose-400 hover:border-rose-500/40'
                                  }`}
                                  title={
                                    lang === 'es'
                                      ? 'Eliminar archivo permanentemente'
                                      : 'Permanently delete archive'
                                  }
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onPurgeRemovedPlayerArchive?.(itemLeague, entry.id);
                                      setConfirmPurgeArchiveId(null);
                                    }}
                                    className="px-2.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-black"
                                  >
                                    {lang === 'es' ? 'Borrar Definitivo' : 'Confirm Purge'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmPurgeArchiveId(null)}
                                    className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold ${
                                      isLight ? 'border-slate-300' : 'border-slate-700'
                                    }`}
                                  >
                                    {lang === 'es' ? 'Cancelar' : 'Cancel'}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Archived Match Pictures & Scores Grid */}
                          {savedMatches.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-slate-800/30">
                              {savedMatches.map((mt) => {
                                const homeTag = getMemberLabel(mt.homeId);
                                const awayTag = getMemberLabel(mt.awayId);
                                return (
                                  <div
                                    key={mt.id || `${mt.gw}-${mt.homeId}-${mt.awayId}`}
                                    className={`rounded-xl border overflow-hidden flex flex-col ${
                                      isLight
                                        ? 'bg-white border-slate-200'
                                        : 'bg-slate-900/70 border-slate-800'
                                    }`}
                                  >
                                    {mt.proofUrl ? (
                                      <button
                                        type="button"
                                        onClick={() => onViewProof?.(mt, savedMatches)}
                                        className="relative group w-full h-28 bg-black/50 overflow-hidden text-left"
                                      >
                                        <img
                                          src={mt.proofUrl}
                                          alt={`${homeTag} vs ${awayTag}`}
                                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                        />
                                        <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold inline-flex items-center gap-1">
                                          <ImageIcon className="w-3 h-3" />
                                          {lang === 'es' ? 'Ver Foto' : 'View Picture'}
                                        </span>
                                      </button>
                                    ) : (
                                      <div
                                        className={`h-16 flex items-center justify-center text-[11px] font-semibold ${
                                          isLight
                                            ? 'bg-slate-100 text-slate-400'
                                            : 'bg-slate-950/60 text-slate-500'
                                        }`}
                                      >
                                        {lang === 'es' ? 'Sin foto adjunta' : 'No picture attached'}
                                      </div>
                                    )}
                                    <div className="p-2.5 space-y-1 text-xs">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className={`text-[10px] font-bold uppercase ${mutedText}`}>
                                          {lang === 'es' ? `J${mt.gw}` : `GW ${mt.gw}`} • {mt.date || '—'}
                                        </span>
                                        <span
                                          className={`text-[10px] font-black uppercase ${
                                            mt.status === 'approved'
                                              ? 'text-emerald-400'
                                              : 'text-amber-400'
                                          }`}
                                        >
                                          {mt.status === 'approved'
                                            ? lang === 'es'
                                              ? 'Aprobado'
                                              : 'Approved'
                                            : lang === 'es'
                                              ? 'Pendiente'
                                              : 'Pending'}
                                        </span>
                                      </div>
                                      <div className="flex items-center justify-between gap-2 font-bold">
                                        <span className="truncate">{homeTag}</span>
                                        <span className="px-2 py-0.5 rounded bg-slate-800/80 text-white font-mono text-xs shrink-0">
                                          {mt.homeScore} - {mt.awayScore}
                                        </span>
                                        <span className="truncate text-right">{awayTag}</span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Supabase Bandwidth & Media Optimizer */}
          {(() => {
            const avatarStats = (members || []).reduce(
              (acc, m) => {
                const url = String(m?.avatarUrl || '');
                if (url.startsWith('data:image/')) {
                  const len = estimateStringBytes(url);
                  acc.totalBytes += len;
                  if (len > 35_000) acc.oversized.push(m);
                }
                return acc;
              },
              { totalBytes: 0, oversized: [] }
            );

            const archiveStats = allLeagues.reduce(
              (acc, lg) => {
                const archived = Array.isArray(lg.removedPlayers) ? lg.removedPlayers : [];
                let leagueHasOversized = false;
                archived.forEach((entry) => {
                  const av = String(entry?.avatarUrl || '');
                  if (av.startsWith('data:image/')) {
                    const len = estimateStringBytes(av);
                    acc.totalBytes += len;
                    if (len > 35_000) leagueHasOversized = true;
                  }
                  (entry?.matches || []).forEach((mt) => {
                    const pu = String(mt?.proofUrl || '');
                    if (pu.startsWith('data:')) {
                      const len = estimateStringBytes(pu);
                      acc.totalBytes += len;
                      if (pu.startsWith('data:video/') || len > 75_000) {
                        leagueHasOversized = true;
                      }
                    }
                  });
                });
                if (leagueHasOversized) acc.oversizedLeagues.push(lg);
                return acc;
              },
              { totalBytes: 0, oversizedLeagues: [] }
            );

            const handleOptimizePageLoadMedia = async () => {
              if (optimizingMode) return;
              stopOptimizeRef.current = false;
              setOptimizingMode('pageload');
              setOptimizeReport(null);

              const totalTasks =
                avatarStats.oversized.length + archiveStats.oversizedLeagues.length;
              let done = 0;
              let updatedCount = 0;
              let bytesSaved = 0;
              setOptimizeProgress({ current: 0, total: Math.max(1, totalTasks) });

              try {
                for (const m of avatarStats.oversized) {
                  if (stopOptimizeRef.current) break;
                  const orig = String(m.avatarUrl || '');
                  const compressed = await compressAvatarDataUrl(orig);
                  done += 1;
                  setOptimizeProgress({ current: done, total: Math.max(1, totalTasks) });
                  if (compressed && compressed.length < orig.length * 0.92) {
                    const { error } = await updateMemberAvatar(m.id, compressed);
                    if (!error) {
                      bytesSaved += orig.length - compressed.length;
                      updatedCount += 1;
                      setMembers?.((prev) =>
                        prev.map((item) =>
                          item.id === m.id ? { ...item, avatarUrl: compressed } : item
                        )
                      );
                    }
                  }
                }

                for (const lg of archiveStats.oversizedLeagues) {
                  if (stopOptimizeRef.current) break;
                  let leagueChanged = false;
                  const nextArchived = await Promise.all(
                    (lg.removedPlayers || []).map(async (entry) => {
                      let nextAvatar = entry.avatarUrl || '';
                      if (
                        typeof nextAvatar === 'string' &&
                        nextAvatar.startsWith('data:image/') &&
                        nextAvatar.length > 35_000
                      ) {
                        const c = await compressAvatarDataUrl(nextAvatar);
                        if (c.length < nextAvatar.length * 0.92) {
                          bytesSaved += nextAvatar.length - c.length;
                          nextAvatar = c;
                          leagueChanged = true;
                        }
                      }
                      const nextMatches = await Promise.all(
                        (entry.matches || []).map(async (mt) => {
                          const pu = String(mt.proofUrl || '');
                          if (pu.startsWith('data:video/')) {
                            bytesSaved += pu.length;
                            leagueChanged = true;
                            return { ...mt, proofUrl: '' };
                          }
                          if (pu.startsWith('data:image/') && pu.length > 75_000) {
                            const c = await compressProofImageDataUrl(pu, {
                              maxDim: 720,
                              initialQuality: 0.52,
                              targetMaxChars: 65_000,
                              minSkipChars: 45_000,
                            });
                            if (c.length < pu.length * 0.92) {
                              bytesSaved += pu.length - c.length;
                              leagueChanged = true;
                              return { ...mt, proofUrl: c };
                            }
                          }
                          return mt;
                        })
                      );
                      return { ...entry, avatarUrl: nextAvatar, matches: nextMatches };
                    })
                  );
                  done += 1;
                  setOptimizeProgress({ current: done, total: Math.max(1, totalTasks) });
                  if (leagueChanged) {
                    const { error } = await saveLeagueRoster(
                      lg.id,
                      lg.memberIds || [],
                      lg.teamNames || {},
                      lg.maxClubs,
                      nextArchived
                    );
                    if (!error) {
                      updatedCount += 1;
                      setLeagues((prev) =>
                        prev.map((item) =>
                          item.id === lg.id ? { ...item, removedPlayers: nextArchived } : item
                        )
                      );
                    }
                  }
                }

                setOptimizeReport({
                  mode: 'pageload',
                  updatedCount,
                  bytesSaved,
                  stopped: stopOptimizeRef.current,
                });
                showToast?.(
                  updatedCount > 0
                    ? lang === 'es'
                      ? `Optimización completa: ${updatedCount} registros comprimidos (${formatByteSize(bytesSaved)} ahorrados por carga).`
                      : `Optimization complete: ${updatedCount} records compressed (${formatByteSize(bytesSaved)} saved per page load).`
                    : lang === 'es'
                      ? 'Los avatares y archivos ya están optimizados.'
                      : 'Avatars and archives are already optimized.'
                );
              } finally {
                setOptimizingMode('');
              }
            };

            const handleOptimizeExistingProofs = async () => {
              if (optimizingMode) return;
              const targetMatches = Array.isArray(matches) ? matches : [];
              if (targetMatches.length === 0) return;

              stopOptimizeRef.current = false;
              setOptimizingMode('proofs');
              setOptimizeReport(null);
              setOptimizeProgress({ current: 0, total: targetMatches.length });

              let updatedCount = 0;
              let bytesSaved = 0;

              try {
                for (let idx = 0; idx < targetMatches.length; idx += 1) {
                  if (stopOptimizeRef.current) break;
                  const mt = targetMatches[idx];
                  setOptimizeProgress({ current: idx + 1, total: targetMatches.length });

                  let currentProof = String(mt.proofUrl || '');
                  if (!currentProof && mt.proofLoaded === false) {
                    const { proofUrl } = await fetchMatchProofById(mt.id);
                    currentProof = String(proofUrl || '');
                  }

                  if (!currentProof.startsWith('data:image/') || currentProof.length <= 150_000) {
                    continue;
                  }

                  const compressed = await compressProofImageDataUrl(currentProof);
                  if (compressed && compressed.length < currentProof.length * 0.88) {
                    const { error } = await updateMatchProofOnly(mt.id, compressed);
                    if (!error) {
                      bytesSaved += currentProof.length - compressed.length;
                      updatedCount += 1;
                      setCachedMatchProof(mt.id, compressed);
                      setMatches?.((prev) =>
                        prev.map((item) =>
                          item.id === mt.id
                            ? { ...item, proofUrl: compressed, proofLoaded: true }
                            : item
                        )
                      );
                    }
                  }
                }

                setOptimizeReport({
                  mode: 'proofs',
                  updatedCount,
                  bytesSaved,
                  stopped: stopOptimizeRef.current,
                });
                showToast?.(
                  updatedCount > 0
                    ? lang === 'es'
                      ? `${updatedCount} capturas de partidos comprimidas (${formatByteSize(bytesSaved)} ahorrados en Supabase).`
                      : `Compressed ${updatedCount} match screenshots (${formatByteSize(bytesSaved)} saved in Supabase).`
                    : lang === 'es'
                      ? 'Todas las capturas de partidos ya están en tamaño compacto.'
                      : 'All match screenshots are already compact.'
                );
              } finally {
                setOptimizingMode('');
              }
            };

            const pageLoadMediaBytes = avatarStats.totalBytes + archiveStats.totalBytes;

            return (
              <div className="pt-5 border-t border-slate-800/40 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-black flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-sky-400" />
                      {lang === 'es'
                        ? 'Optimizador de Ancho de Banda (Supabase)'
                        : 'Supabase Bandwidth & Media Optimizer'}
                    </h3>
                    <p className={`text-xs mt-0.5 ${mutedText}`}>
                      {lang === 'es'
                        ? 'Las fotos de partidos ahora solo se descargan cuando un usuario hace clic en "Ver Prueba". Usa estas herramientas para comprimir imágenes antiguas ya guardadas en la base de datos.'
                        : 'Match proof images now load strictly on-demand when clicked. Use these tools to shrink older uncompressed avatars or screenshots already stored in your database.'}
                    </p>
                  </div>
                </div>

                <div
                  className={`p-4 rounded-2xl border space-y-3.5 ${
                    isLight
                      ? 'bg-slate-50 border-slate-200'
                      : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div
                      className={`p-3 rounded-xl border ${
                        isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'
                      }`}
                    >
                      <p className={`text-[10px] font-bold uppercase ${mutedText}`}>
                        {lang === 'es' ? 'Avatares + Archivos por Carga' : 'Page-Load Media Weight'}
                      </p>
                      <p className="text-sm font-black mt-0.5 tabular-nums">
                        {formatByteSize(pageLoadMediaBytes)}
                      </p>
                      <p className={`text-[10px] mt-0.5 ${mutedText}`}>
                        {avatarStats.oversized.length > 0 || archiveStats.oversizedLeagues.length > 0
                          ? lang === 'es'
                            ? `${avatarStats.oversized.length} avatares grandes detectados`
                            : `${avatarStats.oversized.length} oversized avatar(s) found`
                          : lang === 'es'
                            ? 'Avatares optimizados'
                            : 'Avatars look compact'}
                      </p>
                    </div>

                    <div
                      className={`p-3 rounded-xl border ${
                        isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'
                      }`}
                    >
                      <p className={`text-[10px] font-bold uppercase ${mutedText}`}>
                        {lang === 'es' ? 'Carga de Pruebas' : 'Match Proof Loading'}
                      </p>
                      <p className="text-sm font-black mt-0.5 text-emerald-400">
                        {lang === 'es' ? 'Solo al hacer clic' : 'Click-to-Load Only'}
                      </p>
                      <p className={`text-[10px] mt-0.5 ${mutedText}`}>
                        {lang === 'es'
                          ? `${matches.length} partidos (0 KB hasta abrir)`
                          : `${matches.length} matches (0 KB until opened)`}
                      </p>
                    </div>

                    <div
                      className={`p-3 rounded-xl border ${
                        isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'
                      }`}
                    >
                      <p className={`text-[10px] font-bold uppercase ${mutedText}`}>
                        {lang === 'es' ? 'Compresión Automática' : 'Auto Upload Compression'}
                      </p>
                      <p className="text-sm font-black mt-0.5 text-sky-400">
                        WebP / JPEG
                      </p>
                      <p className={`text-[10px] mt-0.5 ${mutedText}`}>
                        {lang === 'es'
                          ? 'Avatares ~15 KB · Capturas ~80 KB'
                          : 'Avatars ~15 KB · Proofs ~80 KB'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={Boolean(optimizingMode)}
                      onClick={handleOptimizePageLoadMedia}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                    >
                      {optimizingMode === 'pageload' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Zap className="w-3.5 h-3.5" />
                      )}
                      {lang === 'es'
                        ? 'Comprimir Avatares y Archivos Existentes'
                        : 'Compress Existing Avatars & Archives'}
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(optimizingMode) || matches.length === 0}
                      onClick={handleOptimizeExistingProofs}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold disabled:opacity-50 transition-colors ${
                        isLight
                          ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                          : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100'
                      }`}
                    >
                      {optimizingMode === 'proofs' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      {lang === 'es'
                        ? `Comprimir Capturas Guardadas (${matches.length})`
                        : `Compress Saved Match Proofs (${matches.length})`}
                    </button>

                    {optimizingMode && (
                      <button
                        type="button"
                        onClick={() => {
                          stopOptimizeRef.current = true;
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white text-xs font-bold transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        {lang === 'es' ? 'Detener' : 'Stop'}
                      </button>
                    )}
                  </div>

                  {optimizingMode && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span>
                          {optimizingMode === 'pageload'
                            ? lang === 'es'
                              ? 'Comprimiendo avatares y archivos...'
                              : 'Compressing avatars & archives...'
                            : lang === 'es'
                              ? 'Revisando y comprimiendo capturas de partidos...'
                              : 'Checking & compressing match screenshots...'}
                        </span>
                        <span className="tabular-nums text-sky-400">
                          {optimizeProgress.current} / {optimizeProgress.total}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-sky-500 transition-all duration-200"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (optimizeProgress.current / Math.max(1, optimizeProgress.total)) *
                                  100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {optimizeReport && !optimizingMode && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {optimizeReport.updatedCount > 0
                          ? lang === 'es'
                            ? `Se comprimieron ${optimizeReport.updatedCount} elementos y se redujeron ${formatByteSize(optimizeReport.bytesSaved)} en Supabase.`
                            : `Compressed ${optimizeReport.updatedCount} item(s) and cut ${formatByteSize(optimizeReport.bytesSaved)} from Supabase payloads.`
                          : lang === 'es'
                            ? 'No se encontraron imágenes con exceso de tamaño.'
                            : 'No oversized images found — everything checked is already compact.'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ==================== MANAGE LEAGUE SETTINGS MODAL ==================== */}
      {showManageLeague && activeDraft && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setShowManageLeague(false);
            setSettingsDraft(null);
          }}
        >
          <div
            className={`w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                {lang === 'es' ? 'Configuración de Liga' : 'Manage League Settings'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowManageLeague(false);
                  setSettingsDraft(null);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Nombre de la Liga' : 'League Name'}</label>
                <input
                  value={activeDraft.name}
                  onChange={(e) => setSettingsDraft((prev) => ({ ...(prev || activeDraft), name: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Temporada' : 'Season'}</label>
                  <input
                    value={activeDraft.season}
                    onChange={(e) => setSettingsDraft((prev) => ({ ...(prev || activeDraft), season: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Juego / Edición' : 'Game / Edition'}
                  </label>
                  <select
                    value={
                      GAME_EDITION_OPTIONS.some((opt) => opt.value === activeDraft.game)
                        ? activeDraft.game
                        : isUltimateTeamLeague(activeDraft.game)
                          ? GAME_EDITION_OPTIONS[1].value
                          : activeDraft.game || GAME_EDITION_STANDARD
                    }
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...(prev || activeDraft), game: e.target.value }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
                    }`}
                  >
                    {GAME_EDITION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {lang === 'es' ? opt.labelEs : opt.labelEn}
                      </option>
                    ))}
                    {activeDraft.game &&
                      !GAME_EDITION_OPTIONS.some((opt) => opt.value === activeDraft.game) && (
                        <option value={activeDraft.game}>{activeDraft.game}</option>
                      )}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Fecha de Inicio' : 'Start Date'}
                  </label>
                  <input
                    type="date"
                    value={activeDraft.startDate || ''}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...(prev || activeDraft), startDate: e.target.value }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Fecha de Fin' : 'End Date'}
                  </label>
                  <input
                    type="date"
                    min={activeDraft.startDate || undefined}
                    value={activeDraft.endDate || ''}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...(prev || activeDraft), endDate: e.target.value }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>
              </div>
              <div>
                <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Máximo de Clubes' : 'Max Clubs'}</label>
                <input
                  type="number"
                  min={2}
                  max={64}
                  value={activeDraft.maxClubs}
                  onChange={(e) => setSettingsDraft((prev) => ({ ...(prev || activeDraft), maxClubs: Number(e.target.value) }))}
                  className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
              <LeagueFormatSelector
                format={activeDraft.format || 'round_robin'}
                matchLegs={activeDraft.matchLegs || 'single'}
                finalLegs={activeDraft.finalLegs || 'single'}
                playoffSeedingMode={activeDraft.playoffConfig?.seedingMode || 'fixed'}
                playoffLegs={activeDraft.playoffConfig?.playoffLegs || 'home_away'}
                playoffEnforceMinGames={activeDraft.playoffConfig?.enforceMinGames !== false}
                onChangeFormat={(val) =>
                  setSettingsDraft((prev) => ({ ...(prev || activeDraft), format: val }))
                }
                onChangeMatchLegs={(val) =>
                  setSettingsDraft((prev) => ({ ...(prev || activeDraft), matchLegs: val }))
                }
                onChangeFinalLegs={(val) =>
                  setSettingsDraft((prev) => ({ ...(prev || activeDraft), finalLegs: val }))
                }
                onChangePlayoffSeedingMode={(val) =>
                  setSettingsDraft((prev) => ({
                    ...(prev || activeDraft),
                    playoffConfig: {
                      ...(prev || activeDraft).playoffConfig,
                      seedingMode: val,
                    },
                  }))
                }
                onChangePlayoffLegs={(val) =>
                  setSettingsDraft((prev) => ({
                    ...(prev || activeDraft),
                    playoffConfig: {
                      ...(prev || activeDraft).playoffConfig,
                      playoffLegs: val,
                    },
                  }))
                }
                onChangePlayoffEnforceMinGames={(val) =>
                  setSettingsDraft((prev) => ({
                    ...(prev || activeDraft),
                    playoffConfig: {
                      ...(prev || activeDraft).playoffConfig,
                      enforceMinGames: val,
                    },
                  }))
                }
                lang={lang}
                isLight={isLight}
                mutedText={mutedText}
              />
              <div className="space-y-1.5">
                <label className={`block font-bold ${mutedText}`}>Discord Webhook URL</label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    placeholder="https://discord.com/api/webhooks/..."
                    value={activeDraft.discordWebhook || ''}
                    onChange={(e) => setSettingsDraft((prev) => ({ ...(prev || activeDraft), discordWebhook: e.target.value }))}
                    className={`flex-1 min-w-0 px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                  <button
                    type="button"
                    disabled={testingDiscord || !String(activeDraft.discordWebhook || '').trim()}
                    onClick={async () => {
                      const check = sanitizeDiscordWebhook(activeDraft.discordWebhook);
                      if (!check.valid || !check.value) {
                        showToast(
                          lang === 'es'
                            ? 'URL de Discord Webhook inválida (usa https://discord.com/api/webhooks/...).'
                            : 'Invalid Discord Webhook URL (use https://discord.com/api/webhooks/...).'
                        );
                        return;
                      }
                      setTestingDiscord(true);
                      try {
                        const res = await sendDiscordTestMessage({
                          webhookUrl: check.value,
                          leagueName: activeDraft.name || modalLeague.name,
                          season: activeDraft.season || modalLeague.season,
                          lang,
                        });
                        if (res.ok) {
                          showToast(
                            lang === 'es'
                              ? '¡Mensaje de prueba enviado a Discord!'
                              : 'Test message posted to Discord!'
                          );
                        } else {
                          showToast(
                            res.error ||
                              (lang === 'es'
                                ? 'No se pudo enviar la prueba a Discord.'
                                : 'Could not send test to Discord.')
                          );
                        }
                      } finally {
                        setTestingDiscord(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[11px] font-bold whitespace-nowrap transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {testingDiscord
                      ? lang === 'es'
                        ? 'Probando...'
                        : 'Testing...'
                      : lang === 'es'
                        ? 'Probar'
                        : 'Test'}
                  </button>
                </div>
                <p className={`text-[10px] leading-relaxed ${mutedText}`}>
                  {lang === 'es'
                    ? 'Cada partido y captura que suban los jugadores se publicará automáticamente en este canal de Discord con el ganador y perdedor.'
                    : 'Every uploaded game and screenshot will automatically post to this Discord channel with who won and lost.'}
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(activeDraft.noShowPenalty)}
                    onChange={(e) => setSettingsDraft((prev) => ({ ...(prev || activeDraft), noShowPenalty: e.target.checked }))}
                    className="accent-emerald-500"
                  />
                  {lang === 'es' ? 'Penalización No-Show (-1 pt)' : 'No-Show Penalty (-1 pt)'}
                </label>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(activeDraft.twoPartyVerify)}
                    onChange={(e) => setSettingsDraft((prev) => ({ ...(prev || activeDraft), twoPartyVerify: e.target.checked }))}
                    className="accent-emerald-500"
                  />
                  {lang === 'es' ? 'Verificación de Dos Partes' : 'Two-Party Verification'}
                </label>
                <div
                  className={`mt-1 p-3 rounded-xl border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <label className="flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeDraft.aiScoreOcr !== false}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...(prev || activeDraft),
                          aiScoreOcr: e.target.checked,
                        }))
                      }
                      className="accent-indigo-500"
                    />
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span>
                      {lang === 'es'
                        ? 'Reconocimiento IA de Marcador (OCR)'
                        : 'AI Score Recognition (OCR)'}
                    </span>
                  </label>
                  <p className={`text-[10px] mt-1 pl-5 leading-snug ${mutedText}`}>
                    {lang === 'es'
                      ? 'Lee automáticamente el marcador desde las capturas. Desactívalo para ingresar goles manualmente sin consumo de API de IA.'
                      : 'Automatically reads scores from uploaded screenshots. Turn off to use manual score entry with zero AI API usage.'}
                  </p>
                </div>
              </div>
            </div>
            {settingsError && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs font-bold">
                {settingsError}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowManageLeague(false);
                  setSettingsDraft(null);
                }}
                className={`px-4 py-2 rounded-xl border text-xs font-bold ${isLight ? 'border-slate-300' : 'border-slate-700'}`}
              >
                {lang === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                onClick={handleSaveLeagueSettings}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                {lang === 'es' ? 'Guardar Cambios' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CREATE NEW LEAGUE MODAL ==================== */}
      {showCreateLeagueModal && (() => {
        const selectableMembers = members.filter((m) => m.id !== 'm0');
        const filteredCreateMembers = selectableMembers.filter((m) => {
          if (createLocationFilter !== 'all' && m.country !== createLocationFilter) {
            return false;
          }
          const q = createPlayerSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            m.gamertag.toLowerCase().includes(q) ||
            (m.displayName || '').toLowerCase().includes(q) ||
            (m.timezone || '').toLowerCase().includes(q)
          );
        });

        const toggleCreateMember = (memberId) => {
          setNewLeagueMemberIds((prev) =>
            prev.includes(memberId)
              ? prev.filter((id) => id !== memberId)
              : [...prev, memberId]
          );
        };

        const selectAllFiltered = () => {
          const maxNum = Math.min(64, Math.max(2, Number(newLeagueMaxClubs) || 20));
          setNewLeagueMemberIds((prev) => {
            const set = new Set(prev);
            for (const m of filteredCreateMembers) {
              if (set.size >= maxNum) break;
              set.add(m.id);
            }
            return [...set];
          });
        };

        return (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowCreateLeagueModal(false)}
          >
            <form
              onSubmit={handleCreateNewLeague}
              className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-emerald-400" />
                  {lang === 'es' ? 'Crear Nueva Liga / Torneo' : 'Create New League / Tournament'}
                </h3>
                <button type="button" onClick={() => setShowCreateLeagueModal(false)} className="p-1.5 rounded-lg hover:bg-slate-800">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Nombre de la Liga' : 'League Name'}</label>
                  <input
                    required
                    value={newLeagueName}
                    onChange={(e) => setNewLeagueName(e.target.value)}
                    placeholder="e.g. Copa Salvadoreña"
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Temporada' : 'Season'}</label>
                    <input
                      value={newLeagueSeason}
                      onChange={(e) => setNewLeagueSeason(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                    />
                  </div>
                  <div>
                    <label className={`block font-bold mb-1 ${mutedText}`}>
                      {lang === 'es' ? 'Juego / Edición' : 'Game / Edition'}
                    </label>
                    <select
                      value={newLeagueGame}
                      onChange={(e) => setNewLeagueGame(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border font-bold ${
                        isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
                      }`}
                    >
                      {GAME_EDITION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {lang === 'es' ? opt.labelEs : opt.labelEn}
                        </option>
                      ))}
                    </select>
                    {isUltimateTeamLeague(newLeagueGame) && (
                      <p className="mt-1 text-[10px] font-semibold text-amber-400 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        {lang === 'es'
                          ? 'Modo Ultimate Team: los jugadores usan su nombre de plantilla FUT y sus trofeos se mantienen separados.'
                          : 'Ultimate Team mode: players use custom FUT squad names and trophies stay isolated to this tournament.'}
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block font-bold mb-1 flex items-center gap-1 ${mutedText}`}>
                      <Calendar className="w-3 h-3 text-emerald-400" />
                      {lang === 'es' ? 'Fecha de Inicio' : 'Start Date'}
                    </label>
                    <input
                      type="date"
                      value={newLeagueStartDate}
                      onChange={(e) => setNewLeagueStartDate(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                    />
                  </div>
                  <div>
                    <label className={`block font-bold mb-1 flex items-center gap-1 ${mutedText}`}>
                      <Calendar className="w-3 h-3 text-emerald-400" />
                      {lang === 'es' ? 'Fecha de Fin' : 'End Date'}
                    </label>
                    <input
                      type="date"
                      min={newLeagueStartDate || undefined}
                      value={newLeagueEndDate}
                      onChange={(e) => setNewLeagueEndDate(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Máximo de Clubes' : 'Max Clubs'}</label>
                    <input
                      type="number"
                      min={2}
                      max={64}
                      value={newLeagueMaxClubs}
                      onChange={(e) => setNewLeagueMaxClubs(Number(e.target.value))}
                      className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                    />
                  </div>
                  <div>
                    <label className={`block font-bold mb-1 ${mutedText}`}>Discord Webhook URL</label>
                    <input
                      type="url"
                      placeholder="https://discord.com/api/webhooks/..."
                      value={newLeagueDiscord}
                      onChange={(e) => setNewLeagueDiscord(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                    />
                  </div>
                </div>

                {/* Competition Format & Match Legs Selector */}
                <LeagueFormatSelector
                  format={newLeagueFormat}
                  matchLegs={newLeagueMatchLegs}
                  finalLegs={newLeagueFinalLegs}
                  playoffSeedingMode={newLeaguePlayoffSeeding}
                  playoffLegs={newLeaguePlayoffLegs}
                  playoffEnforceMinGames={newLeaguePlayoffMinGames}
                  onChangeFormat={setNewLeagueFormat}
                  onChangeMatchLegs={setNewLeagueMatchLegs}
                  onChangeFinalLegs={setNewLeagueFinalLegs}
                  onChangePlayoffSeedingMode={setNewLeaguePlayoffSeeding}
                  onChangePlayoffLegs={setNewLeaguePlayoffLegs}
                  onChangePlayoffEnforceMinGames={setNewLeaguePlayoffMinGames}
                  lang={lang}
                  isLight={isLight}
                  mutedText={mutedText}
                />

                {/* Select Existing Players with Location Filter */}
                <div
                  className={`p-3.5 rounded-xl border space-y-2.5 ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="font-black flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-emerald-400" />
                      {lang === 'es'
                        ? `Seleccionar Jugadores (${newLeagueMemberIds.length}/${newLeagueMaxClubs})`
                        : `Select Players (${newLeagueMemberIds.length}/${newLeagueMaxClubs})`}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={selectAllFiltered}
                        className="px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white text-[10px] font-bold transition-colors"
                      >
                        {lang === 'es' ? 'Selec. Filtrados' : 'Select Filtered'}
                      </button>
                      {newLeagueMemberIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setNewLeagueMemberIds([])}
                          className={`px-2 py-1 rounded-lg border text-[10px] font-bold ${
                            isLight ? 'border-slate-300' : 'border-slate-700'
                          }`}
                        >
                          {lang === 'es' ? 'Limpiar' : 'Clear'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <select
                        value={createLocationFilter}
                        onChange={(e) => setCreateLocationFilter(e.target.value)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold ${
                          isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
                        }`}
                      >
                        <option value="all">
                          {lang === 'es' ? 'Todas las Ubicaciones' : 'All Locations'}
                        </option>
                        <option value="SV">El Salvador (SV)</option>
                        <option value="HN">Honduras (HN)</option>
                        <option value="US">United States (US)</option>
                      </select>
                    </div>
                    <div className="relative flex-1 min-w-[150px]">
                      <Search className={`w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 ${mutedText}`} />
                      <input
                        type="text"
                        value={createPlayerSearch}
                        onChange={(e) => setCreatePlayerSearch(e.target.value)}
                        placeholder={lang === 'es' ? 'Buscar jugador...' : 'Filter player...'}
                        className={`w-full pl-7 pr-2.5 py-1.5 rounded-lg border text-[11px] ${
                          isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                    {filteredCreateMembers.length === 0 ? (
                      <p className={`col-span-full text-[11px] py-2 ${mutedText}`}>
                        {lang === 'es'
                          ? 'No hay jugadores para esta ubicación.'
                          : 'No players match this location filter.'}
                      </p>
                    ) : (
                      filteredCreateMembers.map((m) => {
                        const checked = newLeagueMemberIds.includes(m.id);
                        return (
                          <label
                            key={m.id}
                            className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              checked
                                ? 'border-emerald-500/60 bg-emerald-500/10'
                                : isLight
                                  ? 'border-slate-200 bg-white hover:bg-slate-100'
                                  : 'border-slate-800 bg-slate-900/70 hover:bg-slate-800/70'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCreateMember(m.id)}
                                className="rounded accent-emerald-500 shrink-0"
                              />
                              <span className="font-bold truncate">{m.gamertag}</span>
                              <Flag country={m.country} />
                            </span>
                            <span className={`text-[10px] shrink-0 ${mutedText}`}>
                              {m.timezone ? m.timezone.split('/').pop()?.replace(/_/g, ' ') : m.country}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newLeagueNoShow}
                      onChange={(e) => setNewLeagueNoShow(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    {lang === 'es' ? 'Penalización No-Show (-1 pt)' : 'No-Show Penalty (-1 pt)'}
                  </label>
                  <label className="flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newLeagueTwoParty}
                      onChange={(e) => setNewLeagueTwoParty(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    {lang === 'es' ? 'Verificación de Dos Partes' : 'Two-Party Verification'}
                  </label>
                  <label className="flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newLeagueAiOcr}
                      onChange={(e) => setNewLeagueAiOcr(e.target.checked)}
                      className="accent-indigo-500"
                    />
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    {lang === 'es'
                      ? 'Reconocimiento IA de Marcador'
                      : 'AI Score Recognition'}
                  </label>
                </div>
              </div>
              {createLeagueError && (
                <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs font-bold">
                  {createLeagueError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateLeagueModal(false)}
                  className={`px-4 py-2 rounded-xl border text-xs font-bold ${isLight ? 'border-slate-300' : 'border-slate-700'}`}
                >
                  {lang === 'es' ? 'Cancelar' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  {lang === 'es' ? 'Crear Liga' : 'Create League'}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* ==================== MANAGE ROSTER MODAL ==================== */}
      {showManageRoster && (() => {
        const filteredRosterMembers = members
          .filter((m) => m.id !== 'm0')
          .filter((m) => {
            if (rosterLocationFilter !== 'all' && m.country !== rosterLocationFilter) {
              return false;
            }
            const q = rosterPlayerSearch.trim().toLowerCase();
            if (!q) return true;
            return (
              m.gamertag.toLowerCase().includes(q) ||
              (m.displayName || '').toLowerCase().includes(q)
            );
          });

        const takenByMap = new Map();
        for (const memberId of modalLeague.memberIds || []) {
          const teamLabel = modalLeague.teamNames?.[memberId];
          const key = normalizeClubKey(teamLabel);
          if (!key || takenByMap.has(key)) continue;
          const foundMember = members.find((item) => item.id === memberId);
          takenByMap.set(key, {
            memberId,
            gamertag: foundMember?.gamertag || memberId,
          });
        }

        return (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowManageRoster(false)}
          >
            <div
              className={`w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-black flex flex-wrap items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span>
                      {lang === 'es'
                        ? `Gestionar Plantilla — ${modalLeague.name} (${modalLeague.memberIds.length}/${Math.max(modalLeague.maxClubs, modalLeague.memberIds.length)})`
                        : `Manage Roster — ${modalLeague.name} (${modalLeague.memberIds.length}/${Math.max(modalLeague.maxClubs, modalLeague.memberIds.length)})`}
                    </span>
                    {isUltimateTeamLeague(modalLeague) && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-400 text-[10px] font-black uppercase">
                        <Sparkles className="w-3 h-3" />
                        Ultimate Team
                      </span>
                    )}
                  </h3>
                  {modalLeague.status !== 'completed' && modalLeague.format !== 'bracket' && (
                    <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                      {lang === 'es'
                        ? 'Agregar un jugador genera sus partidos pendientes. Eliminar un jugador borra sus partidos restantes y anula sus resultados previos para mantener la tabla justa.'
                        : 'Adding a player generates their pending games. Removing a player removes their remaining games and nulls all previous results so standings stay fair.'}
                    </p>
                  )}
                </div>
                <button onClick={() => setShowManageRoster(false)} className="p-1.5 rounded-lg hover:bg-slate-800">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Location & Search Filter */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <select
                    value={rosterLocationFilter}
                    onChange={(e) => setRosterLocationFilter(e.target.value)}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
                    }`}
                  >
                    <option value="all">
                      {lang === 'es' ? 'Todas las Ubicaciones' : 'All Locations'}
                    </option>
                    <option value="SV">El Salvador (SV)</option>
                    <option value="HN">Honduras (HN)</option>
                    <option value="US">United States (US)</option>
                  </select>
                </div>
                <div className="relative flex-1 min-w-[160px]">
                  <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${mutedText}`} />
                  <input
                    type="text"
                    value={rosterPlayerSearch}
                    onChange={(e) => setRosterPlayerSearch(e.target.value)}
                    placeholder={lang === 'es' ? 'Buscar jugador...' : 'Search player...'}
                    className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs ${
                      isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
                    }`}
                  />
                </div>
              </div>

              <div className="space-y-2">
                {filteredRosterMembers.map((m) => {
                  const inLeague = modalLeague.memberIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={inLeague}
                          onChange={() => handleToggleRosterMember(m.id, inLeague)}
                          className="rounded accent-emerald-500"
                        />
                        <span className="font-bold">{m.gamertag}</span>
                        <Flag country={m.country} />
                        <span className={mutedText}>({m.displayName})</span>
                      </div>
                      {inLeague && (
                        <div className="flex flex-wrap items-center gap-2">
                          {isUltimateTeamLeague(modalLeague) ? (
                            <input
                              type="text"
                              maxLength={48}
                              value={modalLeague.teamNames?.[m.id] || ''}
                              onChange={(e) => handleSelectMemberTeam(m.id, e.target.value)}
                              placeholder={
                                lang === 'es'
                                  ? 'Nombre de Club Ultimate Team...'
                                  : 'Ultimate Team Squad Name...'
                              }
                              className={`w-full sm:w-52 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                                isLight
                                  ? 'bg-white border-amber-300 text-slate-900 placeholder:text-slate-400'
                                  : 'bg-slate-900 border-amber-500/40 text-slate-100 placeholder:text-slate-500'
                              }`}
                            />
                          ) : (
                            <FcTeamPicker
                              value={modalLeague.teamNames?.[m.id] || ''}
                              onChange={(nextTeam) => handleSelectMemberTeam(m.id, nextTeam)}
                              teams={fcTeams}
                              loading={fcTeamsLoading}
                              takenByMap={takenByMap}
                              currentMemberId={m.id}
                              lang={lang}
                              isLight={isLight}
                              mutedText={mutedText}
                            />
                          )}
                          {modalLeague.format !== 'bracket' && onForfeitPlayerPoints && (
                            <button
                              type="button"
                              onClick={() =>
                                openPlayerRemovalOrForfeitDialog(modalLeague, m.id, 'forfeit')
                              }
                              title={
                                lang === 'es'
                                  ? 'Mantener jugador en la tabla pero otorgar sus puntos a todos los rivales'
                                  : 'Keep player in standings and forfeit all points to opponents'
                              }
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors ${
                                isLight
                                  ? 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800'
                                  : 'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {lang === 'es' ? 'Ceder Puntos' : 'Forfeit Pts'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-end pt-2">
                <button
                  onClick={handleSaveRoster}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  {lang === 'es' ? 'Listo' : 'Done'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== INVITE / QR MODAL ==================== */}
      {showInviteModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowInviteModal(false)}
        >
          <div
            className={`w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-blue-400" />
                {lang === 'es'
                  ? `Invitar Jugadores / Código QR — ${modalLeague.name}`
                  : `Invite Players / QR Code — ${modalLeague.name}`}
              </h3>
              <button onClick={() => setShowInviteModal(false)} className="p-1.5 rounded-lg hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const shareOrigin =
                typeof window !== 'undefined' && window.location?.origin
                  ? window.location.origin
                  : 'https://www.ligaslv.com';
              const generalInviteUrl = `${shareOrigin}/?join=${modalLeague.id}`;
              return (
                <>
                  <div className={`p-4 rounded-xl border flex flex-col sm:flex-row items-center gap-4 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(generalInviteUrl)}`}
                      alt="League Invite QR"
                      className="w-28 h-28 rounded-xl bg-white p-1.5 border border-slate-700 shrink-0"
                    />
                    <div className="space-y-2 text-xs min-w-0">
                      <p className="font-bold">{lang === 'es' ? 'Enlace general de la liga' : 'General League Invite Link'}</p>
                      <p className={`break-all ${mutedText}`}>{generalInviteUrl}</p>
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(generalInviteUrl);
                          showToast(lang === 'es' ? 'Enlace copiado!' : 'Invite link copied!');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold"
                      >
                        {lang === 'es' ? 'Copiar Enlace' : 'Copy Link'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className={`text-xs font-bold ${mutedText}`}>
                      {lang === 'es'
                        ? 'Enlaces directos para reclamar perfil (el jugador inicia sesión con su correo o enlace mágico):'
                        : 'Direct player claim links (player signs in with Email or a Magic Link to link their profile):'}
                    </p>
                    {members.filter((m) => m.id !== 'm0').map((m) => {
                      const claimUrl = `${shareOrigin}/?join=${modalLeague.id}&claim=${m.id}`;
                      const isClaimed = Boolean(m.authUserId);
                      return (
                        <div
                          key={m.id}
                          className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-wrap">
                            <span className="font-bold flex items-center gap-1.5">
                              {m.gamertag} <Flag country={m.country} />
                            </span>
                            {isClaimed ? (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-black uppercase">
                                {lang === 'es' ? 'Vinculado' : 'Claimed'}
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-black uppercase">
                                {lang === 'es' ? 'Sin Vincular' : 'Unclaimed'}
                              </span>
                            )}
                            {m.email && (
                              <span className={`text-[10px] truncate max-w-[180px] ${mutedText}`}>
                                ({m.email})
                              </span>
                            )}
                          </div>
                          {!isClaimed && (
                            <div className="flex items-center gap-1.5">
                              <a
                                href={buildClaimMailtoUrl({
                                  email: m.email || '',
                                  gamertag: m.gamertag,
                                  leagueName: modalLeague.name,
                                  claimUrl,
                                })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600 text-sky-400 hover:text-white text-[11px] font-bold transition-colors"
                              >
                                <Mail className="w-3 h-3" />
                                {lang === 'es' ? 'Correo ES/EN' : 'Email ES/EN'}
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(claimUrl);
                                  showToast(
                                    lang === 'es'
                                      ? `Enlace de reclamo copiado para ${m.gamertag}`
                                      : `${m.gamertag} claim link copied!`
                                  );
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white text-[11px] font-bold transition-colors"
                              >
                                {lang === 'es' ? 'Copiar Claim' : 'Copy Claim Link'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Supabase Auth Bilingual Email Templates (Spanish primary + English translation) */}
                  <div
                    className={`p-3.5 rounded-xl border space-y-2.5 text-xs ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <p className="font-black text-emerald-400 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        {lang === 'es'
                          ? 'Plantillas de Correo Automático en Supabase (Español + Inglés)'
                          : 'Supabase Auth Auto-Email Templates (Spanish Primary + English)'}
                      </p>
                      <p className={`text-[11px] leading-snug ${mutedText}`}>
                        {lang === 'es'
                          ? 'Copia y pega estas plantillas en Supabase Dashboard → Authentication → Email Templates para que los correos de confirmación y enlace mágico salgan primero en español con traducción al inglés abajo.'
                          : 'Paste these templates into Supabase Dashboard → Authentication → Email Templates so signup confirmation and magic link emails send in Spanish first with an English translation underneath.'}
                      </p>
                    </div>

                    <div className="space-y-2">
                      {Object.values(SUPABASE_BILINGUAL_EMAIL_TEMPLATES).map((tpl) => (
                        <div
                          key={tpl.id}
                          className={`p-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
                            isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'
                          }`}
                        >
                          <span className="font-bold text-[11px]">
                            {lang === 'es' ? tpl.titleEs : tpl.titleEn}
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(tpl.subject);
                                showToast(
                                  lang === 'es'
                                    ? 'Asunto bilingüe copiado.'
                                    : 'Bilingual email subject copied!'
                                );
                              }}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors ${
                                isLight
                                  ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                                  : 'border-slate-700 hover:bg-slate-800 text-slate-200'
                              }`}
                            >
                              <Copy className="w-3 h-3" />
                              {lang === 'es' ? 'Copiar Asunto' : 'Copy Subject'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(tpl.html);
                                showToast(
                                  lang === 'es'
                                    ? 'Plantilla HTML (Español + Inglés) copiada.'
                                    : 'Bilingual HTML template copied!'
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white text-[10px] font-bold transition-colors"
                            >
                              <Copy className="w-3 h-3" />
                              {lang === 'es' ? 'Copiar HTML (ES + EN)' : 'Copy HTML (ES + EN)'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
      {/* ==================== CONFIRM REMOVE PLAYER WARNING MODAL ==================== */}
      {pendingRemovePlayer && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !removingPlayer && setPendingRemovePlayer(null)}
        >
          <div
            className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    playerActionMode === 'forfeit'
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                      : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black">
                    {playerActionMode === 'forfeit'
                      ? lang === 'es'
                        ? 'Ceder Todos los Puntos del Jugador'
                        : 'Keep Player & Forfeit All Points'
                      : lang === 'es'
                        ? '¿Eliminar jugador del torneo?'
                        : 'Remove Player from Tournament?'}
                  </h3>
                  <p className={`text-xs ${mutedText}`}>
                    {pendingRemovePlayer.league.name} • {pendingRemovePlayer.league.season}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={removingPlayer}
                onClick={() => setPendingRemovePlayer(null)}
                className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Action Mode Switcher (Keep & Forfeit vs Remove & Null) */}
            {pendingRemovePlayer.league.format !== 'bracket' && onForfeitPlayerPoints && (
              <div
                className={`p-1 rounded-xl border grid grid-cols-2 gap-1 ${
                  isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950/80 border-slate-800'
                }`}
              >
                <button
                  type="button"
                  disabled={removingPlayer}
                  onClick={() => setPlayerActionMode('forfeit')}
                  className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                    playerActionMode === 'forfeit'
                      ? 'bg-amber-600 text-white shadow'
                      : isLight
                        ? 'text-slate-600 hover:bg-slate-200/70'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {lang === 'es' ? 'Mantener y Ceder Puntos' : 'Keep & Give Points Away'}
                </button>
                <button
                  type="button"
                  disabled={removingPlayer}
                  onClick={() => setPlayerActionMode('remove')}
                  className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                    playerActionMode === 'remove'
                      ? 'bg-rose-600 text-white shadow'
                      : isLight
                        ? 'text-slate-600 hover:bg-slate-200/70'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {lang === 'es' ? 'Eliminar y Anular Juegos' : 'Remove & Null Games'}
                </button>
              </div>
            )}

            <div
              className={`p-3.5 rounded-xl border flex items-center gap-3 ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              {pendingRemovePlayer.member.avatarUrl ? (
                <img
                  src={pendingRemovePlayer.member.avatarUrl}
                  alt={pendingRemovePlayer.member.gamertag}
                  className="w-10 h-10 rounded-full object-cover border border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-rose-500/15 text-rose-400 font-black text-sm flex items-center justify-center shrink-0">
                  {(pendingRemovePlayer.member.gamertag || '?').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-black flex items-center gap-1.5 truncate">
                  {pendingRemovePlayer.member.gamertag}
                  <Flag country={pendingRemovePlayer.member.country} />
                </p>
                <p className={`text-xs truncate ${mutedText}`}>
                  {pendingRemovePlayer.member.displayName || pendingRemovePlayer.member.id}
                  {pendingRemovePlayer.teamName ? ` • ${pendingRemovePlayer.teamName}` : ''}
                </p>
              </div>
            </div>

            {playerActionMode === 'forfeit' ? (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div
                    className={`p-2.5 rounded-xl border ${
                      isLight ? 'bg-amber-50 border-amber-200' : 'bg-amber-500/10 border-amber-500/25'
                    }`}
                  >
                    <p className="text-lg font-black text-amber-400">
                      {forfeitIncludePlayed ? pendingRemovePlayer.playedWinsDrawsCount : 0}
                    </p>
                    <p className={`text-[10px] font-bold ${mutedText}`}>
                      {lang === 'es' ? 'Ganados / Empates a Invertir' : 'Wins / Draws to Overturn'}
                    </p>
                  </div>
                  <div
                    className={`p-2.5 rounded-xl border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/70 border-slate-700'
                    }`}
                  >
                    <p className="text-lg font-black text-sky-400">
                      {forfeitIncludePlayed
                        ? pendingRemovePlayer.playedLossesCount
                        : pendingRemovePlayer.playedMatchesCount}
                    </p>
                    <p className={`text-[10px] font-bold ${mutedText}`}>
                      {forfeitIncludePlayed
                        ? lang === 'es'
                          ? 'Derrotas (Se Mantienen)'
                          : 'Existing Losses (Kept)'
                        : lang === 'es'
                          ? 'Jugados (Se Mantienen)'
                          : 'Played Games (Kept)'}
                    </p>
                  </div>
                  <div
                    className={`p-2.5 rounded-xl border ${
                      isLight
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-emerald-500/10 border-emerald-500/25'
                    }`}
                  >
                    <p className="text-lg font-black text-emerald-400">
                      {pendingRemovePlayer.pendingFixturesCount}
                    </p>
                    <p className={`text-[10px] font-bold ${mutedText}`}>
                      {lang === 'es'
                        ? `Pendientes → ${forfeitScoreOption}-0 Rival`
                        : `Unplayed → ${forfeitScoreOption}-0 Rival`}
                    </p>
                  </div>
                </div>

                {/* Forfeit Score Picker & Rule 6 Toggle */}
                <div
                  className={`p-3.5 rounded-xl border space-y-3 text-xs ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">
                      {lang === 'es' ? 'Marcador de Forfeit por Rival' : 'Forfeit Score per Opponent'}
                    </span>
                    <div className="inline-flex items-center gap-1">
                      {[3, 1].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setForfeitScoreOption(g)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-black transition-colors ${
                            forfeitScoreOption === g
                              ? 'bg-amber-600 border-amber-500 text-white'
                              : isLight
                                ? 'bg-white border-slate-300 text-slate-700'
                                : 'bg-slate-900 border-slate-700 text-slate-300'
                          }`}
                        >
                          {g}-0 {g === 3 ? (lang === 'es' ? '(Estándar)' : '(Standard)') : '(+1 DG)'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-start gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={forfeitIncludePlayed}
                      onChange={(e) => setForfeitIncludePlayed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-amber-500 shrink-0"
                    />
                    <span className="leading-snug">
                      <span className="font-bold block">
                        {lang === 'es'
                          ? 'También invertir victorias y empates ya jugados (Regla Oficial 6)'
                          : 'Also overturn already-played wins/draws (Official Rule 6)'}
                      </span>
                      <span className={`text-[11px] ${mutedText}`}>
                        {lang === 'es'
                          ? `Solo cambia los partidos que ${pendingRemovePlayer.member.gamertag} ganó o empató a ${forfeitScoreOption}-0 para el rival. Las derrotas que ya tuvo mantienen su marcador original.`
                          : `Only changes matches ${pendingRemovePlayer.member.gamertag} won or drew to ${forfeitScoreOption}-0 for the opponent. Any games they already lost keep their original score.`}
                      </span>
                    </span>
                  </label>
                </div>

                <div
                  className={`p-3 rounded-xl border text-xs leading-relaxed ${
                    isLight
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  }`}
                >
                  {lang === 'es'
                    ? `${pendingRemovePlayer.member.gamertag} seguirá en la tabla. Sus derrotas ya jugadas se conservan intactas con su marcador original, y sus partidos pendientes se registran como ${forfeitScoreOption}-0 aprobados para cada rival (sin penalizaciones por juegos sin jugar).`
                    : `${pendingRemovePlayer.member.gamertag} stays in the standings. Any games they already lost keep their original score, and their remaining unplayed games are recorded as approved ${forfeitScoreOption}-0 forfeit wins for each opponent (clearing pending fixtures so no one is penalized).`}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={removingPlayer}
                    onClick={() => setPendingRemovePlayer(null)}
                    className={`px-4 py-2 rounded-xl border text-xs font-bold transition-colors ${
                      isLight
                        ? 'border-slate-300 hover:bg-slate-100'
                        : 'border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {lang === 'es' ? 'Cancelar' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={removingPlayer}
                    onClick={handleConfirmForfeitPlayer}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-black transition-colors"
                  >
                    {removingPlayer
                      ? lang === 'es'
                        ? 'Aplicando...'
                        : 'Applying...'
                      : lang === 'es'
                        ? `Mantener y Ceder Puntos (${forfeitScoreOption}-0)`
                        : `Keep & Award All Points (${forfeitScoreOption}-0)`}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div
                    className={`p-2.5 rounded-xl border ${
                      isLight ? 'bg-rose-50 border-rose-200' : 'bg-rose-500/10 border-rose-500/25'
                    }`}
                  >
                    <p className="text-lg font-black text-rose-400">
                      {pendingRemovePlayer.playedMatchesCount}
                    </p>
                    <p className={`text-[10px] font-bold ${mutedText}`}>
                      {lang === 'es' ? 'Jugados a Anular' : 'Games to Null'}
                    </p>
                  </div>
                  <div
                    className={`p-2.5 rounded-xl border ${
                      isLight ? 'bg-blue-50 border-blue-200' : 'bg-blue-500/10 border-blue-500/25'
                    }`}
                  >
                    <p className="text-lg font-black text-blue-400">
                      {pendingRemovePlayer.pictureCount}
                    </p>
                    <p className={`text-[10px] font-bold ${mutedText}`}>
                      {lang === 'es' ? 'Fotos a Archivar' : 'Pictures Saved'}
                    </p>
                  </div>
                  <div
                    className={`p-2.5 rounded-xl border ${
                      isLight ? 'bg-amber-50 border-amber-200' : 'bg-amber-500/10 border-amber-500/25'
                    }`}
                  >
                    <p className="text-lg font-black text-amber-400">
                      {pendingRemovePlayer.pendingFixturesCount}
                    </p>
                    <p className={`text-[10px] font-bold ${mutedText}`}>
                      {lang === 'es' ? 'Pendientes a Borrar' : 'Pending Cleared'}
                    </p>
                  </div>
                </div>

                <div
                  className={`p-3 rounded-xl border text-xs leading-relaxed ${
                    isLight
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  }`}
                >
                  {lang === 'es'
                    ? `Advertencia: Al eliminar a ${pendingRemovePlayer.member.gamertag}, todos sus partidos previos se anularán para mantener la tabla justa y sus partidos pendientes se borrarán. Sus resultados y fotos se guardarán en Gestionar Ligas → Jugadores Eliminados para poder recuperarlos si fue un accidente.`
                    : `Warning: Removing ${pendingRemovePlayer.member.gamertag} will null all of their previous results so the standings stay fair for everyone and clear their remaining pending games. Their match pictures and results will be safely archived under Manage Leagues → Removed Players so you can recover them if this was accidental.`}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={removingPlayer}
                    onClick={() => setPendingRemovePlayer(null)}
                    className={`px-4 py-2 rounded-xl border text-xs font-bold transition-colors ${
                      isLight
                        ? 'border-slate-300 hover:bg-slate-100'
                        : 'border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {lang === 'es' ? 'Cancelar (Mantener)' : 'Cancel (Keep Player)'}
                  </button>
                  <button
                    type="button"
                    disabled={removingPlayer}
                    onClick={handleConfirmRemovePlayer}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-black transition-colors"
                  >
                    {removingPlayer
                      ? lang === 'es'
                        ? 'Eliminando...'
                        : 'Removing...'
                      : lang === 'es'
                        ? 'Sí, Eliminar Jugador'
                        : 'Yes, Remove Player'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminControls;
