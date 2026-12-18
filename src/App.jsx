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

// Lightweight Supabase REST/Auth client helper
const createLightweightSupabaseClient = (supabaseUrl, supabaseAnonKey) => {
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
          preferParts.push('resolution=merge-duplicates');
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
    // Ignore preview restrictions
  }
  return null;
};

const supabase = getSupabaseClient();

const INITIAL_MEMBERS = [
  { id: 'm0', gamertag: 'SuperAdmin', displayName: 'Super Admin', role: 'admin', color: '#10b981', rating: 0.0, country: 'US', email: 'mrmerino@ligaslv.com', phone: '', platform: 'PC', platformId: 'SuperAdmin', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm1', gamertag: 'MrMerino', displayName: 'MrMerino (Admin)', role: 'admin', color: '#10b981', rating: 8.6, country: 'US', email: 'melvin.merino@gmail.com', phone: '', platform: 'PlayStation', platformId: 'MrMerino_SV', discord: 'MrMerino', twitch: 'mrmerino_sv', isLive: false, trophies: 0 },
  { id: 'm2', gamertag: 'Chachideras12', displayName: 'Chachi', role: 'player', color: '#3b82f6', rating: 8.1, country: 'US', email: '', phone: '', platform: 'PlayStation', platformId: 'Chachideras12', discord: '', twitch: 'chachideras12', isLive: false, trophies: 0 },
  { id: 'm3', gamertag: 'Menjivar_103', displayName: 'Alberto Menjivar', role: 'player', color: '#8b5cf6', rating: 7.4, country: 'SV', email: '', phone: '', platform: 'Xbox', platformId: 'Menjivar103', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm4', gamertag: 'whizkaluf0', displayName: 'Stanley Majano', role: 'player', color: '#ec4899', rating: 7.5, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: 'whizkaluf0', discord: '', twitch: 'whizkaluf0', isLive: false, trophies: 0 },
  { id: 'm5', gamertag: 'Brioso', displayName: 'Brioso', role: 'player', color: '#f59e0b', rating: 6.8, country: 'SV', email: '', phone: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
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
    memberIds: INITIAL_MEMBERS.map((m) => m.id),
    teamNames: { m1: 'Real Madrid' },
  },
];

const loadState = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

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

export default function App() {
  const [lang, setLang] = useState(() => loadState('lslv_lang', 'en'));
  const [theme, setTheme] = useState(() => loadState('lslv_theme', 'dark'));
  const [activeTab, setActiveTab] = useState('dashboard');

  const [members, setMembers] = useState(() => loadState('lslv_members', INITIAL_MEMBERS));
  const [leagues, setLeagues] = useState(() => loadState('lslv_leagues', INITIAL_LEAGUES));
  const [activeLeagueId, setActiveLeagueId] = useState(() => loadState('lslv_active_league', 'lg1'));

  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup'
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [claimMemberId, setClaimMemberId] = useState('');
  const [inviteLeagueParam, setInviteLeagueParam] = useState('');
  const [inviteLeagueId, setInviteLeagueId] = useState(null);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  // Read ?join=leagueId&claim=memberId from invite URL
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const joinId = params.get('join');
      const claimId = params.get('claim');
      if (joinId) {
        setInviteLeagueParam(joinId);
        setActiveLeagueId(joinId);
      }
      if (claimId) {
        setClaimMemberId(claimId);
        setAuthMode('signup');
        setShowAuthModal(true);
      }
    } catch {
      // Ignore URL errors
    }
  }, []);

  const fetchSupabaseData = async () => {
    if (!supabase) return;
    const [mRes, lRes] = await Promise.all([
      supabase.from('members').select('*'),
      supabase.from('leagues').select('*'),
    ]);
    if (!mRes.error && Array.isArray(mRes.data) && mRes.data.length > 0) {
      setMembers(mRes.data.map(mapMemberRow));
    }
    if (!lRes.error && Array.isArray(lRes.data) && lRes.data.length > 0) {
      const mapped = lRes.data.map(mapLeagueRow);
      setLeagues(mapped);
      setActiveLeagueId((prev) => (mapped.some((l) => l.id === prev) ? prev : mapped[0].id));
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
      if (session?.user) fetchSupabaseData();
    });
    return () => listener?.subscription?.unsubscribe();
  }, []);

  const currentUser = useMemo(() => {
    if (!authUser) return null;
    const byUid = members.find((m) => m.authUid && m.authUid === authUser.id);
    if (byUid) return byUid;
    const emailLower = (authUser.email || '').toLowerCase();
    const byEmail = members.find((m) => (m.email || '').toLowerCase() === emailLower);
    if (byEmail) return byEmail;
    if (emailLower === 'mrmerino@ligaslv.com') {
      return members.find((m) => m.id === 'm0') || null;
    }
    return null;
  }, [authUser, members]);

  const isAdmin = Boolean(currentUser?.role === 'admin' && (!supabase || authUser));
  const activeLeague = leagues.find((l) => l.id === activeLeagueId) || leagues[0];
  const inviteLeague = leagues.find((l) => l.id === inviteLeagueId) || null;

  const linkUserToRosterMember = async (user, targetMemberId, targetLeagueId) => {
    if (!supabase || !user) return;
    const emailLower = (user.email || '').toLowerCase();

    // 1. If a specific pre-created roster member was selected to claim:
    if (targetMemberId) {
      const target = members.find((m) => m.id === targetMemberId);
      if (target) {
        const alreadyClaimedBySomeoneElse =
          target.authUid && target.authUid !== user.id;
        if (!alreadyClaimedBySomeoneElse) {
          await supabase
            .from('members')
            .update({ auth_uid: user.id, email: user.email || target.email })
            .eq('id', target.id);
        }
        if (targetLeagueId) {
          const lg = leagues.find((l) => l.id === targetLeagueId);
          if (lg && !lg.memberIds.includes(target.id) && lg.memberIds.length < lg.maxClubs) {
            await supabase
              .from('leagues')
              .update({ member_ids: [...lg.memberIds, target.id] })
              .eq('id', lg.id);
          }
        }
        return;
      }
    }

    // 2. Otherwise match by email if unlinked
    const byEmail = members.find((m) => (m.email || '').toLowerCase() === emailLower);
    if (byEmail && !byEmail.authUid) {
      await supabase.from('members').update({ auth_uid: user.id }).eq('id', byEmail.id);
    }
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    if (!supabase) return;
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
          await linkUserToRosterMember(data?.user, claimMemberId, inviteLeagueParam || activeLeagueId);
          setShowAuthModal(false);
          setAuthPassword('');
          setClaimMemberId('');
          await fetchSupabaseData();
          showToast(lang === 'es' ? '¡Sesión iniciada y perfil vinculado!' : 'Signed in and profile linked!');
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) {
          setAuthError(error.message);
        } else if (data?.user) {
          await linkUserToRosterMember(data.user, claimMemberId, inviteLeagueParam || activeLeagueId);
          setShowAuthModal(false);
          setAuthPassword('');
          setClaimMemberId('');
          await fetchSupabaseData();
          showToast(
            lang === 'es'
              ? 'Cuenta creada y vinculada al jugador.'
              : 'Account created and linked to roster profile!'
          );
        }
      }
    } catch (err) {
      setAuthError(err?.message || 'Authentication error.');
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

  const buildInviteUrl = (leagueId, memberId = '') => {
    const base = `${window.location.origin}/?join=${encodeURIComponent(leagueId)}`;
    return memberId ? `${base}&claim=${encodeURIComponent(memberId)}` : base;
  };

  const copyInviteLink = (leagueId, memberId = '') => {
    const url = buildInviteUrl(leagueId, memberId);
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast(
      memberId
        ? lang === 'es'
          ? '¡Enlace de reclamo copiado!'
          : 'Player claim link copied!'
        : lang === 'es'
          ? '¡Enlace de liga copiado!'
          : 'League invite link copied!'
    );
  };

  const isLight = theme === 'light';
  const surfaceBg = isLight ? 'bg-white border-slate-200' : 'bg-slate-900/90 border-slate-800';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  return (
    <div className={`min-h-screen p-6 ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'}`}>
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      <div className="max-w-4xl mx-auto space-y-6">
        <div className={`p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${surfaceBg}`}>
          <div>
            <h1 className="text-xl font-black flex items-center gap-2">
              <Trophy className="w-5 h-5 text-emerald-400" />
              {activeLeague?.name || 'Liga Salvadoreña'}
            </h1>
            <p className={`text-xs ${mutedText}`}>
              {authReady && authUser
                ? `${currentUser?.gamertag || authUser.email} • ${isAdmin ? 'Super Admin' : 'Verified Player'}`
                : 'Guest view — test a player invite/claim link below'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setLang(lang === 'en' ? 'es' : 'en')} className="px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" /> {lang === 'en' ? 'ES' : 'EN'}
            </button>
            <button onClick={() => setTheme(isLight ? 'dark' : 'light')} className="px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold">
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            {authUser ? (
              <button onClick={handleSignOut} className="px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold flex items-center gap-1">
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            ) : (
              <button onClick={() => { setAuthMode('login'); setClaimMemberId(''); setShowAuthModal(true); }} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Sign In / Claim
              </button>
            )}
            <button onClick={() => setInviteLeagueId(activeLeague?.id || 'lg1')} className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" /> Invite / QR
            </button>
          </div>
        </div>

        {/* Quick roster claim tester */}
        <div className={`p-5 rounded-2xl border space-y-3 ${surfaceBg}`}>
          <h2 className="font-black text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            {lang === 'es' ? 'Probar Invitación / Reclamo de Jugadores Creados' : 'Test Pre-Created Player Claim Links'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {members.map((m) => (
              <div key={m.id} className="p-3 rounded-xl border border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold flex items-center gap-1.5">
                    {m.gamertag}
                    {m.role === 'admin' && <Shield className="w-3.5 h-3.5 text-emerald-400" />}
                  </p>
                  <p className={mutedText}>
                    {m.authUid ? 'Claimed' : 'Unclaimed'} • {m.email || 'No email'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setClaimMemberId(m.id);
                      setAuthEmail(m.email || '');
                      setAuthMode('login');
                      setShowAuthModal(true);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 font-bold hover:bg-emerald-600 hover:text-white"
                  >
                    Claim
                  </button>
                  <button
                    onClick={() => copyInviteLink(activeLeague?.id || 'lg1', m.id)}
                    className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800"
                    title="Copy claim link"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* INVITE / QR MODAL WITH PLAYER CLAIM SELECTOR */}
      {inviteLeague && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={() => setInviteLeagueId(null)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md p-6 rounded-2xl border space-y-4 text-center ${surfaceBg}`}>
            <h3 className="text-lg font-black">{lang === 'es' ? 'Invitar / Reclamar Perfil' : 'Invite / Claim Profile'}</h3>
            <p className={`text-xs ${mutedText}`}>{inviteLeague.name}</p>
            <div className="text-left">
              <label className="block text-xs font-semibold mb-1">
                {lang === 'es' ? 'Jugador pre-creado (opcional)' : 'Pre-created player link (optional)'}
              </label>
              <select
                value={claimMemberId}
                onChange={(e) => setClaimMemberId(e.target.value)}
                className={`w-full px-3 py-2 rounded-lg border text-xs ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
              >
                <option value="">{lang === 'es' ? 'Enlace general de liga' : 'General league invite link'}</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.gamertag} ({m.id})</option>
                ))}
              </select>
            </div>
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(buildInviteUrl(inviteLeague.id, claimMemberId))}`}
              alt="QR"
              className="mx-auto rounded-xl bg-white p-2"
            />
            <button
              onClick={() => copyInviteLink(inviteLeague.id, claimMemberId)}
              className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
            >
              <Copy className="w-4 h-4" />
              {claimMemberId ? 'Copy Player Claim Link' : 'Copy Invite Link'}
            </button>
            <button onClick={() => setInviteLeagueId(null)} className="w-full py-2 rounded-xl bg-slate-700 text-white text-xs font-bold">
              Close
            </button>
          </div>
        </div>
      )}

      {/* AUTH / CLAIM MODAL */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={() => setShowAuthModal(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={handleAuthSubmit} className={`w-full max-w-md p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">
                {authMode === 'login' ? 'Sign In & Link Account' : 'Create Account & Claim Profile'}
              </h3>
              <button type="button" onClick={() => setShowAuthModal(false)} className="p-1.5 rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button>
            </div>
            {authError && <p className="text-xs font-semibold text-rose-400 bg-rose-500/10 p-2.5 rounded-lg">{authError}</p>}
            <div>
              <label className="block text-xs font-semibold mb-1">Claim Pre-Created Player</label>
              <select
                value={claimMemberId}
                onChange={(e) => setClaimMemberId(e.target.value)}
                className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
              >
                <option value="">Auto-match by email</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.gamertag} {m.authUid ? '(Claimed)' : '(Unclaimed)'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input required type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="player@email.com" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Password</label>
              <input required type="password" minLength={6} value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <button disabled={authLoading} type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm disabled:opacity-50">
              {authLoading ? '...' : authMode === 'login' ? 'Sign In' : 'Sign Up & Claim'}
            </button>
            <button type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthError(''); }} className={`w-full text-xs font-semibold ${mutedText} hover:underline`}>
              {authMode === 'login' ? 'Need an account? Sign up to claim' : 'Already have an account? Sign in'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
