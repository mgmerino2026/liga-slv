import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Lock,
  LogIn,
} from 'lucide-react';

import AboutView from './components/AboutView';
import AdminControls from './components/AdminControls';
import AdminEarlyQuitAlert from './components/AdminEarlyQuitAlert';
import AuthModal from './components/AuthModal';
import EditMatchModal from './components/EditMatchModal';
import Flag from './components/Flag';
import HowItWorks from './components/HowItWorks';
import MembersDirectory from './components/MembersDirectory';
import PendingGamesPanel from './components/PendingGamesPanel';
import PlayerMatchAlerts from './components/PlayerMatchAlerts';
import PlayerStatsModal from './components/PlayerStatsModal';
import ProofViewerModal from './components/ProofViewerModal';
import ScheduleMatchModal from './components/ScheduleMatchModal';
import SeasonOutcomeModal from './components/SeasonOutcomeModal';
import Sidebar from './components/Sidebar';
import StandingsTable from './components/StandingsTable';
import SubmitResultView from './components/SubmitResultView';
import SubmittedMatchesReview from './components/SubmittedMatchesReview';
import TeamsDraftView from './components/TeamsDraftView';
import TournamentBracketView from './components/TournamentBracketView';
import TrophyCaseView from './components/TrophyCaseView';
import {
  INITIAL_MEMBERS,
  INITIAL_LEAGUE,
  INITIAL_FIXTURES,
  INITIAL_MATCHES,
} from './data/seed';
import {
  compareMatchesBySubmittedDesc,
  computeLeaguePlayoffBracket,
  computeLeagueStandings,
  computeTournamentBracket,
  computeTrophyCaseData,
  formatLeagueFormatSummary,
  formatPlayoffRoundBadge,
  generateLeagueFixtures,
  isPlayoffMatchGw,
  normalizeLeagueFixtures,
} from './lib/stats';
import {
  applyEarlyQuitScore,
  calculateEarlyQuitPenalty,
  encodeSubmittedByWithEarlyQuit,
} from './lib/earlyQuit';
import {
  compressAvatarDataUrl,
  compressProofImageDataUrl,
  getCachedMatchProof,
  invalidateCachedMatchProof,
  setCachedMatchProof,
} from './lib/imageCompression';
import {
  autoLinkMemberByEmail,
  claimMemberProfile,
  confirmMatchResult,
  createCustomAward,
  createMemberProfile,
  DEFAULT_PLAYOFF_CONFIG,
  deleteCustomAward,
  deleteFixturesByIds,
  deleteMatchesByIds,
  deleteMatchResult,
  deleteMemberProfile,
  fetchInitialLeagueData,
  fetchMatchProofById,
  formatSupabaseError,
  getActiveAuthUser,
  isSupabaseConfigured,
  markMatchEarlyQuitReviewed,
  restoreLeagueMatches,
  sanitizeProofUrl,
  saveLeagueFixtures,
  saveLeagueRoster,
  saveLeagueSettings,
  sendSupabasePasswordResetEmail,
  signInWithSupabaseEmail,
  signInWithSupabaseMagicLink,
  signOutSupabase,
  signUpWithSupabaseEmail,
  buildDeterministicMatchId,
  submitMatchResult,
  supabase,
  unlinkMemberAccount,
  updateFixtureSchedule,
  updateMatchResult,
  updateMemberAvatar,
  updateMemberProfile,
  updateSupabasePassword,
} from './lib/supabase';
import {
  detectLocalTimezone,
  formatDateTimeInTimezone,
  normalizeTimezone,
} from './lib/timezones';
import {
  getThemeConfig,
  persistTheme,
  readSavedTheme,
} from './lib/themes';
import { notifyDiscordMatchResult } from './lib/discord';

const AI_OCR_OVERRIDES_KEY = 'liga_slv_ai_ocr_overrides';

function readAiOcrOverrides() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(AI_OCR_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAiOcrOverride(leagueId, enabled) {
  if (!leagueId) return;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const current = readAiOcrOverrides();
    current[leagueId] = Boolean(enabled);
    window.localStorage.setItem(AI_OCR_OVERRIDES_KEY, JSON.stringify(current));
  } catch {
    // Ignore localStorage quota / private browsing errors
  }
}

function applyAiOcrOverridesToLeagues(list) {
  if (!Array.isArray(list)) return [];
  const overrides = readAiOcrOverrides();
  return list.map((lg) => {
    if (!lg || !lg.id) return lg;
    if (typeof overrides[lg.id] === 'boolean') {
      return { ...lg, aiScoreOcr: overrides[lg.id] };
    }
    return { ...lg, aiScoreOcr: lg.aiScoreOcr !== false };
  });
}

const PENDING_CLAIM_STORAGE_KEY = 'liga_slv_pending_claim_member';

function readPendingClaimId() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return '';
    return String(window.sessionStorage.getItem(PENDING_CLAIM_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

function writePendingClaimId(memberId) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (memberId) {
      window.sessionStorage.setItem(PENDING_CLAIM_STORAGE_KEY, String(memberId));
    } else {
      window.sessionStorage.removeItem(PENDING_CLAIM_STORAGE_KEY);
    }
  } catch {
    // Ignore private browsing storage errors
  }
}

function stripClaimQueryFromUrl() {
  try {
    if (typeof window === 'undefined' || !window.history?.replaceState) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has('claim')) return;
    url.searchParams.delete('claim');
    const cleanSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${url.hash}`;
    window.history.replaceState({}, document.title, nextUrl);
  } catch {
    // Ignore history API errors
  }
}

const ACTIVE_TAB_STORAGE_KEY = 'liga_slv_active_tab_v1';
const ACTIVE_LANG_STORAGE_KEY = 'liga_slv_lang_v1';
const ACTIVE_LEAGUE_STORAGE_KEY = 'liga_slv_active_league_v1';
const VALID_TABS = new Set([
  'dashboard',
  'pending',
  'fixtures',
  'matches',
  'submit',
  'members',
  'teams',
  'awards',
  'rules',
  'about',
  'leagues',
]);

function readInitialTab() {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlTab = String(params.get('tab') || '').trim();
      if (urlTab === 'submit') return 'pending';
      if (VALID_TABS.has(urlTab)) return urlTab;
      const saved = window.localStorage?.getItem(ACTIVE_TAB_STORAGE_KEY);
      if (saved === 'submit') return 'pending';
      if (saved && VALID_TABS.has(saved)) return saved;
    }
  } catch {
    // Ignore storage/URL errors
  }
  return 'dashboard';
}

function persistActiveTab(tab) {
  if (!VALID_TABS.has(tab)) return;
  const normalizedTab = tab === 'submit' ? 'pending' : tab;
  try {
    if (typeof window === 'undefined') return;
    window.localStorage?.setItem(ACTIVE_TAB_STORAGE_KEY, normalizedTab);
    if (window.history?.replaceState) {
      const url = new URL(window.location.href);
      if (normalizedTab === 'dashboard') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', normalizedTab);
      }
      const search = url.searchParams.toString();
      const nextUrl = `${url.pathname}${search ? `?${search}` : ''}${url.hash}`;
      window.history.replaceState({}, document.title, nextUrl);
    }
  } catch {
    // Ignore storage/history errors
  }
}

function readInitialLang() {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlLang = String(params.get('lang') || '').trim().toLowerCase();
      if (urlLang === 'en' || urlLang === 'es') return urlLang;
      const saved = window.localStorage?.getItem(ACTIVE_LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'es') return saved;
      const browserLang = String(window.navigator?.language || '').toLowerCase();
      if (browserLang.startsWith('es')) return 'es';
    }
  } catch {
    // Ignore storage/URL errors
  }
  return 'en';
}

function readInitialLeagueId() {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const joinId = String(params.get('join') || '').trim();
      if (joinId) return joinId;
      const saved = window.localStorage?.getItem(ACTIVE_LEAGUE_STORAGE_KEY);
      if (saved) return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return INITIAL_LEAGUE.id;
}

export default function App() {
  const [theme, setTheme] = useState(() => readSavedTheme());
  const [lang, setLang] = useState(() => readInitialLang());
  const [activeTab, setActiveTab] = useState(() => readInitialTab());
  const [members, setMembers] = useState(INITIAL_MEMBERS);
  const [leagues, setLeagues] = useState(() =>
    applyAiOcrOverridesToLeagues([INITIAL_LEAGUE])
  );
  const [activeLeagueId, setActiveLeagueId] = useState(() => readInitialLeagueId());
  const league = useMemo(
    () => leagues.find((l) => l.id === activeLeagueId) || leagues[0] || INITIAL_LEAGUE,
    [leagues, activeLeagueId]
  );

  useEffect(() => {
    persistActiveTab(activeTab);
  }, [activeTab]);

  useEffect(() => {
    try {
      window.localStorage?.setItem(ACTIVE_LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    if (!activeLeagueId) return;
    try {
      window.localStorage?.setItem(ACTIVE_LEAGUE_STORAGE_KEY, activeLeagueId);
    } catch {
      // Ignore storage errors
    }
  }, [activeLeagueId]);
  const aiOcrEnabled = league?.aiScoreOcr !== false;
  const [fixtures, setFixtures] = useState(() =>
    isSupabaseConfigured ? [] : INITIAL_FIXTURES
  );
  const [matches, setMatches] = useState(() =>
    isSupabaseConfigured ? [] : INITIAL_MATCHES
  );
  const [customAwards, setCustomAwards] = useState([]);

  // Logged-in user (null until authenticated when Supabase is configured; MrMerino m1 in local preview)
  const [currentUserId, setCurrentUserId] = useState(() =>
    isSupabaseConfigured ? null : 'm1'
  );
  const [fixturePlayerFilter, setFixturePlayerFilter] = useState('all');
  const [fixtureOpponentFilter, setFixtureOpponentFilter] = useState('all');
  const [upcomingCollapsed, setUpcomingCollapsed] = useState(false);
  const [submitReturnTab, setSubmitReturnTab] = useState('dashboard');

  // Submit form state (locked to selected fixture)
  const [subFixtureLocked, setSubFixtureLocked] = useState(false);
  const [submittingMatch, setSubmittingMatch] = useState(false);
  const submittingMatchRef = useRef(false);
  const [subHomeId, setSubHomeId] = useState('m1');
  const [subAwayId, setSubAwayId] = useState('m20');
  const [subGw, setSubGw] = useState(1);
  const [subHomeScore, setSubHomeScore] = useState(0);
  const [subAwayScore, setSubAwayScore] = useState(0);
  const [subProofFile, setSubProofFile] = useState(null);
  const [subProofPreview, setSubProofPreview] = useState('');
  const [subProofLink, setSubProofLink] = useState('');
  const [subUploadIp, setSubUploadIp] = useState('');
  const [subUploadTimestamp, setSubUploadTimestamp] = useState('');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState('');
  const [ocrMeta, setOcrMeta] = useState(null);
  const [subEarlyQuit, setSubEarlyQuit] = useState(false);
  const [subQuitSide, setSubQuitSide] = useState('away');
  const [subQuitMinute, setSubQuitMinute] = useState('45');

  // Optional paired Game 2 (return leg) upload state
  const [includeSecondGame, setIncludeSecondGame] = useState(false);
  const [sub2HomeScore, setSub2HomeScore] = useState(0);
  const [sub2AwayScore, setSub2AwayScore] = useState(0);
  const [sub2ProofFile, setSub2ProofFile] = useState(null);
  const [sub2ProofPreview, setSub2ProofPreview] = useState('');
  const [sub2ProofLink, setSub2ProofLink] = useState('');
  const [ocr2Loading, setOcr2Loading] = useState(false);
  const [ocr2Status, setOcr2Status] = useState('');
  const [ocr2Meta, setOcr2Meta] = useState(null);
  const [sub2EarlyQuit, setSub2EarlyQuit] = useState(false);
  const [sub2QuitSide, setSub2QuitSide] = useState('away');
  const [sub2QuitMinute, setSub2QuitMinute] = useState('45');

  // Modals & Auth
  const [proofViewerMatch, setProofViewerMatch] = useState(null);
  const [proofViewerList, setProofViewerList] = useState([]);
  const [editingMatch, setEditingMatch] = useState(null);
  const [focusedMatchId, setFocusedMatchId] = useState('');
  const [focusNonce, setFocusNonce] = useState(0);
  const [dismissedMatchAlertIds, setDismissedMatchAlertIds] = useState([]);
  const [scheduleFixture, setScheduleFixture] = useState(null);
  const [seasonOutcomeLeagueId, setSeasonOutcomeLeagueId] = useState(null);
  const [inspectMemberId, setInspectMemberId] = useState(null);
  const [statsTab, setStatsTab] = useState('ratings');
  const [toast, setToast] = useState('');
  const [supabaseUser, setSupabaseUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [pendingClaimMemberId, setPendingClaimMemberId] = useState('');
  const [initialDataReady, setInitialDataReady] = useState(!isSupabaseConfigured);
  const [generatingFixtures, setGeneratingFixtures] = useState(false);
  const [cleaningDuplicates, setCleaningDuplicates] = useState(false);
  const generatingFixturesRef = useRef(false);
  const fixturesRef = useRef(fixtures);
  fixturesRef.current = fixtures;
  const matchesRef = useRef(matches);
  matchesRef.current = matches;
  const leaguesRef = useRef(leagues);
  leaguesRef.current = leagues;
  const fixtureQueueRef = useRef(Promise.resolve());
  const autoSyncRef = useRef({ generate: '', orphan: '', orphanMatches: '' });
  const proofInFlightRef = useRef(new Set());
  const membersRef = useRef(members);
  const pendingClaimRef = useRef(pendingClaimMemberId);
  const leagueIdRef = useRef(activeLeagueId);

  useEffect(() => {
    membersRef.current = members;
  }, [members]);

  useEffect(() => {
    pendingClaimRef.current = pendingClaimMemberId;
  }, [pendingClaimMemberId]);

  useEffect(() => {
    leagueIdRef.current = activeLeagueId;
  }, [activeLeagueId]);

  const ADMIN_EMAILS = useMemo(() => new Set(['melvin.merino@gmail.com']), []);

  const resolveMemberForAuthUser = (memberList, authUser) => {
    if (!authUser || !Array.isArray(memberList)) return null;
    const byAuthId = memberList.find((m) => m.authUserId === authUser.id);
    if (byAuthId) return byAuthId;

    const authEmail = String(authUser.email || '').trim().toLowerCase();
    if (authEmail) {
      const byEmail = memberList.find(
        (m) => m.email && m.email.toLowerCase() === authEmail
      );
      if (byEmail) return byEmail;
    }

    const metaGamertag = String(
      authUser.user_metadata?.gamertag || authUser.user_metadata?.username || ''
    )
      .trim()
      .toLowerCase();
    if (metaGamertag) {
      const byMetaTag = memberList.find(
        (m) => m.gamertag.toLowerCase() === metaGamertag
      );
      if (byMetaTag) return byMetaTag;
    }

    if (ADMIN_EMAILS.has(authEmail)) {
      const mrMerino = memberList.find(
        (m) => m.gamertag.toLowerCase() === 'mrmerino' || m.id === 'm1'
      );
      if (mrMerino) return mrMerino;
    }

    return null;
  };

  const isSupabaseAdminAuth = useMemo(() => {
    if (!supabaseUser) return false;
    const email = String(supabaseUser.email || '').trim().toLowerCase();
    const appRole = String(supabaseUser.app_metadata?.role || '').trim().toLowerCase();
    const userRole = String(supabaseUser.user_metadata?.role || '').trim().toLowerCase();
    return (
      ADMIN_EMAILS.has(email) ||
      appRole === 'admin' ||
      userRole === 'admin'
    );
  }, [supabaseUser, ADMIN_EMAILS]);

  const currentUser = useMemo(() => {
    const byId = members.find((m) => m.id === currentUserId);
    if (byId) return byId;
    if (supabaseUser) {
      const resolved = resolveMemberForAuthUser(members, supabaseUser);
      if (resolved) return resolved;
      const email = String(supabaseUser.email || '').trim().toLowerCase();
      return {
        id: supabaseUser.id,
        gamertag:
          supabaseUser.user_metadata?.gamertag ||
          (ADMIN_EMAILS.has(email) ? 'MrMerino' : email.split('@')[0] || 'Admin'),
        displayName:
          supabaseUser.user_metadata?.full_name ||
          (ADMIN_EMAILS.has(email) ? 'MrMerino (Admin)' : email),
        email,
        role: isSupabaseAdminAuth ? 'admin' : 'player',
        country: 'US',
        platform: 'PlayStation',
        rating: 6.0,
        color: '#10b981',
        authUserId: supabaseUser.id,
      };
    }
    return null;
  }, [members, currentUserId, supabaseUser, isSupabaseAdminAuth, ADMIN_EMAILS]);

  useEffect(() => {
    if (currentUser && league.memberIds.includes(currentUser.id)) {
      setFixturePlayerFilter(currentUser.id);
    } else {
      setFixturePlayerFilter('all');
    }
    setFixtureOpponentFilter('all');
  }, [currentUser, league.memberIds]);

  const isRegisteredUser = Boolean(
    currentUser && (!isSupabaseConfigured || supabaseUser)
  );

  const isAdmin = Boolean(
    currentUser?.role === 'admin' ||
      currentUser?.id === 'm1' ||
      currentUser?.id === 'm0' ||
      currentUser?.gamertag?.toLowerCase() === 'mrmerino' ||
      isSupabaseAdminAuth
  );

  const viewerTimezone = useMemo(
    () =>
      normalizeTimezone(
        currentUser?.timezone || detectLocalTimezone(),
        currentUser?.country || 'SV'
      ),
    [currentUser]
  );

  const getMember = (id) => members.find((m) => m.id === id);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const fetchClientUploadMeta = async () => {
    try {
      const response = await fetch('/api/client-ip', { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        return {
          ip: String(data?.ip || ''),
          timestamp: String(data?.serverTimestamp || new Date().toISOString()),
        };
      }
    } catch {
      // Safe fallback below
    }
    return { ip: '', timestamp: new Date().toISOString() };
  };

  const isLeagueCompleted = league?.status === 'completed';

  useEffect(() => {
    if (isLeagueCompleted && (activeTab === 'pending' || activeTab === 'fixtures' || activeTab === 'submit')) {
      setActiveTab('dashboard');
    }
  }, [isLeagueCompleted, activeTab]);

  const canScheduleFixture = (fx) =>
    Boolean(
      fx &&
        !isLeagueCompleted &&
        isRegisteredUser &&
        (isAdmin || fx.homeId === currentUser?.id || fx.awayId === currentUser?.id)
    );

  const handleOpenScheduleFixture = (fx) => {
    if (!fx) return;
    if (isLeagueCompleted) {
      showToast(
        lang === 'es'
          ? 'Este torneo ya finalizó — el calendario está cerrado.'
          : 'This tournament is completed — fixture scheduling is closed.'
      );
      return;
    }
    if (!isRegisteredUser) {
      showToast(
        lang === 'es'
          ? 'Inicia sesión como usuario registrado para programar partidos.'
          : 'Please sign in as a registered user to schedule matches.'
      );
      if (isSupabaseConfigured) {
        setShowAuthModal(true);
      }
      return;
    }
    if (!canScheduleFixture(fx)) {
      showToast(
        lang === 'es'
          ? 'Solo los participantes del partido o un administrador pueden programarlo.'
          : 'Only match participants or an admin can schedule this fixture.'
      );
      return;
    }
    setScheduleFixture(fx);
  };

  const handleSaveFixtureSchedule = async (fx, updates) => {
    if (!fx || !canScheduleFixture(fx)) return false;
    const previousFixtures = fixtures;
    const nextDate = updates.scheduledAt
      ? updates.scheduledAt.slice(0, 10)
      : fx.date;

    setFixtures((prev) =>
      prev.map((item) =>
        item.id === fx.id
          ? {
              ...item,
              date: nextDate,
              scheduledAt: updates.scheduledAt,
              scheduledBy: updates.scheduledBy,
              scheduleStatus: updates.scheduleStatus,
              scheduleNote: updates.scheduleNote,
            }
          : item
      )
    );

    const { data, error } = await updateFixtureSchedule(fx.id, {
      ...updates,
      date: nextDate,
    });
    if (error) {
      setFixtures(previousFixtures);
      showToast(formatSupabaseError(error, lang));
      return false;
    }
    if (data) {
      setFixtures((prev) =>
        prev.map((item) => (item.id === fx.id ? { ...item, ...data } : item))
      );
    }

    showToast(
      updates.scheduleStatus === 'confirmed'
        ? lang === 'es'
          ? 'Horario del partido confirmado.'
          : 'Match kickoff time confirmed!'
        : lang === 'es'
          ? 'Horario propuesto enviado a tu rival.'
          : 'Kickoff time proposed to your opponent!'
    );
    return true;
  };

  const handleAcceptFixtureSchedule = async (fx) => {
    if (!fx || !fx.scheduledAt || !canScheduleFixture(fx)) return false;
    return handleSaveFixtureSchedule(fx, {
      scheduledAt: fx.scheduledAt,
      scheduledBy: fx.scheduledBy || currentUser?.gamertag || 'Player',
      scheduleStatus: 'confirmed',
      scheduleNote: fx.scheduleNote || '',
    });
  };

  const handleUpdateMemberAvatar = async (memberId, rawAvatarUrl) => {
    const previousMembers = members;
    const avatarUrl = rawAvatarUrl ? await compressAvatarDataUrl(rawAvatarUrl) : '';
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, avatarUrl } : m))
    );
    const { error } = await updateMemberAvatar(memberId, avatarUrl);
    if (error) {
      setMembers(previousMembers);
      showToast(formatSupabaseError(error, lang));
      return;
    }
    showToast(
      avatarUrl
        ? lang === 'es'
          ? 'Foto de perfil actualizada.'
          : 'Profile picture updated!'
        : lang === 'es'
          ? 'Foto de perfil eliminada.'
          : 'Profile picture removed.'
    );
  };

  const handleUpdateMemberProfile = async (memberId, updates) => {
    const isSelf = Boolean(currentUser && currentUser.id === memberId);
    if (!isAdmin && !isSelf) {
      return { ok: false, error: 'Admin permission required.' };
    }
    const existingMember = members.find((m) => m.id === memberId);
    const safeUpdates = isAdmin
      ? updates
      : {
          ...updates,
          role: existingMember?.role || 'player',
          rating: existingMember?.rating ?? 6.0,
        };
    const previousMembers = members;
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, ...safeUpdates } : m))
    );
    const { data, error } = await updateMemberProfile(
      memberId,
      safeUpdates,
      existingMember?.gamertag || ''
    );
    if (error) {
      setMembers(previousMembers);
      const msg = formatSupabaseError(error, lang);
      showToast(msg);
      return { ok: false, error: msg };
    }
    if (data) {
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? { ...m, ...data } : m))
      );
      if (currentUserId === memberId && data.id !== memberId) {
        setCurrentUserId(data.id);
      }
    }
    showToast(
      lang === 'es'
        ? `Perfil de ${safeUpdates.gamertag} actualizado.`
        : `Updated profile for ${safeUpdates.gamertag}.`
    );
    return { ok: true };
  };

  const handleCreateMemberProfile = async (payload) => {
    if (!isAdmin) return { ok: false, error: 'Admin permission required.' };
    const { enrollLeagueId = '', ...memberPayload } = payload || {};
    const newId = `m-${Date.now()}`;
    const optimisticMember = { id: newId, ...memberPayload, authUserId: null };
    const previousMembers = members;
    setMembers((prev) => [...prev, optimisticMember]);

    const { data, error } = await createMemberProfile(optimisticMember);
    if (error) {
      setMembers(previousMembers);
      const msg = formatSupabaseError(error, lang);
      showToast(msg);
      return { ok: false, error: msg };
    }
    const createdId = data?.id || newId;
    if (data) {
      setMembers((prev) =>
        prev.map((m) => (m.id === newId ? { ...m, ...data } : m))
      );
    }

    let enrolledLeagueName = '';
    if (enrollLeagueId) {
      const targetLg = leagues.find((lg) => lg.id === enrollLeagueId);
      if (targetLg && !(targetLg.memberIds || []).includes(createdId)) {
        const nextMemberIds = [...(targetLg.memberIds || []), createdId];
        const nextMaxClubs = Math.max(Number(targetLg.maxClubs) || 20, nextMemberIds.length);
        const previousLeagues = leagues;
        setLeagues((prev) =>
          prev.map((lg) =>
            lg.id === targetLg.id
              ? { ...lg, memberIds: nextMemberIds, maxClubs: nextMaxClubs }
              : lg
          )
        );
        const { error: rosterErr } = await saveLeagueRoster(
          targetLg.id,
          nextMemberIds,
          targetLg.teamNames || {},
          nextMaxClubs,
          targetLg.removedPlayers
        );
        if (rosterErr) {
          setLeagues(previousLeagues);
        } else {
          enrolledLeagueName = targetLg.name;
        }
      }
    }

    showToast(
      enrolledLeagueName
        ? lang === 'es'
          ? `Miembro ${memberPayload.gamertag} agregado e inscrito en ${enrolledLeagueName}.`
          : `Member ${memberPayload.gamertag} added & enrolled in ${enrolledLeagueName}!`
        : lang === 'es'
          ? `Miembro ${memberPayload.gamertag} agregado.`
          : `Member ${memberPayload.gamertag} added!`
    );
    return { ok: true };
  };

  const handleDeleteMemberProfile = async (memberId) => {
    const targetMember = members.find((m) => m.id === memberId);
    if (
      !isAdmin ||
      memberId === 'm0' ||
      memberId === 'm1' ||
      memberId === currentUser?.id ||
      targetMember?.gamertag?.toLowerCase() === 'mrmerino'
    ) {
      return { ok: false, error: 'Protected account cannot be deleted.' };
    }
    const previousMembers = members;
    const previousLeagues = leagues;
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    setLeagues((prev) =>
      prev.map((lg) => ({
        ...lg,
        memberIds: lg.memberIds.filter((id) => id !== memberId),
      }))
    );

    const { error } = await deleteMemberProfile(memberId);
    if (error) {
      setMembers(previousMembers);
      setLeagues(previousLeagues);
      const msg = formatSupabaseError(error, lang);
      showToast(msg);
      return { ok: false, error: msg };
    }

    const removedFixtureIds = (fixturesRef.current || [])
      .filter((fx) => fx.homeId === memberId || fx.awayId === memberId)
      .map((fx) => fx.id);
    if (removedFixtureIds.length > 0) {
      const removedSet = new Set(removedFixtureIds);
      fixturesRef.current = (fixturesRef.current || []).filter((fx) => !removedSet.has(fx.id));
      setFixtures((prev) => prev.filter((fx) => !removedSet.has(fx.id)));
      await deleteFixturesByIds(removedFixtureIds);
    }

    const openLeagueIds = new Set(
      previousLeagues.filter((lg) => lg.status !== 'completed').map((lg) => lg.id)
    );
    const nulledMatchIds = (matchesRef.current || [])
      .filter(
        (mt) =>
          openLeagueIds.has(mt.leagueId) &&
          (mt.homeId === memberId || mt.awayId === memberId)
      )
      .map((mt) => mt.id);
    if (nulledMatchIds.length > 0) {
      const nulledSet = new Set(nulledMatchIds);
      matchesRef.current = (matchesRef.current || []).filter((mt) => !nulledSet.has(mt.id));
      setMatches((prev) => prev.filter((mt) => !nulledSet.has(mt.id)));
      await deleteMatchesByIds(nulledMatchIds);
    }

    showToast(lang === 'es' ? 'Miembro eliminado.' : 'Member removed.');
    return { ok: true };
  };

  const clearPendingClaim = () => {
    setPendingClaimMemberId('');
    pendingClaimRef.current = '';
    writePendingClaimId('');
    stripClaimQueryFromUrl();
  };

  const buildAuthRedirectUrl = (claimIdOverride = '') => {
    if (typeof window === 'undefined' || !window.location?.origin) return '';
    const url = new URL('/', window.location.origin);
    if (leagueIdRef.current) {
      url.searchParams.set('join', leagueIdRef.current);
    }
    const activeClaim = String(claimIdOverride || pendingClaimRef.current || '').trim();
    if (activeClaim) {
      url.searchParams.set('claim', activeClaim);
    }
    return url.toString();
  };

  const finalizeAuthenticatedMember = async (
    authUser,
    memberListOverride = null,
    explicitClaimId = ''
  ) => {
    const memberList = Array.isArray(memberListOverride)
      ? memberListOverride
      : membersRef.current;
    const claimId = String(explicitClaimId || pendingClaimRef.current || '').trim();

    // 1. If arriving with a ?claim=<memberId> link, bind the authenticated user to that profile
    if (claimId) {
      const target = memberList.find((m) => m.id === claimId);
      if (target) {
        if (target.authUserId && target.authUserId === authUser.id) {
          setCurrentUserId(target.id);
          clearPendingClaim();
          setShowAuthModal(false);
          return target;
        }
        const { data, error } = await claimMemberProfile({
          memberId: target.id,
          leagueId: leagueIdRef.current,
        });
        if (error) {
          showToast(formatSupabaseError(error, lang));
          clearPendingClaim();
          return null;
        }
        if (data) {
          setMembers((prev) =>
            prev.map((m) => (m.id === target.id ? { ...m, ...data } : m))
          );
          setCurrentUserId(data.id);
          clearPendingClaim();
          setShowAuthModal(false);
          showToast(
            lang === 'es'
              ? `¡Perfil reclamado y vinculado! Bienvenido, ${data.gamertag}.`
              : `Profile claimed & linked! Welcome, ${data.gamertag}.`
          );
          return data;
        }
      }
      clearPendingClaim();
    }

    // 2. Otherwise check if already linked or matched by email
    const resolved = resolveMemberForAuthUser(memberList, authUser);
    if (resolved?.authUserId === authUser.id) {
      setCurrentUserId(resolved.id);
      return resolved;
    }

    // 3. Try server-side auto-link by verified email (matches admin-entered email automatically)
    const autoLinked = await autoLinkMemberByEmail();
    if (autoLinked.data) {
      setMembers((prev) =>
        prev.map((m) => (m.id === autoLinked.data.id ? { ...m, ...autoLinked.data } : m))
      );
      setCurrentUserId(autoLinked.data.id);
      return autoLinked.data;
    }

    // 4. Fallback if resolved locally by email/gamertag before schema RPC is deployed
    if (resolved) {
      setCurrentUserId(resolved.id);
      if (!resolved.authUserId) {
        const claimed = await claimMemberProfile({
          memberId: resolved.id,
          leagueId: leagueIdRef.current,
        });
        if (claimed.data) {
          setMembers((prev) =>
            prev.map((m) => (m.id === resolved.id ? { ...m, ...claimed.data } : m))
          );
        }
      }
      return resolved;
    }

    return null;
  };

  const handleUnlinkMemberAccount = async (memberId) => {
    const targetMember = members.find((m) => m.id === memberId);
    if (
      !isAdmin ||
      memberId === 'm0' ||
      memberId === 'm1' ||
      memberId === currentUser?.id ||
      targetMember?.gamertag?.toLowerCase() === 'mrmerino'
    ) {
      return { ok: false, error: 'Protected admin account cannot be unlinked.' };
    }
    const previousMembers = members;
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, authUserId: null } : m))
    );
    const { error } = await unlinkMemberAccount(memberId);
    if (error) {
      setMembers(previousMembers);
      const msg = formatSupabaseError(error, lang);
      showToast(msg);
      return { ok: false, error: msg };
    }
    showToast(
      lang === 'es'
        ? `Cuenta desvinculada de ${targetMember?.gamertag || 'jugador'}. Ahora puede reclamarla de nuevo.`
        : `Account unlinked from ${targetMember?.gamertag || 'player'}. Ready to be claimed again.`
    );
    return { ok: true };
  };

  const handleCopyClaimLink = (member, url) => {
    navigator.clipboard?.writeText(url);
    showToast(
      lang === 'es'
        ? `Enlace de reclamo copiado para ${member.gamertag}.`
        : `Claim link copied for ${member.gamertag}!`
    );
  };

  const handleSupabaseSignIn = async (email, password) => {
    const { user, error } = await signInWithSupabaseEmail(email, password);
    if (error) {
      return formatSupabaseError(error, lang);
    }
    setSupabaseUser(user);
    if (user) {
      const linked = await finalizeAuthenticatedMember(user);
      if (!pendingClaimRef.current) {
        showToast(
          linked
            ? lang === 'es'
              ? `Sesión iniciada como ${linked.gamertag}.`
              : `Signed in as ${linked.gamertag}.`
            : lang === 'es'
              ? `Sesión iniciada (${user.email}).`
              : `Signed in (${user.email}).`
        );
      }
    }
    return '';
  };

  const handleSupabaseSignUp = async (email, password, gamertag = '') => {
    const redirectTo = buildAuthRedirectUrl(pendingClaimRef.current);
    const { user, session, error } = await signUpWithSupabaseEmail(email, password, {
      gamertag,
      redirectTo,
    });
    if (error) {
      return { error: formatSupabaseError(error, lang) };
    }
    if (session?.user) {
      setSupabaseUser(session.user);
      await finalizeAuthenticatedMember(session.user);
      return { needsEmailConfirmation: false };
    }
    return { needsEmailConfirmation: Boolean(user) };
  };

  const handleSupabaseMagicLink = async (email, gamertag = '') => {
    const redirectTo = buildAuthRedirectUrl(pendingClaimRef.current);
    const { error } = await signInWithSupabaseMagicLink(email, { gamertag, redirectTo });
    if (error) {
      return { error: formatSupabaseError(error, lang) };
    }
    return { ok: true };
  };

  const handlePasswordResetEmail = async (email) => {
    const redirectTo =
      typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
    const { error } = await sendSupabasePasswordResetEmail(email, { redirectTo });
    if (error) {
      return { error: formatSupabaseError(error, lang) };
    }
    return { ok: true };
  };

  const handleUpdatePassword = async (newPassword) => {
    const { error } = await updateSupabasePassword(newPassword);
    if (error) {
      return { error: formatSupabaseError(error, lang) };
    }
    setPasswordRecoveryMode(false);
    showToast(
      lang === 'es'
        ? '¡Contraseña guardada! Ahora puedes iniciar sesión con correo y contraseña.'
        : 'Password saved! You can now sign in anytime with Email & Password.'
    );
    return { ok: true };
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured && supabaseUser) {
      await signOutSupabase();
      setSupabaseUser(null);
    }
    setCurrentUserId(null);
    if (
      activeTab === 'submit' ||
      activeTab === 'leagues' ||
      activeTab === 'pending' ||
      activeTab === 'fixtures'
    ) {
      setActiveTab('dashboard');
    }
  };

  // Hydrate Supabase tables & process invite/claim query params with safe fallbacks
  useEffect(() => {
    let cancelled = false;
    let hydratedAuthUserId = '';
    let initialHydrated = false;
    const params = new URLSearchParams(window.location.search);
    const joinLeagueId = params.get('join');
    const urlClaimId = String(params.get('claim') || '').trim();
    const storedClaimId = readPendingClaimId();
    const initialClaimId = urlClaimId || storedClaimId;

    if (urlClaimId) {
      writePendingClaimId(urlClaimId);
    }

    const initSupabaseData = async () => {
      let hydratedMembers = INITIAL_MEMBERS;
      let hydratedSuccessfully = !isSupabaseConfigured;

      try {
        if (isSupabaseConfigured) {
          const { data } = await fetchInitialLeagueData(joinLeagueId);
          if (!cancelled && data) {
            hydratedSuccessfully = true;
            if (data.members) {
              hydratedMembers = data.members;
              setMembers(data.members);
            }
            if (data.leagues && data.leagues.length > 0) {
              const hydratedLeagues = applyAiOcrOverridesToLeagues(data.leagues);
              setLeagues(hydratedLeagues);
              const savedLeagueId = !joinLeagueId
                ? (() => {
                    try {
                      return window.localStorage?.getItem(ACTIVE_LEAGUE_STORAGE_KEY) || '';
                    } catch {
                      return '';
                    }
                  })()
                : '';
              const preservedLeague = savedLeagueId
                ? hydratedLeagues.find((lg) => lg.id === savedLeagueId)
                : null;
              setActiveLeagueId(preservedLeague?.id || data.league?.id || hydratedLeagues[0].id);
            } else if (data.league) {
              setLeagues(applyAiOcrOverridesToLeagues([data.league]));
              setActiveLeagueId(data.league.id);
            }
            if (Array.isArray(data.fixtures)) setFixtures(data.fixtures);
            if (Array.isArray(data.matches)) setMatches(data.matches);
            if (Array.isArray(data.customAwards)) setCustomAwards(data.customAwards);
          }

          const { user } = await getActiveAuthUser();
          if (cancelled) return;
          initialHydrated = hydratedSuccessfully;

          if (user) {
            hydratedAuthUserId = user.id;
            setSupabaseUser(user);
            await finalizeAuthenticatedMember(user, hydratedMembers, initialClaimId);
            return;
          }

          // Guest arrived via ?claim=<memberId>: open the Claim Profile auth modal instead of faking a claim
          if (initialClaimId) {
            const target = hydratedMembers.find((m) => m.id === initialClaimId);
            if (target) {
              if (target.authUserId) {
                clearPendingClaim();
                showToast(
                  lang === 'es'
                    ? `El perfil ${target.gamertag} ya está vinculado. Inicia sesión con tu cuenta.`
                    : `${target.gamertag} is already claimed. Sign in with your account.`
                );
                setShowAuthModal(true);
              } else {
                setPendingClaimMemberId(target.id);
                pendingClaimRef.current = target.id;
                setShowAuthModal(true);
              }
            } else {
              clearPendingClaim();
            }
          }
          return;
        }

        // Local preview mode (Supabase not configured)
        if (!cancelled && initialClaimId) {
          const target = hydratedMembers.find((m) => m.id === initialClaimId);
          if (target) {
            setCurrentUserId(target.id);
            clearPendingClaim();
            showToast(`Profile claimed: ${target.gamertag}`);
          }
        }
      } finally {
        if (!cancelled && hydratedSuccessfully) {
          setInitialDataReady(true);
        }
      }
    };

    initSupabaseData();

    if (!supabase) {
      return () => {
        cancelled = true;
      };
    }

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      const authUser = session?.user || null;
      setSupabaseUser(authUser);
      if (event === 'SIGNED_OUT') {
        hydratedAuthUserId = '';
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
        setShowAuthModal(true);
      }
      if (!authUser) return;
      if (event === 'SIGNED_IN') {
        // Avoid redundant full-database re-fetches when Supabase emits SIGNED_IN on tab focus/token refresh
        if (initialHydrated && hydratedAuthUserId === authUser.id) {
          finalizeAuthenticatedMember(authUser, membersRef.current, pendingClaimRef.current);
          return;
        }
        hydratedAuthUserId = authUser.id;
        // Re-fetch league data after an actual sign-in so RLS-protected rows load immediately
        fetchInitialLeagueData(leagueIdRef.current || joinLeagueId).then(({ data }) => {
          if (cancelled || !data) return;
          initialHydrated = true;
          const refreshedMembers = data.members || membersRef.current;
          if (data.members) setMembers(data.members);
          if (data.leagues && data.leagues.length > 0) {
            setLeagues(applyAiOcrOverridesToLeagues(data.leagues));
          }
          if (Array.isArray(data.fixtures)) setFixtures(data.fixtures);
          if (Array.isArray(data.matches)) setMatches(data.matches);
          if (Array.isArray(data.customAwards)) setCustomAwards(data.customAwards);
          finalizeAuthenticatedMember(authUser, refreshedMembers, pendingClaimRef.current);
        });
        return;
      }
      if (
        event === 'INITIAL_SESSION' ||
        event === 'USER_UPDATED' ||
        event === 'PASSWORD_RECOVERY'
      ) {
        finalizeAuthenticatedMember(authUser, membersRef.current, pendingClaimRef.current);
      }
    });

    return () => {
      cancelled = true;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  // Apply fetched proof URLs across matches state and any open ProofViewerModal
  const applyFetchedProofs = (proofsById, requestedIds = []) => {
    const idsSet = new Set([
      ...requestedIds.map(String),
      ...Object.keys(proofsById || {}),
    ]);
    if (idsSet.size === 0) return;

    Object.entries(proofsById || {}).forEach(([id, url]) => {
      setCachedMatchProof(id, url);
    });

    const patchMatch = (mt) => {
      if (!mt || !idsSet.has(String(mt.id))) return mt;
      const fetchedUrl = Object.prototype.hasOwnProperty.call(proofsById || {}, String(mt.id))
        ? proofsById[String(mt.id)]
        : mt.proofUrl || '';
      return {
        ...mt,
        proofUrl: fetchedUrl,
        proofLoaded: true,
      };
    };

    matchesRef.current = (matchesRef.current || []).map(patchMatch);
    setMatches((prev) => prev.map(patchMatch));
    setProofViewerMatch((prev) => (prev ? patchMatch(prev) : prev));
    setProofViewerList((prev) => (prev.length > 0 ? prev.map(patchMatch) : prev));
  };

  // Strictly on-demand proof loader: only queries Supabase when a user explicitly opens a proof,
  // and serves from browser session cache on repeat views to minimize Supabase egress bandwidth.
  const ensureSingleMatchProofLoaded = async (matchObj) => {
    if (!matchObj || !isSupabaseConfigured || matchObj.proofLoaded !== false) return;
    const id = String(matchObj.id);

    const cached = getCachedMatchProof(id);
    if (cached !== null) {
      applyFetchedProofs({ [id]: cached }, [id]);
      return;
    }

    if (proofInFlightRef.current.has(id)) return;
    proofInFlightRef.current.add(id);
    try {
      const { proofUrl, error } = await fetchMatchProofById(id);
      if (!error) {
        applyFetchedProofs({ [id]: proofUrl }, [id]);
      } else {
        applyFetchedProofs({}, [id]);
      }
    } finally {
      proofInFlightRef.current.delete(id);
    }
  };

  const completedLeagueMatches = useMemo(() => {
    const rosterIds = Array.isArray(league?.memberIds) ? league.memberIds : [];
    const rosterSet = rosterIds.length > 0 ? new Set(rosterIds.map(String)) : null;
    return matches
      .filter((mt) => {
        if (mt.leagueId !== league.id) return false;
        if (
          rosterSet &&
          (!rosterSet.has(String(mt.homeId)) || !rosterSet.has(String(mt.awayId)))
        ) {
          return false;
        }
        return true;
      })
      .sort(compareMatchesBySubmittedDesc);
  }, [matches, league.id, league.memberIds]);

  const pendingMatches = useMemo(
    () => completedLeagueMatches.filter((mt) => mt.status === 'pending'),
    [completedLeagueMatches]
  );

  const {
    validFixtures: normalizedLeagueFixtures,
    unplayedFixtures,
    duplicateFixtureIds,
  } = useMemo(
    () => normalizeLeagueFixtures(league, fixtures, matches),
    [league, fixtures, matches]
  );

  const filteredFixtures = useMemo(() => {
    return unplayedFixtures.filter((fx) => {
      const hasPlayer =
        fixturePlayerFilter === 'all' ||
        fx.homeId === fixturePlayerFilter ||
        fx.awayId === fixturePlayerFilter;
      if (!hasPlayer) return false;

      if (fixtureOpponentFilter === 'all') return true;
      if (fixturePlayerFilter !== 'all') {
        return (
          (fx.homeId === fixturePlayerFilter && fx.awayId === fixtureOpponentFilter) ||
          (fx.homeId === fixtureOpponentFilter && fx.awayId === fixturePlayerFilter)
        );
      }
      return fx.homeId === fixtureOpponentFilter || fx.awayId === fixtureOpponentFilter;
    });
  }, [unplayedFixtures, fixturePlayerFilter, fixtureOpponentFilter]);

  const pairedSecondFixture = useMemo(() => {
    if (!subHomeId || !subAwayId) return null;
    const candidates = unplayedFixtures
      .filter((fx) => {
        const samePair =
          (fx.homeId === subHomeId && fx.awayId === subAwayId) ||
          (fx.homeId === subAwayId && fx.awayId === subHomeId);
        if (!samePair) return false;
        const isCurrent =
          Number(fx.gw) === Number(subGw) &&
          fx.homeId === subHomeId &&
          fx.awayId === subAwayId;
        return !isCurrent;
      })
      .sort((a, b) => Number(a.gw) - Number(b.gw));
    return candidates[0] || null;
  }, [unplayedFixtures, subHomeId, subAwayId, subGw]);

  const myNextFixture = useMemo(() => {
    if (isLeagueCompleted || !isRegisteredUser || !currentUser) return null;
    const mine = unplayedFixtures.find(
      (fx) => fx.homeId === currentUser.id || fx.awayId === currentUser.id
    );
    return mine || null;
  }, [isLeagueCompleted, unplayedFixtures, currentUser, isRegisteredUser]);

  const pendingBadgeCount = useMemo(() => {
    if (isLeagueCompleted || !isRegisteredUser || !currentUser) return 0;
    const myPendingMatches = pendingMatches.filter(
      (mt) => mt.homeId === currentUser.id || mt.awayId === currentUser.id
    );
    const myUnplayedCount = unplayedFixtures.filter(
      (fx) => fx.homeId === currentUser.id || fx.awayId === currentUser.id
    ).length;
    const ownTotal = myPendingMatches.length + myUnplayedCount;
    if (isAdmin) {
      return Math.max(ownTotal, pendingMatches.length);
    }
    return ownTotal;
  }, [isLeagueCompleted, isRegisteredUser, currentUser, pendingMatches, unplayedFixtures, isAdmin]);

  const upcomingBadgeCount =
    isRegisteredUser && !isLeagueCompleted ? unplayedFixtures.length : 0;

  const standings = useMemo(
    () => computeLeagueStandings(league, matches, members),
    [league, matches, members]
  );

  const trophyCaseData = useMemo(
    () =>
      computeTrophyCaseData(leagues, matches, members, customAwards, {
        scopeLeagueId: league?.id,
      }),
    [leagues, matches, members, customAwards, league?.id]
  );

  const handleCreateCustomAward = async (payload) => {
    if (!isAdmin) return { ok: false, error: 'Admin permission required.' };
    const optimistic = {
      id: `aw-${Date.now()}`,
      memberId: String(payload.memberId || ''),
      leagueId: String(payload.leagueId || ''),
      title: String(payload.title || '').trim(),
      category: String(payload.category || 'special'),
      note: String(payload.note || '').trim(),
      awardedBy: payload.awardedBy || currentUser?.gamertag || 'Admin',
      awardedAt: new Date().toISOString(),
    };
    const previous = customAwards;
    setCustomAwards((prev) => [optimistic, ...prev]);

    const { data, error } = await createCustomAward(optimistic);
    if (error) {
      setCustomAwards(previous);
      const msg = formatSupabaseError(error, lang);
      showToast(msg);
      return { ok: false, error: msg };
    }
    if (data) {
      setCustomAwards((prev) =>
        prev.map((item) => (item.id === optimistic.id ? { ...item, ...data } : item))
      );
    }
    showToast(
      lang === 'es'
        ? `Placa "${optimistic.title}" grabada en la vitrina.`
        : `Plaque "${optimistic.title}" engraved in Trophy Case!`
    );
    return { ok: true };
  };

  const handleDeleteCustomAward = async (awardId) => {
    if (!isAdmin) return;
    const previous = customAwards;
    setCustomAwards((prev) => prev.filter((item) => item.id !== awardId));
    const { error } = await deleteCustomAward(awardId);
    if (error) {
      setCustomAwards(previous);
      showToast(formatSupabaseError(error, lang));
      return;
    }
    showToast(lang === 'es' ? 'Placa eliminada.' : 'Special plaque removed.');
  };

  const handleCompleteLeagueSeason = async (
    targetLeagueOrId,
    championIdOverride = '',
    seasonOutcomeOverride = null
  ) => {
    const targetLeague =
      typeof targetLeagueOrId === 'string'
        ? leagues.find((lg) => lg.id === targetLeagueOrId) || league
        : targetLeagueOrId || league;
    if (!isAdmin || !targetLeague) return false;
    const resolvedSeasonOutcome =
      seasonOutcomeOverride !== null ? seasonOutcomeOverride : targetLeague.seasonOutcome || null;
    const leagueForTable = resolvedSeasonOutcome
      ? { ...targetLeague, seasonOutcome: resolvedSeasonOutcome }
      : targetLeague;
    const table = computeLeagueStandings(leagueForTable, matches, members);
    const bracketChampId =
      targetLeague.format === 'bracket'
        ? computeTournamentBracket(targetLeague, matches, fixtures, members)?.championId || ''
        : targetLeague.format === 'league_playoffs' && targetLeague.playoffConfig?.started
          ? computeLeaguePlayoffBracket(targetLeague, matches, fixtures, members)?.championId || ''
          : '';
    const resolvedChampionId =
      String(championIdOverride || '').trim() || bracketChampId || table[0]?.id || '';
    const updatedLeague = {
      ...targetLeague,
      status: 'completed',
      championId: resolvedChampionId,
      seasonOutcome: resolvedSeasonOutcome,
    };
    const previousLeagues = leagues;
    setLeagues((prev) =>
      prev.map((lg) => (lg.id === targetLeague.id ? updatedLeague : lg))
    );

    const { data, error } = await saveLeagueSettings(updatedLeague);
    if (error) {
      setLeagues(previousLeagues);
      showToast(formatSupabaseError(error, lang));
      return false;
    }
    if (data) {
      setLeagues((prev) =>
        prev.map((lg) => (lg.id === targetLeague.id ? { ...lg, ...data } : lg))
      );
    }
    const champName = getMember(resolvedChampionId)?.gamertag;
    showToast(
      champName
        ? lang === 'es'
          ? `¡${targetLeague.name} finalizada! Campeón grabado: ${champName} 🏆`
          : `${targetLeague.name} completed! Champion engraved: ${champName} 🏆`
        : lang === 'es'
          ? `¡${targetLeague.name} marcada como completada!`
          : `${targetLeague.name} marked as completed!`
    );
    return true;
  };

  const handleSaveSeasonOutcome = async (
    targetLeagueOrId,
    nextSeasonOutcome,
    championIdOverride = ''
  ) => {
    const targetLeague =
      typeof targetLeagueOrId === 'string'
        ? leagues.find((lg) => lg.id === targetLeagueOrId) || league
        : targetLeagueOrId || league;
    if (!isAdmin || !targetLeague) return false;
    const leagueForTable = { ...targetLeague, seasonOutcome: nextSeasonOutcome };
    const table = computeLeagueStandings(leagueForTable, matches, members);
    const resolvedChampionId =
      targetLeague.format === 'bracket' ||
      (targetLeague.format === 'league_playoffs' && targetLeague.playoffConfig?.started)
        ? targetLeague.championId
        : String(championIdOverride || '').trim() || table[0]?.id || targetLeague.championId;
    const updatedLeague = {
      ...targetLeague,
      championId: resolvedChampionId,
      seasonOutcome: nextSeasonOutcome,
    };
    const previousLeagues = leagues;
    setLeagues((prev) =>
      prev.map((lg) => (lg.id === targetLeague.id ? updatedLeague : lg))
    );

    const { data, error } = await saveLeagueSettings(updatedLeague);
    if (error) {
      setLeagues(previousLeagues);
      showToast(formatSupabaseError(error, lang));
      return false;
    }
    if (data) {
      setLeagues((prev) =>
        prev.map((lg) => (lg.id === targetLeague.id ? { ...lg, ...data } : lg))
      );
    }
    showToast(
      lang === 'es'
        ? 'Ajustes de deducción guardados en la tabla final.'
        : 'Season deduction adjustments saved to the final standings.'
    );
    return true;
  };

  const handleSaveDraftedTeams = async (teamNamesPatch) => {
    if (!isAdmin || !league || !teamNamesPatch || typeof teamNamesPatch !== 'object') {
      return false;
    }
    const mergedTeamNames = {
      ...league.teamNames,
      ...teamNamesPatch,
    };
    const previousLeagues = leagues;
    setLeagues((prev) =>
      prev.map((lg) =>
        lg.id === league.id ? { ...lg, teamNames: mergedTeamNames } : lg
      )
    );

    const { error } = await saveLeagueRoster(
      league.id,
      league.memberIds,
      mergedTeamNames,
      league.maxClubs,
      league.removedPlayers
    );
    if (error) {
      setLeagues(previousLeagues);
      showToast(formatSupabaseError(error, lang));
      return false;
    }

    const updatedCount = Object.keys(teamNamesPatch).length;
    showToast(
      lang === 'es'
        ? `${updatedCount} equipos sorteados guardados en ${league.name}.`
        : `Saved ${updatedCount} drafted clubs to ${league.name}!`
    );
    return true;
  };

  const handleToggleAiOcr = async (targetLeagueOrId = league) => {
    const targetLeague =
      typeof targetLeagueOrId === 'string'
        ? leagues.find((lg) => lg.id === targetLeagueOrId) || league
        : targetLeagueOrId || league;
    if (!isAdmin || !targetLeague) return false;

    const nextEnabled = targetLeague.aiScoreOcr === false;
    const previousLeagues = leagues;
    const updatedLeague = { ...targetLeague, aiScoreOcr: nextEnabled };

    setLeagues((prev) =>
      prev.map((lg) => (lg.id === targetLeague.id ? updatedLeague : lg))
    );
    writeAiOcrOverride(targetLeague.id, nextEnabled);

    const { error } = await saveLeagueSettings(updatedLeague);
    if (error) {
      setLeagues(previousLeagues);
      writeAiOcrOverride(targetLeague.id, !nextEnabled);
      showToast(formatSupabaseError(error, lang));
      return false;
    }

    if (!nextEnabled) {
      setOcrStatus('');
      setOcrMeta(null);
      setOcr2Status('');
      setOcr2Meta(null);
    }

    showToast(
      nextEnabled
        ? lang === 'es'
          ? 'Reconocimiento IA de marcador ACTIVADO.'
          : 'AI Score Recognition turned ON.'
        : lang === 'es'
          ? 'Reconocimiento IA DESACTIVADO — marcador manual (sin costo de API).'
          : 'AI Score Recognition turned OFF — manual score entry only (zero AI API cost).'
    );
    return true;
  };

  const handleStartPlayoffs = async (targetLeagueOrId = league) => {
    const targetLeague =
      typeof targetLeagueOrId === 'string'
        ? leagues.find((lg) => lg.id === targetLeagueOrId) || league
        : targetLeagueOrId || league;
    if (!isAdmin || !targetLeague || targetLeague.format !== 'league_playoffs') return false;

    const previewBracket = computeLeaguePlayoffBracket(
      targetLeague,
      matches,
      fixtures,
      members
    );
    const seedIds = (previewBracket?.qualification?.seeds || [])
      .slice(0, 6)
      .map((s) => String(s.id));

    if (seedIds.length < 4) {
      showToast(
        lang === 'es'
          ? 'Se necesitan al menos 4 jugadores elegibles en la tabla para iniciar Playoffs.'
          : 'At least 4 eligible players in the standings are required to start Playoffs.'
      );
      return false;
    }

    const baseCfg = {
      ...DEFAULT_PLAYOFF_CONFIG,
      ...targetLeague.playoffConfig,
    };
    const updatedLeague = {
      ...targetLeague,
      playoffConfig: {
        ...baseCfg,
        started: true,
        lockedSeeds: seedIds,
        startedAt: new Date().toISOString(),
      },
    };

    const previousLeagues = leagues;
    setLeagues((prev) =>
      prev.map((lg) => (lg.id === targetLeague.id ? updatedLeague : lg))
    );

    const { data, error } = await saveLeagueSettings(updatedLeague);
    if (error) {
      setLeagues(previousLeagues);
      showToast(formatSupabaseError(error, lang));
      return false;
    }

    const finalLeague = data ? { ...updatedLeague, ...data } : updatedLeague;
    if (data) {
      setLeagues((prev) =>
        prev.map((lg) => (lg.id === targetLeague.id ? finalLeague : lg))
      );
    }

    const { generatedCount } = await handleGenerateFixtures(finalLeague, {
      silentIfNone: true,
    });
    showToast(
      lang === 'es'
        ? `¡Playoffs iniciados! Top ${seedIds.length} bloqueado (#1 y #2 pasan directo a Semifinales)${generatedCount > 0 ? ` · ${generatedCount} partidos de Play-In creados` : ''}.`
        : `Playoffs started! Top ${seedIds.length} locked (#1 & #2 earn Semifinal Byes)${generatedCount > 0 ? ` · ${generatedCount} Play-In fixtures generated` : ''}.`
    );
    return true;
  };

  const handleUnlockPlayoffs = async (targetLeagueOrId = league) => {
    const targetLeague =
      typeof targetLeagueOrId === 'string'
        ? leagues.find((lg) => lg.id === targetLeagueOrId) || league
        : targetLeagueOrId || league;
    if (!isAdmin || !targetLeague || targetLeague.format !== 'league_playoffs') return false;

    const hasPlayoffMatches = matches.some(
      (mt) => mt.leagueId === targetLeague.id && isPlayoffMatchGw(mt.gw)
    );
    if (hasPlayoffMatches) {
      showToast(
        lang === 'es'
          ? 'No se puede volver a fase regular porque ya existen partidos de Playoffs registrados.'
          : 'Cannot unlock League Phase because playoff matches have already been played.'
      );
      return false;
    }

    const playoffFixtureIds = fixtures
      .filter((fx) => fx.leagueId === targetLeague.id && isPlayoffMatchGw(fx.gw))
      .map((fx) => fx.id);

    if (playoffFixtureIds.length > 0) {
      const { error: delErr } = await deleteFixturesByIds(playoffFixtureIds);
      if (delErr) {
        showToast(formatSupabaseError(delErr, lang));
        return false;
      }
      const delSet = new Set(playoffFixtureIds);
      fixturesRef.current = (fixturesRef.current || []).filter((fx) => !delSet.has(fx.id));
      setFixtures((prev) => prev.filter((fx) => !delSet.has(fx.id)));
    }

    const baseCfg = {
      ...DEFAULT_PLAYOFF_CONFIG,
      ...targetLeague.playoffConfig,
    };
    const updatedLeague = {
      ...targetLeague,
      playoffConfig: {
        ...baseCfg,
        started: false,
        lockedSeeds: [],
        startedAt: '',
      },
    };

    const previousLeagues = leagues;
    setLeagues((prev) =>
      prev.map((lg) => (lg.id === targetLeague.id ? updatedLeague : lg))
    );

    const { data, error } = await saveLeagueSettings(updatedLeague);
    if (error) {
      setLeagues(previousLeagues);
      showToast(formatSupabaseError(error, lang));
      return false;
    }
    if (data) {
      setLeagues((prev) =>
        prev.map((lg) => (lg.id === targetLeague.id ? { ...updatedLeague, ...data } : lg))
      );
    }

    showToast(
      lang === 'es'
        ? 'Llave desbloqueada: de vuelta a la Fase Regular (vista proyectada).'
        : 'Playoffs unlocked — returned to Regular Season live preview.'
    );
    return true;
  };

  const handleTogglePlayoffSeedingMode = async (targetLeagueOrId = league, nextMode) => {
    const targetLeague =
      typeof targetLeagueOrId === 'string'
        ? leagues.find((lg) => lg.id === targetLeagueOrId) || league
        : targetLeagueOrId || league;
    if (!isAdmin || !targetLeague || targetLeague.format !== 'league_playoffs') return false;

    const normalizedMode = nextMode === 'reseed' ? 'reseed' : 'fixed';
    const baseCfg = {
      ...DEFAULT_PLAYOFF_CONFIG,
      ...targetLeague.playoffConfig,
    };
    if (baseCfg.seedingMode === normalizedMode) return true;

    const updatedLeague = {
      ...targetLeague,
      playoffConfig: {
        ...baseCfg,
        seedingMode: normalizedMode,
      },
    };

    const previousLeagues = leagues;
    setLeagues((prev) =>
      prev.map((lg) => (lg.id === targetLeague.id ? updatedLeague : lg))
    );

    const { data, error } = await saveLeagueSettings(updatedLeague);
    if (error) {
      setLeagues(previousLeagues);
      showToast(formatSupabaseError(error, lang));
      return false;
    }
    if (data) {
      setLeagues((prev) =>
        prev.map((lg) => (lg.id === targetLeague.id ? { ...updatedLeague, ...data } : lg))
      );
    }

    showToast(
      normalizedMode === 'reseed'
        ? lang === 'es'
          ? 'Semifinales configuradas en modo Re-Siembrado (#1 vs peor sembrado restante).'
          : 'Semifinals switched to Re-Seeded (#1 faces lowest remaining seed).'
        : lang === 'es'
          ? 'Semifinales configuradas en modo Llave Fija (#1 vs Ganador #4/#5, #2 vs Ganador #3/#6).'
          : 'Semifinals switched to Fixed Bracket (#1 vs #4/#5 winner, #2 vs #3/#6 winner).'
    );
    return true;
  };

  const activeBracket = useMemo(() => {
    if (!league) return null;
    if (league.format === 'bracket') {
      return computeTournamentBracket(league, matches, normalizedLeagueFixtures, members);
    }
    if (league.format === 'league_playoffs') {
      return computeLeaguePlayoffBracket(league, matches, normalizedLeagueFixtures, members);
    }
    return null;
  }, [league, matches, normalizedLeagueFixtures, members]);

  const playoffAutoGenSigRef = useRef('');

  const userMemberLeagues = useMemo(() => {
    if (!currentUser) return [];
    return leagues.filter(
      (lg) => Array.isArray(lg.memberIds) && lg.memberIds.includes(currentUser.id)
    );
  }, [leagues, currentUser]);

  // When a non-admin player logs in, route them directly to their enrolled tournament
  // if the currently selected tournament does not include them.
  useEffect(() => {
    if (!currentUser || isAdmin) return;
    if (userMemberLeagues.length === 0) return;
    const isInActive = userMemberLeagues.some((lg) => lg.id === activeLeagueId);
    if (!isInActive) {
      setActiveLeagueId(userMemberLeagues[0].id);
    }
  }, [currentUser, isAdmin, userMemberLeagues, activeLeagueId]);

  const dashboardStandingsList = useMemo(() => {
    if (!league?.id) return [];
    return [
      {
        league,
        standings: computeLeagueStandings(league, matches, members),
      },
    ];
  }, [league, matches, members]);

  const missingFixtureCount = useMemo(() => {
    if (!league || league.status === 'completed' || league.format === 'bracket') {
      return 0;
    }
    if (league.format === 'league_playoffs' && league.playoffConfig?.started) {
      return 0;
    }
    if ((league.memberIds?.length || 0) < 2) return 0;
    return generateLeagueFixtures(league, normalizedLeagueFixtures, matches, members).length;
  }, [league, normalizedLeagueFixtures, matches, members]);

  const handleGenerateFixtures = async (targetLeagueOrId = league, options = {}) => {
    const { silentIfNone = false, autoFromRoster = false } = options || {};
    const targetLeague =
      typeof targetLeagueOrId === 'string'
        ? leagues.find((lg) => lg.id === targetLeagueOrId) || league
        : targetLeagueOrId || league;

    if (!isAdmin) {
      if (!silentIfNone) {
        showToast(
          lang === 'es'
            ? 'Se requieren permisos de administrador.'
            : 'Admin permission required.'
        );
      }
      return { generatedCount: 0 };
    }

    const rosterCount = Array.isArray(targetLeague?.memberIds)
      ? targetLeague.memberIds.length
      : 0;
    if (rosterCount < 2) {
      if (!silentIfNone) {
        showToast(
          lang === 'es'
            ? 'Agrega al menos 2 jugadores a la plantilla antes de generar partidos.'
            : 'Add at least 2 players to the roster before generating fixtures.'
        );
      }
      return { generatedCount: 0 };
    }

    // Serialize concurrent roster additions so rapid clicks never lose games or create duplicates
    const runTask = async () => {
      generatingFixturesRef.current = true;
      setGeneratingFixtures(true);
      try {
        const currentFixtures = fixturesRef.current || [];
        const currentMatches = matchesRef.current || [];
        const { validFixtures: cleanExistingFixtures } = normalizeLeagueFixtures(
          targetLeague,
          currentFixtures,
          currentMatches
        );
        const newFixtures = generateLeagueFixtures(
          targetLeague,
          cleanExistingFixtures,
          currentMatches,
          members
        );

        const isPlayoffMode =
          targetLeague.format === 'bracket' ||
          (targetLeague.format === 'league_playoffs' && targetLeague.playoffConfig?.started);

        if (newFixtures.length === 0) {
          if (!silentIfNone) {
            if (isPlayoffMode) {
              const br =
                targetLeague.format === 'league_playoffs'
                  ? computeLeaguePlayoffBracket(
                      targetLeague,
                      currentMatches,
                      cleanExistingFixtures,
                      members
                    )
                  : computeTournamentBracket(
                      targetLeague,
                      currentMatches,
                      cleanExistingFixtures,
                      members
                    );
              showToast(
                br?.championId
                  ? lang === 'es'
                    ? 'El torneo ya tiene campeón definido.'
                    : 'All bracket rounds are complete and a champion is decided.'
                  : lang === 'es'
                    ? 'Los partidos de la ronda actual ya existen. Aprueba los resultados para desbloquear la siguiente ronda.'
                    : 'Current round fixtures are ready. Approve results to unlock the next knockout round.'
              );
            } else {
              showToast(
                lang === 'es'
                  ? 'Todas las jornadas para esta plantilla ya están generadas.'
                  : 'All round-robin fixtures are already generated for this roster.'
              );
            }
          }
          return { generatedCount: 0 };
        }

        const { data, error } = await saveLeagueFixtures(newFixtures);
        if (error) {
          showToast(formatSupabaseError(error, lang));
          return { generatedCount: 0, error };
        }

        const savedFixtures = Array.isArray(data) && data.length > 0 ? data : newFixtures;
        const mergeById = (baseList) => {
          const seenIds = new Set(baseList.map((f) => f.id));
          const toAppend = savedFixtures.filter((f) => !seenIds.has(f.id));
          return toAppend.length > 0 ? [...baseList, ...toAppend] : baseList;
        };
        const nextFixtures = mergeById(currentFixtures);
        const addedCount = nextFixtures.length - currentFixtures.length;
        fixturesRef.current = nextFixtures;
        setFixtures((prev) => mergeById(prev));
        if (addedCount > 0) {
          showToast(
            autoFromRoster
              ? lang === 'es'
                ? `Plantilla sincronizada: se generaron ${addedCount} nuevos partidos pendientes.`
                : `Roster synced: generated ${addedCount} new pending games!`
              : isPlayoffMode
                ? lang === 'es'
                  ? `Se generaron ${addedCount} partidos de llaves de Playoffs para ${targetLeague.name}.`
                  : `Generated ${addedCount} Playoff bracket fixtures for ${targetLeague.name}!`
                : lang === 'es'
                  ? `Se generaron ${addedCount} partidos para ${targetLeague.name}.`
                  : `Generated ${addedCount} fixtures for ${targetLeague.name}!`
          );
        }
        return { generatedCount: addedCount };
      } finally {
        generatingFixturesRef.current = false;
        setGeneratingFixtures(false);
      }
    };

    const queued = fixtureQueueRef.current.then(runTask, runTask);
    fixtureQueueRef.current = queued.then(
      () => {},
      () => {}
    );
    return queued;
  };

  const handleRemoveMemberFixtures = async (
    targetLeagueId,
    removedMemberId,
    options = {}
  ) => {
    const { silent = false } = options || {};
    if (!isAdmin || !targetLeagueId || !removedMemberId) {
      return { removedCount: 0, nulledMatchesCount: 0 };
    }

    const removedIdStr = String(removedMemberId);
    const runTask = async () => {
      const currentFixtures = fixturesRef.current || [];
      const fixturesToRemove = currentFixtures.filter(
        (fx) =>
          fx.leagueId === targetLeagueId &&
          (String(fx.homeId) === removedIdStr || String(fx.awayId) === removedIdStr)
      );

      const currentMatches = matchesRef.current || [];
      const matchesToNull = currentMatches.filter(
        (mt) =>
          mt.leagueId === targetLeagueId &&
          (String(mt.homeId) === removedIdStr || String(mt.awayId) === removedIdStr)
      );

      if (fixturesToRemove.length === 0 && matchesToNull.length === 0) {
        return { removedCount: 0, nulledMatchesCount: 0 };
      }

      const fixtureIdsToRemove = fixturesToRemove.map((fx) => fx.id);
      const matchIdsToNull = matchesToNull.map((mt) => mt.id);

      let removedFixturesCount = 0;
      let nulledMatchesCount = 0;

      if (fixtureIdsToRemove.length > 0) {
        const { error: fxError } = await deleteFixturesByIds(fixtureIdsToRemove);
        if (fxError) {
          if (!silent) {
            showToast(formatSupabaseError(fxError, lang));
          }
          return { removedCount: 0, nulledMatchesCount: 0, error: fxError };
        }
        const removedFxSet = new Set(fixtureIdsToRemove);
        fixturesRef.current = (fixturesRef.current || []).filter(
          (fx) => !removedFxSet.has(fx.id)
        );
        setFixtures((prev) => prev.filter((fx) => !removedFxSet.has(fx.id)));
        removedFixturesCount = fixtureIdsToRemove.length;
      }

      if (matchIdsToNull.length > 0) {
        const { error: mtError } = await deleteMatchesByIds(matchIdsToNull);
        if (mtError) {
          if (!silent) {
            showToast(formatSupabaseError(mtError, lang));
          }
          return {
            removedCount: removedFixturesCount,
            nulledMatchesCount: 0,
            error: mtError,
          };
        }
        const nulledMtSet = new Set(matchIdsToNull);
        matchesRef.current = (matchesRef.current || []).filter(
          (mt) => !nulledMtSet.has(mt.id)
        );
        setMatches((prev) => prev.filter((mt) => !nulledMtSet.has(mt.id)));
        nulledMatchesCount = matchIdsToNull.length;
      }

      if (!silent) {
        const removedPlayer = membersRef.current.find((m) => m.id === removedIdStr);
        const playerLabel = removedPlayer?.gamertag || (lang === 'es' ? 'Jugador' : 'Player');
        if (nulledMatchesCount > 0 && removedFixturesCount > 0) {
          showToast(
            lang === 'es'
              ? `${playerLabel} eliminado: ${nulledMatchesCount} partidos jugados anulados y ${removedFixturesCount} pendientes limpiados. Tabla ajustada.`
              : `Removed ${playerLabel}: nulled ${nulledMatchesCount} played games & cleared ${removedFixturesCount} pending games. Standings adjusted.`
          );
        } else if (nulledMatchesCount > 0) {
          showToast(
            lang === 'es'
              ? `${playerLabel} eliminado: ${nulledMatchesCount} partidos jugados anulados. Tabla ajustada.`
              : `Removed ${playerLabel}: nulled ${nulledMatchesCount} played games. Standings adjusted.`
          );
        } else {
          showToast(
            lang === 'es'
              ? `${playerLabel} eliminado: se limpiaron ${removedFixturesCount} partidos pendientes.`
              : `Removed ${playerLabel}: cleared ${removedFixturesCount} pending games.`
          );
        }
      }
      return { removedCount: removedFixturesCount, nulledMatchesCount };
    };

    const queued = fixtureQueueRef.current.then(runTask, runTask);
    fixtureQueueRef.current = queued.then(
      () => {},
      () => {}
    );
    return queued;
  };

  const handleForfeitPlayerPoints = async (
    targetLeague,
    memberId,
    options = {}
  ) => {
    if (!isAdmin || !targetLeague?.id || !memberId) {
      return { ok: false };
    }
    const { forfeitGoals = 3, includePlayedMatches = true } = options || {};
    const goalsAwarded = Math.min(9, Math.max(1, Math.round(Number(forfeitGoals) || 3)));
    const targetIdStr = String(memberId);

    const runTask = async () => {
      const todayIso = new Date().toISOString().slice(0, 10);
      const nowIso = new Date().toISOString();
      const forfeitLabel = 'Admin (Forfeit — Rule 6)';
      const isHybrid = targetLeague.format === 'league_playoffs';
      const requiredPerOpponent = targetLeague.matchLegs === 'home_away' ? 2 : 1;

      const currentMatches = matchesRef.current || [];
      const currentFixtures = fixturesRef.current || [];

      const playerMatches = currentMatches.filter((mt) => {
        if (mt.leagueId !== targetLeague.id) return false;
        if (isHybrid && isPlayoffMatchGw(mt.gw)) return false;
        return String(mt.homeId) === targetIdStr || String(mt.awayId) === targetIdStr;
      });

      const playerFixtures = currentFixtures.filter((fx) => {
        if (fx.leagueId !== targetLeague.id) return false;
        if (isHybrid && isPlayoffMatchGw(fx.gw)) return false;
        return String(fx.homeId) === targetIdStr || String(fx.awayId) === targetIdStr;
      });

      let reversedCount = 0;
      let keptLossCount = 0;
      const updatedMatchesById = new Map();

      if (includePlayedMatches) {
        for (const mt of playerMatches) {
          const isPlayerHome = String(mt.homeId) === targetIdStr;
          const playerScore = Number(isPlayerHome ? mt.homeScore : mt.awayScore) || 0;
          const oppScore = Number(isPlayerHome ? mt.awayScore : mt.homeScore) || 0;

          // Keep any match the player already lost — do not replace original loss scores with forfeit scores
          if (oppScore > playerScore) {
            if (mt.status === 'approved') {
              keptLossCount += 1;
              continue;
            }
            const { data: updated, error } = await updateMatchResult(mt.id, {
              leagueId: mt.leagueId,
              gw: mt.gw,
              date: mt.date || todayIso,
              homeId: mt.homeId,
              awayId: mt.awayId,
              homeScore: mt.homeScore,
              awayScore: mt.awayScore,
              status: 'approved',
            });
            if (error) {
              showToast(formatSupabaseError(error, lang));
              return { ok: false, error };
            }
            updatedMatchesById.set(
              mt.id,
              updated ? { ...mt, ...updated } : { ...mt, status: 'approved' }
            );
            keptLossCount += 1;
            continue;
          }

          const nextHomeScore = isPlayerHome ? 0 : goalsAwarded;
          const nextAwayScore = isPlayerHome ? goalsAwarded : 0;
          const { data: updated, error } = await updateMatchResult(mt.id, {
            leagueId: mt.leagueId,
            gw: mt.gw,
            date: mt.date || todayIso,
            homeId: mt.homeId,
            awayId: mt.awayId,
            homeScore: nextHomeScore,
            awayScore: nextAwayScore,
            status: 'approved',
            submittedBy: forfeitLabel,
          });
          if (error) {
            showToast(formatSupabaseError(error, lang));
            return { ok: false, error };
          }
          updatedMatchesById.set(
            mt.id,
            updated
              ? { ...mt, ...updated, submittedBy: updated.submittedBy || forfeitLabel }
              : {
                  ...mt,
                  homeScore: nextHomeScore,
                  awayScore: nextAwayScore,
                  status: 'approved',
                  submittedBy: forfeitLabel,
                }
          );
          reversedCount += 1;
        }
      }

      // Convert every remaining pending fixture involving this player into an approved forfeit win
      const pairKey = (a, b) => (String(a) < String(b) ? `${a}::${b}` : `${b}::${a}`);
      const directedKey = (h, a) => `${h}->${a}`;
      const pairCounts = new Map();
      const directedCovered = new Set();
      let maxGw = 0;

      playerMatches.forEach((mt) => {
        const pKey = pairKey(mt.homeId, mt.awayId);
        pairCounts.set(pKey, (pairCounts.get(pKey) || 0) + 1);
        directedCovered.add(directedKey(mt.homeId, mt.awayId));
        maxGw = Math.max(maxGw, Number(mt.gw) || 0);
      });

      const newForfeitMatches = [];
      const fixtureIdsToDelete = [];
      const tsBase = Date.now();
      let seq = 0;

      playerFixtures.forEach((fx) => {
        fixtureIdsToDelete.push(fx.id);
        const pKey = pairKey(fx.homeId, fx.awayId);
        const dKey = directedKey(fx.homeId, fx.awayId);
        if ((pairCounts.get(pKey) || 0) >= requiredPerOpponent) return;
        if (requiredPerOpponent === 2 && directedCovered.has(dKey)) return;

        pairCounts.set(pKey, (pairCounts.get(pKey) || 0) + 1);
        directedCovered.add(dKey);
        const isPlayerHome = String(fx.homeId) === targetIdStr;
        seq += 1;
        newForfeitMatches.push({
          id: `mt-${tsBase + seq}-ff`,
          leagueId: targetLeague.id,
          gw: Math.max(1, Number(fx.gw) || 1),
          date: todayIso,
          homeId: String(fx.homeId),
          awayId: String(fx.awayId),
          homeScore: isPlayerHome ? 0 : goalsAwarded,
          awayScore: isPlayerHome ? goalsAwarded : 0,
          status: 'approved',
          submittedBy: forfeitLabel,
          submittedAt: nowIso,
          proofUrl: '',
          hasProof: false,
          proofLoaded: true,
        });
      });

      // Also cover any active roster opponents who had no generated fixture yet
      const rosterIds = [...new Set((targetLeague.memberIds || []).map(String).filter(Boolean))];
      rosterIds.forEach((oppId) => {
        if (oppId === targetIdStr) return;
        const pKey = pairKey(targetIdStr, oppId);
        while ((pairCounts.get(pKey) || 0) < requiredPerOpponent) {
          const homeFirst = !directedCovered.has(directedKey(targetIdStr, oppId));
          const homeId = homeFirst ? targetIdStr : oppId;
          const awayId = homeFirst ? oppId : targetIdStr;
          const isPlayerHome = homeId === targetIdStr;
          pairCounts.set(pKey, (pairCounts.get(pKey) || 0) + 1);
          directedCovered.add(directedKey(homeId, awayId));
          seq += 1;
          newForfeitMatches.push({
            id: `mt-${tsBase + seq}-ff`,
            leagueId: targetLeague.id,
            gw: Math.max(1, maxGw + 1),
            date: todayIso,
            homeId,
            awayId,
            homeScore: isPlayerHome ? 0 : goalsAwarded,
            awayScore: isPlayerHome ? goalsAwarded : 0,
            status: 'approved',
            submittedBy: forfeitLabel,
            submittedAt: nowIso,
            proofUrl: '',
            hasProof: false,
            proofLoaded: true,
          });
        }
      });

      let savedNewMatches = [];
      if (newForfeitMatches.length > 0) {
        const { data: inserted, error: insertErr } = await restoreLeagueMatches(newForfeitMatches);
        if (insertErr) {
          showToast(formatSupabaseError(insertErr, lang));
          return { ok: false, error: insertErr };
        }
        savedNewMatches =
          Array.isArray(inserted) && inserted.length > 0 ? inserted : newForfeitMatches;
      }

      if (fixtureIdsToDelete.length > 0) {
        const { error: delFxErr } = await deleteFixturesByIds(fixtureIdsToDelete);
        if (delFxErr) {
          showToast(formatSupabaseError(delFxErr, lang));
          return { ok: false, error: delFxErr };
        }
        const delFxSet = new Set(fixtureIdsToDelete);
        fixturesRef.current = (fixturesRef.current || []).filter((fx) => !delFxSet.has(fx.id));
        setFixtures((prev) => prev.filter((fx) => !delFxSet.has(fx.id)));
      }

      if (updatedMatchesById.size > 0 || savedNewMatches.length > 0) {
        const applyMatchChanges = (baseList) => {
          const updatedList = baseList.map((mt) =>
            updatedMatchesById.has(mt.id) ? updatedMatchesById.get(mt.id) : mt
          );
          const seenIds = new Set(updatedList.map((mt) => mt.id));
          const toAppend = savedNewMatches.filter((mt) => !seenIds.has(mt.id));
          return toAppend.length > 0 ? [...updatedList, ...toAppend] : updatedList;
        };
        matchesRef.current = applyMatchChanges(matchesRef.current || []);
        setMatches((prev) => applyMatchChanges(prev));
      }

      const memberObj = membersRef.current.find((m) => String(m.id) === targetIdStr);
      const playerLabel = memberObj?.gamertag || targetIdStr;
      showToast(
        lang === 'es'
          ? `${playerLabel} se mantiene en la liga: ${reversedCount} victoria(s)/empate(s) invertido(s), ${keptLossCount} derrota(s) original(es) conservada(s) y ${savedNewMatches.length} pendiente(s) otorgado(s) ${goalsAwarded}-0.`
          : `Kept ${playerLabel} in roster: ${reversedCount} win/draw(s) overturned, ${keptLossCount} existing loss(es) kept as-is, & ${savedNewMatches.length} unplayed game(s) awarded ${goalsAwarded}-0.`
      );
      return {
        ok: true,
        reversedCount,
        keptLossCount,
        awardedNewCount: savedNewMatches.length,
        clearedFixturesCount: fixtureIdsToDelete.length,
      };
    };

    const queued = fixtureQueueRef.current.then(runTask, runTask);
    fixtureQueueRef.current = queued.then(
      () => {},
      () => {}
    );
    return queued;
  };

  const handleRemovePlayerFromLeague = async (targetLeague, memberId) => {
    if (!isAdmin || !targetLeague?.id || !memberId) {
      return { ok: false };
    }

    const removedIdStr = String(memberId);
    const runTask = async () => {
      const nextMemberIds = (targetLeague.memberIds || []).filter(
        (id) => String(id) !== removedIdStr
      );
      const nextMaxClubs = Math.min(
        64,
        Math.max(Number(targetLeague.maxClubs) || 20, nextMemberIds.length)
      );

      const memberObj = membersRef.current.find((m) => String(m.id) === removedIdStr);
      let matchesToArchive = (matchesRef.current || []).filter(
        (mt) =>
          mt.leagueId === targetLeague.id &&
          (String(mt.homeId) === removedIdStr || String(mt.awayId) === removedIdStr)
      );
      // Keep archived matches lightweight so leagues.team_names never bloats initial page load egress
      matchesToArchive = await Promise.all(
        matchesToArchive.map(async (mt) => {
          const url = String(mt.proofUrl || '');
          if (url.startsWith('data:video/')) {
            return { ...mt, proofUrl: '' };
          }
          if (url.startsWith('data:image/')) {
            const compact = await compressProofImageDataUrl(url, {
              maxDim: 720,
              initialQuality: 0.52,
              targetMaxChars: 65_000,
              minSkipChars: 45_000,
            });
            return { ...mt, proofUrl: compact };
          }
          return mt;
        })
      );
      const fixturesToRemove = (fixturesRef.current || []).filter(
        (fx) =>
          fx.leagueId === targetLeague.id &&
          (String(fx.homeId) === removedIdStr || String(fx.awayId) === removedIdStr)
      );

      const compactAvatar = memberObj?.avatarUrl
        ? await compressAvatarDataUrl(memberObj.avatarUrl)
        : '';

      const archiveEntry = {
        id: `rm-${targetLeague.id}-${removedIdStr}-${Date.now()}`,
        memberId: removedIdStr,
        gamertag: memberObj?.gamertag || removedIdStr,
        displayName: memberObj?.displayName || '',
        country: memberObj?.country || 'SV',
        avatarUrl: compactAvatar,
        teamName: targetLeague.teamNames?.[removedIdStr] || '',
        removedAt: new Date().toISOString(),
        removedBy: currentUser?.gamertag || 'Admin',
        clearedFixturesCount: fixturesToRemove.length,
        matches: matchesToArchive,
      };

      const existingArchive = Array.isArray(targetLeague.removedPlayers)
        ? targetLeague.removedPlayers
        : [];
      const nextRemovedPlayers = [archiveEntry, ...existingArchive];

      const { error: rosterError } = await saveLeagueRoster(
        targetLeague.id,
        nextMemberIds,
        targetLeague.teamNames,
        nextMaxClubs,
        nextRemovedPlayers
      );
      if (rosterError) {
        showToast(formatSupabaseError(rosterError, lang));
        return { ok: false, error: rosterError };
      }

      setLeagues((prev) =>
        prev.map((lg) =>
          lg.id === targetLeague.id
            ? {
                ...lg,
                memberIds: nextMemberIds,
                maxClubs: nextMaxClubs,
                removedPlayers: nextRemovedPlayers,
              }
            : lg
        )
      );

      let removedFixturesCount = 0;
      let nulledMatchesCount = 0;

      if (targetLeague.status !== 'completed') {
        const fixtureIds = fixturesToRemove.map((fx) => fx.id);
        if (fixtureIds.length > 0) {
          const { error: fxError } = await deleteFixturesByIds(fixtureIds);
          if (!fxError) {
            const fxSet = new Set(fixtureIds);
            fixturesRef.current = (fixturesRef.current || []).filter((fx) => !fxSet.has(fx.id));
            setFixtures((prev) => prev.filter((fx) => !fxSet.has(fx.id)));
            removedFixturesCount = fixtureIds.length;
          }
        }

        const matchIds = matchesToArchive.map((mt) => mt.id);
        if (matchIds.length > 0) {
          const { error: mtError } = await deleteMatchesByIds(matchIds);
          if (!mtError) {
            const mtSet = new Set(matchIds);
            matchesRef.current = (matchesRef.current || []).filter((mt) => !mtSet.has(mt.id));
            setMatches((prev) => prev.filter((mt) => !mtSet.has(mt.id)));
            nulledMatchesCount = matchIds.length;
          }
        }
      }

      const playerLabel = archiveEntry.gamertag;
      if (nulledMatchesCount > 0) {
        showToast(
          lang === 'es'
            ? `${playerLabel} eliminado: ${nulledMatchesCount} partidos anulados y archivados en Gestionar Ligas (${removedFixturesCount} pendientes limpiados).`
            : `Removed ${playerLabel}: ${nulledMatchesCount} played games nulled & archived under Manage Leagues (${removedFixturesCount} pending cleared).`
        );
      } else {
        showToast(
          lang === 'es'
            ? `${playerLabel} eliminado (${removedFixturesCount} pendientes limpiados). Guardado en Gestionar Ligas para recuperación.`
            : `Removed ${playerLabel} (${removedFixturesCount} pending cleared). Archived under Manage Leagues for recovery.`
        );
      }
      return { ok: true, removedFixturesCount, nulledMatchesCount };
    };

    const queued = fixtureQueueRef.current.then(runTask, runTask);
    fixtureQueueRef.current = queued.then(
      () => {},
      () => {}
    );
    return queued;
  };

  const handleRecoverRemovedPlayer = async (targetLeague, archiveEntry) => {
    if (!isAdmin || !targetLeague?.id || !archiveEntry?.memberId) {
      return { ok: false };
    }

    const memberIdStr = String(archiveEntry.memberId);
    const runTask = async () => {
      const existingMemberIds = Array.isArray(targetLeague.memberIds)
        ? targetLeague.memberIds.map(String)
        : [];
      const nextMemberIds = existingMemberIds.includes(memberIdStr)
        ? existingMemberIds
        : [...existingMemberIds, memberIdStr];
      const nextMaxClubs = Math.min(
        64,
        Math.max(Number(targetLeague.maxClubs) || 20, nextMemberIds.length)
      );
      const nextTeamNames = { ...targetLeague.teamNames };
      if (archiveEntry.teamName && !nextTeamNames[memberIdStr]) {
        nextTeamNames[memberIdStr] = archiveEntry.teamName;
      }
      const nextRemovedPlayers = (targetLeague.removedPlayers || []).filter(
        (entry) => entry.id !== archiveEntry.id
      );

      const { error: rosterError } = await saveLeagueRoster(
        targetLeague.id,
        nextMemberIds,
        nextTeamNames,
        nextMaxClubs,
        nextRemovedPlayers
      );
      if (rosterError) {
        showToast(formatSupabaseError(rosterError, lang));
        return { ok: false, error: rosterError };
      }

      const updatedLeague = {
        ...targetLeague,
        memberIds: nextMemberIds,
        maxClubs: nextMaxClubs,
        teamNames: nextTeamNames,
        removedPlayers: nextRemovedPlayers,
      };
      setLeagues((prev) =>
        prev.map((lg) => (lg.id === targetLeague.id ? updatedLeague : lg))
      );

      // Restore all archived matches whose opponent is also active in this league
      const activeRosterSet = new Set(nextMemberIds);
      const archivedMatches = Array.isArray(archiveEntry.matches) ? archiveEntry.matches : [];
      const matchesToRestore = archivedMatches
        .filter(
          (mt) =>
            activeRosterSet.has(String(mt.homeId)) && activeRosterSet.has(String(mt.awayId))
        )
        .map((mt) => ({ ...mt, leagueId: targetLeague.id }));

      let restoredMatchesCount = 0;
      if (matchesToRestore.length > 0) {
        const { data, error: restoreError } = await restoreLeagueMatches(matchesToRestore);
        if (restoreError) {
          showToast(formatSupabaseError(restoreError, lang));
          return { ok: false, error: restoreError };
        }
        const savedRestored = Array.isArray(data) && data.length > 0 ? data : matchesToRestore;
        const mergeMatchesById = (baseList) => {
          const seen = new Set(baseList.map((m) => m.id));
          const toAdd = savedRestored.filter((m) => !seen.has(m.id));
          return toAdd.length > 0 ? [...toAdd, ...baseList] : baseList;
        };
        const nextMatches = mergeMatchesById(matchesRef.current || []);
        restoredMatchesCount = nextMatches.length - (matchesRef.current || []).length;
        matchesRef.current = nextMatches;
        setMatches((prev) => mergeMatchesById(prev));
      }

      // Regenerate any remaining unplayed pending fixtures for the recovered player
      let regeneratedFixturesCount = 0;
      if (
        updatedLeague.status !== 'completed' &&
        updatedLeague.format !== 'bracket' &&
        nextMemberIds.length >= 2
      ) {
        const currentFixtures = fixturesRef.current || [];
        const currentMatches = matchesRef.current || [];
        const { validFixtures: cleanExistingFixtures } = normalizeLeagueFixtures(
          updatedLeague,
          currentFixtures,
          currentMatches
        );
        const newFixtures = generateLeagueFixtures(
          updatedLeague,
          cleanExistingFixtures,
          currentMatches,
          membersRef.current
        );
        if (newFixtures.length > 0) {
          const { data: fxData, error: fxError } = await saveLeagueFixtures(newFixtures);
          if (!fxError) {
            const savedFx = Array.isArray(fxData) && fxData.length > 0 ? fxData : newFixtures;
            const mergeFxById = (baseList) => {
              const seen = new Set(baseList.map((f) => f.id));
              const toAdd = savedFx.filter((f) => !seen.has(f.id));
              return toAdd.length > 0 ? [...baseList, ...toAdd] : baseList;
            };
            const nextFx = mergeFxById(currentFixtures);
            regeneratedFixturesCount = nextFx.length - currentFixtures.length;
            fixturesRef.current = nextFx;
            setFixtures((prev) => mergeFxById(prev));
          }
        }
      }

      const playerLabel = archiveEntry.gamertag || memberIdStr;
      showToast(
        restoredMatchesCount > 0
          ? lang === 'es'
            ? `¡${playerLabel} recuperado! Se restauraron ${restoredMatchesCount} partidos con fotos y ${regeneratedFixturesCount} pendientes.`
            : `Recovered ${playerLabel}! Restored ${restoredMatchesCount} games & pictures and synced ${regeneratedFixturesCount} pending fixtures.`
          : lang === 'es'
            ? `¡${playerLabel} recuperado en la liga (${regeneratedFixturesCount} partidos pendientes generados)!`
            : `Recovered ${playerLabel} back to the tournament (${regeneratedFixturesCount} pending games synced)!`
      );
      return { ok: true, restoredMatchesCount, regeneratedFixturesCount };
    };

    const queued = fixtureQueueRef.current.then(runTask, runTask);
    fixtureQueueRef.current = queued.then(
      () => {},
      () => {}
    );
    return queued;
  };

  const handlePurgeRemovedPlayerArchive = async (targetLeague, archiveEntryId) => {
    if (!isAdmin || !targetLeague?.id || !archiveEntryId) {
      return { ok: false };
    }
    const previousLeagues = leagues;
    const nextRemovedPlayers = (targetLeague.removedPlayers || []).filter(
      (entry) => entry.id !== archiveEntryId
    );
    setLeagues((prev) =>
      prev.map((lg) =>
        lg.id === targetLeague.id
          ? { ...lg, removedPlayers: nextRemovedPlayers }
          : lg
      )
    );
    const { error } = await saveLeagueRoster(
      targetLeague.id,
      targetLeague.memberIds,
      targetLeague.teamNames,
      targetLeague.maxClubs,
      nextRemovedPlayers
    );
    if (error) {
      setLeagues(previousLeagues);
      showToast(formatSupabaseError(error, lang));
      return { ok: false, error };
    }
    showToast(
      lang === 'es'
        ? 'Registro archivado eliminado permanentemente.'
        : 'Archived player record permanently deleted.'
    );
    return { ok: true };
  };

  const handleCleanupOrphanedData = async (
    targetLeagueId,
    orphanFixtureIds = [],
    orphanMatchIds = []
  ) => {
    if (
      !isAdmin ||
      !targetLeagueId ||
      (orphanFixtureIds.length === 0 && orphanMatchIds.length === 0)
    ) {
      return { removedCount: 0, nulledMatchesCount: 0 };
    }

    const runTask = async () => {
      const fxTargetSet = new Set(orphanFixtureIds);
      const mtTargetSet = new Set(orphanMatchIds);
      const existingFxToDelete = (fixturesRef.current || [])
        .filter((fx) => fx.leagueId === targetLeagueId && fxTargetSet.has(fx.id))
        .map((fx) => fx.id);
      const existingMtToDelete = (matchesRef.current || [])
        .filter((mt) => mt.leagueId === targetLeagueId && mtTargetSet.has(mt.id))
        .map((mt) => mt.id);

      if (existingFxToDelete.length === 0 && existingMtToDelete.length === 0) {
        return { removedCount: 0, nulledMatchesCount: 0 };
      }

      let removedFxCount = 0;
      let nulledMtCount = 0;

      if (existingFxToDelete.length > 0) {
        const { error } = await deleteFixturesByIds(existingFxToDelete);
        if (!error) {
          const removedSet = new Set(existingFxToDelete);
          fixturesRef.current = (fixturesRef.current || []).filter(
            (fx) => !removedSet.has(fx.id)
          );
          setFixtures((prev) => prev.filter((fx) => !removedSet.has(fx.id)));
          removedFxCount = existingFxToDelete.length;
        }
      }

      if (existingMtToDelete.length > 0) {
        // Archive orphaned matches & proof pictures under Removed Players BEFORE deleting from matches
        const targetLeagueObj = (leaguesRef.current || []).find((lg) => lg.id === targetLeagueId);
        const rosterSet = new Set(
          (Array.isArray(targetLeagueObj?.memberIds) ? targetLeagueObj.memberIds : []).map(String)
        );
        let orphanMatchObjects = (matchesRef.current || []).filter(
          (mt) => mt.leagueId === targetLeagueId && mtTargetSet.has(mt.id)
        );
        // Keep archived orphan matches lightweight (never pull/embed heavy base64 proofs into leagues table)
        orphanMatchObjects = orphanMatchObjects.map((mt) => ({
          ...mt,
          proofUrl: String(mt.proofUrl || '').startsWith('data:') ? '' : mt.proofUrl || '',
        }));

        let archiveSaved = true;
        if (targetLeagueObj && orphanMatchObjects.length > 0) {
          const groupedByMissing = new Map();
          orphanMatchObjects.forEach((mt) => {
            const missingId = !rosterSet.has(String(mt.homeId))
              ? String(mt.homeId)
              : String(mt.awayId);
            if (!groupedByMissing.has(missingId)) {
              groupedByMissing.set(missingId, []);
            }
            groupedByMissing.get(missingId).push(mt);
          });

          const existingArchive = Array.isArray(targetLeagueObj.removedPlayers)
            ? targetLeagueObj.removedPlayers
            : [];
          const newEntries = [];
          for (const [missingId, archivedMatches] of groupedByMissing.entries()) {
            const memberObj = membersRef.current.find((m) => String(m.id) === missingId);
            newEntries.push({
              id: `rm-${targetLeagueId}-${missingId}-${Date.now()}-${newEntries.length}`,
              memberId: missingId,
              gamertag: memberObj?.gamertag || missingId,
              displayName: memberObj?.displayName || '',
              country: memberObj?.country || 'SV',
              avatarUrl: String(memberObj?.avatarUrl || '').startsWith('data:')
                ? ''
                : memberObj?.avatarUrl || '',
              teamName: targetLeagueObj.teamNames?.[missingId] || '',
              removedAt: new Date().toISOString(),
              removedBy: 'Auto-Sync',
              clearedFixturesCount: 0,
              matches: archivedMatches,
            });
          }

          const nextRemovedPlayers = [...newEntries, ...existingArchive];
          const { error: archiveErr } = await saveLeagueRoster(
            targetLeagueId,
            targetLeagueObj.memberIds || [],
            targetLeagueObj.teamNames || {},
            targetLeagueObj.maxClubs,
            nextRemovedPlayers
          );
          if (archiveErr) {
            archiveSaved = false;
          } else {
            setLeagues((prev) =>
              prev.map((lg) =>
                lg.id === targetLeagueId
                  ? { ...lg, removedPlayers: nextRemovedPlayers }
                  : lg
              )
            );
          }
        }

        if (archiveSaved) {
          const { error } = await deleteMatchesByIds(existingMtToDelete);
          if (!error) {
            const nulledSet = new Set(existingMtToDelete);
            matchesRef.current = (matchesRef.current || []).filter(
              (mt) => !nulledSet.has(mt.id)
            );
            setMatches((prev) => prev.filter((mt) => !nulledSet.has(mt.id)));
            nulledMtCount = existingMtToDelete.length;
          }
        }
      }

      if (nulledMtCount > 0 && removedFxCount > 0) {
        showToast(
          lang === 'es'
            ? `Plantilla sincronizada: ${nulledMtCount} resultados anulados y ${removedFxCount} partidos pendientes limpiados.`
            : `Roster synced: nulled ${nulledMtCount} results & cleared ${removedFxCount} pending games for removed players.`
        );
      } else if (nulledMtCount > 0) {
        showToast(
          lang === 'es'
            ? `Plantilla sincronizada: ${nulledMtCount} resultados de jugadores retirados anulados. Tabla ajustada.`
            : `Roster synced: nulled ${nulledMtCount} results for withdrawn players. Standings adjusted.`
        );
      } else if (removedFxCount > 0) {
        showToast(
          lang === 'es'
            ? `Plantilla sincronizada: se limpiaron ${removedFxCount} partidos de jugadores fuera de la liga.`
            : `Roster synced: cleared ${removedFxCount} games for removed players.`
        );
      }
      return { removedCount: removedFxCount, nulledMatchesCount: nulledMtCount };
    };

    const queued = fixtureQueueRef.current.then(runTask, runTask);
    fixtureQueueRef.current = queued.then(
      () => {},
      () => {}
    );
    return queued;
  };

  // Automatically sync missing games & null/clean withdrawn-player games for open round-robin tournaments
  useEffect(() => {
    if (
      !initialDataReady ||
      !isAdmin ||
      !league ||
      league.status === 'completed' ||
      league.format === 'bracket' ||
      (league.format === 'league_playoffs' && league.playoffConfig?.started)
    ) {
      return;
    }

    const rosterIds = Array.isArray(league.memberIds)
      ? [...new Set(league.memberIds.map(String).filter(Boolean))]
      : [];
    if (rosterIds.length === 0) return;
    const rosterSet = new Set(rosterIds);
    const rosterSig = `${league.id}|${rosterIds.slice().sort().join(',')}|${league.matchLegs || 'single'}`;

    const orphanedFixtureIds = fixtures
      .filter(
        (fx) =>
          fx.leagueId === league.id &&
          (!rosterSet.has(String(fx.homeId)) || !rosterSet.has(String(fx.awayId)))
      )
      .map((fx) => fx.id);

    const orphanedMatchIds = matches
      .filter(
        (mt) =>
          mt.leagueId === league.id &&
          (!rosterSet.has(String(mt.homeId)) || !rosterSet.has(String(mt.awayId)))
      )
      .map((mt) => mt.id);

    if (orphanedFixtureIds.length > 0 || orphanedMatchIds.length > 0) {
      const fxToRun =
        orphanedFixtureIds.length > 0 &&
        autoSyncRef.current.orphan !== `${rosterSig}|${orphanedFixtureIds.slice().sort().join(',')}`
          ? orphanedFixtureIds
          : [];
      const mtToRun =
        orphanedMatchIds.length > 0 &&
        autoSyncRef.current.orphanMatches !==
          `${rosterSig}|${orphanedMatchIds.slice().sort().join(',')}`
          ? orphanedMatchIds
          : [];

      if (fxToRun.length > 0) {
        autoSyncRef.current.orphan = `${rosterSig}|${fxToRun.slice().sort().join(',')}`;
      }
      if (mtToRun.length > 0) {
        autoSyncRef.current.orphanMatches = `${rosterSig}|${mtToRun.slice().sort().join(',')}`;
      }
      if (fxToRun.length > 0 || mtToRun.length > 0) {
        handleCleanupOrphanedData(league.id, fxToRun, mtToRun);
      }
    }

    if (missingFixtureCount > 0 && rosterIds.length >= 2) {
      const genSig = `${rosterSig}|${missingFixtureCount}`;
      if (autoSyncRef.current.generate !== genSig) {
        autoSyncRef.current.generate = genSig;
        handleGenerateFixtures(league, {
          silentIfNone: true,
          autoFromRoster: true,
        });
      }
    }
  }, [initialDataReady, isAdmin, league, fixtures, matches, missingFixtureCount]);

  // Automatically create unlocked Semifinal / Grand Final playoff fixtures as ties finish
  useEffect(() => {
    if (
      !initialDataReady ||
      !isAdmin ||
      !league ||
      league.status === 'completed' ||
      !activeBracket?.isHybridPlayoffs ||
      activeBracket.isProjected ||
      !(activeBracket.readyFixturesToGenerate > 0)
    ) {
      return;
    }

    const sig = `${league.id}|${activeBracket.seedingMode}|${activeBracket.readyFixturesToGenerate}|${(activeBracket.missingFixtures || [])
      .map((fx) => `${fx.gw}:${fx.homeId}-${fx.awayId}`)
      .join(',')}`;
    if (playoffAutoGenSigRef.current === sig) return;
    playoffAutoGenSigRef.current = sig;
    handleGenerateFixtures(league, { silentIfNone: true });
  }, [initialDataReady, isAdmin, league, activeBracket]);

  const handleCleanupDuplicateFixtures = async (targetLeagueOrId = league) => {
    if (cleaningDuplicates) return;
    const targetLeague =
      typeof targetLeagueOrId === 'string'
        ? leagues.find((lg) => lg.id === targetLeagueOrId) || league
        : targetLeagueOrId || league;
    if (!isAdmin) {
      showToast(
        lang === 'es'
          ? 'Se requieren permisos de administrador.'
          : 'Admin permission required.'
      );
      return;
    }

    const { duplicateFixtureIds: dupIds } = normalizeLeagueFixtures(
      targetLeague,
      fixtures,
      matches
    );
    if (dupIds.length === 0) {
      showToast(
        lang === 'es'
          ? 'No se encontraron partidos duplicados en esta liga.'
          : 'No duplicate fixtures found for this league.'
      );
      return;
    }

    setCleaningDuplicates(true);
    try {
      const { error } = await deleteFixturesByIds(dupIds);
      if (error) {
        showToast(formatSupabaseError(error, lang));
        return;
      }
      const removedSet = new Set(dupIds);
      setFixtures((prev) => prev.filter((fx) => !removedSet.has(fx.id)));
      showToast(
        lang === 'es'
          ? `Se eliminaron ${dupIds.length} partidos duplicados de ${targetLeague.name}.`
          : `Removed ${dupIds.length} duplicate fixtures from ${targetLeague.name}.`
      );
    } finally {
      setCleaningDuplicates(false);
    }
  };

  const resetSecondGameState = (defaultQuitSide = 'away') => {
    setIncludeSecondGame(false);
    setSub2HomeScore(0);
    setSub2AwayScore(0);
    setSub2ProofFile(null);
    setSub2ProofPreview('');
    setSub2ProofLink('');
    setOcr2Loading(false);
    setOcr2Status('');
    setOcr2Meta(null);
    setSub2EarlyQuit(false);
    setSub2QuitSide(defaultQuitSide);
    setSub2QuitMinute('45');
  };

  const applyFixtureSelection = (fx) => {
    const defaultQuitSide =
      currentUser && fx.homeId === currentUser.id
        ? 'away'
        : currentUser && fx.awayId === currentUser.id
          ? 'home'
          : 'away';
    const defaultReturnQuitSide =
      currentUser && fx.homeId === currentUser.id
        ? 'home'
        : currentUser && fx.awayId === currentUser.id
          ? 'away'
          : 'away';
    setSubHomeId(fx.homeId);
    setSubAwayId(fx.awayId);
    setSubGw(fx.gw);
    setSubHomeScore(0);
    setSubAwayScore(0);
    setOcrStatus('');
    setOcrMeta(null);
    setSubEarlyQuit(false);
    setSubQuitSide(defaultQuitSide);
    setSubQuitMinute('45');
    resetSecondGameState(defaultReturnQuitSide);
  };

  const openSubmitForFixture = (fx) => {
    if (isLeagueCompleted) {
      showToast(
        lang === 'es'
          ? 'Este torneo ya finalizó — el envío de nuevos resultados está cerrado.'
          : 'This tournament is completed — new match submissions are closed.'
      );
      return;
    }
    if (!isRegisteredUser) {
      showToast(
        lang === 'es'
          ? 'Inicia sesión con una cuenta registrada para enviar resultados.'
          : 'Please sign in as a registered user to submit results.'
      );
      if (isSupabaseConfigured) {
        setShowAuthModal(true);
      }
      return;
    }
    if (!fx) {
      showToast(lang === 'es' ? 'No hay partidos pendientes.' : 'No unplayed fixtures left.');
      return;
    }
    applyFixtureSelection(fx);
    setSubProofFile(null);
    setSubProofPreview('');
    setSubProofLink('');
    setSubUploadIp('');
    setSubUploadTimestamp('');
    setSubFixtureLocked(true);
    setSubmitReturnTab(activeTab === 'submit' ? 'pending' : activeTab);
    setActiveTab('submit');
  };

  const handleSelectTab = (tab) => {
    if (tab === 'submit') {
      setSubFixtureLocked(false);
      const myPending = currentUser
        ? unplayedFixtures.filter(
            (fx) => fx.homeId === currentUser.id || fx.awayId === currentUser.id
          )
        : unplayedFixtures;
      const pool = isAdmin
        ? unplayedFixtures
        : myPending.length > 0
          ? myPending
          : unplayedFixtures;
      const matchesCurrent = pool.some(
        (fx) =>
          Number(fx.gw) === Number(subGw) &&
          fx.homeId === subHomeId &&
          fx.awayId === subAwayId
      );
      if (!matchesCurrent && pool[0]) {
        applyFixtureSelection(pool[0]);
      }
    }
    setActiveTab(tab);
  };

  const prepareScreenshotForOcr = (dataUrl) =>
    new Promise((resolve) => {
      if (!dataUrl || dataUrl.length < 1_800_000) {
        resolve(dataUrl);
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
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });

  const runScoreOcrForFixture = async ({
    targetDataUrl,
    homeId,
    awayId,
    setLoading,
    setMeta,
    setStatus,
    setHomeScore,
    setAwayScore,
  }) => {
    if (!aiOcrEnabled) return;
    if (!targetDataUrl || !targetDataUrl.startsWith('data:image/')) {
      setMeta({ error: true });
      setStatus(
        lang === 'es'
          ? 'Sube una imagen (PNG, JPG o WEBP) del marcador primero.'
          : 'Please upload a screenshot image (PNG, JPG, or WEBP) first.'
      );
      return;
    }

    setLoading(true);
    setMeta(null);
    setStatus(
      lang === 'es'
        ? 'Analizando captura del partido con IA...'
        : 'Analyzing match scoreboard screenshot with AI...'
    );

    try {
      const optimizedImageDataUrl = await prepareScreenshotForOcr(targetDataUrl);
      const response = await fetch('/api/ocr-score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: optimizedImageDataUrl,
          homePlayer: getMember(homeId)?.gamertag || 'Home',
          awayPlayer: getMember(awayId)?.gamertag || 'Away',
          homeClub: league.teamNames?.[homeId] || '',
          awayClub: league.teamNames?.[awayId] || '',
          game: league.game || 'EA Sports FC 27',
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMeta({ error: true });
        setStatus(
          data?.error ||
            (lang === 'es'
              ? 'No se pudo leer el marcador automáticamente. Ingresa los goles manualmente.'
              : 'Could not read the score automatically. Please enter the score manually.')
        );
        return;
      }

      const h = Math.min(99, Math.max(0, Number(data.homeScore) || 0));
      const a = Math.min(99, Math.max(0, Number(data.awayScore) || 0));
      setHomeScore(h);
      setAwayScore(a);
      setMeta({
        confidence: data.confidence,
        detectedHomeTeam: data.detectedHomeTeam,
        detectedAwayTeam: data.detectedAwayTeam,
        matchesExpectedFixture: data.matchesExpectedFixture,
        notes: data.notes,
        error: false,
      });
      setStatus(
        data.matchesExpectedFixture === false
          ? lang === 'es'
            ? `Marcador leído (${h} - ${a}), pero la captura puede no coincidir con este partido. Verifica antes de enviar.`
            : `Read score (${h} - ${a}), but screenshot may not match this scheduled game. Please verify before submitting.`
          : lang === 'es'
            ? `Marcador detectado por IA: ${h} - ${a}. Verifica antes de enviar.`
            : `AI detected score: ${h} - ${a}. Please verify before submitting.`
      );
    } catch {
      setMeta({ error: true });
      setStatus(
        lang === 'es'
          ? 'Error de conexión al analizar la imagen. Ingresa el marcador manualmente.'
          : 'Network error while analyzing screenshot. You can still enter the score manually.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAutoDetectOCR = async (imageDataUrlOverride = null) => {
    await runScoreOcrForFixture({
      targetDataUrl: imageDataUrlOverride || subProofPreview,
      homeId: subHomeId,
      awayId: subAwayId,
      setLoading: setOcrLoading,
      setMeta: setOcrMeta,
      setStatus: setOcrStatus,
      setHomeScore: setSubHomeScore,
      setAwayScore: setSubAwayScore,
    });
  };

  const handleAutoDetectOCR2 = async (imageDataUrlOverride = null) => {
    if (!pairedSecondFixture) return;
    await runScoreOcrForFixture({
      targetDataUrl: imageDataUrlOverride || sub2ProofPreview,
      homeId: pairedSecondFixture.homeId,
      awayId: pairedSecondFixture.awayId,
      setLoading: setOcr2Loading,
      setMeta: setOcr2Meta,
      setStatus: setOcr2Status,
      setHomeScore: setSub2HomeScore,
      setAwayScore: setSub2AwayScore,
    });
  };

  const openProofViewer = (match, list = []) => {
    if (!match) return;
    const matchLeague = leagues.find((lg) => lg.id === match.leagueId);
    const isMemberOfMatchLeague = Boolean(
      isAdmin ||
        (currentUser &&
          Array.isArray(matchLeague?.memberIds) &&
          matchLeague.memberIds.includes(currentUser.id))
    );
    if (!isMemberOfMatchLeague) {
      showToast(
        lang === 'es'
          ? 'Inicia sesión como miembro de esta liga para revisar las pruebas.'
          : 'Sign in as a member of this league to review match proof and media.'
      );
      if (isSupabaseConfigured && !supabaseUser) {
        setShowAuthModal(true);
      }
      return;
    }
    setProofViewerList(Array.isArray(list) && list.length > 0 ? list : [match]);
    setProofViewerMatch(match);
    if (match.proofLoaded === false) {
      void ensureSingleMatchProofLoaded(match);
    }
  };

  const processProofUpload = (
    file,
    { setFile, setStatus, setMeta, setPreview, onImageReady }
  ) => {
    if (!file) return;
    setFile(file);
    setStatus('');
    setMeta(null);

    // Capture upload IP & server timestamp when the proof file is uploaded
    fetchClientUploadMeta().then(({ ip, timestamp }) => {
      if (ip) setSubUploadIp(ip);
      if (timestamp) setSubUploadTimestamp(timestamp);
    });

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = async () => {
        const rawDataUrl = String(reader.result || '');
        const optimizedUrl = await compressProofImageDataUrl(rawDataUrl);
        setPreview(optimizedUrl);
        if (optimizedUrl && aiOcrEnabled) {
          onImageReady(optimizedUrl);
        }
      };
      reader.readAsDataURL(file);
    } else if (file.type.startsWith('video/')) {
      const maxVideoBytes = 2 * 1024 * 1024;
      if (file.size > maxVideoBytes) {
        setPreview('');
        showToast(
          lang === 'es'
            ? 'El video supera 2 MB. Para ahorrar ancho de banda, pega un enlace de YouTube, Twitch o clip.'
            : 'Video exceeds 2 MB. To save bandwidth, paste a YouTube, Twitch, or clip link instead.'
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setPreview(String(reader.result || ''));
      };
      reader.readAsDataURL(file);
    } else {
      setPreview('');
    }
  };

  const handleProofFileChange = (e) => {
    processProofUpload(e.target.files?.[0], {
      setFile: setSubProofFile,
      setStatus: setOcrStatus,
      setMeta: setOcrMeta,
      setPreview: setSubProofPreview,
      onImageReady: (dataUrl) => handleAutoDetectOCR(dataUrl),
    });
  };

  const handleSecondProofFileChange = (e) => {
    processProofUpload(e.target.files?.[0], {
      setFile: setSub2ProofFile,
      setStatus: setOcr2Status,
      setMeta: setOcr2Meta,
      setPreview: setSub2ProofPreview,
      onImageReady: (dataUrl) => handleAutoDetectOCR2(dataUrl),
    });
  };

  const handleSubmitMatch = async (e) => {
    e.preventDefault();
    if (submittingMatchRef.current) return;
    if (isLeagueCompleted) {
      showToast(
        lang === 'es'
          ? 'Este torneo ya finalizó — no se pueden enviar nuevos resultados.'
          : 'This tournament is completed — new match submissions are closed.'
      );
      return;
    }
    if (!isRegisteredUser) {
      showToast(
        lang === 'es'
          ? 'Debes iniciar sesión como usuario registrado para enviar resultados.'
          : 'You must be logged in as a registered user to submit results.'
      );
      if (isSupabaseConfigured) {
        setShowAuthModal(true);
      }
      return;
    }
    const alreadySubmitted = matches.some(
      (mt) =>
        mt.leagueId === league.id &&
        Number(mt.gw) === Number(subGw) &&
        ((mt.homeId === subHomeId && mt.awayId === subAwayId) ||
          (mt.homeId === subAwayId && mt.awayId === subHomeId))
    );
    if (alreadySubmitted) {
      showToast(
        lang === 'es' ? 'Este partido ya fue enviado.' : 'This match has already been submitted.'
      );
      return;
    }
    if (!subProofFile && !subProofLink.trim()) {
      showToast(
        lang === 'es'
          ? 'Debes subir una foto/video o enlace para el Partido 1.'
          : 'Proof required: upload a photo/video or stream link for Game 1.'
      );
      return;
    }

    const rawProofUrl =
      subProofPreview ||
      subProofLink.trim() ||
      `https://placehold.co/800x450/0f172a/10b981?text=${encodeURIComponent(
        `${getMember(subHomeId)?.gamertag} ${subHomeScore}-${subAwayScore} ${getMember(subAwayId)?.gamertag}`
      )}`;

    const proofUrl = sanitizeProofUrl(rawProofUrl);
    if (!proofUrl) {
      showToast(
        lang === 'es'
          ? 'Enlace de evidencia inválido (usa https:// o sube una imagen).'
          : 'Invalid proof link (use https:// or upload an image).'
      );
      return;
    }

    const submittingSecond = Boolean(includeSecondGame && pairedSecondFixture);
    let proof2Url = '';
    if (submittingSecond) {
      const secondAlreadySubmitted = matches.some(
        (mt) =>
          mt.leagueId === league.id &&
          Number(mt.gw) === Number(pairedSecondFixture.gw) &&
          ((mt.homeId === pairedSecondFixture.homeId &&
            mt.awayId === pairedSecondFixture.awayId) ||
            (mt.homeId === pairedSecondFixture.awayId &&
              mt.awayId === pairedSecondFixture.homeId))
      );
      if (secondAlreadySubmitted) {
        showToast(
          lang === 'es'
            ? 'El Partido 2 ya fue enviado anteriormente.'
            : 'Game 2 has already been submitted.'
        );
        return;
      }
      if (!sub2ProofFile && !sub2ProofLink.trim()) {
        showToast(
          lang === 'es'
            ? 'Sube también la foto/video o enlace del Partido 2 (o desactiva la opción de Partido 2).'
            : 'Please upload proof for Game 2 as well (or toggle Game 2 off).'
        );
        return;
      }
      const rawProof2Url =
        sub2ProofPreview ||
        sub2ProofLink.trim() ||
        `https://placehold.co/800x450/0f172a/10b981?text=${encodeURIComponent(
          `${getMember(pairedSecondFixture.homeId)?.gamertag} ${sub2HomeScore}-${sub2AwayScore} ${getMember(pairedSecondFixture.awayId)?.gamertag}`
        )}`;
      proof2Url = sanitizeProofUrl(rawProof2Url);
      if (!proof2Url) {
        showToast(
          lang === 'es'
            ? 'Enlace de evidencia inválido para el Partido 2.'
            : 'Invalid proof link for Game 2 (use https:// or upload an image).'
        );
        return;
      }
    }

    let finalHomeScore = Number(subHomeScore);
    let finalAwayScore = Number(subAwayScore);
    let game1EarlyQuitMeta = {
      earlyQuit: false,
      quitSide: '',
      quitMinute: null,
      penaltyGoals: 0,
      adminReviewStatus: '',
    };
    if (subEarlyQuit) {
      const q1 = calculateEarlyQuitPenalty(subQuitMinute);
      if (!q1.valid) {
        showToast(
          lang === 'es'
            ? 'Ingresa un minuto válido de abandono (0–90) para el Partido 1.'
            : 'Please enter a valid quit minute (0–90) for Game 1.'
        );
        return;
      }
      const adjusted1 = applyEarlyQuitScore(
        subHomeScore,
        subAwayScore,
        subQuitSide,
        q1.penaltyGoals
      );
      finalHomeScore = adjusted1.finalHomeScore;
      finalAwayScore = adjusted1.finalAwayScore;
      game1EarlyQuitMeta = {
        earlyQuit: true,
        quitSide: subQuitSide === 'home' ? 'home' : 'away',
        quitMinute: q1.quitMinute,
        penaltyGoals: q1.penaltyGoals,
        adminReviewStatus: 'pending',
      };
    }

    let final2HomeScore = Number(sub2HomeScore);
    let final2AwayScore = Number(sub2AwayScore);
    let game2EarlyQuitMeta = {
      earlyQuit: false,
      quitSide: '',
      quitMinute: null,
      penaltyGoals: 0,
      adminReviewStatus: '',
    };
    if (submittingSecond && sub2EarlyQuit) {
      const q2 = calculateEarlyQuitPenalty(sub2QuitMinute);
      if (!q2.valid) {
        showToast(
          lang === 'es'
            ? 'Ingresa un minuto válido de abandono (0–90) para el Partido 2.'
            : 'Please enter a valid quit minute (0–90) for Game 2.'
        );
        return;
      }
      const adjusted2 = applyEarlyQuitScore(
        sub2HomeScore,
        sub2AwayScore,
        sub2QuitSide,
        q2.penaltyGoals
      );
      final2HomeScore = adjusted2.finalHomeScore;
      final2AwayScore = adjusted2.finalAwayScore;
      game2EarlyQuitMeta = {
        earlyQuit: true,
        quitSide: sub2QuitSide === 'home' ? 'home' : 'away',
        quitMinute: q2.quitMinute,
        penaltyGoals: q2.penaltyGoals,
        adminReviewStatus: 'pending',
      };
    }

    submittingMatchRef.current = true;
    setSubmittingMatch(true);
    try {
      const uploadMeta = await fetchClientUploadMeta();
      const submittedAt =
        uploadMeta.timestamp || subUploadTimestamp || new Date().toISOString();
      const uploadIp = subUploadIp || uploadMeta.ip || '';

      const newMatch = {
        id: buildDeterministicMatchId(league.id, subGw, subHomeId, subAwayId),
        leagueId: league.id,
        gw: Number(subGw),
        date: submittedAt.slice(0, 10),
        submittedAt,
        uploadIp,
        homeId: subHomeId,
        awayId: subAwayId,
        homeScore: finalHomeScore,
        awayScore: finalAwayScore,
        status: game1EarlyQuitMeta.earlyQuit
          ? 'pending'
          : league.twoPartyVerify
            ? 'pending'
            : 'approved',
        submittedBy: currentUser?.gamertag || 'Player',
        ...game1EarlyQuitMeta,
        proofUrl,
        proofLoaded: true,
      };

      const newMatch2 = submittingSecond
        ? {
            id: buildDeterministicMatchId(
              league.id,
              pairedSecondFixture.gw,
              pairedSecondFixture.homeId,
              pairedSecondFixture.awayId
            ),
            leagueId: league.id,
            gw: Number(pairedSecondFixture.gw),
            date: submittedAt.slice(0, 10),
            submittedAt,
            uploadIp,
            homeId: pairedSecondFixture.homeId,
            awayId: pairedSecondFixture.awayId,
            homeScore: final2HomeScore,
            awayScore: final2AwayScore,
            status: game2EarlyQuitMeta.earlyQuit
              ? 'pending'
              : league.twoPartyVerify
                ? 'pending'
                : 'approved',
            submittedBy: currentUser?.gamertag || 'Player',
            ...game2EarlyQuitMeta,
            proofUrl: proof2Url,
            proofLoaded: true,
          }
        : null;

      // Sort paired games in ascending GW order so two players submitting both legs
      // simultaneously always race for the exact same first DB lock (preventing split inserts).
      const orderedToSubmit = newMatch2
        ? [newMatch, newMatch2].sort((a, b) => Number(a.gw) - Number(b.gw))
        : [newMatch];

      const mergeMatchesIntoState = (incomingList) => {
        const validIncoming = (incomingList || []).filter(Boolean);
        if (validIncoming.length === 0) return;
        const applyMerge = (prev) => {
          const map = new Map(prev.map((mt) => [mt.id, mt]));
          validIncoming.forEach((mt) => {
            const existing = map.get(mt.id);
            map.set(mt.id, existing ? { ...existing, ...mt } : mt);
          });
          return Array.from(map.values()).sort(compareMatchesBySubmittedDesc);
        };
        matchesRef.current = applyMerge(matchesRef.current || []);
        setMatches((prev) => applyMerge(prev));
      };

      const savedList = [];
      let blockedDuplicate = null;
      let duplicateMatchesToSync = [];

      for (let i = 0; i < orderedToSubmit.length; i += 1) {
        const candidate = orderedToSubmit[i];
        const isPlayoff =
          league.format === 'league_playoffs' && isPlayoffMatchGw(candidate.gw);
        const maxPerPair =
          league.format !== 'bracket' && !isPlayoff
            ? league.matchLegs === 'home_away'
              ? 2
              : 1
            : null;

        const res = await submitMatchResult(candidate, {
          maxMatchesPerPair: maxPerPair,
          isPlayoffMatch: isPlayoff,
        });

        if (res.duplicate) {
          blockedDuplicate = res.existingMatch || candidate;
          duplicateMatchesToSync = Array.isArray(res.existingMatches)
            ? res.existingMatches
            : res.existingMatch
              ? [res.existingMatch]
              : [];
          break;
        }

        if (res.error) {
          if (savedList.length > 0) {
            mergeMatchesIntoState(savedList);
            showToast(
              `${lang === 'es' ? 'Partido 1 enviado, pero falló el Partido 2: ' : 'Game 1 saved, but Game 2 failed: '}${formatSupabaseError(res.error, lang)}`
            );
          } else {
            showToast(formatSupabaseError(res.error, lang));
          }
          return;
        }

        const persisted = res.data ? { ...candidate, ...res.data } : candidate;
        savedList.push(persisted);
        setCachedMatchProof(persisted.id, candidate.proofUrl);
      }

      if (savedList.length > 0) {
        mergeMatchesIntoState(savedList);
      }
      if (duplicateMatchesToSync.length > 0) {
        mergeMatchesIntoState(duplicateMatchesToSync);
      }

      if (blockedDuplicate) {
        const submitterName = blockedDuplicate.submittedBy || (lang === 'es' ? 'tu rival' : 'your opponent');
        setSubEarlyQuit(false);
        setSubQuitMinute('45');
        resetSecondGameState();
        setSubFixtureLocked(false);
        showToast(
          savedList.length > 0
            ? lang === 'es'
              ? `Se guardó 1 partido; el otro ya había sido enviado por ${submitterName} y se bloqueó el duplicado.`
              : `1 game saved; the other was already submitted by ${submitterName} so the duplicate was blocked.`
            : lang === 'es'
              ? `Este partido acaba de ser enviado por ${submitterName}. Se bloqueó el envío duplicado y se cargó el resultado actual.`
              : `This match was just submitted by ${submitterName}. Duplicate entry blocked and latest result loaded.`
        );
        setActiveTab(submitReturnTab || 'matches');
        return;
      }

      // Fire-and-forget Discord webhook broadcast with uploaded picture & winner/loser
      if (league?.discordWebhook) {
        const dispatchToDiscord = (mt) => {
          const homeMember = getMember(mt.homeId);
          const awayMember = getMember(mt.awayId);
          void notifyDiscordMatchResult({
            webhookUrl: league.discordWebhook,
            leagueName: league.name,
            season: league.season,
            gw: mt.gw,
            homePlayer: homeMember?.gamertag || mt.homeId,
            awayPlayer: awayMember?.gamertag || mt.awayId,
            homeClub: league.teamNames?.[mt.homeId] || '',
            awayClub: league.teamNames?.[mt.awayId] || '',
            homeScore: mt.homeScore,
            awayScore: mt.awayScore,
            status: mt.status,
            submittedBy: mt.submittedBy,
            proofUrl: mt.proofUrl,
            date: mt.date,
            lang,
          });
        };
        savedList.forEach(dispatchToDiscord);
      }

      const anyEarlyQuit = Boolean(
        game1EarlyQuitMeta.earlyQuit || game2EarlyQuitMeta.earlyQuit
      );
      setSubEarlyQuit(false);
      setSubQuitMinute('45');
      resetSecondGameState();
      setSubFixtureLocked(false);
      showToast(
        anyEarlyQuit
          ? lang === 'es'
            ? 'Resultado con abandono temprano enviado. Se activó una alerta para revisión de administradores.'
            : 'Early-quit result submitted with penalty goals — admin review alert triggered.'
          : savedList.length > 1
            ? league.twoPartyVerify
              ? lang === 'es'
                ? 'Ambos partidos enviados. Pendientes de confirmación del rival.'
                : 'Both matches submitted — awaiting opponent confirmation.'
              : lang === 'es'
                ? 'Ambos partidos aprobados y tabla actualizada.'
                : 'Both matches approved & standings updated!'
            : league.twoPartyVerify
              ? lang === 'es'
                ? 'Resultado enviado. Pendiente de confirmación del rival.'
                : 'Result submitted — awaiting opponent confirmation.'
              : lang === 'es'
                ? 'Resultado aprobado y tabla actualizada.'
                : 'Result approved & standings updated.'
      );
      setActiveTab(submitReturnTab || 'pending');
    } finally {
      submittingMatchRef.current = false;
      setSubmittingMatch(false);
    }
  };

  const earlyQuitAlertMatches = useMemo(
    () =>
      matches
        .filter((mt) => mt.earlyQuit && mt.adminReviewStatus === 'pending')
        .sort(compareMatchesBySubmittedDesc),
    [matches]
  );

  // Persist dismissed info-only counterpart match alerts per logged-in player
  useEffect(() => {
    if (!isRegisteredUser || !currentUser?.id || currentUser.id === 'm0') {
      setDismissedMatchAlertIds([]);
      return;
    }
    try {
      const raw = window.localStorage.getItem(
        `liga_slv_seen_match_alerts_v1:${currentUser.id}`
      );
      const parsed = raw ? JSON.parse(raw) : [];
      setDismissedMatchAlertIds(
        Array.isArray(parsed) ? parsed.map((id) => String(id)) : []
      );
    } catch {
      setDismissedMatchAlertIds([]);
    }
  }, [isRegisteredUser, currentUser?.id]);

  const handleDismissMatchAlert = (matchId) => {
    if (!matchId || !currentUser?.id || currentUser.id === 'm0') return;
    const idStr = String(matchId);
    setDismissedMatchAlertIds((prev) => {
      if (prev.includes(idStr)) return prev;
      const next = [...prev, idStr];
      try {
        window.localStorage.setItem(
          `liga_slv_seen_match_alerts_v1:${currentUser.id}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const counterpartAlertMatches = useMemo(() => {
    if (!isRegisteredUser || !currentUser?.id || currentUser.id === 'm0') {
      return [];
    }
    const userIdStr = String(currentUser.id);
    const userTagLower = String(currentUser.gamertag || '').trim().toLowerCase();
    const dismissedSet = new Set(dismissedMatchAlertIds);
    const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
    const nowMs = Date.now();

    const completedLeagueIds = new Set(
      leagues.filter((lg) => lg.status === 'completed').map((lg) => lg.id)
    );

    return matches.filter((mt) => {
      const isParticipant =
        String(mt.homeId) === userIdStr || String(mt.awayId) === userIdStr;
      if (!isParticipant) return false;

      const submitterLower = String(mt.submittedBy || '').trim().toLowerCase();
      if (userTagLower && submitterLower === userTagLower) return false;

      // Always keep pending matches visible across logins (skip closed/completed leagues)
      if (mt.status === 'pending') {
        return !completedLeagueIds.has(mt.leagueId);
      }

      // For already-approved matches, skip once acknowledged/dismissed by the player
      if (dismissedSet.has(String(mt.id))) return false;

      // Always alert in red if this player was reported as quitting early (until acknowledged)
      const isReportedQuitter = Boolean(
        mt.earlyQuit &&
          ((mt.quitSide === 'home' && String(mt.homeId) === userIdStr) ||
            (mt.quitSide === 'away' && String(mt.awayId) === userIdStr))
      );
      if (isReportedQuitter) return true;

      // Show recently submitted approved fixtures (last 14 days) so counterpart can review on login
      const ts = Date.parse(mt.submittedAt || mt.date || '');
      return Number.isFinite(ts) && nowMs - ts <= FOURTEEN_DAYS_MS;
    });
  }, [isRegisteredUser, currentUser, matches, leagues, dismissedMatchAlertIds]);

  const handleGoToAlertMatch = (mt) => {
    if (!mt?.id) return;
    setFocusedMatchId(String(mt.id));
    setFocusNonce((n) => n + 1);
    setActiveTab('matches');
    if (mt.status === 'approved') {
      handleDismissMatchAlert(mt.id);
    }
  };

  const handleConfirmMatch = async (matchId, approve) => {
    const previousMatches = matches;
    const targetMatch = matches.find((mt) => mt.id === matchId);
    const targetLeagueObj = targetMatch
      ? leagues.find((lg) => lg.id === targetMatch.leagueId)
      : null;
    if (!isAdmin && targetLeagueObj?.status === 'completed') {
      showToast(
        lang === 'es'
          ? 'Este torneo ya finalizó — solo un administrador puede modificar partidos.'
          : 'This tournament is completed — only an admin can modify matches.'
      );
      return;
    }
    const shouldClearAdminAlert = Boolean(
      approve &&
        isAdmin &&
        targetMatch?.earlyQuit &&
        targetMatch?.adminReviewStatus === 'pending'
    );
    const submittedByEncoded = shouldClearAdminAlert
      ? encodeSubmittedByWithEarlyQuit(targetMatch.submittedBy, {
          ...targetMatch,
          adminReviewStatus: 'reviewed',
        })
      : undefined;

    setMatches((prev) =>
      approve
        ? prev.map((mt) =>
            mt.id === matchId
              ? {
                  ...mt,
                  status: 'approved',
                  ...(shouldClearAdminAlert ? { adminReviewStatus: 'reviewed' } : {}),
                }
              : mt
          )
        : prev.filter((mt) => mt.id !== matchId)
    );

    const { error } = await confirmMatchResult(
      matchId,
      approve,
      submittedByEncoded ? { submittedByEncoded } : {}
    );
    if (error) {
      setMatches(previousMatches);
      showToast(formatSupabaseError(error, lang));
      return;
    }

    showToast(
      approve
        ? shouldClearAdminAlert
          ? lang === 'es'
            ? 'Partido aprobado y alerta de abandono temprano marcada como revisada.'
            : 'Match approved & early-quit admin alert cleared.'
          : lang === 'es'
            ? 'Partido aprobado y tabla actualizada.'
            : 'Match approved & standings updated!'
        : lang === 'es'
          ? 'Partido disputado y devuelto a pendientes.'
          : 'Match disputed & returned to fixtures.'
    );
  };

  const handleMarkEarlyQuitReviewed = async (mt) => {
    if (!isAdmin || !mt?.id) return;
    const previousMatches = matches;
    setMatches((prev) =>
      prev.map((item) =>
        item.id === mt.id ? { ...item, adminReviewStatus: 'reviewed' } : item
      )
    );

    const { error } = await markMatchEarlyQuitReviewed(mt);
    if (error) {
      setMatches(previousMatches);
      showToast(formatSupabaseError(error, lang));
      return;
    }

    showToast(
      lang === 'es'
        ? 'Revisión de abandono temprano completada.'
        : 'Early-quit review marked as complete.'
    );
  };

  const handleUpdateMatch = async (matchId, updates) => {
    if (!isAdmin) return false;
    const previousMatches = matches;
    const hasProofUpdate = Object.prototype.hasOwnProperty.call(updates || {}, 'proofUrl');
    const sanitizedProof = hasProofUpdate ? sanitizeProofUrl(updates.proofUrl || '') : undefined;
    if (hasProofUpdate && updates.proofUrl && !sanitizedProof) {
      showToast(
        lang === 'es'
          ? 'Imagen o enlace de prueba inválido.'
          : 'Invalid proof picture or link.'
      );
      return false;
    }

    const optimisticPatch = {
      ...(updates.leagueId ? { leagueId: updates.leagueId } : {}),
      gw: Math.max(1, Math.round(Number(updates.gw) || 1)),
      homeId: String(updates.homeId),
      awayId: String(updates.awayId),
      homeScore: Math.min(99, Math.max(0, Math.round(Number(updates.homeScore) || 0))),
      awayScore: Math.min(99, Math.max(0, Math.round(Number(updates.awayScore) || 0))),
      status: updates.status === 'approved' ? 'approved' : 'pending',
      ...(updates.date ? { date: updates.date } : {}),
      ...(hasProofUpdate ? { proofUrl: sanitizedProof, proofLoaded: true } : {}),
    };

    setMatches((prev) =>
      prev.map((mt) => (mt.id === matchId ? { ...mt, ...optimisticPatch } : mt))
    );
    setProofViewerMatch((prev) =>
      prev && prev.id === matchId ? { ...prev, ...optimisticPatch } : prev
    );
    setProofViewerList((prev) =>
      prev.map((mt) => (mt.id === matchId ? { ...mt, ...optimisticPatch } : mt))
    );

    const { data, error } = await updateMatchResult(matchId, optimisticPatch);
    if (error) {
      setMatches(previousMatches);
      showToast(formatSupabaseError(error, lang));
      return false;
    }

    if (hasProofUpdate) {
      if (sanitizedProof) {
        setCachedMatchProof(matchId, sanitizedProof);
      } else {
        invalidateCachedMatchProof(matchId);
      }
    }

    if (data) {
      // Preserve loaded proofUrl if DB update returned lightweight columns without proof_url
      const mergeUpdated = (mt) => ({
        ...mt,
        ...data,
        ...(data.proofLoaded === false
          ? { proofUrl: mt.proofUrl, proofLoaded: mt.proofLoaded }
          : {}),
      });
      setMatches((prev) => prev.map((mt) => (mt.id === matchId ? mergeUpdated(mt) : mt)));
      setProofViewerMatch((prev) => (prev && prev.id === matchId ? mergeUpdated(prev) : prev));
      setProofViewerList((prev) =>
        prev.map((mt) => (mt.id === matchId ? mergeUpdated(mt) : mt))
      );
    }

    showToast(
      lang === 'es'
        ? 'Resultado actualizado y tabla recalculada.'
        : 'Match result updated & standings recalculated.'
    );
    return true;
  };

  const handleDeleteMatch = async (matchId) => {
    if (!isAdmin) return false;
    const previousMatches = matches;
    setMatches((prev) => prev.filter((mt) => mt.id !== matchId));
    setProofViewerMatch((prev) => (prev && prev.id === matchId ? null : prev));
    setProofViewerList((prev) => prev.filter((mt) => mt.id !== matchId));
    setEditingMatch((prev) => (prev && prev.id === matchId ? null : prev));

    const { error } = await deleteMatchResult(matchId);
    if (error) {
      setMatches(previousMatches);
      showToast(formatSupabaseError(error, lang));
      return false;
    }

    showToast(
      lang === 'es'
        ? 'Envío eliminado. El partido volvió a Próximos Partidos.'
        : 'Submission deleted — fixture returned to Upcoming Fixtures.'
    );
    return true;
  };

  useEffect(() => {
    const cfg = getThemeConfig(theme);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', cfg.id);
    }
    persistTheme(cfg.id);
  }, [theme]);

  const activeTheme = useMemo(() => getThemeConfig(theme), [theme]);
  const isLight = activeTheme.isLight;
  const surfaceBg = activeTheme.surfaceClass;
  const appBg = activeTheme.canvasClass;
  const mutedText = activeTheme.mutedClass;

  const capacityPct = Math.min(
    100,
    Math.round(((league.memberIds?.length || 0) / Math.max(1, league.maxClubs || 20)) * 100)
  );

  return (
    <div className={`min-h-screen transition-colors flex flex-col md:flex-row ${appBg}`}>
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[70] px-4 py-3 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* Left Sidebar Navigation */}
      <Sidebar
        league={league}
        leagues={leagues}
        onSelectLeague={setActiveLeagueId}
        lang={lang}
        setLang={setLang}
        theme={theme}
        setTheme={setTheme}
        isLight={isLight}
        mutedText={mutedText}
        activeTab={activeTab}
        setActiveTab={handleSelectTab}
        isAdmin={isAdmin}
        isRegisteredUser={isRegisteredUser}
        currentUser={currentUser}
        setCurrentUserId={setCurrentUserId}
        pendingBadgeCount={pendingBadgeCount}
        upcomingBadgeCount={upcomingBadgeCount}
        isSupabaseConfigured={isSupabaseConfigured}
        supabaseUser={supabaseUser}
        onOpenAuthModal={() => setShowAuthModal(true)}
        onSignOut={handleSignOut}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="w-full px-3 sm:px-5 md:px-8 py-5 sm:py-6 space-y-6">
          {/* Player Counterpart Match Review & Urgent Early-Quit Alert Banner */}
          {isRegisteredUser && currentUser && counterpartAlertMatches.length > 0 && (
            <PlayerMatchAlerts
              alertMatches={counterpartAlertMatches}
              currentUser={currentUser}
              leagues={leagues}
              getMember={getMember}
              lang={lang}
              isLight={isLight}
              surfaceBg={surfaceBg}
              mutedText={mutedText}
              onGoToMatch={handleGoToAlertMatch}
              onViewProof={(mt, list) =>
                openProofViewer(mt, list || counterpartAlertMatches)
              }
              onConfirmMatch={handleConfirmMatch}
              onDismissAlert={handleDismissMatchAlert}
            />
          )}

          {/* Admin Early-Quit Review Alert Banner */}
          {isAdmin && earlyQuitAlertMatches.length > 0 && (
            <AdminEarlyQuitAlert
              flaggedMatches={earlyQuitAlertMatches}
              leagues={leagues}
              getMember={getMember}
              lang={lang}
              isLight={isLight}
              surfaceBg={surfaceBg}
              mutedText={mutedText}
              onViewProof={(mt, list) =>
                openProofViewer(mt, list || earlyQuitAlertMatches)
              }
              onEditMatch={setEditingMatch}
              onConfirmMatch={handleConfirmMatch}
              onMarkReviewed={handleMarkEarlyQuitReviewed}
            />
          )}

          {/* Admin Controls Bar, Manage Leagues Tab & Admin Modals */}
          {isAdmin && (
            <AdminControls
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              league={league}
              leagues={leagues}
              setLeagues={setLeagues}
              setActiveLeagueId={setActiveLeagueId}
              members={members}
              setMembers={setMembers}
              matches={matches}
              fixtures={fixtures}
              setMatches={setMatches}
              onGenerateFixtures={handleGenerateFixtures}
              onRemoveMemberFixtures={handleRemoveMemberFixtures}
              onRemovePlayerFromLeague={handleRemovePlayerFromLeague}
              onForfeitPlayerPoints={handleForfeitPlayerPoints}
              onRecoverRemovedPlayer={handleRecoverRemovedPlayer}
              onPurgeRemovedPlayerArchive={handlePurgeRemovedPlayerArchive}
              onViewProof={(mt, list) => openProofViewer(mt, list || [mt])}
              generatingFixtures={generatingFixtures}
              duplicateFixtureCount={duplicateFixtureIds.length}
              cleaningDuplicates={cleaningDuplicates}
              onCleanupDuplicateFixtures={handleCleanupDuplicateFixtures}
              onCompleteLeagueSeason={handleCompleteLeagueSeason}
              onReviewSeasonOutcome={(targetLg) =>
                setSeasonOutcomeLeagueId(targetLg?.id || league?.id || null)
              }
              onToggleAiOcr={handleToggleAiOcr}
              onPersistAiOcrOverride={writeAiOcrOverride}
              lang={lang}
              isLight={isLight}
              surfaceBg={surfaceBg}
              mutedText={mutedText}
              showToast={showToast}
            />
          )}

          {activeTab === 'leagues' && !isAdmin && (
            <div className={`p-8 rounded-2xl border text-center space-y-3 ${surfaceBg}`}>
              <p className="text-sm font-bold">
                {lang === 'es'
                  ? 'Se requieren permisos de administrador para gestionar ligas.'
                  : 'Admin permissions are required to manage leagues.'}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
              >
                {lang === 'es' ? 'Ir a Tabla & Panel' : 'Go to Dashboard'}
              </button>
            </div>
          )}

          {/* ==================== DASHBOARD TAB ==================== */}
          {activeTab === 'dashboard' && (
            <>
              {/* Top KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                  {league.format === 'bracket' ? (
                    <>
                      <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                        {lang === 'es' ? 'Formato del Torneo' : 'Tournament Format'}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <p className="text-sm font-black text-emerald-400">
                          {lang === 'es' ? 'Llaves (Eliminación)' : 'Knockout Bracket'}
                        </p>
                        {activeBracket?.valid && (
                          <span className="text-[11px] font-mono font-bold text-zinc-400">
                            {activeBracket.bracketSize}{' '}
                            {lang === 'es' ? 'puestos' : 'slots'}
                          </span>
                        )}
                      </div>
                      <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                        <div className={`px-2.5 py-1.5 rounded-lg border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                          <span className={`block text-[10px] ${mutedText}`}>
                            {lang === 'es' ? 'Rondas' : 'Rounds'}
                          </span>
                          <span className="font-bold">
                            {league.matchLegs === 'home_away'
                              ? lang === 'es'
                                ? 'Ida y Vuelta'
                                : 'Home & Away'
                              : lang === 'es'
                                ? '1 Partido'
                                : '1-Way'}
                          </span>
                        </div>
                        <div className={`px-2.5 py-1.5 rounded-lg border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                          <span className={`block text-[10px] ${mutedText}`}>
                            {lang === 'es' ? 'Final' : 'Final'}
                          </span>
                          <span className="font-bold text-amber-400">
                            {league.finalLegs === 'home_away'
                              ? lang === 'es'
                                ? 'Ida y Vuelta'
                                : 'Home & Away'
                              : lang === 'es'
                                ? '1 Partido'
                                : '1-Game Final'}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                          {lang === 'es' ? 'Reglas Estándar de Fútbol' : 'Standard Soccer Points'}
                        </p>
                        <span className="text-[10px] font-bold text-emerald-400">
                          {formatLeagueFormatSummary(league, lang)}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-center">
                        <div>
                          <p className="text-xl font-black text-emerald-400">3</p>
                          <p className={`text-[10px] ${mutedText}`}>
                            {lang === 'es' ? 'Gane' : 'Win'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xl font-black text-amber-400">1</p>
                          <p className={`text-[10px] ${mutedText}`}>
                            {lang === 'es' ? 'Empate' : 'Draw'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xl font-black">0</p>
                          <p className={`text-[10px] ${mutedText}`}>
                            {lang === 'es' ? 'Perdido' : 'Loss'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xl font-black text-rose-400">-1</p>
                          <p className={`text-[10px] ${mutedText}`}>No-Show</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                  <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                    {lang === 'es' ? 'Capacidad' : 'Roster Capacity'}
                  </p>
                  <div className="mt-3 flex items-end justify-between">
                    <p className="text-2xl font-black">
                      {league.memberIds.length}{' '}
                      <span className={`text-sm font-normal ${mutedText}`}>
                        / {league.maxClubs}
                      </span>
                    </p>
                    <span className="text-xs font-bold text-emerald-400">
                      {capacityPct >= 100
                        ? lang === 'es'
                          ? 'Completa'
                          : 'Full'
                        : `${capacityPct}%`}
                    </span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${capacityPct}%` }}
                    />
                  </div>
                </div>

                <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                  {!isRegisteredUser ? (
                    <div className="h-full flex flex-col justify-between gap-3">
                      <div>
                        <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                          {lang === 'es' ? 'Acceso de Jugador' : 'Player Access'}
                        </p>
                        <p className={`mt-2 text-xs leading-relaxed ${mutedText}`}>
                          {lang === 'es'
                            ? 'Inicia sesión para ver tus partidos pendientes, programar horarios y subir resultados.'
                            : 'Sign in to view pending fixtures, schedule matches, and submit scores.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          isSupabaseConfigured
                            ? setShowAuthModal(true)
                            : setCurrentUserId('m1')
                        }
                        className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        {lang === 'es' ? 'Iniciar Sesión' : 'Sign In'}
                      </button>
                    </div>
                  ) : isLeagueCompleted ? (
                    <div className="h-full flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          {lang === 'es' ? 'Temporada Finalizada' : 'Season Completed'}
                        </p>
                        <p className={`mt-2 text-xs leading-relaxed ${mutedText}`}>
                          {lang === 'es'
                            ? 'Este torneo está cerrado. No se aceptan nuevos resultados ni partidos pendientes.'
                            : 'This tournament is closed. Pending fixtures and new match submissions are locked.'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                        {lang === 'es' ? 'Mi Próximo Partido' : 'My Next Fixture'}
                      </p>
                      {myNextFixture ? (
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-black truncate">
                              {getMember(myNextFixture.homeId)?.gamertag}{' '}
                              <span className={`font-normal ${mutedText}`}>vs</span>{' '}
                              {getMember(myNextFixture.awayId)?.gamertag}
                            </p>
                            <p className={`text-[11px] ${mutedText}`}>
                              {isPlayoffMatchGw(myNextFixture.gw)
                                ? formatPlayoffRoundBadge(myNextFixture.gw, lang)
                                : lang === 'es'
                                  ? `Jornada ${myNextFixture.gw}`
                                  : `Matchday ${myNextFixture.gw}`}{' '}
                              •{' '}
                              {myNextFixture.scheduledAt
                                ? formatDateTimeInTimezone(
                                    myNextFixture.scheduledAt,
                                    viewerTimezone,
                                    lang
                                  )
                                : myNextFixture.date}
                            </p>
                            {myNextFixture.scheduledAt && (
                              <span
                                className={`mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                  myNextFixture.scheduleStatus === 'confirmed'
                                    ? 'bg-emerald-500/15 text-emerald-400'
                                    : 'bg-amber-500/15 text-amber-400'
                                }`}
                              >
                                <Clock className="w-2.5 h-2.5" />
                                {myNextFixture.scheduleStatus === 'confirmed'
                                  ? lang === 'es'
                                    ? 'Confirmado'
                                    : 'Confirmed'
                                  : lang === 'es'
                                    ? 'Horario Propuesto'
                                    : 'Time Proposed'}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {canScheduleFixture(myNextFixture) && (
                              <button
                                type="button"
                                onClick={() => handleOpenScheduleFixture(myNextFixture)}
                                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                                  isLight
                                    ? 'border-slate-300 hover:bg-slate-100'
                                    : 'border-slate-700 hover:bg-slate-800'
                                }`}
                              >
                                {myNextFixture.scheduledAt
                                  ? lang === 'es'
                                    ? 'Horario'
                                    : 'Time'
                                  : lang === 'es'
                                    ? 'Programar'
                                    : 'Schedule'}
                              </button>
                            )}
                            <button
                              onClick={() => openSubmitForFixture(myNextFixture)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                            >
                              {lang === 'es' ? 'Enviar' : 'Submit'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className={`mt-3 text-xs ${mutedText}`}>
                          {lang === 'es' ? '¡Todos los partidos completados!' : 'All fixtures completed!'}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Interactive Bracket Tree (Above Standings for pure Bracket OR once League + Playoffs has started) */}
              {(league.format === 'bracket' ||
                (league.format === 'league_playoffs' && league.playoffConfig?.started)) && (
                <TournamentBracketView
                  league={league}
                  bracket={activeBracket}
                  members={members}
                  currentUser={currentUser}
                  isAdmin={isAdmin}
                  lang={lang}
                  isLight={isLight}
                  surfaceBg={surfaceBg}
                  mutedText={mutedText}
                  onSelectMember={(memberId) => {
                    setInspectMemberId(memberId);
                    setStatsTab('ratings');
                  }}
                  onSubmitFixture={openSubmitForFixture}
                  onOpenSchedule={handleOpenScheduleFixture}
                  onGenerateFixtures={handleGenerateFixtures}
                  onCompleteLeague={handleCompleteLeagueSeason}
                  onStartPlayoffs={handleStartPlayoffs}
                  onUnlockPlayoffs={handleUnlockPlayoffs}
                  onTogglePlayoffSeedingMode={handleTogglePlayoffSeedingMode}
                />
              )}

              {/* Active Tournament Standings Table — strictly isolated per tournament */}
              {dashboardStandingsList.map((entry) => (
                <StandingsTable
                  key={entry.league.id}
                  standings={entry.standings}
                  leagueTitle={entry.league.name}
                  leagueSeason={entry.league.season}
                  leagueStatus={entry.league.status}
                  isActiveLeague
                  isHybridPlayoffs={entry.league.format === 'league_playoffs'}
                  playoffQualification={activeBracket?.qualification || null}
                  currentUserId={currentUser?.id || null}
                  onOpenSeasonOutcome={
                    entry.league.format !== 'bracket'
                      ? () => setSeasonOutcomeLeagueId(entry.league.id)
                      : null
                  }
                  lang={lang}
                  isLight={isLight}
                  surfaceBg={surfaceBg}
                  mutedText={mutedText}
                  onInspectMember={(memberId) => {
                    setInspectMemberId(memberId);
                    setStatsTab('ratings');
                  }}
                />
              ))}

              {/* Live Projected Playoff Picture (Shown below Standings during League + Playoffs Regular Season) */}
              {league.format === 'league_playoffs' && !league.playoffConfig?.started && (
                <TournamentBracketView
                  league={league}
                  bracket={activeBracket}
                  members={members}
                  currentUser={currentUser}
                  isAdmin={isAdmin}
                  lang={lang}
                  isLight={isLight}
                  surfaceBg={surfaceBg}
                  mutedText={mutedText}
                  onSelectMember={(memberId) => {
                    setInspectMemberId(memberId);
                    setStatsTab('ratings');
                  }}
                  onSubmitFixture={openSubmitForFixture}
                  onOpenSchedule={handleOpenScheduleFixture}
                  onGenerateFixtures={handleGenerateFixtures}
                  onCompleteLeague={handleCompleteLeagueSeason}
                  onStartPlayoffs={handleStartPlayoffs}
                  onUnlockPlayoffs={handleUnlockPlayoffs}
                  onTogglePlayoffSeedingMode={handleTogglePlayoffSeedingMode}
                />
              )}

              {/* Submitted Matches & Proof / Media Review (Collapsible) */}
              <SubmittedMatchesReview
                leagues={leagues}
                activeLeague={league}
                matches={matches}
                currentUser={currentUser}
                isAdmin={isAdmin}
                isRegisteredUser={isRegisteredUser}
                getMember={getMember}
                viewerTimezone={viewerTimezone}
                lang={lang}
                isLight={isLight}
                surfaceBg={surfaceBg}
                mutedText={mutedText}
                onInspectProof={openProofViewer}
                onConfirmMatch={handleConfirmMatch}
                onEditMatch={isAdmin ? setEditingMatch : undefined}
                onDeleteMatch={isAdmin ? handleDeleteMatch : undefined}
                onOpenAuthModal={() =>
                  isSupabaseConfigured ? setShowAuthModal(true) : setCurrentUserId('m1')
                }
                mode="dashboard"
              />
            </>
          )}

          {/* ==================== PENDING GAMES TAB ==================== */}
          {activeTab === 'pending' &&
            (isLeagueCompleted ? (
              <div className={`max-w-lg mx-auto p-6 rounded-2xl border text-center space-y-4 ${surfaceBg}`}>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-black">
                    {lang === 'es'
                      ? 'Torneo Finalizado — Envíos Cerrados'
                      : 'Tournament Completed — Submissions Closed'}
                  </h2>
                  <p className={`text-xs ${mutedText}`}>
                    {lang === 'es'
                      ? 'Esta temporada ya cerró. No se pueden enviar nuevos resultados ni jugar partidos pendientes.'
                      : 'This season is closed. New match submissions and pending fixtures are locked.'}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    {lang === 'es' ? 'Ver Tabla Final' : 'View Final Standings'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('matches')}
                    className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                      isLight ? 'border-slate-300' : 'border-slate-700'
                    }`}
                  >
                    {lang === 'es' ? 'Ver Pruebas y Partidos' : 'View Matches & Proof'}
                  </button>
                </div>
              </div>
            ) : isRegisteredUser ? (
              <PendingGamesPanel
                standalone
                currentUser={currentUser}
                isAdmin={isAdmin}
                isRegisteredUser={isRegisteredUser}
                pendingMatches={pendingMatches}
                unplayedFixtures={unplayedFixtures}
                getMember={getMember}
                viewerTimezone={viewerTimezone}
                lang={lang}
                isLight={isLight}
                surfaceBg={surfaceBg}
                mutedText={mutedText}
                onViewProof={(mt) => openProofViewer(mt, pendingMatches)}
                onConfirmMatch={handleConfirmMatch}
                onEditMatch={isAdmin ? setEditingMatch : undefined}
                onOpenSubmitForFixture={openSubmitForFixture}
                onOpenScheduleFixture={handleOpenScheduleFixture}
              />
            ) : (
              <div className={`max-w-lg mx-auto p-6 rounded-2xl border text-center space-y-4 ${surfaceBg}`}>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-black">
                    {lang === 'es'
                      ? 'Inicio de sesión requerido'
                      : 'Registered User Sign-In Required'}
                  </h2>
                  <p className={`text-xs ${mutedText}`}>
                    {lang === 'es'
                      ? 'Inicia sesión para ver y confirmar tus partidos pendientes.'
                      : 'Sign in with your account to view and confirm your pending games.'}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      isSupabaseConfigured
                        ? setShowAuthModal(true)
                        : setCurrentUserId('m1')
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {lang === 'es' ? 'Iniciar Sesión' : 'Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                      isLight ? 'border-slate-300' : 'border-slate-700'
                    }`}
                  >
                    {lang === 'es' ? 'Volver al Panel' : 'Back to Dashboard'}
                  </button>
                </div>
              </div>
            ))}

          {/* ==================== UPCOMING FIXTURES TAB ==================== */}
          {activeTab === 'fixtures' &&
            (isLeagueCompleted ? (
              <div className={`max-w-lg mx-auto p-6 rounded-2xl border text-center space-y-4 ${surfaceBg}`}>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-black">
                    {lang === 'es'
                      ? 'Torneo Finalizado — Calendario Cerrado'
                      : 'Tournament Completed — Schedule Closed'}
                  </h2>
                  <p className={`text-xs ${mutedText}`}>
                    {lang === 'es'
                      ? 'Esta temporada ya fue completada. Ya no hay partidos pendientes por programar ni jugar.'
                      : 'This season has been completed. There are no upcoming fixtures open for scheduling or play.'}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    {lang === 'es' ? 'Ver Tabla Final' : 'View Final Standings'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('matches')}
                    className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                      isLight ? 'border-slate-300' : 'border-slate-700'
                    }`}
                  >
                    {lang === 'es' ? 'Ver Pruebas y Partidos' : 'View Matches & Proof'}
                  </button>
                </div>
              </div>
            ) : isRegisteredUser ? (
              <div className={`p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-bold text-base flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-emerald-400" />
                    {lang === 'es'
                      ? `Próximos Partidos (${filteredFixtures.length})`
                      : `Upcoming Fixtures (${filteredFixtures.length})`}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    {!upcomingCollapsed && (
                      <>
                        <select
                          value={fixturePlayerFilter}
                          aria-label={lang === 'es' ? 'Filtrar jugador' : 'Filter player'}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setFixturePlayerFilter(nextVal);
                            if (nextVal !== 'all' && nextVal === fixtureOpponentFilter) {
                              setFixtureOpponentFilter('all');
                            }
                          }}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                            isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
                          }`}
                        >
                          <option value="all">
                            {lang === 'es' ? 'Todos los Jugadores' : 'All Players'}
                          </option>
                          {league.memberIds.map((id) => {
                            const m = getMember(id);
                            return m ? (
                              <option key={id} value={id}>
                                {m.gamertag}
                              </option>
                            ) : null;
                          })}
                        </select>

                        <span className={`text-[11px] font-black uppercase ${mutedText}`}>vs</span>

                        <select
                          value={fixtureOpponentFilter}
                          aria-label={lang === 'es' ? 'Seleccionar rival' : 'Select opponent'}
                          onChange={(e) => setFixtureOpponentFilter(e.target.value)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                            isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
                          }`}
                        >
                          <option value="all">
                            {lang === 'es' ? 'Cualquier Rival' : 'Any Opponent'}
                          </option>
                          {league.memberIds
                            .filter((id) => id !== fixturePlayerFilter)
                            .map((id) => {
                              const m = getMember(id);
                              return m ? (
                                <option key={id} value={id}>
                                  {m.gamertag}
                                </option>
                              ) : null;
                            })}
                        </select>

                        {(fixturePlayerFilter !== 'all' || fixtureOpponentFilter !== 'all') && (
                          <button
                            type="button"
                            onClick={() => {
                              setFixturePlayerFilter('all');
                              setFixtureOpponentFilter('all');
                            }}
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
                              isLight
                                ? 'border-slate-300 text-slate-600 hover:bg-slate-100'
                                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {lang === 'es' ? 'Todos' : 'Clear'}
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setUpcomingCollapsed((prev) => !prev)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
                        isLight
                          ? 'border-slate-300 text-slate-600 hover:bg-slate-100'
                          : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {upcomingCollapsed ? (
                        <>
                          <ChevronDown className="w-3.5 h-3.5" />
                          {lang === 'es' ? 'Mostrar' : 'Expand'}
                        </>
                      ) : (
                        <>
                          <ChevronUp className="w-3.5 h-3.5" />
                          {lang === 'es' ? 'Minimizar' : 'Minimize'}
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {upcomingCollapsed ? (
                  <p className={`text-xs ${mutedText}`}>
                    {lang === 'es'
                      ? `${filteredFixtures.length} partidos visibles de ${unplayedFixtures.length} pendientes. Haz clic en Mostrar para ver la lista.`
                      : `${filteredFixtures.length} matching fixtures out of ${unplayedFixtures.length} unplayed. Click Expand to view the full list.`}
                  </p>
                ) : filteredFixtures.length === 0 ? (
                  <p className={`text-xs ${mutedText}`}>
                    {lang === 'es'
                      ? 'No hay partidos pendientes para este filtro.'
                      : 'No upcoming fixtures for this filter.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredFixtures.map((fx) => {
                      const canSchedule = canScheduleFixture(fx);
                      const opponentProposed =
                        fx.scheduleStatus === 'proposed' &&
                        Boolean(fx.scheduledAt) &&
                        fx.scheduledBy &&
                        fx.scheduledBy !== currentUser?.gamertag;
                      return (
                        <div
                          key={fx.id}
                          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                            isLight
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-slate-950/60 border-slate-800'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-bold flex items-center gap-1.5 flex-wrap">
                              <span>{getMember(fx.homeId)?.gamertag}</span>{' '}
                              <Flag country={getMember(fx.homeId)?.country} />
                              <span className={`text-xs font-normal ${mutedText}`}>vs</span>
                              <span>{getMember(fx.awayId)?.gamertag}</span>{' '}
                              <Flag country={getMember(fx.awayId)?.country} />
                            </p>
                            <p className={`text-[11px] flex items-center gap-1.5 flex-wrap ${mutedText}`}>
                              <span>
                                {isPlayoffMatchGw(fx.gw)
                                  ? formatPlayoffRoundBadge(fx.gw, lang)
                                  : lang === 'es'
                                    ? `Jornada ${fx.gw}`
                                    : `Matchday ${fx.gw}`}{' '}
                                •{' '}
                                {fx.scheduledAt
                                  ? formatDateTimeInTimezone(
                                      fx.scheduledAt,
                                      viewerTimezone,
                                      lang
                                    )
                                  : fx.date}
                              </span>
                              {fx.scheduledAt && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                    fx.scheduleStatus === 'confirmed'
                                      ? 'bg-emerald-500/15 text-emerald-400'
                                      : 'bg-amber-500/15 text-amber-400'
                                  }`}
                                >
                                  {fx.scheduleStatus === 'confirmed'
                                    ? lang === 'es'
                                      ? 'Confirmado'
                                      : 'Confirmed'
                                    : lang === 'es'
                                      ? `Propuesto por ${fx.scheduledBy}`
                                      : `Proposed by ${fx.scheduledBy}`}
                                </span>
                              )}
                            </p>
                            {fx.scheduleNote && (
                              <p className={`text-[10px] italic truncate ${mutedText}`}>
                                &ldquo;{fx.scheduleNote}&rdquo;
                              </p>
                            )}
                          </div>
                          {isRegisteredUser && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {canSchedule && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenScheduleFixture(fx)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                                    opponentProposed
                                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-400 hover:bg-amber-500/25'
                                      : isLight
                                        ? 'border-slate-300 text-slate-700 hover:bg-slate-200'
                                        : 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                  }`}
                                >
                                  <Clock className="w-3 h-3" />
                                  {opponentProposed
                                    ? lang === 'es'
                                      ? 'Confirmar'
                                      : 'Confirm / Edit'
                                    : fx.scheduledAt
                                      ? lang === 'es'
                                        ? 'Reprogramar'
                                        : 'Reschedule'
                                      : lang === 'es'
                                        ? 'Programar'
                                        : 'Schedule'}
                                </button>
                              )}
                              <button
                                onClick={() => openSubmitForFixture(fx)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white text-xs font-bold transition-colors"
                              >
                                {lang === 'es' ? 'Enviar' : 'Submit'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className={`max-w-lg mx-auto p-6 rounded-2xl border text-center space-y-4 ${surfaceBg}`}>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-black">
                    {lang === 'es'
                      ? 'Inicio de sesión requerido'
                      : 'Registered User Sign-In Required'}
                  </h2>
                  <p className={`text-xs ${mutedText}`}>
                    {lang === 'es'
                      ? 'Inicia sesión para ver el calendario de próximos partidos y programar horarios.'
                      : 'Sign in with your account to view upcoming fixtures and schedule games.'}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      isSupabaseConfigured
                        ? setShowAuthModal(true)
                        : setCurrentUserId('m1')
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {lang === 'es' ? 'Iniciar Sesión' : 'Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                      isLight ? 'border-slate-300' : 'border-slate-700'
                    }`}
                  >
                    {lang === 'es' ? 'Volver al Panel' : 'Back to Dashboard'}
                  </button>
                </div>
              </div>
            ))}

          {/* ==================== MATCHES & PROOF REVIEW TAB ==================== */}
          {activeTab === 'matches' && (
            <SubmittedMatchesReview
              leagues={leagues}
              activeLeague={league}
              matches={matches}
              currentUser={currentUser}
              isAdmin={isAdmin}
              isRegisteredUser={isRegisteredUser}
              getMember={getMember}
              viewerTimezone={viewerTimezone}
              lang={lang}
              isLight={isLight}
              surfaceBg={surfaceBg}
              mutedText={mutedText}
              onInspectProof={openProofViewer}
              onConfirmMatch={handleConfirmMatch}
              onEditMatch={isAdmin ? setEditingMatch : undefined}
              onDeleteMatch={isAdmin ? handleDeleteMatch : undefined}
              onOpenAuthModal={() =>
                isSupabaseConfigured ? setShowAuthModal(true) : setCurrentUserId('m1')
              }
              focusedMatchId={focusedMatchId}
              focusNonce={focusNonce}
              mode="tab"
            />
          )}

          {/* ==================== SUBMIT RESULT TAB ==================== */}
          {activeTab === 'submit' &&
            (isLeagueCompleted ? (
              <div className={`max-w-lg mx-auto p-6 rounded-2xl border text-center space-y-4 ${surfaceBg}`}>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-black">
                    {lang === 'es'
                      ? 'Torneo Finalizado — Envíos Bloqueados'
                      : 'Tournament Completed — Submissions Locked'}
                  </h2>
                  <p className={`text-xs ${mutedText}`}>
                    {lang === 'es'
                      ? 'Esta temporada ya fue completada y no acepta nuevos resultados.'
                      : 'This season has been completed and no longer accepts new match results.'}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    {lang === 'es' ? 'Volver al Panel' : 'Back to Dashboard'}
                  </button>
                </div>
              </div>
            ) : isRegisteredUser ? (
              <SubmitResultView
                league={league}
                lang={lang}
                isLight={isLight}
                surfaceBg={surfaceBg}
                mutedText={mutedText}
                unplayedFixtures={unplayedFixtures}
                currentUser={currentUser}
                isAdmin={isAdmin}
                fixtureLocked={subFixtureLocked}
                aiOcrEnabled={aiOcrEnabled}
                getMember={getMember}
                subHomeId={subHomeId}
                subAwayId={subAwayId}
                subGw={subGw}
                subHomeScore={subHomeScore}
                setSubHomeScore={setSubHomeScore}
                subAwayScore={subAwayScore}
                setSubAwayScore={setSubAwayScore}
                subProofFile={subProofFile}
                subProofPreview={subProofPreview}
                subProofLink={subProofLink}
                setSubProofLink={setSubProofLink}
                ocrLoading={ocrLoading}
                ocrStatus={ocrStatus}
                ocrMeta={ocrMeta}
                subEarlyQuit={subEarlyQuit}
                setSubEarlyQuit={setSubEarlyQuit}
                subQuitSide={subQuitSide}
                setSubQuitSide={setSubQuitSide}
                subQuitMinute={subQuitMinute}
                setSubQuitMinute={setSubQuitMinute}
                pairedSecondFixture={pairedSecondFixture}
                includeSecondGame={includeSecondGame}
                setIncludeSecondGame={setIncludeSecondGame}
                sub2HomeScore={sub2HomeScore}
                setSub2HomeScore={setSub2HomeScore}
                sub2AwayScore={sub2AwayScore}
                setSub2AwayScore={setSub2AwayScore}
                sub2ProofFile={sub2ProofFile}
                sub2ProofPreview={sub2ProofPreview}
                sub2ProofLink={sub2ProofLink}
                setSub2ProofLink={setSub2ProofLink}
                ocr2Loading={ocr2Loading}
                ocr2Status={ocr2Status}
                ocr2Meta={ocr2Meta}
                sub2EarlyQuit={sub2EarlyQuit}
                setSub2EarlyQuit={setSub2EarlyQuit}
                sub2QuitSide={sub2QuitSide}
                setSub2QuitSide={setSub2QuitSide}
                sub2QuitMinute={sub2QuitMinute}
                setSub2QuitMinute={setSub2QuitMinute}
                onSelectFixture={applyFixtureSelection}
                onProofFileChange={handleProofFileChange}
                onAutoDetectOCR={handleAutoDetectOCR}
                onSecondProofFileChange={handleSecondProofFileChange}
                onAutoDetectOCR2={handleAutoDetectOCR2}
                onSubmitMatch={handleSubmitMatch}
                submittingMatch={submittingMatch}
                onBack={() => {
                  setSubEarlyQuit(false);
                  setSubQuitMinute('45');
                  resetSecondGameState();
                  setSubFixtureLocked(false);
                  setActiveTab(submitReturnTab || 'pending');
                }}
              />
            ) : (
              <div className={`max-w-lg mx-auto p-6 rounded-2xl border text-center space-y-4 ${surfaceBg}`}>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-black">
                    {lang === 'es'
                      ? 'Inicio de sesión requerido'
                      : 'Registered User Sign-In Required'}
                  </h2>
                  <p className={`text-xs ${mutedText}`}>
                    {lang === 'es'
                      ? 'Solo los usuarios registrados que hayan iniciado sesión pueden enviar resultados de partidos.'
                      : 'Submit Results is only available when you are signed in with a registered account.'}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      isSupabaseConfigured
                        ? setShowAuthModal(true)
                        : setCurrentUserId('m1')
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {lang === 'es' ? 'Iniciar Sesión' : 'Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                      isLight ? 'border-slate-300' : 'border-slate-700'
                    }`}
                  >
                    {lang === 'es' ? 'Volver al Panel' : 'Back to Dashboard'}
                  </button>
                </div>
              </div>
            ))}

          {/* ==================== TROPHY CASE & AWARDS TAB ==================== */}
          {activeTab === 'awards' && (
            <TrophyCaseView
              leagues={leagues}
              activeLeague={league}
              matches={matches}
              members={members}
              customAwards={customAwards}
              trophyCaseData={trophyCaseData}
              isAdmin={isAdmin}
              currentUser={currentUser}
              lang={lang}
              isLight={isLight}
              surfaceBg={surfaceBg}
              mutedText={mutedText}
              onInspectMember={(memberId) => {
                setInspectMemberId(memberId);
                setStatsTab('achievements');
              }}
              onViewProof={(mt) => openProofViewer(mt, [mt])}
              onCreateCustomAward={handleCreateCustomAward}
              onDeleteCustomAward={handleDeleteCustomAward}
              onCompleteLeagueSeason={handleCompleteLeagueSeason}
              onSelectLeague={setActiveLeagueId}
            />
          )}

          {/* ==================== HOW IT WORKS / RULES TAB ==================== */}
          {activeTab === 'rules' && (
            <HowItWorks
              lang={lang}
              isLight={isLight}
              surfaceBg={surfaceBg}
              mutedText={mutedText}
            />
          )}

          {/* ==================== ABOUT & LEGAL TAB ==================== */}
          {activeTab === 'about' && (
            <AboutView
              league={league}
              lang={lang}
              isLight={isLight}
              surfaceBg={surfaceBg}
              mutedText={mutedText}
            />
          )}

          {/* ==================== MEMBERS TAB ==================== */}
          {activeTab === 'members' && (
            <MembersDirectory
              members={members}
              standings={standings}
              honorsByMemberId={trophyCaseData.honorsByMemberId}
              leagues={leagues}
              activeLeague={league}
              leagueName={league.name}
              leagueId={league.id}
              isAdmin={isAdmin}
              isRegisteredUser={isRegisteredUser}
              currentUser={currentUser}
              lang={lang}
              isLight={isLight}
              surfaceBg={surfaceBg}
              mutedText={mutedText}
              onInspectMember={(memberId) => {
                setInspectMemberId(memberId);
                setStatsTab('ratings');
              }}
              onUpdateMemberProfile={handleUpdateMemberProfile}
              onCreateMemberProfile={handleCreateMemberProfile}
              onDeleteMemberProfile={handleDeleteMemberProfile}
              onUnlinkMemberAccount={handleUnlinkMemberAccount}
              onCopyClaimLink={handleCopyClaimLink}
              onUpdatePassword={
                isSupabaseConfigured && supabaseUser ? handleUpdatePassword : undefined
              }
            />
          )}

          {/* ==================== EA FC TEAMS & DRAFT WHEEL TAB ==================== */}
          {activeTab === 'teams' && (
            <TeamsDraftView
              league={league}
              members={members}
              isAdmin={isAdmin}
              isRegisteredUser={isRegisteredUser}
              onOpenAuthModal={() =>
                isSupabaseConfigured ? setShowAuthModal(true) : setCurrentUserId('m1')
              }
              onSaveDraftedTeams={handleSaveDraftedTeams}
              showToast={showToast}
              lang={lang}
              isLight={isLight}
              surfaceBg={surfaceBg}
              mutedText={mutedText}
            />
          )}

          {/* Legal Footer (required for Google OAuth verification) */}
          <footer
            className={`mt-10 pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-xs ${
              isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800/80 text-slate-500'
            }`}
          >
            <span>© {new Date().getFullYear()} Liga Salvadoreña</span>
            <div className="flex items-center gap-4">
              <a
                href="/privacy"
                className="hover:text-emerald-400 transition-colors underline-offset-4 hover:underline"
              >
                {lang === 'es' ? 'Política de Privacidad' : 'Privacy Policy'}
              </a>
              <a
                href="/terms"
                className="hover:text-emerald-400 transition-colors underline-offset-4 hover:underline"
              >
                {lang === 'es' ? 'Términos de Servicio' : 'Terms of Service'}
              </a>
            </div>
          </footer>
        </main>
      </div>

      {/* ==================== INSPECT PLAYER STATISTICS MODAL ==================== */}
      <PlayerStatsModal
        member={inspectMemberId ? getMember(inspectMemberId) : null}
        standings={standings}
        completedLeagueMatches={completedLeagueMatches}
        league={league}
        allLeagues={leagues}
        unplayedFixtures={isLeagueCompleted ? [] : unplayedFixtures}
        playerHonors={
          inspectMemberId
            ? trophyCaseData.honorsByMemberId[inspectMemberId] || null
            : null
        }
        getMember={getMember}
        statsTab={statsTab}
        setStatsTab={setStatsTab}
        lang={lang}
        isLight={isLight}
        surfaceBg={surfaceBg}
        mutedText={mutedText}
        currentUser={currentUser}
        isRegisteredUser={isRegisteredUser}
        canEditAvatar={Boolean(currentUser && (isAdmin || currentUser.id === inspectMemberId))}
        onUpdateAvatar={handleUpdateMemberAvatar}
        onViewProof={(mt) => openProofViewer(mt, completedLeagueMatches)}
        onClose={() => setInspectMemberId(null)}
      />

      {/* ==================== MATCH PROOF VIEWER MODAL ==================== */}
      <ProofViewerModal
        match={proofViewerMatch}
        leagueName={
          proofViewerMatch
            ? leagues.find((lg) => lg.id === proofViewerMatch.leagueId)?.name || ''
            : ''
        }
        matchList={proofViewerList}
        onSelectMatch={(nextMatch) => {
          setProofViewerMatch(nextMatch);
          if (nextMatch?.proofLoaded === false) {
            void ensureSingleMatchProofLoaded(nextMatch);
          }
        }}
        isAdmin={isAdmin}
        canConfirm={Boolean(
          proofViewerMatch &&
            isRegisteredUser &&
            (isAdmin ||
              ((proofViewerMatch.homeId === currentUser?.id ||
                proofViewerMatch.awayId === currentUser?.id) &&
                proofViewerMatch.submittedBy !== currentUser?.gamertag))
        )}
        onConfirmMatch={handleConfirmMatch}
        onEditMatch={isAdmin ? setEditingMatch : undefined}
        onDeleteMatch={isAdmin ? handleDeleteMatch : undefined}
        getMember={getMember}
        viewerTimezone={viewerTimezone}
        lang={lang}
        isLight={isLight}
        surfaceBg={surfaceBg}
        mutedText={mutedText}
        onClose={() => {
          setProofViewerMatch(null);
          setProofViewerList([]);
        }}
      />

      {/* ==================== ADMIN EDIT / DELETE MATCH MODAL ==================== */}
      {isAdmin && (
        <EditMatchModal
          match={editingMatch}
          leagues={leagues}
          fixtures={fixtures}
          matches={matches}
          members={members}
          getMember={getMember}
          lang={lang}
          isLight={isLight}
          surfaceBg={surfaceBg}
          mutedText={mutedText}
          onSaveMatch={handleUpdateMatch}
          onDeleteMatch={handleDeleteMatch}
          onClose={() => setEditingMatch(null)}
        />
      )}

      {/* ==================== SCHEDULE MATCH MODAL ==================== */}
      <ScheduleMatchModal
        fixture={scheduleFixture}
        league={league}
        currentUser={currentUser}
        isAdmin={isAdmin}
        getMember={getMember}
        lang={lang}
        isLight={isLight}
        surfaceBg={surfaceBg}
        mutedText={mutedText}
        onSaveSchedule={handleSaveFixtureSchedule}
        onAcceptSchedule={handleAcceptFixtureSchedule}
        onClose={() => setScheduleFixture(null)}
      />

      {/* ==================== SUPABASE AUTH SIGN-IN MODAL ==================== */}
      <AuthModal
        open={showAuthModal}
        lang={lang}
        onChangeLang={setLang}
        isLight={isLight}
        surfaceBg={surfaceBg}
        mutedText={mutedText}
        claimMember={pendingClaimMemberId ? getMember(pendingClaimMemberId) : null}
        passwordRecoveryMode={passwordRecoveryMode}
        onSignIn={handleSupabaseSignIn}
        onSignUp={handleSupabaseSignUp}
        onMagicLink={handleSupabaseMagicLink}
        onPasswordResetEmail={handlePasswordResetEmail}
        onUpdatePassword={handleUpdatePassword}
        onClose={() => {
          setShowAuthModal(false);
          setPasswordRecoveryMode(false);
        }}
      />

      {/* ==================== EXPECTED SEASON OUTCOME & DEDUCTIONS MODAL ==================== */}
      <SeasonOutcomeModal
        open={Boolean(seasonOutcomeLeagueId)}
        league={
          seasonOutcomeLeagueId
            ? leagues.find((lg) => lg.id === seasonOutcomeLeagueId) || league
            : null
        }
        matches={matches}
        fixtures={fixtures}
        members={members}
        currentUser={currentUser}
        isAdmin={isAdmin}
        lang={lang}
        isLight={isLight}
        surfaceBg={surfaceBg}
        mutedText={mutedText}
        onConfirmCompleteSeason={handleCompleteLeagueSeason}
        onSaveSeasonOutcome={handleSaveSeasonOutcome}
        onInspectMember={(memberId) => {
          setInspectMemberId(memberId);
          setStatsTab('ratings');
        }}
        onClose={() => setSeasonOutcomeLeagueId(null)}
      />
    </div>
  );
}
