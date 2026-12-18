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
} from 'lucide-react';

// ==========================================
// INITIAL DATA & CONSTANTS
// ==========================================
const INITIAL_MEMBERS = [
  { id: 'm1', gamertag: 'MrMerino', displayName: 'MrMerino (Admin)', role: 'admin', color: '#10b981', rating: 8.6, country: 'US', email: 'mrmerino@ligaslv.com', platform: 'PlayStation', platformId: 'MrMerino_SV', discord: 'MrMerino', twitch: 'mrmerino_sv', isLive: false, trophies: 0 },
  { id: 'm2', gamertag: 'Chachideras12', displayName: 'Chachi', role: 'player', color: '#3b82f6', rating: 8.1, country: 'US', email: '', platform: 'PlayStation', platformId: 'Chachideras12', discord: '', twitch: 'chachideras12', isLive: false, trophies: 0 },
  { id: 'm3', gamertag: 'Menjivar_103', displayName: 'Alberto Menjivar', role: 'player', color: '#8b5cf6', rating: 7.4, country: 'SV', email: '', platform: 'Xbox', platformId: 'Menjivar103', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm4', gamertag: 'whizkaluf0', displayName: 'Stanley Majano', role: 'player', color: '#ec4899', rating: 7.5, country: 'SV', email: '', platform: 'PlayStation', platformId: 'whizkaluf0', discord: '', twitch: 'whizkaluf0', isLive: false, trophies: 0 },
  { id: 'm5', gamertag: 'Brioso', displayName: 'Brioso', role: 'player', color: '#f59e0b', rating: 6.8, country: 'SV', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm6', gamertag: 'Turcios', displayName: 'Turcios', role: 'player', color: '#ef4444', rating: 6.7, country: 'US', email: '', platform: 'PC', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm7', gamertag: 'zarco0789', displayName: 'Zarco', role: 'player', color: '#06b6d4', rating: 6.9, country: 'SV', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm8', gamertag: 'alvarenga', displayName: 'Alvarenga', role: 'player', color: '#14b8a6', rating: 7.0, country: 'SV', email: '', platform: 'Xbox', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm9', gamertag: 'diegomv2292', displayName: 'DM', role: 'player', color: '#6366f1', rating: 6.5, country: 'US', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm10', gamertag: 'luifernan21', displayName: 'Luis Herrera', role: 'player', color: '#84cc16', rating: 7.2, country: 'SV', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm11', gamertag: 'Dyfre17', displayName: 'Fredy Castillo', role: 'player', color: '#f97316', rating: 6.6, country: 'SV', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm12', gamertag: 'NomercyPlayer07', displayName: 'Miguel Gámez', role: 'player', color: '#eab308', rating: 6.4, country: 'SV', email: '', platform: 'Xbox', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm13', gamertag: 'Kbra', displayName: 'Eliezer', role: 'player', color: '#a855f7', rating: 6.3, country: 'US', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm14', gamertag: 'XxDiablo_503xX', displayName: 'Javi', role: 'player', color: '#f43f5e', rating: 6.5, country: 'SV', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm15', gamertag: 'Jigsawsv', displayName: 'L.V', role: 'player', color: '#0ea5e9', rating: 6.2, country: 'SV', email: '', platform: 'PC', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm16', gamertag: 'worc11', displayName: 'Wilber Rodríguez', role: 'player', color: '#22c55e', rating: 6.6, country: 'SV', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm17', gamertag: 'Adiaz503', displayName: 'Carlos', role: 'player', color: '#d946ef', rating: 6.1, country: 'SV', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm18', gamertag: 'Gmariona_69', displayName: 'G. Mariona', role: 'player', color: '#64748b', rating: 6.0, country: 'SV', email: '', platform: 'Xbox', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm19', gamertag: 'lobo_calitos7', displayName: 'Lobo Calitos', role: 'player', color: '#fb7185', rating: 6.4, country: 'SV', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
  { id: 'm20', gamertag: 'nanybanos', displayName: 'Nany Banos', role: 'player', color: '#38bdf8', rating: 6.2, country: 'SV', email: '', platform: 'PlayStation', platformId: '', discord: '', twitch: '', isLive: false, trophies: 0 },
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
    teamNames: {
      m1: 'Real Madrid',
      m2: 'FC Barcelona',
      m3: 'Alianza FC',
      m4: 'Manchester City',
    },
  },
];

const INITIAL_MATCHES = [];

const INITIAL_FIXTURES = [];

const DEFAULT_RULES = {
  en: `1. MATCH SETTINGS
• Game: EA Sports FC 27 (Online Friendlies / 6-minute halves).
• Speed: Normal • Controls: Any.
• Both players must check in on Discord 10 minutes before kickoff.

2. POINTS SYSTEM
• Win: 3 pts | Draw: 1 pt | Loss: 0 pts | No-Show: -1 pt (if enabled for the league).
• Tie-breaker: Goal Difference (GD), then Goals For (GF).

3. REPORTING RESULTS
• Submit your score under "Submit Result & OCR" with a clear screenshot of the final score.
• When Two-Party Verification is ON, your opponent must confirm the result before it counts in the table.

4. FAIR PLAY
• No quitting or stalling. Disconnections are replayed for the remaining time only if proof is provided.`,
  es: `1. CONFIGURACIÓN DE PARTIDOS
• Juego: EA Sports FC 27 (Amistosos Online / 6 minutos por tiempo).
• Velocidad: Normal • Controles: Libres.
• Ambos jugadores deben confirmar en Discord 10 minutos antes del inicio.

2. SISTEMA DE PUNTOS
• Victoria: 3 pts | Empate: 1 pt | Derrota: 0 pts | No presentado: -1 pt (si está activo en la liga).
• Desempate: Diferencia de Goles (DG), luego Goles a Favor (GF).

3. ENVÍO DE RESULTADOS
• Sube el marcador en "Subir Resultado y OCR" con una captura clara del resultado final.
• Si la Verificación Doble está ACTIVA, tu rival debe confirmar el resultado antes de sumarse a la tabla.

4. JUEGO LIMPIO
• Prohibido abandonar o perder tiempo. Desconexiones se repiten solo por el tiempo restante con evidencia.`,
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

const getFlag = (country) => {
  const code = country === 'US' ? 'us' : 'sv';
  const label = country === 'US' ? 'USA' : 'El Salvador';
  return (
    <img
      src={`https://flagcdn.com/w40/${code}.png`}
      alt={label}
      title={label}
      className="inline-block w-4 h-3 rounded-[2px] object-cover align-middle shrink-0"
    />
  );
};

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
  if (cleaned.startsWith('+')) {
    return `+${digits}`;
  }
  if (defaultCountry === 'SV') {
    if (digits.startsWith('503') && digits.length >= 11) return `+${digits}`;
    return `+503${digits}`;
  }
  if (defaultCountry === 'US') {
    if (digits.startsWith('1') && digits.length === 11) return `+${digits}`;
    return `+1${digits}`;
  }
  return `+${digits}`;
};

const isValidE164 = (val) => !val || /^\+[1-9]\d{6,14}$/.test(val);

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
  const [matches, setMatches] = useState(() => loadState('lslv_matches', INITIAL_MATCHES));
  const [fixtures, setFixtures] = useState(() => loadState('lslv_fixtures', INITIAL_FIXTURES));
  const [rules, setRules] = useState(() => loadState('lslv_rules', DEFAULT_RULES));

  const [currentUserId, setCurrentUserId] = useState(() => loadState('lslv_current_user', 'm1'));
  const [showSwitchUser, setShowSwitchUser] = useState(false);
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

  // Submit Result state
  const [subHomeId, setSubHomeId] = useState('m1');
  const [subAwayId, setSubAwayId] = useState('m4');
  const [subHomeScore, setSubHomeScore] = useState(0);
  const [subAwayScore, setSubAwayScore] = useState(0);
  const [subGw, setSubGw] = useState(1);
  const [subProofName, setSubProofName] = useState('');

  // Persist to localStorage
  useEffect(() => { localStorage.setItem('lslv_lang', JSON.stringify(lang)); }, [lang]);
  useEffect(() => { localStorage.setItem('lslv_theme', JSON.stringify(theme)); }, [theme]);
  useEffect(() => { localStorage.setItem('lslv_members', JSON.stringify(members)); }, [members]);
  useEffect(() => { localStorage.setItem('lslv_leagues', JSON.stringify(leagues)); }, [leagues]);
  useEffect(() => { localStorage.setItem('lslv_active_league', JSON.stringify(activeLeagueId)); }, [activeLeagueId]);
  useEffect(() => { localStorage.setItem('lslv_matches', JSON.stringify(matches)); }, [matches]);
  useEffect(() => { localStorage.setItem('lslv_fixtures', JSON.stringify(fixtures)); }, [fixtures]);
  useEffect(() => { localStorage.setItem('lslv_rules', JSON.stringify(rules)); }, [rules]);
  useEffect(() => { localStorage.setItem('lslv_current_user', JSON.stringify(currentUserId)); }, [currentUserId]);

  // Derived theme classes
  const isLight = theme === 'light';
  const pageBg = isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100';
  const surfaceBg = isLight ? 'bg-white border-slate-200' : 'bg-slate-900/90 border-slate-800';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const getMember = (id) => members.find((m) => m.id === id);
  const currentUser = getMember(currentUserId) || members[0];
  const activeLeague = leagues.find((l) => l.id === activeLeagueId) || leagues[0];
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
    () => leagueFixtures.find((f) => f.homeId === currentUser?.id || f.awayId === currentUser?.id) || null,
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
      {
        icon: '🏆',
        en: 'League Champion',
        es: 'Campeón de Liga',
        winner: leader ? `${leader.gamertag} ${getFlag(leader.country)}` : '-',
        stat: leader ? `${leader.pts} PTS` : (lang === 'es' ? 'Sin partidos' : 'No matches'),
      },
      {
        icon: '⚽',
        en: 'Goal Machine',
        es: 'Máquina de Goles',
        winner: goalMachine ? `${goalMachine.gamertag} ${getFlag(goalMachine.country)}` : '-',
        stat: goalMachine ? `${goalMachine.gf} GF` : '-',
      },
      {
        icon: '🧱',
        en: 'The Wall',
        es: 'La Muralla',
        winner: theWall ? `${theWall.gamertag} ${getFlag(theWall.country)}` : '-',
        stat: theWall ? `${theWall.ga} GA` : '-',
      },
      {
        icon: '🛡️',
        en: 'Unbeaten Hero',
        es: 'Héroe Invicto',
        winner: unbeaten ? `${unbeaten.gamertag} ${getFlag(unbeaten.country)}` : '-',
        stat: unbeaten ? `${unbeaten.w}W-${unbeaten.d}D-0L` : '-',
      },
      {
        icon: '🚀',
        en: 'Demolition Man',
        es: 'Demolición Total',
        winner: demoWinner ? `${demoWinner.gamertag} ${getFlag(demoWinner.country)}` : '-',
        stat: demoScore ? `+${bestMargin} (${demoScore})` : '-',
      },
    ];
  }, [activeLeague, matches, standings, members, lang]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const sendDiscordWebhook = async (webhookUrl, content) => {
    if (!webhookUrl || !webhookUrl.startsWith('http')) return;
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
    } catch {
      // Silently ignore CORS/network errors in browser-only preview
    }
  };

  const handleResetAllCounters = () => {
    setMatches([]);
    setMembers((prev) => prev.map((m) => ({ ...m, trophies: 0 })));
    setConfirmResetStats(false);
    showToast(
      lang === 'es'
        ? '¡Contadores y partidos reiniciados a 0!'
        : 'All counters and matches reset to 0!'
    );
  };

  const handleCreateLeague = (e) => {
    e.preventDefault();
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
    setNewLeagueSelectedIds([currentUser.id]);
    showToast(lang === 'es' ? '¡Liga creada en borrador!' : 'League created in draft mode!');
  };

  const handleStartLeague = (leagueId) => {
    setLeagues((prev) =>
      prev.map((l) => (l.id === leagueId ? { ...l, status: 'active' } : l))
    );
    showToast(lang === 'es' ? '¡La liga ha iniciado!' : 'League started! Players can now submit results.');
  };

  const handleDeleteLeague = (leagueId) => {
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
    showToast(lang === 'es' ? 'Liga eliminada.' : 'League deleted.');
  };

  const handleGenerateFixtures = (leagueId) => {
    const league = leagues.find((l) => l.id === leagueId);
    if (!league || league.memberIds.length < 2) {
      showToast(lang === 'es' ? 'Se necesitan al menos 2 jugadores.' : 'Need at least 2 players.');
      return;
    }
    const list = [...league.memberIds];
    if (list.length % 2 === 1) list.push(null); // bye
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
    showToast(
      lang === 'es'
        ? `¡${generated.length} partidos generados para todos los jugadores!`
        : `${generated.length} round-robin fixtures generated for all players!`
    );
  };

  const handleUpdateMaxClubs = (leagueId, val) => {
    const num = Number(val);
    setLeagues((prev) =>
      prev.map((l) => {
        if (l.id !== leagueId) return l;
        return { ...l, maxClubs: Math.max(l.memberIds.length, num || l.memberIds.length) };
      })
    );
  };

  const handleTogglePlayerInLeague = (leagueId, playerId) => {
    const league = leagues.find((l) => l.id === leagueId);
    if (!league) return;
    const isRemoving = league.memberIds.includes(playerId);
    if (!isRemoving && league.memberIds.length >= league.maxClubs) {
      showToast(lang === 'es' ? 'Límite de clubes alcanzado.' : 'Max clubs limit reached.');
      return;
    }
    setLeagues((prev) =>
      prev.map((l) => {
        if (l.id !== leagueId) return l;
        return {
          ...l,
          memberIds: isRemoving
            ? l.memberIds.filter((id) => id !== playerId)
            : [...l.memberIds, playerId],
        };
      })
    );
    if (isRemoving) {
      setMatches((prev) =>
        prev.filter((m) => !(m.leagueId === leagueId && (m.homeId === playerId || m.awayId === playerId)))
      );
      setFixtures((prev) =>
        prev.filter((f) => !(f.leagueId === leagueId && (f.homeId === playerId || f.awayId === playerId)))
      );
      showToast(lang === 'es' ? 'Jugador y partidos eliminados.' : 'Player & their matches removed.');
    }
  };

  const handleUpdateTeamName = (leagueId, playerId, teamName) => {
    setLeagues((prev) =>
      prev.map((l) =>
        l.id === leagueId
          ? { ...l, teamNames: { ...(l.teamNames || {}), [playerId]: teamName } }
          : l
      )
    );
  };

  const handleToggleLeagueOption = (leagueId, field) => {
    setLeagues((prev) =>
      prev.map((l) => (l.id === leagueId ? { ...l, [field]: !l[field] } : l))
    );
  };

  const handleUpdateLeagueWebhook = (leagueId, webhookUrl) => {
    setLeagues((prev) =>
      prev.map((l) => (l.id === leagueId ? { ...l, discordWebhook: webhookUrl } : l))
    );
  };

  const handleSubmitMatch = (e) => {
    e.preventDefault();
    if (!activeLeague || activeLeague.status !== 'active') {
      showToast(
        lang === 'es'
          ? 'El administrador debe iniciar la liga primero.'
          : 'Admin must start the league first.'
      );
      return;
    }
    if (subHomeId === subAwayId) {
      showToast(lang === 'es' ? 'Elige dos jugadores diferentes.' : 'Please select two different players.');
      return;
    }
    const newMatch = {
      id: `mt_${Date.now()}`,
      leagueId: activeLeague.id,
      homeId: subHomeId,
      awayId: subAwayId,
      homeScore: Number(subHomeScore),
      awayScore: Number(subAwayScore),
      gw: Number(subGw) || 1,
      date: new Date().toISOString().slice(0, 10),
      status: activeLeague.twoPartyVerify ? 'pending' : 'approved',
      submittedBy: currentUser.gamertag,
      proof: subProofName,
    };
    setMatches((prev) => [newMatch, ...prev]);
    setSubProofName('');
    setActiveTab('dashboard');
    if (activeLeague.discordWebhook) {
      const homeName = getMember(subHomeId)?.gamertag || 'Home';
      const awayName = getMember(subAwayId)?.gamertag || 'Away';
      sendDiscordWebhook(
        activeLeague.discordWebhook,
        `⚽ **${activeLeague.name}** (GW ${newMatch.gw})\n${homeName} **${newMatch.homeScore} - ${newMatch.awayScore}** ${awayName}\nStatus: ${newMatch.status.toUpperCase()} • Submitted by ${newMatch.submittedBy}`
      );
    }
    showToast(
      activeLeague.twoPartyVerify
        ? lang === 'es'
          ? 'Resultado enviado. Esperando confirmación del rival.'
          : 'Result submitted. Awaiting opponent confirmation.'
        : lang === 'es'
          ? '¡Resultado aprobado y tabla actualizada!'
          : 'Result approved and table updated!'
    );
  };

  const handleConfirmMatch = (matchId, approve) => {
    if (approve) {
      setMatches((prev) => prev.map((m) => (m.id === matchId ? { ...m, status: 'approved' } : m)));
      showToast(lang === 'es' ? 'Partido confirmado y sumado a la tabla.' : 'Match confirmed and added to standings.');
    } else {
      setMatches((prev) => prev.filter((m) => m.id !== matchId));
      showToast(lang === 'es' ? 'Resultado disputado y removido.' : 'Result disputed and removed.');
    }
  };

  const handleRegisterPlayer = (e) => {
    e.preventDefault();
    const tag = regGamertag.trim();
    if (!tag) return;
    const normalizedPhone = formatE164(regPhone, regCountry);
    if (!isValidE164(normalizedPhone)) {
      showToast(
        lang === 'es'
          ? 'Formato de teléfono inválido. Usa E.164 (ej. +50370000000 o +13015550199).'
          : 'Invalid phone format. Use E.164 (e.g. +50370000000 or +13015550199).'
      );
      return;
    }
    const colors = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#ef4444'];
    const newId = `m_${Date.now()}`;
    const newPlayer = {
      id: newId,
      gamertag: tag,
      displayName: regDisplayName.trim() || tag,
      role: 'player',
      color: colors[members.length % colors.length],
      rating: 5.5,
      country: regCountry,
      email: regEmail.trim(),
      phone: normalizedPhone,
      platform: regPlatform,
      platformId: regPlatformId.trim(),
      discord: regDiscord.trim().replace(/^@/, ''),
      twitch: regTwitch.trim().replace(/^@/, ''),
      isLive: regIsLive,
      trophies: 0,
    };

    const targetLeagueId = inviteLeagueId || activeLeagueId;
    setMembers((prev) => [...prev, newPlayer]);
    setLeagues((prev) =>
      prev.map((l) =>
        l.id === targetLeagueId
          ? {
              ...l,
              memberIds: l.memberIds.length < l.maxClubs ? [...l.memberIds, newId] : l.memberIds,
              teamNames: { ...(l.teamNames || {}), [newId]: regTeamName.trim() },
            }
          : l
      )
    );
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
    setShowRegisterModal(false);
    setInviteLeagueId(null);
    showToast(
      lang === 'es'
        ? `¡Bienvenido ${tag}! Te uniste a la liga.`
        : `Welcome ${tag}! You have joined the league.`
    );
  };

  const openEditProfile = (member) => {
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
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!editProfileId) return;
    const normalizedPhone = formatE164(editPhone, editCountry);
    if (!isValidE164(normalizedPhone)) {
      showToast(
        lang === 'es'
          ? 'Formato de teléfono inválido. Usa E.164 (ej. +50370000000 o +13015550199).'
          : 'Invalid phone format. Use E.164 (e.g. +50370000000 or +13015550199).'
      );
      return;
    }
    setMembers((prev) =>
      prev.map((m) =>
        m.id === editProfileId
          ? {
              ...m,
              displayName: editDisplayName.trim() || m.gamertag,
              email: editEmail.trim(),
              phone: normalizedPhone,
              platform: editPlatform,
              platformId: editPlatformId.trim(),
              country: editCountry,
              discord: editDiscord.trim().replace(/^@/, ''),
              twitch: editTwitch.trim().replace(/^@/, ''),
              isLive: editIsLive,
            }
          : m
      )
    );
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
      {/* TOAST */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* LEFT SIDEBAR */}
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

        {/* SIDEBAR FOOTER */}
        <div className="hidden md:block mt-auto p-4 border-t border-slate-800/40 space-y-3">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0"
              style={{ backgroundColor: currentUser.color }}
            >
              {currentUser.gamertag.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold truncate">{currentUser.gamertag}</p>
              <p className={`text-[11px] flex items-center gap-1 ${mutedText}`}>
                <Shield className="w-3 h-3 text-emerald-400" />
                {currentUser.role === 'admin' ? 'Super Admin' : 'Player'}
              </p>
            </div>
            <button
              onClick={() => openEditProfile(currentUser)}
              title={lang === 'es' ? 'Editar perfil' : 'Edit profile'}
              className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'}`}
            >
              <Edit3 className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setShowSwitchUser(true)}
            className={`w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold border ${
              isLight ? 'border-slate-200 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            {lang === 'es' ? 'Cambiar / Reclamar Perfil' : 'Switch / Claim Profile'}
          </button>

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

      {/* MAIN CONTENT */}
      <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
        {/* TOP HEADER */}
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
                <option key={l.id} value={l.id}>
                  [{l.season}] {l.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowRegisterModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
            >
              <UserPlus className="w-4 h-4" />
              {lang === 'es' ? 'Unirse / Registro' : 'Join / Register'}
            </button>
            <button
              onClick={() => setShowCreateLeague(true)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold ${
                isLight ? 'bg-white border-slate-300 hover:bg-slate-100' : 'bg-slate-800 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <Plus className="w-4 h-4" />
              {lang === 'es' ? 'Nueva Liga' : 'New League'}
            </button>
            <button
              onClick={() => setActiveTab('submit')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              <Upload className="w-4 h-4" />
              {lang === 'es' ? 'Subir Resultado' : 'Submit Result'}
            </button>
          </div>
        </header>

        {/* DRAFT BANNER */}
        {activeLeague?.status === 'draft' && (
          <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-amber-400">
                {lang === 'es' ? 'Liga en modo borrador' : 'League is in draft mode'}
              </p>
              <p className={`text-xs ${mutedText}`}>
                {lang === 'es'
                  ? 'El administrador debe iniciar la liga para que los jugadores puedan subir resultados.'
                  : 'Admin must start the league before players can submit results.'}
              </p>
            </div>
            <button
              onClick={() => handleStartLeague(activeLeague.id)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
            >
              <Play className="w-4 h-4" />
              {lang === 'es' ? 'Iniciar Liga' : 'Start League'}
            </button>
          </div>
        )}

        {/* ================= TAB: DASHBOARD ================= */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* KPI CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                <p className={`text-[11px] font-bold uppercase tracking-wider mb-3 ${mutedText}`}>
                  {lang === 'es' ? 'Sistema de Puntos' : 'Points System'}
                </p>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div><p className="text-2xl font-black text-emerald-400">3</p><p className={`text-[11px] ${mutedText}`}>{lang === 'es' ? 'Vic' : 'Win'}</p></div>
                  <div><p className="text-2xl font-black text-amber-400">1</p><p className={`text-[11px] ${mutedText}`}>{lang === 'es' ? 'Emp' : 'Draw'}</p></div>
                  <div><p className="text-2xl font-black">0</p><p className={`text-[11px] ${mutedText}`}>{lang === 'es' ? 'Der' : 'Loss'}</p></div>
                  <div><p className="text-2xl font-black text-rose-400">{activeLeague?.noShowPenalty ? '-1' : '0'}</p><p className={`text-[11px] ${mutedText}`}>No-Show</p></div>
                </div>
              </div>

              <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                <p className={`text-[11px] font-bold uppercase tracking-wider mb-3 ${mutedText}`}>
                  {lang === 'es' ? 'Capacidad de Clubes' : 'Roster Capacity'}
                </p>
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
                    className="h-full bg-emerald-500 rounded-full transition-all"
                    style={{ width: `${Math.min(100, ((activeLeague?.memberIds.length || 0) / (activeLeague?.maxClubs || 1)) * 100)}%` }}
                  />
                </div>
                <p className={`text-[11px] mt-2 ${mutedText}`}>
                  {lang === 'es' ? 'Verificación doble:' : 'Both Verify:'} {activeLeague?.twoPartyVerify ? 'ON' : 'OFF'}
                </p>
              </div>

              <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                <p className={`text-[11px] font-bold uppercase tracking-wider mb-3 ${mutedText}`}>
                  {lang === 'es' ? 'Mi Próximo Partido' : 'My Next Fixture'}
                </p>
                {myNextFixture ? (
                  <div className="space-y-2">
                    <p className="text-sm font-bold">
                      {getMember(myNextFixture.homeId)?.gamertag}{' '}
                      <span className={mutedText}>vs</span>{' '}
                      {getMember(myNextFixture.awayId)?.gamertag}
                    </p>
                    <p className={`text-[11px] ${mutedText}`}>
                      GW {myNextFixture.gw} • {myNextFixture.date}
                    </p>
                    <button
                      onClick={() => {
                        setSubHomeId(myNextFixture.homeId);
                        setSubAwayId(myNextFixture.awayId);
                        setSubGw(myNextFixture.gw);
                        setActiveTab('submit');
                      }}
                      className="px-3 py-1 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white text-xs font-bold transition-colors"
                    >
                      {lang === 'es' ? 'Subir Resultado' : 'Submit Score'}
                    </button>
                  </div>
                ) : (
                  <p className={`text-xs ${mutedText}`}>
                    {lang === 'es' ? 'No tienes partidos pendientes.' : 'No upcoming fixtures assigned.'}
                  </p>
                )}
              </div>
            </div>

            {/* AWAITING CONFIRMATION */}
            {pendingMatches.length > 0 && (
              <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-3">
                <p className="text-sm font-bold text-amber-400">
                  {lang === 'es' ? `Esperando Confirmación (${pendingMatches.length})` : `Awaiting Opponent Confirmation (${pendingMatches.length})`}
                </p>
                {pendingMatches.map((mt) => (
                  <div key={mt.id} className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${surfaceBg}`}>
                    <div>
                      <p className="font-bold text-sm">
                        {getMember(mt.homeId)?.gamertag}{' '}
                        <span className="text-emerald-400 mx-1">{mt.homeScore} - {mt.awayScore}</span>{' '}
                        {getMember(mt.awayId)?.gamertag}
                      </p>
                      <p className={`text-[11px] ${mutedText}`}>GW {mt.gw} • Submitted by {mt.submittedBy}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleConfirmMatch(mt.id, true)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        <Check className="w-3.5 h-3.5" /> {lang === 'es' ? 'Confirmar' : 'Confirm'}
                      </button>
                      <button
                        onClick={() => handleConfirmMatch(mt.id, false)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                      >
                        <X className="w-3.5 h-3.5" /> {lang === 'es' ? 'Disputar' : 'Dispute'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* UPCOMING FIXTURES */}
            <div className={`p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  {lang === 'es' ? `Próximos Partidos (${filteredFixtures.length})` : `Upcoming Fixtures (${filteredFixtures.length})`}
                </h3>
                <select
                  value={fixturePlayerFilter}
                  onChange={(e) => setFixturePlayerFilter(e.target.value)}
                  className={`px-3 py-1.5 rounded-lg border text-xs ${
                    isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
                  }`}
                >
                  <option value="all">{lang === 'es' ? 'Todos los jugadores' : 'All Players (Admin Filter)'}</option>
                  {activeLeagueMembers.map((m) => (
                    <option key={m.id} value={m.id}>{m.gamertag}</option>
                  ))}
                </select>
              </div>
              {filteredFixtures.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>
                  {lang === 'es' ? 'No hay partidos programados.' : 'No scheduled fixtures for this filter.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredFixtures.map((fx) => (
                    <div key={fx.id} className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/60'}`}>
                      <div>
                        <p className="text-sm font-bold">
                          {getMember(fx.homeId)?.gamertag} <span className={mutedText}>vs</span> {getMember(fx.awayId)?.gamertag}
                        </p>
                        <p className={`text-[11px] ${mutedText}`}>GW {fx.gw} • {fx.date}</p>
                      </div>
                      <button
                        onClick={() => {
                          setSubHomeId(fx.homeId);
                          setSubAwayId(fx.awayId);
                          setSubGw(fx.gw);
                          setActiveTab('submit');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white text-xs font-bold transition-colors"
                      >
                        {lang === 'es' ? 'Subir' : 'Submit'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* STANDINGS LEADERBOARD */}
            <div className={`rounded-2xl border overflow-hidden ${surfaceBg}`}>
              <div className="p-5 border-b border-slate-800/40">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-emerald-400" />
                  {lang === 'es' ? 'Tabla de Posiciones' : 'Standings Leaderboard'}
                </h3>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  {lang === 'es'
                    ? `Calculado automáticamente (${standings.length} / ${activeLeague?.maxClubs} clubes) • Haz doble clic en un jugador para ver sus partidos y detalles`
                    : `Auto-calculated from approved results (${standings.length} / ${activeLeague?.maxClubs} clubs) • Double-click any player for fixtures & details`}
                </p>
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
                        title={lang === 'es' ? 'Doble clic para ver detalles y partidos' : 'Double-click to view fixtures & details'}
                        className={`cursor-pointer select-none transition-colors ${isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-800/40'}`}
                      >
                        <td className="py-3 px-4 font-black text-amber-400">{idx + 1}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-bold shrink-0"
                              style={{ backgroundColor: row.color }}
                            >
                              {row.gamertag.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold flex items-center gap-1.5 flex-wrap">
                                {row.gamertag} <span>{getFlag(row.country)}</span>
                                {row.twitch && (
                                  <a
                                    href={`https://twitch.tv/${row.twitch}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 text-[9px] font-bold"
                                  >
                                    Twitch
                                  </a>
                                )}
                                {row.isLive && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-bold animate-pulse">
                                    LIVE
                                  </span>
                                )}
                              </p>
                              <p className={`text-[11px] truncate ${mutedText}`}>
                                {row.teamName ? row.teamName : row.displayName}
                              </p>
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
                            {row.form.length === 0 ? (
                              <span className={mutedText}>-</span>
                            ) : (
                              row.form.map((f, i) => (
                                <span
                                  key={i}
                                  className={`w-4 h-4 rounded text-[9px] font-black flex items-center justify-center text-white ${
                                    f === 'W' ? 'bg-emerald-500' : f === 'D' ? 'bg-amber-500' : 'bg-rose-500'
                                  }`}
                                >
                                  {f}
                                </span>
                              ))
                            )}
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

        {/* ================= TAB: SUBMIT RESULT ================= */}
        {activeTab === 'submit' && (
          <div className={`max-w-2xl p-6 rounded-2xl border space-y-5 ${surfaceBg}`}>
            <div>
              <h3 className="text-lg font-black">{lang === 'es' ? 'Subir Resultado del Partido' : 'Submit Match Result & Proof'}</h3>
              <p className={`text-xs ${mutedText}`}>
                {lang === 'es'
                  ? 'Ingresa el marcador manualmente y adjunta una captura como prueba.'
                  : 'Enter the final score manually and attach a screenshot as proof.'}
              </p>
            </div>
            <form onSubmit={handleSubmitMatch} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">{lang === 'es' ? 'Jugador Local' : 'Home Player'}</label>
                  <select
                    value={subHomeId}
                    onChange={(e) => setSubHomeId(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  >
                    {activeLeagueMembers.map((m) => (
                      <option key={m.id} value={m.id}>{m.gamertag}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{lang === 'es' ? 'Jugador Visitante' : 'Away Player'}</label>
                  <select
                    value={subAwayId}
                    onChange={(e) => setSubAwayId(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  >
                    {activeLeagueMembers.map((m) => (
                      <option key={m.id} value={m.id}>{m.gamertag}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">{lang === 'es' ? 'Goles Local' : 'Home Score'}</label>
                  <input
                    type="number"
                    min="0"
                    value={subHomeScore}
                    onChange={(e) => setSubHomeScore(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-sm font-bold text-center ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{lang === 'es' ? 'Goles Visita' : 'Away Score'}</label>
                  <input
                    type="number"
                    min="0"
                    value={subAwayScore}
                    onChange={(e) => setSubAwayScore(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-sm font-bold text-center ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">GW</label>
                  <input
                    type="number"
                    min="1"
                    value={subGw}
                    onChange={(e) => setSubGw(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-sm font-bold text-center ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">{lang === 'es' ? 'Evidencia / Captura (JPG, PNG, MP4)' : 'Proof Upload (Screenshot / Video)'}</label>
                <input
                  type="file"
                  accept="image/*,video/mp4"
                  onChange={(e) => setSubProofName(e.target.files?.[0]?.name || '')}
                  className="w-full text-xs"
                />
                {subProofName && <p className="text-xs text-emerald-400 mt-1">Attached: {subProofName}</p>}
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm"
              >
                {lang === 'es' ? 'Enviar Resultado' : 'Submit Result'}
              </button>
            </form>
          </div>
        )}

        {/* ================= TAB: COMPETITIVE HISTORY & TROPHIES ================= */}
        {activeTab === 'history' && (
          <div className="space-y-6">
            <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
              <h3 className="font-black text-lg flex items-center gap-2 mb-4">
                <Award className="w-5 h-5 text-emerald-400" />
                {lang === 'es'
                  ? `Líderes de Premios en Vivo — ${activeLeague?.name}`
                  : `Live Awards Showcase — ${activeLeague?.name}`}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {liveAwards.map((aw) => (
                  <div
                    key={aw.en}
                    className={`p-4 rounded-xl border text-center ${
                      isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/60'
                    }`}
                  >
                    <p className="text-2xl mb-1">{aw.icon}</p>
                    <p className="font-bold text-xs uppercase tracking-wider text-amber-400">
                      {lang === 'es' ? aw.es : aw.en}
                    </p>
                    <p className="font-black text-sm mt-1.5 truncate">{aw.winner}</p>
                    <p className={`text-[11px] font-semibold mt-0.5 ${mutedText}`}>{aw.stat}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
              <h3 className="font-black text-lg flex items-center gap-2 mb-4">
                <Trophy className="w-5 h-5 text-amber-400" />
                {lang === 'es' ? 'Trofeos y Estadísticas de Carrera' : 'Trophies & Individual Career Stats'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[...members]
                  .sort((a, b) => (b.trophies || 0) - (a.trophies || 0) || (careerStatsMap[b.id]?.gf || 0) - (careerStatsMap[a.id]?.gf || 0))
                  .slice(0, 9)
                  .map((m) => {
                    const cs = careerStatsMap[m.id] || { p: 0, w: 0, gf: 0 };
                    return (
                      <div key={m.id} className={`p-4 rounded-xl border ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/60'}`}>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="font-bold text-sm flex items-center gap-1.5">
                            {m.gamertag} {getFlag(m.country)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[11px] font-bold">
                            🏆 {m.trophies || 0}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div><p className="font-black">{cs.p}</p><p className={`text-[10px] ${mutedText}`}>GP</p></div>
                          <div><p className="font-black text-emerald-400">{cs.w}</p><p className={`text-[10px] ${mutedText}`}>W</p></div>
                          <div><p className="font-black text-blue-400">{cs.gf}</p><p className={`text-[10px] ${mutedText}`}>GF</p></div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB: MEMBERS & PROFILES ================= */}
        {activeTab === 'members' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">
                {lang === 'es' ? `Miembros Registrados (${members.length})` : `Registered Members (${members.length})`}
              </h3>
              <button
                onClick={() => setShowRegisterModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
              >
                <UserPlus className="w-4 h-4" />
                {lang === 'es' ? 'Registrar Jugador' : 'Register Player'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {members.map((m) => {
                const cs = careerStatsMap[m.id] || { p: 0, w: 0, gf: 0 };
                return (
                  <div key={m.id} className={`p-4 rounded-2xl border space-y-3 ${surfaceBg}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0"
                          style={{ backgroundColor: m.color }}
                        >
                          {m.gamertag.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate flex items-center gap-1.5">
                            {m.gamertag} {getFlag(m.country)}
                            {m.trophies > 0 && (
                              <span className="text-[10px] text-amber-400 font-bold">🏆 {m.trophies}</span>
                            )}
                          </p>
                          <p className={`text-[11px] truncate ${mutedText}`}>{m.displayName}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => openEditProfile(m)}
                        className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'}`}
                        title={lang === 'es' ? 'Editar perfil' : 'Edit profile'}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className={`text-[11px] space-y-1 pt-2 border-t border-slate-800/40 ${mutedText}`}>
                      <p className="truncate">
                        <strong className={isLight ? 'text-slate-700' : 'text-slate-300'}>{m.platform || 'Platform'}:</strong>{' '}
                        {m.platformId || (lang === 'es' ? 'No agregado' : 'Not set')}
                      </p>
                      <p className="truncate">
                        <strong className={isLight ? 'text-slate-700' : 'text-slate-300'}>Email:</strong>{' '}
                        {m.email || (lang === 'es' ? 'No agregado' : 'Not set')}
                      </p>
                      <p className="truncate">
                        <strong className={isLight ? 'text-slate-700' : 'text-slate-300'}>{lang === 'es' ? 'Teléfono' : 'Phone'}:</strong>{' '}
                        {m.phone || (lang === 'es' ? 'No agregado' : 'Not set')}
                      </p>
                      <p className="truncate">
                        <strong className={isLight ? 'text-slate-700' : 'text-slate-300'}>Discord:</strong>{' '}
                        {m.discord ? (
                          <span className="text-indigo-400 font-semibold">@{m.discord}</span>
                        ) : (
                          <span>{lang === 'es' ? 'No agregado' : 'Not set'}</span>
                        )}
                      </p>
                      <p className="truncate flex items-center gap-1.5">
                        <strong className={isLight ? 'text-slate-700' : 'text-slate-300'}>Twitch:</strong>{' '}
                        {m.twitch ? (
                          <a
                            href={`https://twitch.tv/${m.twitch}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-purple-400 hover:underline font-semibold inline-flex items-center gap-1"
                          >
                            twitch.tv/{m.twitch} <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ) : (
                          <span>{lang === 'es' ? 'No agregado' : 'Not set'}</span>
                        )}
                        {m.isLive && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-bold animate-pulse">
                            LIVE
                          </span>
                        )}
                      </p>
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
          </div>
        )}

        {/* ================= TAB: HOW IT WORKS ================= */}
        {activeTab === 'how' && (
          <div className="space-y-6">
            <div className={`p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-black">{lang === 'es' ? 'Cómo Funciona / Reglamento Oficial' : 'How It Works / Official Rules'}</h3>
                {!isEditingRules ? (
                  <button
                    onClick={() => {
                      setRulesDraft(rules[lang]);
                      setIsEditingRules(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {lang === 'es' ? 'Editar Reglamento' : 'Edit Rules'}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setRules((prev) => ({ ...prev, [lang]: rulesDraft }));
                        setIsEditingRules(false);
                        showToast(lang === 'es' ? 'Reglamento publicado.' : 'Rules published!');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                    >
                      {lang === 'es' ? 'Publicar' : 'Publish'}
                    </button>
                    <button
                      onClick={() => setIsEditingRules(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-bold"
                    >
                      {lang === 'es' ? 'Cancelar' : 'Cancel'}
                    </button>
                  </div>
                )}
              </div>

              {isEditingRules ? (
                <textarea
                  value={rulesDraft}
                  onChange={(e) => setRulesDraft(e.target.value)}
                  rows={10}
                  className={`w-full p-3 rounded-xl border text-sm font-mono ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              ) : (
                <pre className={`whitespace-pre-wrap font-sans text-sm leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  {rules[lang]}
                </pre>
              )}
            </div>

            <div className={`p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
              <h3 className="text-lg font-black flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                {lang === 'es' ? 'Catálogo Oficial de Premios y Trofeos FC 27' : 'Official FC 27 Awards & Trophies'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {AWARDS_LIST.map((aw) => (
                  <div
                    key={aw.en}
                    className={`p-4 rounded-xl border ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/60'}`}
                  >
                    <p className="text-2xl mb-1">{aw.icon}</p>
                    <p className="font-bold text-sm">{lang === 'es' ? aw.es : aw.en}</p>
                    <p className={`text-xs mt-1 ${mutedText}`}>{lang === 'es' ? aw.descEs : aw.descEn}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB: MY LEAGUES ================= */}
        {activeTab === 'leagues' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-black">{lang === 'es' ? 'Mis Ligas' : 'My Leagues'}</h3>
              <div className="flex flex-wrap items-center gap-2">
                {confirmResetStats ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-rose-400">
                      {lang === 'es' ? '¿Reiniciar todo a 0?' : 'Reset all to 0?'}
                    </span>
                    <button
                      onClick={handleResetAllCounters}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                    >
                      {lang === 'es' ? 'Sí' : 'Yes'}
                    </button>
                    <button
                      onClick={() => setConfirmResetStats(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-bold"
                    >
                      {lang === 'es' ? 'No' : 'No'}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmResetStats(true)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 text-xs font-bold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {lang === 'es' ? 'Reiniciar Torneo (0)' : 'Reset Tournament (0)'}
                  </button>
                )}
                <button
                  onClick={() => setShowCreateLeague(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  {lang === 'es' ? 'Crear Nueva Liga' : 'Create New League'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {leagues.map((lg) => (
                <div
                  key={lg.id}
                  className={`p-5 rounded-2xl border space-y-4 ${
                    lg.id === activeLeagueId ? 'border-emerald-500/60' : ''
                  } ${surfaceBg}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          lg.status === 'active' ? 'bg-blue-500/15 text-blue-400' : 'bg-amber-500/15 text-amber-400'
                        }`}>
                          {lg.status === 'active' ? (lang === 'es' ? 'ACTIVA' : 'ACTIVE') : (lang === 'es' ? 'BORRADOR' : 'DRAFT')}
                        </span>
                        <span className={`text-xs ${mutedText}`}>{lg.season}</span>
                      </div>
                      <h4 className="font-black text-lg">{lg.name}</h4>
                      <p className={`text-xs ${mutedText}`}>
                        {lg.memberIds.length} / {lg.maxClubs} {lang === 'es' ? 'Clubes' : 'Clubs'} • No-Show: {lg.noShowPenalty ? '-1 pt' : '0 pt'}
                      </p>
                    </div>
                    {lg.id !== activeLeagueId && (
                      <button
                        onClick={() => {
                          setActiveLeagueId(lg.id);
                          setActiveTab('dashboard');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white text-xs font-bold"
                      >
                        {lang === 'es' ? 'Abrir' : 'Switch'}
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800/40">
                    {lg.status === 'draft' && (
                      <button
                        onClick={() => handleStartLeague(lg.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
                      >
                        <Play className="w-3.5 h-3.5" />
                        {lang === 'es' ? 'Iniciar Liga' : 'Start League'}
                      </button>
                    )}
                    <button
                      onClick={() => setManageLeagueId(lg.id)}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                        isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      {lang === 'es' ? 'Gestionar Roster' : 'Manage Players'}
                    </button>
                    <button
                      onClick={() => handleGenerateFixtures(lg.id)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white text-xs font-bold"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      {lang === 'es' ? 'Generar Partidos' : 'Generate Fixtures'}
                    </button>
                    <button
                      onClick={() => setInviteLeagueId(lg.id)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white text-xs font-bold"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      {lang === 'es' ? 'Invitar / QR' : 'Invite / QR'}
                    </button>
                    {confirmDeleteLeagueId === lg.id ? (
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          onClick={() => handleDeleteLeague(lg.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                        >
                          {lang === 'es' ? 'Confirmar' : 'Confirm'}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteLeagueId(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-bold"
                        >
                          {lang === 'es' ? 'No' : 'No'}
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteLeagueId(lg.id)}
                        className="ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 text-xs font-bold"
                        title={lang === 'es' ? 'Eliminar liga' : 'Delete league'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* ================= MODAL: SWITCH / CLAIM EXISTING PROFILE ================= */}
      {showSwitchUser && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setShowSwitchUser(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md max-h-[85vh] overflow-y-auto p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">
                {lang === 'es' ? 'Iniciar Sesión / Reclamar Perfil' : 'Login / Claim Existing Profile'}
              </h3>
              <button onClick={() => setShowSwitchUser(false)} className="p-1.5 rounded-lg hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className={`text-xs ${mutedText}`}>
              {lang === 'es'
                ? 'Selecciona tu gamertag (ej. Brioso) para entrar a tu perfil ya creado, completar tu correo/plataforma y subir resultados.'
                : 'Select your pre-created gamertag (e.g. Brioso) to link your email/platform ID, log in, and upload match screenshots.'}
            </p>
            <div className="space-y-2">
              {members.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setCurrentUserId(m.id);
                    setShowSwitchUser(false);
                    openEditProfile(m);
                    showToast(
                      lang === 'es'
                        ? `Sesión iniciada como ${m.gamertag}`
                        : `Logged in as ${m.gamertag}`
                    );
                  }}
                  className={`w-full p-3 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                    m.id === currentUserId
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : isLight
                        ? 'border-slate-200 hover:bg-slate-50'
                        : 'border-slate-800 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-bold shrink-0"
                      style={{ backgroundColor: m.color }}
                    >
                      {m.gamertag.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">
                        {m.gamertag} {getFlag(m.country)}
                      </p>
                      <p className={`text-[11px] truncate ${mutedText}`}>
                        {m.email || (lang === 'es' ? 'Sin correo vinculado aún' : 'No email linked yet')}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-emerald-400">
                    {m.id === currentUserId ? (lang === 'es' ? 'Activo' : 'Active') : (lang === 'es' ? 'Entrar' : 'Claim')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: INSPECT PLAYER DETAILS & FIXTURES ================= */}
      {inspectedPlayer && inspectedRow && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setInspectPlayerId(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl border space-y-5 ${surfaceBg}`}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-white font-black text-sm shrink-0"
                  style={{ backgroundColor: inspectedPlayer.color }}
                >
                  {inspectedPlayer.gamertag.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xl font-black flex items-center gap-2 flex-wrap">
                    {inspectedPlayer.gamertag} <span>{getFlag(inspectedPlayer.country)}</span>
                    {inspectedPlayer.trophies > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-xs font-bold">
                        🏆 {inspectedPlayer.trophies}
                      </span>
                    )}
                  </h3>
                  <p className={`text-xs ${mutedText}`}>
                    {inspectedRow.teamName ? `${inspectedRow.teamName} • ` : ''}{inspectedPlayer.displayName} • {activeLeague?.name}
                  </p>
                </div>
              </div>
              <button onClick={() => setInspectPlayerId(null)} className="p-1.5 rounded-lg hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Social & Platform Info */}
            <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs p-3 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
              <p className="truncate">
                <strong className={mutedText}>{inspectedPlayer.platform || 'Platform'}:</strong>{' '}
                {inspectedPlayer.platformId || '-'}
              </p>
              <p className="truncate">
                <strong className={mutedText}>{lang === 'es' ? 'Teléfono' : 'Phone'}:</strong>{' '}
                {inspectedPlayer.phone || '-'}
              </p>
              <p className="truncate">
                <strong className={mutedText}>Discord:</strong>{' '}
                {inspectedPlayer.discord ? <span className="text-indigo-400 font-semibold">@{inspectedPlayer.discord}</span> : '-'}
              </p>
              <p className="truncate">
                <strong className={mutedText}>Twitch:</strong>{' '}
                {inspectedPlayer.twitch ? (
                  <a
                    href={`https://twitch.tv/${inspectedPlayer.twitch}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-purple-400 hover:underline font-semibold"
                  >
                    twitch.tv/{inspectedPlayer.twitch}
                  </a>
                ) : '-'}
              </p>
            </div>

            {/* League Stats Grid */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 text-center">
              <div className={`p-2 rounded-xl border ${isLight ? 'border-slate-200' : 'border-slate-800'}`}><p className="font-black text-amber-400">#{standings.findIndex((r) => r.id === inspectedPlayer.id) + 1}</p><p className={`text-[10px] ${mutedText}`}>POS</p></div>
              <div className={`p-2 rounded-xl border ${isLight ? 'border-slate-200' : 'border-slate-800'}`}><p className="font-black">{inspectedRow.p}</p><p className={`text-[10px] ${mutedText}`}>P</p></div>
              <div className={`p-2 rounded-xl border ${isLight ? 'border-slate-200' : 'border-slate-800'}`}><p className="font-black text-emerald-400">{inspectedRow.w}</p><p className={`text-[10px] ${mutedText}`}>W</p></div>
              <div className={`p-2 rounded-xl border ${isLight ? 'border-slate-200' : 'border-slate-800'}`}><p className="font-black">{inspectedRow.d}</p><p className={`text-[10px] ${mutedText}`}>D</p></div>
              <div className={`p-2 rounded-xl border ${isLight ? 'border-slate-200' : 'border-slate-800'}`}><p className="font-black text-rose-400">{inspectedRow.l}</p><p className={`text-[10px] ${mutedText}`}>L</p></div>
              <div className={`p-2 rounded-xl border ${isLight ? 'border-slate-200' : 'border-slate-800'}`}><p className="font-black">{inspectedRow.gf}:{inspectedRow.ga}</p><p className={`text-[10px] ${mutedText}`}>G</p></div>
              <div className={`p-2 rounded-xl border ${isLight ? 'border-slate-200' : 'border-slate-800'}`}><p className="font-black">{inspectedRow.gd > 0 ? `+${inspectedRow.gd}` : inspectedRow.gd}</p><p className={`text-[10px] ${mutedText}`}>GD</p></div>
              <div className={`p-2 rounded-xl border ${isLight ? 'border-slate-200' : 'border-slate-800'}`}><p className="font-black text-emerald-400">{inspectedRow.pts}</p><p className={`text-[10px] ${mutedText}`}>PTS</p></div>
            </div>

            {/* Upcoming Fixtures */}
            <div className="space-y-2">
              <h4 className="font-bold text-sm flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                {lang === 'es'
                  ? `Partidos Pendientes (${inspectedFixtures.length})`
                  : `Remaining Fixtures (${inspectedFixtures.length})`}
              </h4>
              {inspectedFixtures.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>
                  {lang === 'es' ? 'No tiene partidos pendientes en esta liga.' : 'No remaining fixtures scheduled in this league.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {inspectedFixtures.map((fx) => (
                    <div key={fx.id} className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                      <div>
                        <p className="font-bold">
                          {getMember(fx.homeId)?.gamertag} <span className={mutedText}>vs</span> {getMember(fx.awayId)?.gamertag}
                        </p>
                        <p className={`text-[11px] ${mutedText}`}>GW {fx.gw} • {fx.date}</p>
                      </div>
                      <button
                        onClick={() => {
                          setSubHomeId(fx.homeId);
                          setSubAwayId(fx.awayId);
                          setSubGw(fx.gw);
                          setInspectPlayerId(null);
                          setActiveTab('submit');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white font-bold"
                      >
                        {lang === 'es' ? 'Subir' : 'Submit'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Completed / Recent Matches */}
            <div className="space-y-2">
              <h4 className="font-bold text-sm flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                {lang === 'es'
                  ? `Resultados en la Liga (${inspectedMatches.length})`
                  : `League Match History (${inspectedMatches.length})`}
              </h4>
              {inspectedMatches.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>
                  {lang === 'es' ? 'Aún no ha jugado partidos en esta liga.' : 'No matches played yet in this league.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {inspectedMatches.map((mt) => (
                    <div key={mt.id} className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                      <p className="font-bold">
                        {getMember(mt.homeId)?.gamertag}{' '}
                        <span className="text-emerald-400 mx-1">{mt.homeScore} - {mt.awayScore}</span>{' '}
                        {getMember(mt.awayId)?.gamertag}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] ${mutedText}`}>GW {mt.gw}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          mt.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {mt.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: CREATE LEAGUE ================= */}
      {showCreateLeague && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleCreateLeague} className={`w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
            <h3 className="text-lg font-black">{lang === 'es' ? 'Crear Nueva Liga' : 'Create New League'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Nombre de Liga' : 'League Name'}</label>
                <input
                  required
                  type="text"
                  value={newLeagueName}
                  onChange={(e) => setNewLeagueName(e.target.value)}
                  placeholder="Liga Primavera 2027"
                  className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Temporada' : 'Season'}</label>
                <input
                  type="text"
                  value={newLeagueSeason}
                  onChange={(e) => setNewLeagueSeason(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'es' ? 'Máximo de Clubes' : 'Max Clubs'}</label>
              <input
                type="number"
                min="2"
                max="32"
                value={newLeagueMaxClubs}
                onChange={(e) => setNewLeagueMaxClubs(e.target.value)}
                className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
              />
            </div>
            <div className="flex flex-col gap-2 text-xs font-semibold">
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
              <input
                type="url"
                value={newLeagueWebhook}
                onChange={(e) => setNewLeagueWebhook(e.target.value)}
                placeholder="https://discord.com/api/webhooks/..."
                className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
              />
            </div>
            <div>
              <p className="text-xs font-bold mb-2">
                {lang === 'es' ? `Seleccionar Jugadores (${newLeagueSelectedIds.length}/${newLeagueMaxClubs})` : `Select Players (${newLeagueSelectedIds.length}/${newLeagueMaxClubs})`}
              </p>
              <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-2 rounded-xl border border-slate-800">
                {members.map((m) => {
                  const checked = newLeagueSelectedIds.includes(m.id);
                  return (
                    <label key={m.id} className="flex items-center gap-2 text-xs cursor-pointer">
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
                      <span className="truncate">{m.gamertag}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreateLeague(false)} className="px-4 py-2 rounded-lg bg-slate-700 text-white text-xs font-bold">
                {lang === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                {lang === 'es' ? 'Crear Liga' : 'Create League'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= MODAL: MANAGE LEAGUE ================= */}
      {managedLeague && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">{managedLeague.name} — {lang === 'es' ? 'Gestionar Roster' : 'Manage Roster'}</h3>
              <button onClick={() => setManageLeagueId(null)} className="p-1.5 rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">{lang === 'es' ? 'Máximo de Equipos' : 'Max Clubs'}</label>
                <input
                  type="number"
                  min={managedLeague.memberIds.length}
                  max="32"
                  value={managedLeague.maxClubs}
                  onChange={(e) => handleUpdateMaxClubs(managedLeague.id, e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-lg border ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
              <label className="flex items-center gap-2 font-semibold cursor-pointer pt-5">
                <input type="checkbox" checked={managedLeague.noShowPenalty} onChange={() => handleToggleLeagueOption(managedLeague.id, 'noShowPenalty')} />
                No-Show (-1 pt)
              </label>
              <label className="flex items-center gap-2 font-semibold cursor-pointer pt-5">
                <input type="checkbox" checked={managedLeague.twoPartyVerify} onChange={() => handleToggleLeagueOption(managedLeague.id, 'twoPartyVerify')} />
                Two-Party Verify
              </label>
            </div>

            <div className="text-xs">
              <label className="block font-semibold mb-1">Discord Webhook URL</label>
              <input
                type="url"
                value={managedLeague.discordWebhook || ''}
                onChange={(e) => handleUpdateLeagueWebhook(managedLeague.id, e.target.value)}
                placeholder="https://discord.com/api/webhooks/..."
                className={`w-full px-3 py-1.5 rounded-lg border ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
              />
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {members.map((m) => {
                const active = managedLeague.memberIds.includes(m.id);
                return (
                  <div key={m.id} className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
                    <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input type="checkbox" checked={active} onChange={() => handleTogglePlayerInLeague(managedLeague.id, m.id)} />
                      {m.gamertag} {getFlag(m.country)}
                    </label>
                    {active && (
                      <input
                        type="text"
                        placeholder={lang === 'es' ? 'Equipo (ej. Real Madrid)' : 'Club (e.g. Real Madrid)'}
                        value={managedLeague.teamNames?.[m.id] || ''}
                        onChange={(e) => handleUpdateTeamName(managedLeague.id, m.id, e.target.value)}
                        className={`px-2.5 py-1 rounded-lg border text-xs w-44 ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: INVITE & QR ================= */}
      {inviteLeague && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm p-6 rounded-2xl border space-y-4 text-center ${surfaceBg}`}>
            <h3 className="text-lg font-black">{lang === 'es' ? 'Invitar Jugadores' : 'Invite Players'}</h3>
            <p className={`text-xs ${mutedText}`}>{inviteLeague.name}</p>
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${window.location.origin}/?join=${inviteLeague.id}`)}`}
              alt="QR Code"
              className="mx-auto rounded-xl border border-slate-700 bg-white p-2"
            />
            <div className="flex flex-col gap-2">
              <button
                onClick={() => copyInviteLink(inviteLeague.id)}
                className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                <Copy className="w-4 h-4" />
                {lang === 'es' ? 'Copiar Enlace de Invitación' : 'Copy Invite Link'}
              </button>
              <button
                onClick={() => setShowRegisterModal(true)}
                className="w-full py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                {lang === 'es' ? 'Abrir Formulario de Registro' : 'Open Registration Form'}
              </button>
              <button
                onClick={() => setInviteLeagueId(null)}
                className="w-full py-2 rounded-xl bg-slate-700 text-white text-xs font-bold"
              >
                {lang === 'es' ? 'Cerrar' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: REGISTER PLAYER ================= */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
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
              <input type="text" value={regDiscord} onChange={(e) => setRegDiscord(e.target.value)} placeholder="e.g. mrmerino" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold mb-1">Twitch Username</label>
                <input type="text" value={regTwitch} onChange={(e) => setRegTwitch(e.target.value)} placeholder="e.g. mrmerino_sv" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold pb-2 cursor-pointer">
                <input type="checkbox" checked={regIsLive} onChange={(e) => setRegIsLive(e.target.checked)} />
                {lang === 'es' ? 'En vivo ahora' : 'LIVE now'}
              </label>
            </div>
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

      {/* ================= MODAL: EDIT PROFILE ================= */}
      {editProfileId && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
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
              <input type="text" value={editDiscord} onChange={(e) => setEditDiscord(e.target.value)} placeholder="e.g. mrmerino" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
            </div>
            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold mb-1">Twitch Username</label>
                <input type="text" value={editTwitch} onChange={(e) => setEditTwitch(e.target.value)} placeholder="e.g. mrmerino_sv" className={`w-full px-3 py-2 rounded-lg border text-sm ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold pb-2 cursor-pointer">
                <input type="checkbox" checked={editIsLive} onChange={(e) => setEditIsLive(e.target.checked)} />
                {lang === 'es' ? 'En vivo ahora' : 'LIVE now'}
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditProfileId(null)} className="px-4 py-2 rounded-lg bg-slate-700 text-white text-xs font-bold">
                {lang === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                {lang === 'es' ? 'Guardar' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}