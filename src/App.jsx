import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy,
  Upload,
  TrendingUp,
  Users,
  BookOpen,
  Layers,
  Plus,
  Sun,
  Moon,
  Globe,
  CheckCircle2,
  Calendar,
  Shield,
  Edit3,
  Trash2,
  UserPlus,
  QrCode,
  Copy,
  Play,
  ExternalLink,
  Award,
  Check,
  X,
  LogOut,
  Lock,
} from 'lucide-react';

// Lightweight Supabase REST/Auth client helper (avoids hard bundler failure if @supabase/supabase-js is absent)
const createLightweightSupabaseClient = (supabaseUrl, supabaseAnonKey) => {
  // Strip accidental Markdown link formatting, whitespace, or trailing API paths (e.g. /rest/v1)
  const rawUrl = String(supabaseUrl || '').trim();
  const mdMatch = rawUrl.match(/https?:\/\/[^\s)\]]+/);
  const candidateUrl = mdMatch ? mdMatch[0] : rawUrl;
  let baseUrl = candidateUrl.replace(/\/+$/, '');
  try {
    baseUrl = new URL(candidateUrl).origin;
  } catch {
    baseUrl = candidateUrl.replace(/\/(rest|auth|storage)\/v1.*$/i, '').replace(/\/+$/, '');
  }
  const storageKey = `sb-${baseUrl.replace(/^https?:\/\//, '').split('.')[0]}-auth-token`;

  const readSession = () => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const writeSession = (session) => {
    try {
      if (session) {
        localStorage.setItem(storageKey, JSON.stringify(session));
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const listeners = new Set();
  const notifyAuth = (event, session) => {
    listeners.forEach((cb) => {
      try {
        cb(event, session);
      } catch {
        // Ignore listener errors
      }
    });
  };

  const getHeaders = (extra = {}) => {
    const session = readSession();
    const token = session?.access_token;
    const headers = {
      apikey: supabaseAnonKey,
      'Content-Type': 'application/json',
      ...extra,
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    } else if (String(supabaseAnonKey).startsWith('eyJ')) {
      headers.Authorization = `Bearer ${supabaseAnonKey}`;
    }
    return headers;
  };

  const buildQuery = (table) => {
    const state = {
      method: 'GET',
      selectCols: '*',
      filters: [],
      body: null,
      upsert: false,
      conflict: 'id',
      single: false,
    };

    const execute = async () => {
      const params = new URLSearchParams();
      if (state.selectCols) params.set('select', state.selectCols);
      state.filters.forEach(({ col, op, val }) => {
        params.set(col, `${op}.${val}`);
      });

      const queryString = params.toString();
      const url = `${baseUrl}/rest/v1/${table}${queryString ? `?${queryString}` : ''}`;

      const preferParts = [];
      if (state.method === 'POST' || state.method === 'PATCH') {
        preferParts.push('return=representation');
        if (state.upsert) {
          preferParts.push(`resolution=merge-duplicates`);
        }
      }

      const res = await fetch(url, {
        method: state.method,
        headers: getHeaders(preferParts.length ? { Prefer: preferParts.join(',') } : {}),
        body: state.body !== null ? JSON.stringify(state.body) : undefined,
      });

      let data = null;
      const text = await res.text();
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }

      if (!res.ok) {
        return {
          data: null,
          error: { message: data?.message || data?.error_description || `HTTP ${res.status}` },
        };
      }

      if (state.single && Array.isArray(data)) {
        return { data: data[0] || null, error: null };
      }
      return { data, error: null };
    };

    const builder = {
      select(cols = '*') {
        state.selectCols = cols;
        return builder;
      },
      insert(rows) {
        state.method = 'POST';
        state.body = rows;
        return builder;
      },
      upsert(rows, opts = {}) {
        state.method = 'POST';
        state.upsert = true;
        state.conflict = opts.onConflict || 'id';
        state.body = rows;
        return builder;
      },
      update(values) {
        state.method = 'PATCH';
        state.body = values;
        return builder;
      },
      delete() {
        state.method = 'DELETE';
        return builder;
      },
      eq(col, val) {
        state.filters.push({ col, op: 'eq', val });
        return builder;
      },
      single() {
        state.single = true;
        return builder;
      },
      then(resolve, reject) {
        return execute().then(resolve, reject);
      },
    };

    return builder;
  };

  return {
    from: buildQuery,
    storage: {
      from: (bucket) => ({
        async upload(path, file) {
          const session = readSession();
          const token = session?.access_token || supabaseAnonKey;
          const res = await fetch(`${baseUrl}/storage/v1/object/${bucket}/${path}`, {
            method: 'POST',
            headers: {
              apikey: supabaseAnonKey,
              Authorization: `Bearer ${token}`,
              'Content-Type': file?.type || 'application/octet-stream',
              'x-upsert': 'false',
            },
            body: file,
          });
          if (!res.ok) {
            const errText = await res.text().catch(() => 'Upload failed');
            return { data: null, error: { message: errText } };
          }
          const data = await res.json().catch(() => ({}));
          return { data, error: null };
        },
        getPublicUrl(path) {
          return {
            data: { publicUrl: `${baseUrl}/storage/v1/object/public/${bucket}/${path}` },
          };
        },
      }),
    },
    auth: {
      async getSession() {
        return { data: { session: readSession() }, error: null };
      },
      onAuthStateChange(callback) {
        listeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => listeners.delete(callback),
            },
          },
        };
      },
      async signInWithPassword({ email, password }) {
        const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: {
            apikey: supabaseAnonKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            data: { user: null, session: null },
            error: {
              message:
                data?.error_description ||
                data?.msg ||
                data?.message ||
                data?.error ||
                `Sign in failed (HTTP ${res.status})`,
            },
          };
        }
        writeSession(data);
        notifyAuth('SIGNED_IN', data);
        return { data: { user: data.user, session: data }, error: null };
      },
      async signUp({ email, password }) {
        const res = await fetch(`${baseUrl}/auth/v1/signup`, {
          method: 'POST',
          headers: {
            apikey: supabaseAnonKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            data: { user: null, session: null },
            error: {
              message:
                data?.error_description ||
                data?.msg ||
                data?.message ||
                data?.error ||
                `Sign up failed (HTTP ${res.status})`,
            },
          };
        }
        const session = data?.access_token ? data : null;
        if (session) {
          writeSession(session);
          notifyAuth('SIGNED_IN', session);
        }
        return { data: { user: data.user || null, session }, error: null };
      },
      async signOut() {
        const session = readSession();
        if (session?.access_token) {
          await fetch(`${baseUrl}/auth/v1/logout`, {
            method: 'POST',
            headers: {
              apikey: supabaseAnonKey,
              Authorization: `Bearer ${session.access_token}`,
            },
          }).catch(() => {});
        }
        writeSession(null);
        notifyAuth('SIGNED_OUT', null);
        return { error: null };
      },
    },
  };
};

// Safe single-file Supabase initialization (falls back to localStorage in sandboxed previews)
const getSupabaseClient = () => {
  try {
    const envUrl =
      typeof import.meta !== 'undefined' && import.meta.env
        ? import.meta.env.VITE_SUPABASE_URL
        : '';
    const envKey =
      typeof import.meta !== 'undefined' && import.meta.env
        ? import.meta.env.VITE_SUPABASE_ANON_KEY
        : '';
    if (envUrl && envKey) {
      return createLightweightSupabaseClient(envUrl, envKey);
    }
  } catch {
    // Ignore preview environment restrictions
  }
  return null;
};

const supabase = getSupabaseClient();

// ==========================================
// INITIAL DATA & CONSTANTS
// ==========================================
const INITIAL_MEMBERS = [
  { id: 'm0', gamertag: 'SuperAdmin', displayName: 'Super Admin', role: 'admin', color: '#10b981', rating: 0.0, country: 'US', email: 'mrmerino@ligaslv.com', phone: '', platform: 'PC', platformId: 'SuperAdmin', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm1', gamertag: 'MrMerino', displayName: 'MrMerino (Admin)', role: 'admin', color: '#10b981', rating: 8.6, country: 'US', email: 'melvin.merino@gmail.com', phone: '', platform: 'PlayStation', platformId: 'MrMerino_SV', discord: 'MrMerino', twitch: 'mrmerino_sv', isLive: false, trophies: 0 },
  { id: 'm2', gamertag: 'Chachideras12', displayName: 'Chachi', role: 'player', color: '#3b82f6', rating: 8.1, country: 'US', email: '', phone: '', platform: 'PlayStation', platformId: 'Chachideras12', discord: '', twitch: 'chachideras12', isLive: false, trophies: 0 },
  { id: 'm3', gamertag: 'Menjivar_103', displayName: 'Alberto Menjivar', role: 'player', color: '#8b5cf6', rating: 7.4, country: 'SV', email: '', phone: '', platform: 'Xbox', platformId: 'Menjivar103', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm4', gamertag: 'whizkaluf0', displayName: 'Stanley Majano', role: 'player', color: '#ec4899', rating: 7.5, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: 'whizkaluf0', discord: '', twitch: 'whizkaluf0', isLive: false, trophies: 0 },
  { id: 'm5', gamertag: 'Brioso', displayName: 'Brioso', role: 'player', color: '#f59e0b', rating: 6.8, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm6', gamertag: 'Turcios', displayName: 'Turcios', role: 'player', color: '#ef4444', rating: 6.7, country: 'US', email: '', phone: '', platform: 'PC', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm7', gamertag: 'zarco0789', displayName: 'Zarco', role: 'player', color: '#06b6d4', rating: 6.9, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm8', gamertag: 'alvarenga', displayName: 'Alvarenga', role: 'player', color: '#14b8a6', rating: 7.0, country: 'SV', email: '', phone: '', platform: 'Xbox', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm9', gamertag: 'diegomv2292', displayName: 'DM', role: 'player', color: '#6366f1', rating: 6.5, country: 'US', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm10', gamertag: 'luifernan21', displayName: 'Luis Herrera', role: 'player', color: '#84cc16', rating: 7.2, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm11', gamertag: 'Dyfre17', displayName: 'Fredy Castillo', role: 'player', color: '#f97316', rating: 6.6, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm12', gamertag: 'NomercyPlayer07', displayName: 'Miguel Gámez', role: 'player', color: '#eab308', rating: 6.4, country: 'SV', email: '', phone: '', platform: 'Xbox', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm13', gamertag: 'Kbra', displayName: 'Eliezer', role: 'player', color: '#a855f7', rating: 6.3, country: 'US', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm14', gamertag: 'XxDiablo_503xX', displayName: 'Javi', role: 'player', color: '#f43f5e', rating: 6.5, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm15', gamertag: 'Jigsawsv', displayName: 'L.V', role: 'player', color: '#0ea5e9', rating: 6.2, country: 'SV', email: '', phone: '', platform: 'PC', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm16', gamertag: 'worc11', displayName: 'Wilber Rodríguez', role: 'player', color: '#22c55e', rating: 6.6, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm17', gamertag: 'Adiaz503', displayName: 'Carlos', role: 'player', color: '#d946ef', rating: 6.1, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm18', gamertag: 'Gmariona_69', displayName: 'G. Mariona', role: 'player', color: '#64748b', rating: 6.0, country: 'SV', email: '', phone: '', platform: 'Xbox', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm19', gamertag: 'lobo_calitos7', displayName: 'Lobo Calitos', role: 'player', color: '#fb7185', rating: 6.4, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm20', gamertag: 'nanybanos', displayName: 'Nany Banos', role: 'player', color: '#38bdf8', rating: 6.2, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
];

const INITIAL_LEAGUES = [
  {
    id: 'lg1',
    name: 'Liga Salvadoreña',
    season: 'Navideña Special',
    game: 'EA Sports FC 27',
    maxClubs: 20,
    noShowPenalty: true,
    twoPartyVerify: true,
    discordWebhook: '',
    status: 'active',
    memberIds: INITIAL_MEMBERS.filter((m) => m.id !== 'm0').map((m) => m.id),
    teamNames: {
      m1: 'Real Madrid',
      m2: 'FC Barcelona',
      m3: 'Alianza FC',
      m4: 'Manchester City',
    },
  },
];

const DEFAULT_RULES = {
  en: `1. MATCH SETTINGS
- Game: EA Sports FC 27 (Online Friendlies / 6-minute halves).
- Speed: Normal • Controls: Any.
- Both players must check in on Discord 10 minutes before kickoff.

2. POINTS SYSTEM
- Win: 3 pts | Draw: 1 pt | Loss: 0 pts | No-Show: -1 pt (if enabled for the league).
- Tie-breaker: Goal Difference (GD), then Goals For (GF).

3. REPORTING RESULTS
- Submit your score under "Submit Result & OCR" with a clear screenshot of the final score.
- When Two-Party Verification is ON, your opponent must confirm the result before it counts in the table.

4. FAIR PLAY
- No quitting or stalling. Disconnections are replayed for the remaining time only if proof is provided.`,
  es: `1. CONFIGURACIÓN DE PARTIDOS
- Juego: EA Sports FC 27 (Amistosos Online / 6 minutos por tiempo).
- Velocidad: Normal • Controles: Libres.
- Ambos jugadores deben confirmar en Discord 10 minutos antes del inicio.

2. SISTEMA DE PUNTOS
- Victoria: 3 pts | Empate: 1 pt | Derrota: 0 pts | No presentado: -1 pt (si está activo en la liga).
- Desempate: Diferencia de Goles (DG), luego Goles a Favor (GF).

3. ENVÍO DE RESULTADOS
- Sube el marcador en "Subir Resultado y OCR" con una captura clara del resultado final.
- Si la Verificación Doble está ACTIVA, tu rival debe confirmar el resultado antes de sumarse a la tabla.

4. JUEGO LIMPIO
- Prohibido abandonar o perder tiempo. Desconexiones se repiten solo por el tiempo restante con evidencia.`,
};

const AWARDS_LIST = [
  { icon: '🏆', en: 'League Champion', es: 'Campeón de Liga', descEn: '1st place in final standings', descEs: '1er lugar en la tabla final' },
  { icon: '🛡️', en: 'Unbeaten Hero', es: 'Héroe Invicto', descEn: 'Finish the season with 0 losses', descEs: 'Termina la temporada con 0 derrotas' },
  { icon: '⚽', en: 'Goal Machine', es: 'Máquina de Goles', descEn: 'Most Goals For (GF) scored', descEs: 'Mayor cantidad de Goles a Favor (GF)' },
  { icon: '🧱', en: 'The Wall', es: 'La Muralla', descEn: 'Fewest Goals Against (GA)', descEs: 'Menor cantidad de Goles en Contra (GC)' },
  { icon: '🚀', en: 'Demolition Man', es: 'Demolición Total', descEn: 'Biggest single-match win margin', descEs: 'Mayor diferencia de goles en un partido' },
  { icon: '🔥', en: 'Hot Streak', es: 'Racha Imparable', descEn: 'Longest consecutive win streak', descEs: 'Mayor racha de victorias seguidas' },
  { icon: '🧤', en: 'Clean Sheet King', es: 'Rey del Arco en Cero', descEn: 'Most matches with 0 GA', descEs: 'Más partidos sin recibir gol' },
  { icon: '🤝', en: 'Fair Play Award', es: 'Juego Limpio', descEn: 'Zero disputes & zero no-shows', descEs: 'Cero disputas y cero inasistencias' },
];

const getFlag = (country) => (country === 'US' ? '🇺🇸' : '🇸🇻');

const loadState = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const formatE164 = (raw, defaultCountry = 'SV') => {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return '';
  const digits = cleaned.replace(/\D/g, '');
  if (!digits) return '';
  if (cleaned.startsWith('+')) return `+${digits}`;
  if (defaultCountry === 'SV') {
    return digits.startsWith('503') && digits.length >= 11 ? `+${digits}` : `+503${digits}`;
  }
  if (defaultCountry === 'US') {
    return digits.startsWith('1') && digits.length === 11 ? `+${digits}` : `+1${digits}`;
  }
  return `+${digits}`;
};

const isValidE164 = (val) => !val || /^\+[1-9]\d{6,14}$/.test(val);

// DB row <-> app shape helpers
const mapMemberRow = (r) => ({
  id: r.id,
  authUid: r.auth_uid || null,
  gamertag: r.gamertag,
  displayName: r.display_name || r.gamertag,
  role: r.role || 'player',
  country: r.country || 'SV',
  email: r.email || '',
  phone: r.phone || '',
  platform: r.platform || 'PlayStation',
  platformId: r.platform_id || '',
  discord: r.discord || '',
  twitch: r.twitch || '',
  isLive: Boolean(r.is_live),
  trophies: Number(r.trophies || 0),
  rating: Number(r.rating || 6.0),
  color: r.color || '#10b981',
});

const mapLeagueRow = (r) => ({
  id: r.id,
  name: r.name,
  season: r.season || '2026',
  game: r.game || 'EA Sports FC 27',
  maxClubs: Number(r.max_clubs || 20),
  noShowPenalty: Boolean(r.no_show_penalty),
  twoPartyVerify: Boolean(r.two_party_verify),
  discordWebhook: r.discord_webhook || '',
  status: r.status || 'draft',
  memberIds: Array.isArray(r.member_ids) ? r.member_ids : [],
  teamNames: r.team_names && typeof r.team_names === 'object' ? r.team_names : {},
});

const mapMatchRow = (r) => ({
  id: r.id,
  leagueId: r.league_id,
  homeId: r.home_id,
  awayId: r.away_id,
  homeScore: Number(r.home_score),
  awayScore: Number(r.away_score),
  gw: Number(r.gw || 1),
  date: r.date || '',
  status: r.status || 'pending',
  submittedBy: r.submitted_by || '',
  proofUrl: r.proof_url || '',
});

const mapFixtureRow = (r) => ({
  id: r.id,
  leagueId: r.league_id,
  homeId: r.home_id,
  awayId: r.away_id,
  gw: Number(r.gw || 1),
  date: r.date || '',
});

// ==========================================
// MAIN COMPONENT
// ==========================================
export default function App() {
  const [lang, setLang] = useState(() => loadState('lslv_lang', 'en'));
  const [theme, setTheme] = useState(() => loadState('lslv_theme', 'dark'));
  const [activeTab, setActiveTab] = useState('dashboard');

  const [members, setMembers] = useState(() => loadState('lslv_members', INITIAL_MEMBERS));
  const [leagues, setLeagues] = useState(() => loadState('lslv_leagues', INITIAL_LEAGUES));
  const [activeLeagueId, setActiveLeagueId] = useState(() => loadState('lslv_active_league', 'lg1'));
  const [matches, setMatches] = useState(() => loadState('lslv_matches', []));
  const [fixtures, setFixtures] = useState(() => loadState('lslv_fixtures', []));
  const [rules, setRules] = useState(() => loadState('lslv_rules', DEFAULT_RULES));

  // Real Supabase Auth session state
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup'
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authGamertag, setAuthGamertag] = useState('');
  const [claimMemberId, setClaimMemberId] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [confirmResetStats, setConfirmResetStats] = useState(false);
  const [isEditingRules, setIsEditingRules] = useState(false);
  const [rulesDraft, setRulesDraft] = useState('');
  const [fixturePlayerFilter, setFixturePlayerFilter] = useState('all');
  const [toast, setToast] = useState('');

  // Create League modal
  const [showCreateLeague, setShowCreateLeague] = useState(false);
  const [newLeagueName, setNewLeagueName] = useState('');
  const [newLeagueSeason, setNewLeagueSeason] = useState('2026 Season');
  const [newLeagueMaxClubs, setNewLeagueMaxClubs] = useState(10);
  const [newLeagueNoShow, setNewLeagueNoShow] = useState(true);
  const [newLeagueVerify, setNewLeagueVerify] = useState(true);
  const [newLeagueWebhook, setNewLeagueWebhook] = useState('');
  const [newLeagueSelectedIds, setNewLeagueSelectedIds] = useState(['m1']);
  const [newLeagueLocationFilter, setNewLeagueLocationFilter] = useState('all');

  // Manage League modal
  const [manageLeagueId, setManageLeagueId] = useState(null);
  const [confirmDeleteLeagueId, setConfirmDeleteLeagueId] = useState(null);

  // Invite & Register modals
  const [inviteLeagueId, setInviteLeagueId] = useState(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [inspectPlayerId, setInspectPlayerId] = useState(null);
  const [regGamertag, setRegGamertag] = useState('');
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regCountry, setRegCountry] = useState('SV');
  const [regTeamName, setRegTeamName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPlatform, setRegPlatform] = useState('PlayStation');
  const [regPlatformId, setRegPlatformId] = useState('');
  const [regDiscord, setRegDiscord] = useState('');
  const [regTwitch, setRegTwitch] = useState('');
  const [regIsLive, setRegIsLive] = useState(false);
  const [regRole, setRegRole] = useState('player');

  // Edit Profile modal
  const [editProfileId, setEditProfileId] = useState(null);
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPlatform, setEditPlatform] = useState('PlayStation');
  const [editPlatformId, setEditPlatformId] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editCountry, setEditCountry] = useState('SV');
  const [editDiscord, setEditDiscord] = useState('');
  const [editTwitch, setEditTwitch] = useState('');
  const [editIsLive, setEditIsLive] = useState(false);
  const [editRole, setEditRole] = useState('player');

  // Submit Result state
  const [subHomeId, setSubHomeId] = useState('m1');
  const [subAwayId, setSubAwayId] = useState('m4');
  const [subHomeScore, setSubHomeScore] = useState(0);
  const [subAwayScore, setSubAwayScore] = useState(0);
  const [subGw, setSubGw] = useState(1);
  const [subProofFile, setSubProofFile] = useState(null);
  const [subProofLink, setSubProofLink] = useState('');
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  // Local cache fallback
  useEffect(() => { localStorage.setItem('lslv_lang', JSON.stringify(lang)); }, [lang]);
  useEffect(() => { localStorage.setItem('lslv_theme', JSON.stringify(theme)); }, [theme]);
  useEffect(() => { localStorage.setItem('lslv_members', JSON.stringify(members)); }, [members]);
  useEffect(() => { localStorage.setItem('lslv_leagues', JSON.stringify(leagues)); }, [leagues]);
  useEffect(() => { localStorage.setItem('lslv_active_league', JSON.stringify(activeLeagueId)); }, [activeLeagueId]);
  useEffect(() => { localStorage.setItem('lslv_matches', JSON.stringify(matches)); }, [matches]);
  useEffect(() => { localStorage.setItem('lslv_fixtures', JSON.stringify(fixtures)); }, [fixtures]);
  useEffect(() => { localStorage.setItem('lslv_rules', JSON.stringify(rules)); }, [rules]);

  // Load shared data from Supabase & subscribe to auth
  const fetchSupabaseData = async () => {
    if (!supabase) return;
    try {
      const [mRes, lRes, mtRes, fRes] = await Promise.all([
        supabase.from('members').select('*'),
        supabase.from('leagues').select('*'),
        supabase.from('matches').select('*'),
        supabase.from('fixtures').select('*'),
      ]);

      if (!mRes.error && Array.isArray(mRes.data) && mRes.data.length > 0) {
        setMembers(mRes.data.map(mapMemberRow));
      } else if (mRes.error) {
        console.error('Supabase members fetch error:', mRes.error);
      } else if (!mRes.error && (!mRes.data || mRes.data.length === 0)) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session) {
          await supabase.from('members').upsert(
            INITIAL_MEMBERS.map((m) => ({
              id: m.id,
              gamertag: m.gamertag,
              display_name: m.displayName,
              role: m.role,
              country: m.country,
              email: m.email,
              phone: m.phone,
              platform: m.platform,
              platform_id: m.platformId,
              discord: m.discord,
              twitch: m.twitch,
              is_live: m.isLive,
              trophies: m.trophies,
              rating: m.rating,
              color: m.color,
            })),
            { onConflict: 'id' }
          );
        }
      }

      if (!lRes.error && Array.isArray(lRes.data) && lRes.data.length > 0) {
        const mappedLeagues = lRes.data.map(mapLeagueRow);
        setLeagues(mappedLeagues);
        setActiveLeagueId((prev) => (mappedLeagues.some((l) => l.id === prev) ? prev : mappedLeagues[0].id));
      }

      if (!mtRes.error && Array.isArray(mtRes.data)) {
        setMatches(mtRes.data.map(mapMatchRow));
      }

      if (!fRes.error && Array.isArray(fRes.data)) {
        setFixtures(fRes.data.map(mapFixtureRow));
      }
    } catch {
      // Fallback to localStorage
    }
  };

  useEffect(() => {
    if (!supabase) return;
    fetchSupabaseData();

    supabase.auth.getSession().then(({ data }) => {
      setAuthUser(data?.session?.user || null);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user || null);
      setAuthReady(true);
      if (session?.user) {
        fetchSupabaseData();
      }
    });

    return () => listener?.subscription?.unsubscribe();
  }, []);

  // Automatically detect ?join=<leagueId>&claim=<memberId> URL parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinId = params.get('join');
    const claimId = params.get('claim');
    if (joinId && leagues.some((l) => l.id === joinId)) {
      setActiveLeagueId(joinId);
    }
    if (claimId) {
      const target = members.find((m) => m.id === claimId);
      setClaimMemberId(claimId);
      if (target) {
        setAuthGamertag(target.gamertag || '');
        setAuthEmail(target.email || '');
      }
      setAuthMode('signup');
      setAuthError('');
      setShowAuthModal(true);
    }
  }, [members, leagues]);

  // Resolve current logged-in member from Supabase Auth user
  const currentUser = useMemo(() => {
    if (!authUser) return null;
    const byUid = members.find((m) => m.authUid && m.authUid === authUser.id);
    if (byUid) return byUid;
    const emailLower = (authUser.email || '').toLowerCase();
    const byEmail = members.find((m) => (m.email || '').toLowerCase() === emailLower);
    if (byEmail) return byEmail;
    // Safety fallback for the Super Admin account
    if (emailLower === 'mrmerino@ligaslv.com') {
      return members.find((m) => m.id === 'm0') || null;
    }
    return null;
  }, [authUser, members]);

  // Lock admin controls strictly to admin role (when Supabase is active, requires verified authUser)
  const isAdmin = Boolean(
    currentUser?.role === 'admin' && (!supabase || authUser)
  );

  // Active league derived early so the fixture filter effect can reference it safely
  const activeLeague = leagues.find((l) => l.id === activeLeagueId) || leagues[0];

  // Default Upcoming Fixtures filter to the logged-in player (reset to 'all' on sign-out)
  useEffect(() => {
    if (currentUser?.id && activeLeague?.memberIds?.includes(currentUser.id)) {
      setFixturePlayerFilter(currentUser.id);
    } else if (!authUser) {
      setFixturePlayerFilter('all');
    }
  }, [currentUser?.id, authUser, activeLeague?.id]);

  const requireAuth = (actionName) => {
    if (!supabase) return true;
    if (!authUser) {
      setAuthMode('login');
      setAuthError('');
      setShowAuthModal(true);
      showToast(
        lang === 'es'
          ? `Inicia sesión para ${actionName}.`
          : `Please sign in to ${actionName}.`
      );
      return false;
    }
    return true;
  };

  const requireAdmin = (actionName) => {
    if (!requireAuth(actionName)) return false;
    if (!isAdmin) {
      showToast(
        lang === 'es'
          ? `Solo el administrador (MrMerino) puede ${actionName}.`
          : `Only the Admin (MrMerino) can ${actionName}.`
      );
      return false;
    }
    return true;
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    if (!supabase) {
      setAuthError(
        lang === 'es'
          ? 'Supabase no está conectado todavía. Haz Redeploy en Vercel para cargar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.'
          : 'Supabase is not connected yet. Please trigger a Redeploy in Vercel so VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are loaded.'
      );
      return;
    }
    setAuthError('');
    setAuthLoading(true);
    try {
      if (authMode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) {
          setAuthError(error.message);
        } else {
          // Link auth_uid to matching pre-created member by email if not linked yet
          const user = data?.user;
          if (user?.email) {
            const matchMember = members.find(
              (m) => (m.email || '').toLowerCase() === user.email.toLowerCase()
            );
            if (matchMember && !matchMember.authUid) {
              await supabase
                .from('members')
                .update({ auth_uid: user.id })
                .eq('id', matchMember.id);
            }
          }
          setShowAuthModal(false);
          setAuthPassword('');
          await fetchSupabaseData();
          showToast(lang === 'es' ? '¡Sesión iniciada!' : 'Signed in!');
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) {
          setAuthError(error.message);
        } else if (data?.user) {
          const targetById = claimMemberId ? members.find((m) => m.id === claimMemberId) : null;
          const tag = authGamertag.trim() || targetById?.gamertag || authEmail.split('@')[0];
          const existing =
            targetById ||
            members.find((m) => m.gamertag.toLowerCase() === tag.toLowerCase());
          if (existing) {
            await supabase
              .from('members')
              .update({ auth_uid: data.user.id, email: authEmail.trim() })
              .eq('id', existing.id);
          } else {
            const newId = `m_${Date.now()}`;
            await supabase.from('members').insert({
              id: newId,
              auth_uid: data.user.id,
              gamertag: tag,
              display_name: tag,
              role: 'player',
              country: 'SV',
              email: authEmail.trim(),
              color: '#10b981',
            });
          }
          setShowAuthModal(false);
          setAuthPassword('');
          setClaimMemberId('');
          await fetchSupabaseData();
          showToast(
            lang === 'es'
              ? '¡Cuenta reclamada/creada! Revisa tu correo si se requiere confirmación.'
              : 'Account claimed/created! Check your email if confirmation is enabled.'
          );
        }
      }
    } catch (err) {
      setAuthError(err?.message || 'Unexpected authentication error. Check browser console.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthUser(null);
    showToast(lang === 'es' ? 'Sesión cerrada.' : 'Signed out.');
  };

  // Derived theme classes
  const isLight = theme === 'light';
  const pageBg = isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100';
  const surfaceBg = isLight ? 'bg-white border-slate-200' : 'bg-slate-900/90 border-slate-800';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const getMember = (id) => members.find((m) => m.id === id);
  const managedLeague = leagues.find((l) => l.id === manageLeagueId) || null;
  const inviteLeague = leagues.find((l) => l.id === inviteLeagueId) || null;
  const inspectedPlayer = inspectPlayerId ? getMember(inspectPlayerId) : null;

  const activeLeagueMembers = useMemo(
    () => (activeLeague ? members.filter((m) => activeLeague.memberIds.includes(m.id)) : []),
    [activeLeague, members]
  );

  const pendingMatches = useMemo(
    () => (activeLeague ? matches.filter((m) => m.leagueId === activeLeague.id && m.status === 'pending') : []),
    [activeLeague, matches]
  );

  const leagueFixtures = useMemo(
    () => (activeLeague ? fixtures.filter((f) => f.leagueId === activeLeague.id) : []),
    [activeLeague, fixtures]
  );

  const filteredFixtures = useMemo(() => {
    if (fixturePlayerFilter === 'all') return leagueFixtures;
    return leagueFixtures.filter(
      (f) => f.homeId === fixturePlayerFilter || f.awayId === fixturePlayerFilter
    );
  }, [leagueFixtures, fixturePlayerFilter]);

  const myNextFixture = useMemo(
    () => (currentUser ? leagueFixtures.find((f) => f.homeId === currentUser.id || f.awayId === currentUser.id) || null : null),
    [leagueFixtures, currentUser]
  );

  const standings = useMemo(() => {
    if (!activeLeague) return [];
    const approved = matches.filter((m) => m.leagueId === activeLeague.id && m.status === 'approved');
    const rows = activeLeagueMembers.map((m) => {
      let p = 0; let w = 0; let d = 0; let l = 0; let gf = 0; let ga = 0;
      const form = [];
      approved.forEach((mt) => {
        if (mt.homeId !== m.id && mt.awayId !== m.id) return;
        const isHome = mt.homeId === m.id;
        const scored = isHome ? mt.homeScore : mt.awayScore;
        const conceded = isHome ? mt.awayScore : mt.homeScore;
        p += 1; gf += scored; ga += conceded;
        if (scored > conceded) { w += 1; form.push('W'); }
        else if (scored === conceded) { d += 1; form.push('D'); }
        else { l += 1; form.push('L'); }
      });
      const gd = gf - ga;
      const pts = w * 3 + d;
      const winPct = p > 0 ? Math.round((w / p) * 100) : '-';
      return {
        ...m,
        teamName: activeLeague.teamNames?.[m.id] || '',
        p, w, d, l, gf, ga, gd, pts, winPct,
        form: form.slice(-5),
      };
    });
    return rows.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);
  }, [activeLeague, activeLeagueMembers, matches]);

  const inspectedRow = inspectPlayerId ? standings.find((r) => r.id === inspectPlayerId) : null;
  const inspectedFixtures = useMemo(
    () =>
      inspectPlayerId && activeLeague
        ? fixtures.filter(
            (f) => f.leagueId === activeLeague.id && (f.homeId === inspectPlayerId || f.awayId === inspectPlayerId)
          )
        : [],
    [inspectPlayerId, activeLeague, fixtures]
  );
  const inspectedMatches = useMemo(
    () =>
      inspectPlayerId && activeLeague
        ? matches.filter(
            (m) => m.leagueId === activeLeague.id && (m.homeId === inspectPlayerId || m.awayId === inspectPlayerId)
          )
        : [],
    [inspectPlayerId, activeLeague, matches]
  );

  const careerStatsMap = useMemo(() => {
    const map = {};
    members.forEach((m) => { map[m.id] = { p: 0, w: 0, gf: 0 }; });
    matches.filter((mt) => mt.status === 'approved').forEach((mt) => {
      if (map[mt.homeId]) {
        map[mt.homeId].p += 1;
        map[mt.homeId].gf += mt.homeScore;
        if (mt.homeScore > mt.awayScore) map[mt.homeId].w += 1;
      }
      if (map[mt.awayId]) {
        map[mt.awayId].p += 1;
        map[mt.awayId].gf += mt.awayScore;
        if (mt.awayScore > mt.homeScore) map[mt.awayId].w += 1;
      }
    });
    return map;
  }, [members, matches]);

  const liveAwards = useMemo(() => {
    if (!activeLeague) return [];
    const approved = matches.filter((m) => m.leagueId === activeLeague.id && m.status === 'approved');
    const played = standings.filter((r) => r.p > 0);
    const leader = played[0] || null;
    const goalMachine = played.length > 0 ? [...played].sort((a, b) => b.gf - a.gf || b.pts - a.pts)[0] : null;
    const theWall = played.length > 0 ? [...played].sort((a, b) => a.ga - b.ga || b.p - a.p)[0] : null;
    const unbeaten = played.find((r) => r.l === 0) || null;

    let bestMargin = 0;
    let demoWinner = null;
    let demoScore = '';
    approved.forEach((mt) => {
      const margin = Math.abs(mt.homeScore - mt.awayScore);
      if (margin > bestMargin) {
        bestMargin = margin;
        const winnerId = mt.homeScore > mt.awayScore ? mt.homeId : mt.awayId;
        demoWinner = members.find((m) => m.id === winnerId) || null;
        demoScore = `${Math.max(mt.homeScore, mt.awayScore)}-${Math.min(mt.homeScore, mt.awayScore)}`;
      }
    });

    return [
      { icon: '🏆', en: 'League Champion', es: 'Campeón de Liga', winner: leader ? `${leader.gamertag}` : '-', stat: leader ? `${leader.pts} PTS` : (lang === 'es' ? 'Sin partidos' : 'No matches') },
      { icon: '⚽', en: 'Goal Machine', es: 'Máquina de Goles', winner: goalMachine ? `${goalMachine.gamertag}` : '-', stat: goalMachine ? `${goalMachine.gf} GF` : '-' },
      { icon: '🧱', en: 'The Wall', es: 'La Muralla', winner: theWall ? `${theWall.gamertag}` : '-', stat: theWall ? `${theWall.ga} GA` : '-' },
      { icon: '🛡️', en: 'Unbeaten Hero', es: 'Héroe Invicto', winner: unbeaten ? `${unbeaten.gamertag}` : '-', stat: unbeaten ? `${unbeaten.w}W-${unbeaten.d}D-0L` : '-' },
      { icon: '🚀', en: 'Demolition Man', es: 'Demolición Total', winner: demoWinner ? `${demoWinner.gamertag}` : '-', stat: demoScore ? `+${bestMargin} (${demoScore})` : '-' },
    ];
  }, [activeLeague, matches, standings, members, lang]);

  const sendDiscordWebhook = async (webhookUrl, content) => {
    if (!webhookUrl || !webhookUrl.startsWith('http')) return;
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
    } catch {
      // Ignore CORS errors in browser
    }
  };

  // ==========================================
  // MUTATIONS (ADMIN & AUTH GATED)
  // ==========================================
  const handleResetAllCounters = async () => {
    if (!requireAdmin('reset the tournament')) return;
    if (!activeLeague) return;
    setMatches((prev) => prev.filter((m) => m.leagueId !== activeLeague.id));
    setMembers((prev) =>
      prev.map((m) =>
        activeLeague.memberIds.includes(m.id) ? { ...m, trophies: 0 } : m
      )
    );
    setConfirmResetStats(false);
    if (supabase) {
      await supabase.from('matches').delete().eq('league_id', activeLeague.id);
      await Promise.all(
        activeLeague.memberIds.map((id) =>
          supabase.from('members').update({ trophies: 0 }).eq('id', id)
        )
      );
    }
    showToast(lang === 'es' ? '¡Contadores y partidos reiniciados a 0!' : 'All counters and matches reset to 0!');
  };

  const handleCreateLeague = async (e) => {
    e.preventDefault();
    if (!requireAdmin('create a league')) return;
    if (!newLeagueName.trim()) return;
    const id = `lg_${Date.now()}`;
    const newLeague = {
      id,
      name: newLeagueName.trim(),
      season: newLeagueSeason.trim() || '2026',
      game: 'EA Sports FC 27',
      maxClubs: Number(newLeagueMaxClubs) || 10,
      noShowPenalty: newLeagueNoShow,
      twoPartyVerify: newLeagueVerify,
      discordWebhook: newLeagueWebhook.trim(),
      status: 'draft',
      memberIds: newLeagueSelectedIds.length > 0 ? newLeagueSelectedIds : [currentUser.id],
      teamNames: {},
    };
    setLeagues((prev) => [...prev, newLeague]);
    setActiveLeagueId(id);
    setShowCreateLeague(false);
    setNewLeagueName('');
    setNewLeagueWebhook('');
    if (supabase) {
      await supabase.from('leagues').insert({
        id: newLeague.id,
        name: newLeague.name,
        season: newLeague.season,
        game: newLeague.game,
        max_clubs: newLeague.maxClubs,
        no_show_penalty: newLeague.noShowPenalty,
        two_party_verify: newLeague.twoPartyVerify,
        discord_webhook: newLeague.discordWebhook,
        status: newLeague.status,
        member_ids: newLeague.memberIds,
        team_names: newLeague.teamNames,
      });
    }
    showToast(lang === 'es' ? '¡Liga creada en borrador!' : 'League created in draft mode!');
  };

  const handleStartLeague = async (leagueId) => {
    if (!requireAdmin('start the league')) return;
    setLeagues((prev) => prev.map((l) => (l.id === leagueId ? { ...l, status: 'active' } : l)));
    if (supabase) {
      await supabase.from('leagues').update({ status: 'active' }).eq('id', leagueId);
    }
    showToast(lang === 'es' ? '¡La liga ha iniciado!' : 'League started!');
  };

  const handleDeleteLeague = async (leagueId) => {
    if (!requireAdmin('delete a league')) return;
    if (leagues.length <= 1) {
      showToast(lang === 'es' ? 'Debe existir al menos una liga.' : 'You must keep at least one league.');
      setConfirmDeleteLeagueId(null);
      return;
    }
    const remaining = leagues.filter((l) => l.id !== leagueId);
    setLeagues(remaining);
    setMatches((prev) => prev.filter((m) => m.leagueId !== leagueId));
    setFixtures((prev) => prev.filter((f) => f.leagueId !== leagueId));
    if (activeLeagueId === leagueId) setActiveLeagueId(remaining[0].id);
    setConfirmDeleteLeagueId(null);
    if (supabase) {
      await supabase.from('leagues').delete().eq('id', leagueId);
    }
    showToast(lang === 'es' ? 'Liga eliminada.' : 'League deleted.');
  };

  const handleGenerateFixtures = async (leagueId) => {
    if (!requireAdmin('generate fixtures')) return;
    const league = leagues.find((l) => l.id === leagueId);
    if (!league || league.memberIds.length < 2) {
      showToast(lang === 'es' ? 'Se necesitan al menos 2 jugadores.' : 'Need at least 2 players.');
      return;
    }
    const list = [...league.memberIds];
    if (list.length % 2 === 1) list.push(null);
    const rounds = list.length - 1;
    const half = list.length / 2;
    const generated = [];
    const baseDate = new Date();
    for (let r = 0; r < rounds; r++) {
      const dateStr = new Date(baseDate.getTime() + r * 86400000).toISOString().slice(0, 10);
      for (let i = 0; i < half; i++) {
        const home = list[i];
        const away = list[list.length - 1 - i];
        if (home && away) {
          generated.push({
            id: `fx_${leagueId}_${r}_${i}_${Date.now()}`,
            leagueId,
            homeId: r % 2 === 0 ? home : away,
            awayId: r % 2 === 0 ? away : home,
            gw: r + 1,
            date: dateStr,
          });
        }
      }
      const last = list.pop();
      list.splice(1, 0, last);
    }
    setFixtures((prev) => [...prev.filter((f) => f.leagueId !== leagueId), ...generated]);
    if (supabase) {
      await supabase.from('fixtures').delete().eq('league_id', leagueId);
      await supabase.from('fixtures').insert(
        generated.map((f) => ({
          id: f.id,
          league_id: f.leagueId,
          home_id: f.homeId,
          away_id: f.awayId,
          gw: f.gw,
          date: f.date,
        }))
      );
    }
    showToast(
      lang === 'es'
        ? `¡${generated.length} partidos generados!`
        : `${generated.length} round-robin fixtures generated!`
    );
  };

  const handleTogglePlayerInLeague = async (leagueId, playerId) => {
    if (!requireAdmin('manage league roster')) return;
    const league = leagues.find((l) => l.id === leagueId);
    if (!league) return;
    const isRemoving = league.memberIds.includes(playerId);
    if (!isRemoving && league.memberIds.length >= league.maxClubs) {
      showToast(lang === 'es' ? 'Límite de clubes alcanzado.' : 'Max clubs limit reached.');
      return;
    }
    const nextIds = isRemoving
      ? league.memberIds.filter((id) => id !== playerId)
      : [...league.memberIds, playerId];
    setLeagues((prev) => prev.map((l) => (l.id === leagueId ? { ...l, memberIds: nextIds } : l)));
    if (isRemoving) {
      const removedMatchIds = matches
        .filter((m) => m.leagueId === leagueId && (m.homeId === playerId || m.awayId === playerId))
        .map((m) => m.id);
      const removedFixtureIds = fixtures
        .filter((f) => f.leagueId === leagueId && (f.homeId === playerId || f.awayId === playerId))
        .map((f) => f.id);
      setMatches((prev) => prev.filter((m) => !removedMatchIds.includes(m.id)));
      setFixtures((prev) => prev.filter((f) => !removedFixtureIds.includes(f.id)));
      if (supabase) {
        await supabase.from('leagues').update({ member_ids: nextIds }).eq('id', leagueId);
        await Promise.all([
          ...removedMatchIds.map((id) => supabase.from('matches').delete().eq('id', id)),
          ...removedFixtureIds.map((id) => supabase.from('fixtures').delete().eq('id', id)),
        ]);
      }
      showToast(lang === 'es' ? 'Jugador y partidos eliminados.' : 'Player & their matches removed.');
      return;
    }
    if (supabase) {
      await supabase.from('leagues').update({ member_ids: nextIds }).eq('id', leagueId);
    }
  };

  const handleUpdateTeamName = async (leagueId, playerId, teamName) => {
    if (!requireAdmin('update club names')) return;
    const league = leagues.find((l) => l.id === leagueId);
    const nextNames = { ...(league?.teamNames || {}), [playerId]: teamName };
    setLeagues((prev) => prev.map((l) => (l.id === leagueId ? { ...l, teamNames: nextNames } : l)));
    if (supabase) {
      await supabase.from('leagues').update({ team_names: nextNames }).eq('id', leagueId);
    }
  };

  const handleSubmitMatch = async (e) => {
    e.preventDefault();
    if (!requireAuth('submit a match result')) return;
    if (!activeLeague || activeLeague.status !== 'active') {
      showToast(lang === 'es' ? 'El administrador debe iniciar la liga primero.' : 'Admin must start the league first.');
      return;
    }
    if (subHomeId === subAwayId) {
      showToast(lang === 'es' ? 'Elige dos jugadores diferentes.' : 'Please select two different players.');
      return;
    }

    // Prevent submitting the same match twice (pending or approved, either home/away order)
    const gwNum = Number(subGw) || 1;
    const duplicate = matches.find(
      (m) =>
        m.leagueId === activeLeague.id &&
        Number(m.gw) === gwNum &&
        ((m.homeId === subHomeId && m.awayId === subAwayId) ||
          (m.homeId === subAwayId && m.awayId === subHomeId))
    );
    if (duplicate) {
      showToast(
        lang === 'es'
          ? `Este partido (GW ${gwNum}) ya fue enviado (${duplicate.status.toUpperCase()}).`
          : `This match (GW ${gwNum}) has already been submitted (${duplicate.status.toUpperCase()}).`
      );
      return;
    }

    // Require at least a photo/video upload OR a stream/video link as proof
    const trimmedLink = subProofLink.trim();
    if (!subProofFile && !trimmedLink) {
      showToast(
        lang === 'es'
          ? 'Se requiere evidencia: sube una foto/video o agrega un enlace de stream.'
          : 'Proof is required: upload a photo/video or provide a stream video link.'
      );
      return;
    }

    let proofUrl = trimmedLink;
    if (supabase && subProofFile) {
      const filePath = `${activeLeague.id}/${Date.now()}_${subProofFile.name}`;
      const { error: upErr } = await supabase.storage
        .from('match-proofs')
        .upload(filePath, subProofFile, { upsert: false });
      if (!upErr) {
        const { data: pub } = supabase.storage.from('match-proofs').getPublicUrl(filePath);
        proofUrl = pub?.publicUrl || trimmedLink;
      }
    }

    const newMatch = {
      id: `mt_${Date.now()}`,
      leagueId: activeLeague.id,
      homeId: subHomeId,
      awayId: subAwayId,
      homeScore: Number(subHomeScore),
      awayScore: Number(subAwayScore),
      gw: gwNum,
      date: new Date().toISOString().slice(0, 10),
      status: activeLeague.twoPartyVerify ? 'pending' : 'approved',
      submittedBy: currentUser?.gamertag || authUser?.email || 'Player',
      proofUrl,
    };

    setMatches((prev) => [newMatch, ...prev]);
    setSubProofFile(null);
    setSubProofLink('');
    setActiveTab('dashboard');

    if (supabase) {
      await supabase.from('matches').insert({
        id: newMatch.id,
        league_id: newMatch.leagueId,
        home_id: newMatch.homeId,
        away_id: newMatch.awayId,
        home_score: newMatch.homeScore,
        away_score: newMatch.awayScore,
        gw: newMatch.gw,
        date: newMatch.date,
        status: newMatch.status,
        submitted_by: newMatch.submittedBy,
        proof_url: newMatch.proofUrl,
      });
    }

    if (activeLeague.discordWebhook) {
      const homeName = getMember(subHomeId)?.gamertag || 'Home';
      const awayName = getMember(subAwayId)?.gamertag || 'Away';
      sendDiscordWebhook(
        activeLeague.discordWebhook,
        `⚽ **${activeLeague.name}** (GW ${newMatch.gw})\n${homeName} **${newMatch.homeScore} - ${newMatch.awayScore}** ${awayName}\nStatus: ${newMatch.status.toUpperCase()}`
      );
    }
    showToast(
      activeLeague.twoPartyVerify
        ? lang === 'es' ? 'Resultado enviado. Esperando confirmación.' : 'Result submitted. Awaiting confirmation.'
        : lang === 'es' ? '¡Resultado aprobado!' : 'Result approved!'
    );
  };

  const handleConfirmMatch = async (matchId, approve) => {
    if (!requireAuth('confirm or dispute a match')) return;
    if (approve) {
      setMatches((prev) => prev.map((m) => (m.id === matchId ? { ...m, status: 'approved' } : m)));
      if (supabase) await supabase.from('matches').update({ status: 'approved' }).eq('id', matchId);
      showToast(lang === 'es' ? 'Partido confirmado.' : 'Match confirmed.');
    } else {
      setMatches((prev) => prev.filter((m) => m.id !== matchId));
      if (supabase) await supabase.from('matches').delete().eq('id', matchId);
      showToast(lang === 'es' ? 'Resultado disputado.' : 'Result disputed.');
    }
  };

  const handleRegisterPlayer = async (e) => {
    e.preventDefault();
    if (!requireAuth('register a player')) return;
    const tag = regGamertag.trim();
    if (!tag) return;
    const normalizedPhone = formatE164(regPhone, regCountry);
    if (!isValidE164(normalizedPhone)) {
      showToast(lang === 'es' ? 'Formato de teléfono inválido (E.164).' : 'Invalid phone format (E.164).');
      return;
    }
    const colors = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#ef4444'];
    const newId = `m_${Date.now()}`;
    const newPlayer = {
      id: newId,
      authUid: authUser?.id || null,
      gamertag: tag,
      displayName: regDisplayName.trim() || tag,
      role: isAdmin ? regRole : 'player',
      color: colors[members.length % colors.length],
      rating: 5.5,
      country: regCountry,
      email: regEmail.trim() || authUser?.email || '',
      phone: normalizedPhone,
      platform: regPlatform,
      platformId: regPlatformId.trim(),
      discord: regDiscord.trim().replace(/^@/, ''),
      twitch: regTwitch.trim().replace(/^@/, ''),
      isLive: regIsLive,
      trophies: 0,
    };

    const targetLeagueId = inviteLeagueId || activeLeagueId;
    const targetLeague = leagues.find((l) => l.id === targetLeagueId);
    const nextMemberIds =
      targetLeague && targetLeague.memberIds.length < targetLeague.maxClubs
        ? [...targetLeague.memberIds, newId]
        : targetLeague?.memberIds || [];
    const nextTeamNames = {
      ...(targetLeague?.teamNames || {}),
      [newId]: regTeamName.trim(),
    };

    setMembers((prev) => [...prev, newPlayer]);
    setLeagues((prev) =>
      prev.map((l) =>
        l.id === targetLeagueId
          ? {
              ...l,
              memberIds: nextMemberIds,
              teamNames: nextTeamNames,
            }
          : l
      )
    );

    if (supabase) {
      await supabase.from('members').insert({
        id: newPlayer.id,
        auth_uid: newPlayer.authUid,
        gamertag: newPlayer.gamertag,
        display_name: newPlayer.displayName,
        role: newPlayer.role,
        country: newPlayer.country,
        email: newPlayer.email,
        phone: newPlayer.phone,
        platform: newPlayer.platform,
        platform_id: newPlayer.platformId,
        discord: newPlayer.discord,
        twitch: newPlayer.twitch,
        is_live: newPlayer.isLive,
        trophies: newPlayer.trophies,
        rating: newPlayer.rating,
        color: newPlayer.color,
      });
      if (targetLeague) {
        await supabase
          .from('leagues')
          .update({ member_ids: nextMemberIds, team_names: nextTeamNames })
          .eq('id', targetLeagueId);
      }
    }

    setRegGamertag('');
    setRegDisplayName('');
    setRegTeamName('');
    setRegEmail('');
    setRegPhone('');
    setRegPlatform('PlayStation');
    setRegPlatformId('');
    setRegDiscord('');
    setRegTwitch('');
    setRegIsLive(false);
    setRegRole('player');
    setShowRegisterModal(false);
    setInviteLeagueId(null);
    showToast(lang === 'es' ? `¡Bienvenido ${tag}!` : `Welcome ${tag}!`);
  };

  const openEditProfile = (member) => {
    if (!requireAuth('edit a profile')) return;
    if (!isAdmin && currentUser?.id !== member.id) {
      showToast(lang === 'es' ? 'Solo puedes editar tu propio perfil.' : 'You can only edit your own profile.');
      return;
    }
    setEditProfileId(member.id);
    setEditDisplayName(member.displayName || '');
    setEditEmail(member.email || '');
    setEditPhone(member.phone || '');
    setEditPlatform(member.platform || 'PlayStation');
    setEditPlatformId(member.platformId || '');
    setEditCountry(member.country || 'SV');
    setEditDiscord(member.discord || '');
    setEditTwitch(member.twitch || '');
    setEditIsLive(Boolean(member.isLive));
    setEditRole(member.role || 'player');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!editProfileId) return;
    const normalizedPhone = formatE164(editPhone, editCountry);
    if (!isValidE164(normalizedPhone)) {
      showToast(lang === 'es' ? 'Formato de teléfono inválido (E.164).' : 'Invalid phone format (E.164).');
      return;
    }
    const updatedFields = {
      displayName: editDisplayName.trim() || 'Player',
      email: editEmail.trim(),
      phone: normalizedPhone,
      platform: editPlatform,
      platformId: editPlatformId.trim(),
      country: editCountry,
      discord: editDiscord.trim().replace(/^@/, ''),
      twitch: editTwitch.trim().replace(/^@/, ''),
      isLive: editIsLive,
      ...(isAdmin ? { role: editProfileId === 'm0' ? 'admin' : editRole } : {}),
    };
    setMembers((prev) => prev.map((m) => (m.id === editProfileId ? { ...m, ...updatedFields } : m)));
    if (supabase) {
      const dbUpdate = {
        display_name: updatedFields.displayName,
        email: updatedFields.email,
        phone: updatedFields.phone,
        platform: updatedFields.platform,
        platform_id: updatedFields.platformId,
        country: updatedFields.country,
        discord: updatedFields.discord,
        twitch: updatedFields.twitch,
        is_live: updatedFields.isLive,
      };
      if (isAdmin) {
        dbUpdate.role = updatedFields.role;
      }
      await supabase
        .from('members')
        .update(dbUpdate)
        .eq('id', editProfileId);
    }
    setEditProfileId(null);
    showToast(lang === 'es' ? '¡Perfil actualizado!' : 'Profile updated!');
  };

  const copyInviteLink = (leagueId) => {
    const url = `${window.location.origin}/?join=${leagueId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast(lang === 'es' ? '¡Enlace copiado!' : 'Invite link copied!');
  };

  const navItems = [
    { id: 'dashboard', label: lang === 'es' ? 'Tabla y Panel' : 'Dashboard & Table', icon: Trophy },
    { id: 'submit', label: lang === 'es' ? 'Subir Resultado' : 'Submit Result & OCR', icon: Upload },
    { id: 'history', label: lang === 'es' ? 'Historial y Trofeos' : 'Competitive History', icon: TrendingUp },
    { id: 'members', label: lang === 'es' ? 'Miembros y Perfiles' : 'Members & Profiles', icon: Users },
    { id: 'how', label: lang === 'es' ? 'Cómo Funciona' : 'How It Works', icon: BookOpen },
    { id: 'leagues', label: lang === 'es' ? 'Mis Ligas' : 'My Leagues', icon: Layers, badge: leagues.length },
  ];

  return (
    <div className={`min-h-screen flex flex-col md:flex-row transition-colors ${pageBg}`}>
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* SIDEBAR */}
      <aside className={`w-full md:w-64 md:min-h-screen border-b md:border-b-0 md:border-r flex flex-col shrink-0 ${surfaceBg}`}>
        <div className="p-5 flex items-center gap-3 border-b border-slate-800/40">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="font-black text-base leading-tight truncate">Liga Salvadoreña</h1>
            <p className={`text-[11px] truncate ${mutedText}`}>EA SPORTS FC 27 • 2026</p>
          </div>
        </div>

        <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : isLight
                      ? 'text-slate-600 hover:bg-slate-100'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* AUTH & FOOTER */}
        <div className="hidden md:block mt-auto p-4 border-t border-slate-800/40 space-y-3">
          {authReady && authUser ? (
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0"
                  style={{ backgroundColor: currentUser?.color || '#10b981' }}
                >
                  {(currentUser?.gamertag || authUser.email || 'U').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold truncate">{currentUser?.gamertag || authUser.email}</p>
                  <p className={`text-[11px] flex items-center gap-1 ${mutedText}`}>
                    <Shield className="w-3 h-3 text-emerald-400" />
                    {isAdmin ? 'Super Admin' : 'Verified Player'}
                  </p>
                </div>
                {currentUser && (
                  <button
                    onClick={() => openEditProfile(currentUser)}
                    className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'}`}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                onClick={handleSignOut}
                className={`w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold border ${
                  isLight ? 'border-slate-200 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" />
                {lang === 'es' ? 'Cerrar Sesión' : 'Sign Out'}
              </button>
            </div>
          ) : (
            <button
              onClick={() => { setAuthMode('login'); setAuthError(''); setShowAuthModal(true); }}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              <Lock className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Iniciar Sesión (Jugador / Admin)' : 'Sign In (Player / Admin)'}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setLang(lang === 'en' ? 'es' : 'en')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold border ${
                isLight ? 'border-slate-200 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Español' : 'English'}
            </button>
            <button
              onClick={() => setTheme(isLight ? 'dark' : 'light')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold border ${
                isLight ? 'border-slate-200 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'
              }`}
            >
              {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {isLight ? 'Dark' : 'Light'}
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400">
                {activeLeague?.game}
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeLeague?.status === 'active' ? 'bg-blue-500/15 text-blue-400' : 'bg-amber-500/15 text-amber-400'
              }`}>
                {activeLeague?.status === 'active' ? (lang === 'es' ? 'ACTIVA' : 'ACTIVE') : (lang === 'es' ? 'BORRADOR' : 'DRAFT')}
              </span>
              <span className={`text-xs ${mutedText}`}>
                {activeLeague?.memberIds.length} / {activeLeague?.maxClubs} {lang === 'es' ? 'Jugadores' : 'Players'}
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-black tracking-tight">{activeLeague?.name}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeLeagueId}
              onChange={(e) => setActiveLeagueId(e.target.value)}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
                isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
              }`}
            >
              {leagues.map((l) => (
                <option key={l.id} value={l.id}>[{l.season}] {l.name}</option>
              ))}
            </select>
            {!authUser && supabase && (
              <button
                onClick={() => { setAuthMode('login'); setAuthError(''); setShowAuthModal(true); }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
              >
                <Lock className="w-4 h-4" />
                {lang === 'es' ? 'Iniciar Sesión' : 'Sign In'}
              </button>
            )}
            <button
              onClick={() => { if (requireAuth('register a player')) setShowRegisterModal(true); }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
            >
              <UserPlus className="w-4 h-4" />
              {lang === 'es' ? 'Unirse / Registro' : 'Join / Register'}
            </button>
            {isAdmin && (
              <button
                onClick={() => setShowCreateLeague(true)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold ${
                  isLight ? 'bg-white border-slate-300 hover:bg-slate-100' : 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                }`}
              >
                <Plus className="w-4 h-4" />
                {lang === 'es' ? 'Nueva Liga' : 'New League'}
              </button>
            )}
            <button
              onClick={() => { if (requireAuth('submit a result')) setActiveTab('submit'); }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              <Upload className="w-4 h-4" />
              {lang === 'es' ? 'Subir Resultado' : 'Submit Result'}
            </button>
          </div>
        </header>

        {/* DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {isAdmin && activeLeague && (
              <div className={`p-4 rounded-2xl border flex flex-wrap items-center gap-2 ${surfaceBg}`}>
                <span className={`text-[11px] font-bold uppercase tracking-wider mr-2 ${mutedText}`}>
                  {lang === 'es' ? 'Controles Admin:' : 'Admin Controls:'}
                </span>
                {activeLeague.status === 'draft' && (
                  <button
                    onClick={() => handleStartLeague(activeLeague.id)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {lang === 'es' ? 'Iniciar Liga' : 'Start League'}
                  </button>
                )}
                <button
                  onClick={() => setManageLeagueId(activeLeague.id)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-bold ${
                    isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Gestionar Roster' : 'Manage Roster'}
                </button>
                <button
                  onClick={() => handleGenerateFixtures(activeLeague.id)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white text-xs font-bold"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Generar Partidos' : 'Generate Fixtures'}
                </button>
                <button
                  onClick={() => setInviteLeagueId(activeLeague.id)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white text-xs font-bold"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Invitar / QR' : 'Invite / QR'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                <p className={`text-[11px] font-bold uppercase tracking-wider mb-3 ${mutedText}`}>{lang === 'es' ? 'Sistema de Puntos' : 'Points System'}</p>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div><p className="text-2xl font-black text-emerald-400">3</p><p className={`text-[11px] ${mutedText}`}>Win</p></div>
                  <div><p className="text-2xl font-black text-amber-400">1</p><p className={`text-[11px] ${mutedText}`}>Draw</p></div>
                  <div><p className="text-2xl font-black">0</p><p className={`text-[11px] ${mutedText}`}>Loss</p></div>
                  <div><p className="text-2xl font-black text-rose-400">{activeLeague?.noShowPenalty ? '-1' : '0'}</p><p className={`text-[11px] ${mutedText}`}>No-Show</p></div>
                </div>
              </div>

              <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                <p className={`text-[11px] font-bold uppercase tracking-wider mb-3 ${mutedText}`}>{lang === 'es' ? 'Capacidad de Clubes' : 'Roster Capacity'}</p>
                <div className="flex items-baseline justify-between mb-2">
                  <p className="text-2xl font-black">
                    {activeLeague?.memberIds.length} <span className={`text-sm font-normal ${mutedText}`}>/ {activeLeague?.maxClubs}</span>
                  </p>
                  <span className="text-xs font-bold text-emerald-400">
                    {activeLeague?.memberIds.length >= activeLeague?.maxClubs ? 'Full' : 'Open'}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${Math.min(100, ((activeLeague?.memberIds.length || 0) / (activeLeague?.maxClubs || 1)) * 100)}%` }}
                  />
                </div>
              </div>

              <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                <p className={`text-[11px] font-bold uppercase tracking-wider mb-3 ${mutedText}`}>{lang === 'es' ? 'Mi Próximo Partido' : 'My Next Fixture'}</p>
                {myNextFixture ? (
                  <div className="space-y-2">
                    <p className="text-sm font-bold">
                      {getMember(myNextFixture.homeId)?.gamertag} <span className={mutedText}>vs</span> {getMember(myNextFixture.awayId)?.gamertag}
                    </p>
                    <p className={`text-[11px] ${mutedText}`}>GW {myNextFixture.gw} • {myNextFixture.date}</p>
                  </div>
                ) : (
                  <p className={`text-xs ${mutedText}`}>{lang === 'es' ? 'No hay partidos asignados.' : 'No upcoming fixtures assigned.'}</p>
                )}
              </div>
            </div>

            {pendingMatches.length > 0 && (
              <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-3">
                <p className="text-sm font-bold text-amber-400">
                  {lang === 'es' ? `Esperando Confirmación (${pendingMatches.length})` : `Awaiting Opponent Confirmation (${pendingMatches.length})`}
                </p>
                {pendingMatches.map((mt) => (
                  <div key={mt.id} className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${surfaceBg}`}>
                    <div>
                      <p className="font-bold text-sm">
                        {getMember(mt.homeId)?.gamertag} <span className="text-emerald-400 mx-1">{mt.homeScore} - {mt.awayScore}</span> {getMember(mt.awayId)?.gamertag}
                      </p>
                      <p className={`text-[11px] ${mutedText}`}>GW {mt.gw} • Submitted by {mt.submittedBy}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleConfirmMatch(mt.id, true)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                        <Check className="w-3.5 h-3.5" /> Confirm
                      </button>
                      <button onClick={() => handleConfirmMatch(mt.id, false)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold">
                        <X className="w-3.5 h-3.5" /> Dispute
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className={`p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  {lang === 'es' ? `Próximos Partidos (${filteredFixtures.length})` : `Upcoming Fixtures (${filteredFixtures.length})`}
                </h3>
                <select
                  value={fixturePlayerFilter}
                  onChange={(e) => setFixturePlayerFilter(e.target.value)}
                  className={`px-3 py-1.5 rounded-lg border text-xs ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                >
                  <option value="all">{lang === 'es' ? 'Todos los jugadores' : 'All Players'}</option>
                  {activeLeagueMembers.map((m) => (
                    <option key={m.id} value={m.id}>{m.gamertag}</option>
                  ))}
                </select>
              </div>
              {filteredFixtures.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>{lang === 'es' ? 'No hay partidos programados.' : 'No scheduled fixtures for this filter.'}</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredFixtures.map((fx) => {
                    const submittedMatch = matches.find(
                      (m) =>
                        m.leagueId === activeLeague?.id &&
                        Number(m.gw) === Number(fx.gw) &&
                        ((m.homeId === fx.homeId && m.awayId === fx.awayId) ||
                          (m.homeId === fx.awayId && m.awayId === fx.homeId))
                    );
                    return (
                      <div key={fx.id} className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/60'}`}>
                        <div>
                          <p className="text-sm font-bold">{getMember(fx.homeId)?.gamertag} <span className={mutedText}>vs</span> {getMember(fx.awayId)?.gamertag}</p>
                          <p className={`text-[11px] ${mutedText}`}>{lang === 'es' ? `Jornada ${fx.gw}` : `Matchday ${fx.gw}`} • {fx.date}</p>
                        </div>
                        {submittedMatch ? (
                          <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase ${
                            submittedMatch.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}>
                            {submittedMatch.status === 'approved'
                              ? `${submittedMatch.homeScore}-${submittedMatch.awayScore}`
                              : (lang === 'es' ? 'Pendiente' : 'Pending')}
                          </span>
                        ) : (
                          <button
                            onClick={() => {
                              if (!requireAuth('submit a score')) return;
                              setSubHomeId(fx.homeId);
                              setSubAwayId(fx.awayId);
                              setSubGw(fx.gw);
                              setActiveTab('submit');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white text-xs font-bold"
                          >
                            {lang === 'es' ? 'Enviar' : 'Submit'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className={`rounded-2xl border overflow-hidden ${surfaceBg}`}>
              <div className="p-5 border-b border-slate-800/40">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-emerald-400" />
                  {lang === 'es' ? 'Tabla de Posiciones' : 'Standings Leaderboard'}
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className={`text-[11px] uppercase tracking-wider ${isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-950/60 text-slate-400'}`}>
                    <tr>
                      <th className="py-3 px-4 text-left">POS</th>
                      <th className="py-3 px-4 text-left">{lang === 'es' ? 'Jugador / Equipo' : 'Player / Club'}</th>
                      <th className="py-3 px-3 text-center">P</th>
                      <th className="py-3 px-3 text-center">W</th>
                      <th className="py-3 px-3 text-center">D</th>
                      <th className="py-3 px-3 text-center">L</th>
                      <th className="py-3 px-3 text-center">GF</th>
                      <th className="py-3 px-3 text-center">GA</th>
                      <th className="py-3 px-3 text-center">GD</th>
                      <th className="py-3 px-3 text-center">WIN %</th>
                      <th className="py-3 px-3 text-center">FORM</th>
                      <th className="py-3 px-4 text-center">PTS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {standings.map((row, idx) => (
                      <tr
                        key={row.id}
                        onDoubleClick={() => setInspectPlayerId(row.id)}
                        className={`cursor-pointer select-none ${isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-800/40'}`}
                      >
                        <td className="py-3 px-4 font-black text-amber-400">{idx + 1}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-bold shrink-0" style={{ backgroundColor: row.color }}>
                              {row.gamertag.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold flex items-center gap-1.5 flex-wrap">
                                {row.gamertag} <span>{getFlag(row.country)}</span>
                                {row.twitch && (
                                  <a href={`https://twitch.tv/${row.twitch}`} target="_blank" rel="noopener noreferrer" className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-400 text-[9px] font-bold">
                                    Twitch
                                  </a>
                                )}
                              </p>
                              <p className={`text-[11px] truncate ${mutedText}`}>{row.teamName || row.displayName}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">{row.p}</td>
                        <td className="py-3 px-3 text-center text-emerald-400 font-semibold">{row.w}</td>
                        <td className="py-3 px-3 text-center">{row.d}</td>
                        <td className="py-3 px-3 text-center">{row.l}</td>
                        <td className="py-3 px-3 text-center">{row.gf}</td>
                        <td className="py-3 px-3 text-center">{row.ga}</td>
                        <td className="py-3 px-3 text-center font-semibold">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                        <td className="py-3 px-3 text-center text-xs">{row.winPct === '-' ? '-' : `${row.winPct}%`}</td>
                        <td className="py-3 px-3">
                          <div className="flex items-center justify-center gap-1">
                            {row.form.length === 0 ? <span className={mutedText}>-</span> : row.form.map((f, i) => (
                              <span key={i} className={`w-4 h-4 rounded text-[9px] font-black flex items-center justify-center text-white ${f === 'W' ? 'bg-emerald-500' : f === 'D' ? 'bg-amber-500' : 'bg-rose-500'}`}>{f}</span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center font-black text-emerald-400">{row.pts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUBMIT */}
        {activeTab === 'submit' && (
          <div className={`max-w-2xl p-6 rounded-2xl border space-y-5 ${surfaceBg}`}>
            <div>
              <h3 className="text-lg font-black">{lang === 'es' ? 'Subir Resultado del Partido' : 'Submit Match Result & Proof'}</h3>
              <p className={`text-xs ${mutedText}`}>
                {lang === 'es'
                  ? 'Ingresa el marcador final y adjunta una foto, video o enlace de transmisión como evidencia.'
                  : 'Enter the final score and provide a photo, video, or stream link as proof.'}
              </p>
            </div>
            <form onSubmit={handleSubmitMatch} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">{lang === 'es' ? 'Jugador Local' : 'Home Player'}</label>
                  <select value={subHomeId} onChange={(e) => setSubHomeId(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}>
                    {activeLeagueMembers.map((m) => <option key={m.id} value={m.id}>{m.gamertag}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{lang === 'es' ? 'Jugador Visitante' : 'Away Player'}</label>
                  <select value={subAwayId} onChange={(e) => setSubAwayId(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}>
                    {activeLeagueMembers.map((m) => <option key={m.id} value={m.id}>{m.gamertag}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">{lang === 'es' ? 'Goles Local' : 'Home Score'}</label>
                  <input type="number" min="0" value={subHomeScore} onChange={(e) => setSubHomeScore(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm font-bold text-center ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{lang === 'es' ? 'Goles Visitante' : 'Away Score'}</label>
                  <input type="number" min="0" value={subAwayScore} onChange={(e) => setSubAwayScore(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm font-bold text-center ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{lang === 'es' ? 'Jornada (GW)' : 'Matchday (GW)'}</label>
                  <input type="number" min="1" value={subGw} onChange={(e) => setSubGw(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-sm font-bold text-center ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
                </div>
              </div>
              <div className={`p-4 rounded-xl border border-dashed space-y-3 ${isLight ? 'border-slate-300 bg-slate-50' : 'border-rose-500/40 bg-rose-500/5'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-rose-400" />
                    {lang === 'es' ? 'Evidencia del Partido (Foto / Video)' : 'Proof Upload (Photo / Video)'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[10px] font-bold uppercase">
                    {lang === 'es' ? 'Requerido' : 'Required'}
                  </span>
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4"
                  onChange={(e) => setSubProofFile(e.target.files?.[0] || null)}
                  className="w-full text-xs"
                />
                <p className={`text-[11px] ${mutedText}`}>
                  {lang === 'es'
                    ? 'Soporta JPG, PNG, WebP o MP4.'
                    : 'Supports JPG, PNG, WebP, or MP4.'}
                  {subProofFile ? ` • ${subProofFile.name}` : ''}
                </p>
                <div className="pt-2 border-t border-slate-800/40">
                  <label className="block text-xs font-bold mb-1">
                    {lang === 'es' ? 'O pega un enlace de video / stream (Twitch, YouTube, Clip)' : 'Or paste a stream / video link (Twitch, YouTube, Clip)'}
                  </label>
                  <input
                    type="url"
                    value={subProofLink}
                    onChange={(e) => setSubProofLink(e.target.value)}
                    placeholder="https://www.twitch.tv/videos/... or https://youtu.be/..."
                    className={`w-full px-3 py-2 rounded-xl border text-xs ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm">
                {lang === 'es' ? 'Enviar Resultado' : 'Submit Result'}
              </button>
            </form>
          </div>
        )}

        {/* HISTORY */}
        {activeTab === 'history' && (
          <div className="space-y-6">
            <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
              <h3 className="font-black text-lg flex items-center gap-2 mb-4">
                <Award className="w-5 h-5 text-emerald-400" />
                {lang === 'es' ? 'Líderes de Premios en Vivo' : 'Live Awards Showcase'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {liveAwards.map((aw) => (
                  <div key={aw.en} className={`p-4 rounded-xl border text-center ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/60'}`}>
                    <p className="text-2xl mb-1">{aw.icon}</p>
                    <p className="font-bold text-xs uppercase tracking-wider text-amber-400">{lang === 'es' ? aw.es : aw.en}</p>
                    <p className="font-black text-sm mt-1.5 truncate">{aw.winner}</p>
                    <p className={`text-[11px] font-semibold mt-0.5 ${mutedText}`}>{aw.stat}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MEMBERS */}
        {activeTab === 'members' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {members.map((m) => {
              const cs = careerStatsMap[m.id] || { p: 0, w: 0, gf: 0 };
              const canEdit = isAdmin || (authUser && currentUser?.id === m.id);
              return (
                <div key={m.id} className={`p-4 rounded-2xl border space-y-3 ${surfaceBg}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0" style={{ backgroundColor: m.color }}>
                        {m.gamertag.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate flex items-center gap-1.5">{m.gamertag} {getFlag(m.country)}</p>
                        <p className={`text-[11px] truncate ${mutedText}`}>{m.displayName}</p>
                      </div>
                    </div>
                    {canEdit && (
                      <button onClick={() => openEditProfile(m)} className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'}`}>
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-[11px] pt-2 border-t border-slate-800/40">
                    <div><p className="font-black">{cs.p}</p><p className={mutedText}>GP</p></div>
                    <div><p className="font-black text-emerald-400">{cs.w}</p><p className={mutedText}>Wins</p></div>
                    <div><p className="font-black text-blue-400">{m.rating}</p><p className={mutedText}>Rating</p></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* HOW IT WORKS */}
        {activeTab === 'how' && (
          <div className="space-y-6">
            <div className={`p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-black">{lang === 'es' ? 'Reglamento Oficial' : 'Official Rules'}</h3>
                {isAdmin && !isEditingRules && (
                  <button onClick={() => { setRulesDraft(rules[lang]); setIsEditingRules(true); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                    <Edit3 className="w-3.5 h-3.5" /> Edit Rules
                  </button>
                )}
                {isEditingRules && (
                  <div className="flex gap-2">
                    <button onClick={() => { setRules((p) => ({ ...p, [lang]: rulesDraft })); setIsEditingRules(false); }} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">Publish</button>
                    <button onClick={() => setIsEditingRules(false)} className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-bold">Cancel</button>
                  </div>
                )}
              </div>
              {isEditingRules ? (
                <textarea value={rulesDraft} onChange={(e) => setRulesDraft(e.target.value)} rows={10} className={`w-full p-3 rounded-xl border text-sm font-mono ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              ) : (
                <pre className={`whitespace-pre-wrap font-sans text-sm leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{rules[lang]}</pre>
              )}
            </div>
            <div className={`p-6 rounded-2xl border ${surfaceBg}`}>
              <h3 className="text-lg font-black mb-4">Official FC 27 Awards</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {AWARDS_LIST.map((aw) => (
                  <div key={aw.en} className={`p-4 rounded-xl border ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/60'}`}>
                    <p className="text-2xl mb-1">{aw.icon}</p>
                    <p className="font-bold text-sm">{lang === 'es' ? aw.es : aw.en}</p>
                    <p className={`text-xs mt-1 ${mutedText}`}>{lang === 'es' ? aw.descEs : aw.descEn}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MY LEAGUES */}
        {activeTab === 'leagues' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-black">{lang === 'es' ? 'Mis Ligas' : 'My Leagues'}</h3>
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2">
                  {confirmResetStats ? (
                    <div className="flex items-center gap-1.5">
                      <button onClick={handleResetAllCounters} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold">Confirm Reset</button>
                      <button onClick={() => setConfirmResetStats(false)} className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-bold">No</button>
                    </div>
                  ) : (
                    <button onClick={() => setConfirmResetStats(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-500/40 text-rose-400 text-xs font-bold">
                      <Trash2 className="w-3.5 h-3.5" /> Reset Tournament (0)
                    </button>
                  )}
                  <button onClick={() => setShowCreateLeague(true)} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                    <Plus className="w-4 h-4" /> Create New League
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {leagues.map((lg) => (
                <div key={lg.id} className={`p-5 rounded-2xl border space-y-4 ${lg.id === activeLeagueId ? 'border-emerald-500/60' : ''} ${surfaceBg}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-black text-lg">{lg.name}</h4>
                      <p className={`text-xs ${mutedText}`}>{lg.memberIds.length} / {lg.maxClubs} Clubs • {lg.status.toUpperCase()}</p>
                    </div>
                    {lg.id !== activeLeagueId && (
                      <button onClick={() => { setActiveLeagueId(lg.id); setActiveTab('dashboard'); }} className="px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 text-xs font-bold">
                        Switch
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800/40">
                    {isAdmin && lg.status === 'draft' && (
                      <button onClick={() => handleStartLeague(lg.id)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold">
                        <Play className="w-3.5 h-3.5" /> Start League
                      </button>
                    )}
                    {isAdmin && (
                      <button onClick={() => setManageLeagueId(lg.id)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-bold">
                        <Users className="w-3.5 h-3.5" /> Manage Roster
                      </button>
                    )}
                    {isAdmin && (
                      <button onClick={() => handleGenerateFixtures(lg.id)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 text-xs font-bold">
                        <Calendar className="w-3.5 h-3.5" /> Generate Fixtures
                      </button>
                    )}
                    <button onClick={() => setInviteLeagueId(lg.id)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600/20 text-blue-400 text-xs font-bold">
                      <QrCode className="w-3.5 h-3.5" /> Invite / QR
                    </button>
                    {isAdmin && (
                      confirmDeleteLeagueId === lg.id ? (
                        <button onClick={() => handleDeleteLeague(lg.id)} className="ml-auto px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold">Confirm Delete</button>
                      ) : (
                        <button onClick={() => setConfirmDeleteLeagueId(lg.id)} className="ml-auto px-2.5 py-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 text-xs font-bold">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* REAL SUPABASE AUTH MODAL */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={() => setShowAuthModal(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={handleAuthSubmit} className={`w-full max-w-md p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">
                {authMode === 'login' ? (lang === 'es' ? 'Iniciar Sesión' : 'Sign In') : (lang === 'es' ? 'Crear Cuenta / Reclamar' : 'Create Account / Claim')}
              </h3>
              <button type="button" onClick={() => setShowAuthModal(false)} className="p-1.5 rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button>
            </div>
            <p className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg ${supabase ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
              {supabase
                ? 'Supabase: Connected'
                : 'Supabase: NOT Connected (Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)'}
            </p>
            {authError && <p className="text-xs font-semibold text-rose-400 bg-rose-500/10 p-2.5 rounded-lg">{authError}</p>}
            {authMode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {lang === 'es' ? 'Reclamar Jugador Existente (Opcional)' : 'Claim Pre-Created Player (Optional)'}
                  </label>
                  <select
                    value={claimMemberId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setClaimMemberId(id);
                      const target = members.find((m) => m.id === id);
                      if (target) {
                        setAuthGamertag(target.gamertag || '');
                        if (target.email) setAuthEmail(target.email);
                      }
                    }}
                    className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  >
                    <option value="">{lang === 'es' ? '-- Nuevo jugador --' : '-- New player --'}</option>
                    {members
                      .filter((m) => m.id !== 'm0' && !m.authUid)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.gamertag} ({m.displayName})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Gamertag (matches roster if claiming)</label>
                  <input required type="text" value={authGamertag} onChange={(e) => setAuthGamertag(e.target.value)} placeholder="e.g. Brioso" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input required type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="player@email.com" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Password</label>
              <input required type="password" minLength={6} value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <button disabled={authLoading} type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm disabled:opacity-50">
              {authLoading ? '...' : authMode === 'login' ? 'Sign In' : 'Sign Up / Claim'}
            </button>
            <button type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthError(''); }} className={`w-full text-xs font-semibold ${mutedText} hover:underline`}>
              {authMode === 'login' ? 'Need an account? Sign up / Claim' : 'Already have an account? Sign in'}
            </button>
          </form>
        </div>
      )}

      {/* INSPECT PLAYER MODAL */}
      {inspectedPlayer && inspectedRow && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={() => setInspectPlayerId(null)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black flex items-center gap-2">{inspectedPlayer.gamertag} {getFlag(inspectedPlayer.country)}</h3>
              <button onClick={() => setInspectPlayerId(null)} className="p-1.5 rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl border border-slate-800"><p className="font-black">{inspectedRow.p}</p><p className={mutedText}>P</p></div>
              <div className="p-2 rounded-xl border border-slate-800"><p className="font-black text-emerald-400">{inspectedRow.w}</p><p className={mutedText}>W</p></div>
              <div className="p-2 rounded-xl border border-slate-800"><p className="font-black">{inspectedRow.gd}</p><p className={mutedText}>GD</p></div>
              <div className="p-2 rounded-xl border border-slate-800"><p className="font-black text-emerald-400">{inspectedRow.pts}</p><p className={mutedText}>PTS</p></div>
            </div>
            <div className="space-y-2">
              <h4 className="font-bold text-sm">Remaining Fixtures ({inspectedFixtures.length})</h4>
              {inspectedFixtures.map((fx) => (
                <div key={fx.id} className="p-3 rounded-xl border border-slate-800 text-xs flex justify-between">
                  <span>{getMember(fx.homeId)?.gamertag} vs {getMember(fx.awayId)?.gamertag}</span>
                  <span className={mutedText}>GW {fx.gw}</span>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <h4 className="font-bold text-sm">Match History ({inspectedMatches.length})</h4>
              {inspectedMatches.map((mt) => (
                <div key={mt.id} className="p-3 rounded-xl border border-slate-800 text-xs flex justify-between">
                  <span>{getMember(mt.homeId)?.gamertag} {mt.homeScore} - {mt.awayScore} {getMember(mt.awayId)?.gamertag}</span>
                  <span className="uppercase text-emerald-400 font-bold">{mt.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CREATE LEAGUE MODAL */}
      {showCreateLeague && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleCreateLeague} className={`w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">{lang === 'es' ? 'Crear Nueva Liga' : 'Create New League'}</h3>
              <button type="button" onClick={() => setShowCreateLeague(false)} className="p-1.5 rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Nombre de la Liga' : 'League Name'}</label>
              <input required type="text" value={newLeagueName} onChange={(e) => setNewLeagueName(e.target.value)} placeholder={lang === 'es' ? 'Nombre de la Liga' : 'League Name'} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Temporada' : 'Season'}</label>
                <input type="text" value={newLeagueSeason} onChange={(e) => setNewLeagueSeason(e.target.value)} placeholder={lang === 'es' ? 'Temporada' : 'Season'} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Máximo de Clubes' : 'Max Clubs'}</label>
                <input type="number" min="2" max="32" value={newLeagueMaxClubs} onChange={(e) => setNewLeagueMaxClubs(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-800/70 space-y-2 text-xs font-semibold">
              <p className={`text-[11px] uppercase tracking-wider font-bold ${mutedText}`}>
                {lang === 'es' ? 'Reglas y Opciones de Liga' : 'League Rules & Options'}
              </p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={newLeagueNoShow} onChange={(e) => setNewLeagueNoShow(e.target.checked)} />
                {lang === 'es' ? 'Penalización -1 pt por No-Show' : 'Deduct -1 pt for No-Show'}
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={newLeagueVerify} onChange={(e) => setNewLeagueVerify(e.target.checked)} />
                {lang === 'es' ? 'Requiere verificación del rival' : 'Require Two-Party Verification'}
              </label>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Discord Webhook URL ({lang === 'es' ? 'Opcional' : 'Optional'})</label>
              <input type="url" value={newLeagueWebhook} onChange={(e) => setNewLeagueWebhook(e.target.value)} placeholder="https://discord.com/api/webhooks/..." className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold">
                  {lang === 'es'
                    ? `Seleccionar Jugadores (${newLeagueSelectedIds.length}/${newLeagueMaxClubs})`
                    : `Select Players (${newLeagueSelectedIds.length}/${newLeagueMaxClubs})`}
                </p>
                <div className="flex items-center gap-1.5">
                  <select
                    value={newLeagueLocationFilter}
                    onChange={(e) => setNewLeagueLocationFilter(e.target.value)}
                    aria-label={lang === 'es' ? 'Filtrar por ubicación' : 'Filter by location'}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-semibold ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  >
                    <option value="all">{lang === 'es' ? 'Todos (SV / US)' : 'All Locations'}</option>
                    <option value="SV">🇸🇻 El Salvador (SV)</option>
                    <option value="US">🇺🇸 USA (US)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const filteredIds = members
                        .filter((m) => m.id !== 'm0' && (newLeagueLocationFilter === 'all' || m.country === newLeagueLocationFilter))
                        .map((m) => m.id);
                      const cap = Number(newLeagueMaxClubs) || 10;
                      setNewLeagueSelectedIds((prev) => {
                        const merged = Array.from(new Set([...prev, ...filteredIds]));
                        return merged.slice(0, cap);
                      });
                    }}
                    className="px-2 py-1 rounded-lg bg-emerald-600/20 text-emerald-400 text-[11px] font-bold hover:bg-emerald-600 hover:text-white"
                  >
                    {lang === 'es' ? 'Seleccionar' : 'Select'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewLeagueSelectedIds(currentUser?.id ? [currentUser.id] : [])}
                    className="px-2 py-1 rounded-lg bg-slate-700 text-white text-[11px] font-bold"
                  >
                    {lang === 'es' ? 'Limpiar' : 'Clear'}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto p-2 rounded-xl border border-slate-800">
                {members
                  .filter((m) => m.id !== 'm0' && (newLeagueLocationFilter === 'all' || m.country === newLeagueLocationFilter))
                  .map((m) => {
                    const checked = newLeagueSelectedIds.includes(m.id);
                    return (
                      <label key={m.id} className="flex items-center gap-2 text-xs cursor-pointer py-0.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (checked) {
                              setNewLeagueSelectedIds((prev) => prev.filter((id) => id !== m.id));
                            } else if (newLeagueSelectedIds.length < Number(newLeagueMaxClubs)) {
                              setNewLeagueSelectedIds((prev) => [...prev, m.id]);
                            }
                          }}
                        />
                        <span className="truncate flex items-center gap-1">
                          {getFlag(m.country)} {m.gamertag}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreateLeague(false)} className="px-4 py-2 rounded-lg bg-slate-700 text-white text-xs font-bold">{lang === 'es' ? 'Cancelar' : 'Cancel'}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">{lang === 'es' ? 'Crear' : 'Create'}</button>
            </div>
          </form>
        </div>
      )}

      {/* MANAGE LEAGUE MODAL */}
      {managedLeague && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">{managedLeague.name} — Roster</h3>
              <button onClick={() => setManageLeagueId(null)} className="p-1.5 rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2">
              {members.filter((m) => m.id !== 'm0').map((m) => {
                const active = managedLeague.memberIds.includes(m.id);
                return (
                  <div key={m.id} className="p-2.5 rounded-xl border border-slate-800 flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input type="checkbox" checked={active} onChange={() => handleTogglePlayerInLeague(managedLeague.id, m.id)} />
                      {m.gamertag}
                    </label>
                    {active && (
                      <input type="text" placeholder="Club name" value={managedLeague.teamNames?.[m.id] || ''} onChange={(e) => handleUpdateTeamName(managedLeague.id, m.id, e.target.value)} className={`px-2.5 py-1 rounded-lg border text-xs w-44 ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* INVITE MODAL */}
      {inviteLeague && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm p-6 rounded-2xl border space-y-4 text-center ${surfaceBg}`}>
            <h3 className="text-lg font-black">Invite Players</h3>
            <img src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${window.location.origin}/?join=${inviteLeague.id}`)}`} alt="QR" className="mx-auto rounded-xl bg-white p-2" />
            <button onClick={() => copyInviteLink(inviteLeague.id)} className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
              <Copy className="w-4 h-4" /> Copy Invite Link
            </button>
            <div className="text-left space-y-1.5 pt-2 border-t border-slate-800/40">
              <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                {lang === 'es' ? 'Copiar enlace de reclamo directo' : 'Copy Direct Claim Link'}
              </p>
              <div className="max-h-36 overflow-y-auto space-y-1">
                {members
                  .filter((m) => m.id !== 'm0' && !m.authUid)
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/?join=${inviteLeague.id}&claim=${m.id}`;
                        navigator.clipboard?.writeText(url).catch(() => {});
                        showToast(lang === 'es' ? `Enlace copiado para ${m.gamertag}` : `Claim link copied for ${m.gamertag}`);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800/60 text-xs"
                    >
                      <span className="truncate font-semibold">{m.gamertag}</span>
                      <Copy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    </button>
                  ))}
              </div>
            </div>
            <button onClick={() => setInviteLeagueId(null)} className="w-full py-2 rounded-xl bg-slate-700 text-white text-xs font-bold">Close</button>
          </div>
        </div>
      )}

      {/* REGISTER MODAL */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleRegisterPlayer} className={`w-full max-w-md max-h-[90vh] overflow-y-auto p-6 rounded-2xl border space-y-3 ${surfaceBg}`}>
            <h3 className="text-lg font-black">{lang === 'es' ? 'Registro de Jugador' : 'Player Registration'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Gamertag *</label>
                <input required type="text" value={regGamertag} onChange={(e) => setRegGamertag(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Nombre' : 'Display Name'}</label>
                <input type="text" value={regDisplayName} onChange={(e) => setRegDisplayName(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="player@email.com" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Número de Teléfono (E.164 / WhatsApp)' : 'Phone Number (E.164 / WhatsApp)'}</label>
              <input type="tel" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} onBlur={() => setRegPhone(formatE164(regPhone, regCountry))} placeholder="+50370000000 / +13015550199" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Plataforma' : 'Platform'}</label>
                <select value={regPlatform} onChange={(e) => setRegPlatform(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}>
                  <option value="PlayStation">PlayStation</option>
                  <option value="Xbox">Xbox</option>
                  <option value="PC">PC</option>
                  <option value="Nintendo Switch">Nintendo Switch</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Platform User ID</label>
                <input type="text" value={regPlatformId} onChange={(e) => setRegPlatformId(e.target.value)} placeholder="PSN / Xbox / EA ID" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'País' : 'Country'}</label>
                <select value={regCountry} onChange={(e) => setRegCountry(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}>
                  <option value="SV">🇸🇻 El Salvador</option>
                  <option value="US">🇺🇸 USA</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Equipo / Club' : 'Club / Team'}</label>
                <input type="text" value={regTeamName} onChange={(e) => setRegTeamName(e.target.value)} placeholder="e.g. Real Madrid" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Discord Username</label>
              <input type="text" value={regDiscord} onChange={(e) => setRegDiscord(e.target.value)} placeholder="discord_username" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold mb-1">Twitch Username</label>
                <input type="text" value={regTwitch} onChange={(e) => setRegTwitch(e.target.value)} placeholder="twitch_username" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold pb-2 cursor-pointer">
                <input type="checkbox" checked={regIsLive} onChange={(e) => setRegIsLive(e.target.checked)} />
                {lang === 'es' ? 'En vivo ahora' : 'LIVE now'}
              </label>
            </div>
            {isAdmin && (
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Rol de Usuario' : 'User Role'}</label>
                <select
                  value={regRole}
                  onChange={(e) => setRegRole(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                >
                  <option value="player">{lang === 'es' ? 'Jugador (Player)' : 'Player'}</option>
                  <option value="admin">{lang === 'es' ? 'Administrador (Admin)' : 'Admin'}</option>
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => { setShowRegisterModal(false); setInviteLeagueId(null); }}
                className="px-4 py-2 rounded-lg bg-slate-700 text-white text-xs font-bold"
              >
                {lang === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold">
                {lang === 'es' ? 'Registrarse' : 'Register'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT PROFILE MODAL */}
      {editProfileId && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleSaveProfile} className={`w-full max-w-md max-h-[90vh] overflow-y-auto p-6 rounded-2xl border space-y-3 ${surfaceBg}`}>
            <h3 className="text-lg font-black">{lang === 'es' ? 'Editar Perfil' : 'Edit Profile'}</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Nombre' : 'Display Name'}</label>
              <input type="text" value={editDisplayName} onChange={(e) => setEditDisplayName(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="player@email.com" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Número de Teléfono (E.164 / WhatsApp)' : 'Phone Number (E.164 / WhatsApp)'}</label>
              <input type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} onBlur={() => setEditPhone(formatE164(editPhone, editCountry))} placeholder="+50370000000 / +13015550199" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Plataforma' : 'Platform'}</label>
                <select value={editPlatform} onChange={(e) => setEditPlatform(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}>
                  <option value="PlayStation">PlayStation</option>
                  <option value="Xbox">Xbox</option>
                  <option value="PC">PC</option>
                  <option value="Nintendo Switch">Nintendo Switch</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Platform User ID</label>
                <input type="text" value={editPlatformId} onChange={(e) => setEditPlatformId(e.target.value)} placeholder="PSN / Xbox / EA ID" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'País' : 'Country'}</label>
              <select value={editCountry} onChange={(e) => setEditCountry(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}>
                <option value="SV">🇸🇻 El Salvador</option>
                <option value="US">🇺🇸 USA</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Discord Username</label>
              <input type="text" value={editDiscord} onChange={(e) => setEditDiscord(e.target.value)} placeholder="discord_username" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold mb-1">Twitch Username</label>
                <input type="text" value={editTwitch} onChange={(e) => setEditTwitch(e.target.value)} placeholder="twitch_username" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold pb-2 cursor-pointer">
                <input type="checkbox" checked={editIsLive} onChange={(e) => setEditIsLive(e.target.checked)} />
                {lang === 'es' ? 'En vivo ahora' : 'LIVE now'}
              </label>
            </div>
            {isAdmin && editProfileId !== 'm0' && (
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Rol de Usuario' : 'User Role'}</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                >
                  <option value="player">{lang === 'es' ? 'Jugador (Player)' : 'Player'}</option>
                  <option value="admin">{lang === 'es' ? 'Administrador (Admin)' : 'Admin'}</option>
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditProfileId(null)} className="px-4 py-2 rounded-lg bg-slate-700 text-white text-xs font-bold">{lang === 'es' ? 'Cancelar' : 'Cancel'}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">{lang === 'es' ? 'Guardar' : 'Save'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
