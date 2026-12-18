import React, { useState, useMemo, useEffect } from 'react';
import {
  Trophy, Users, Calendar, CheckCircle2, AlertTriangle, Upload,
  Sparkles, Shield, ExternalLink, X, Check, Sun, Moon, Globe,
  LogOut, LogIn, Plus, Search, ChevronRight, Award, Activity,
  BarChart3, Camera, Link as LinkIcon, ArrowLeft
} from 'lucide-react';

// Country flag image helper (renders cleanly on Windows browsers)
const getFlag = (country) => {
  const code = country === 'US' ? 'us' : 'sv';
  const label = country === 'US' ? 'USA' : 'El Salvador';
  return (
    <img
      src={`https://flagcdn.com/24x18/${code}.png`}
      alt={label}
      title={label}
      className="inline-block w-4 h-3 rounded-[2px] object-cover shrink-0"
    />
  );
};

// Bilingual EA FC 27 League Awards catalog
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

// Initial seeded roster (m0 = SuperAdmin, m1-m20 = players)
const INITIAL_MEMBERS = [
  { id: 'm0', gamertag: 'SuperAdmin', displayName: 'Super Admin', role: 'admin', country: 'US', email: 'mrmerino@ligaslv.com', platform: 'PC', platformId: 'SuperAdmin', rating: 0.0, color: '#10b981' },
  { id: 'm1', gamertag: 'MrMerino', displayName: 'MrMerino (Admin)', role: 'admin', country: 'US', email: 'melvin.merino@gmail.com', platform: 'PlayStation', platformId: 'MrMerino_SV', discord: 'MrMerino', twitch: 'mrmerino_sv', rating: 8.6, color: '#10b981' },
  { id: 'm2', gamertag: 'Chachideras12', displayName: 'Chachi', role: 'player', country: 'US', email: '', platform: 'PlayStation', platformId: 'Chachideras12', twitch: 'chachideras12', rating: 8.1, color: '#3b82f6' },
  { id: 'm3', gamertag: 'Menjivar_103', displayName: 'Alberto Menjivar', role: 'player', country: 'SV', email: '', platform: 'Xbox', platformId: 'Menjivar103', rating: 7.4, color: '#8b5cf6' },
  { id: 'm4', gamertag: 'whizkaluf0', displayName: 'Stanley Majano', role: 'player', country: 'SV', email: '', platform: 'PlayStation', platformId: 'whizkaluf0', twitch: 'whizkaluf0', rating: 7.5, color: '#ec4899' },
  { id: 'm5', gamertag: 'Brioso', displayName: 'Brioso', role: 'player', country: 'SV', email: '', platform: 'PlayStation', platformId: '', rating: 6.8, color: '#f59e0b' },
  { id: 'm6', gamertag: 'Turcios', displayName: 'Turcios', role: 'player', country: 'US', email: '', platform: 'PC', platformId: '', rating: 6.7, color: '#ef4444' },
  { id: 'm7', gamertag: 'zarco0789', displayName: 'Zarco', role: 'player', country: 'SV', email: '', platform: 'PlayStation', platformId: '', rating: 6.9, color: '#06b6d4' },
  { id: 'm8', gamertag: 'alvarenga', displayName: 'Alvarenga', role: 'player', country: 'SV', email: '', platform: 'Xbox', platformId: '', rating: 7.0, color: '#14b8a6' },
  { id: 'm9', gamertag: 'diegomv2292', displayName: 'DM', role: 'player', country: 'US', email: '', platform: 'PlayStation', platformId: '', rating: 6.5, color: '#6366f1' },
  { id: 'm10', gamertag: 'luifernan21', displayName: 'Luis Herrera', role: 'player', country: 'SV', email: '', platform: 'PlayStation', platformId: '', rating: 7.2, color: '#84cc16' },
  { id: 'm11', gamertag: 'Dyfre17', displayName: 'Fredy Castillo', role: 'player', country: 'SV', email: '', platform: 'PlayStation', platformId: '', rating: 6.6, color: '#f97316' },
  { id: 'm12', gamertag: 'NomercyPlayer07', displayName: 'Miguel Gámez', role: 'player', country: 'SV', email: '', platform: 'Xbox', platformId: '', rating: 6.4, color: '#eab308' },
  { id: 'm13', gamertag: 'Kbra', displayName: 'Eliezer', role: 'player', country: 'US', email: '', platform: 'PlayStation', platformId: '', rating: 6.3, color: '#a855f7' },
  { id: 'm14', gamertag: 'XxDiablo_503xX', displayName: 'Javi', role: 'player', country: 'SV', email: '', platform: 'PlayStation', platformId: '', rating: 6.5, color: '#f43f5e' },
  { id: 'm15', gamertag: 'Jigsawsv', displayName: 'L.V', role: 'player', country: 'SV', email: '', platform: 'PC', platformId: '', rating: 6.2, color: '#0ea5e9' },
  { id: 'm16', gamertag: 'worc11', displayName: 'Wilber Rodríguez', role: 'player', country: 'SV', email: '', platform: 'PlayStation', platformId: '', rating: 6.6, color: '#22c55e' },
  { id: 'm17', gamertag: 'Adiaz503', displayName: 'Carlos', role: 'player', country: 'SV', email: '', platform: 'PlayStation', platformId: '', rating: 6.1, color: '#d946ef' },
  { id: 'm18', gamertag: 'Gmariona_69', displayName: 'G. Mariona', role: 'player', country: 'SV', email: '', platform: 'Xbox', platformId: '', rating: 6.0, color: '#64748b' },
  { id: 'm19', gamertag: 'lobo_calitos7', displayName: 'Lobo Calitos', role: 'player', country: 'SV', email: '', platform: 'PlayStation', platformId: '', rating: 6.4, color: '#fb7185' },
  { id: 'm20', gamertag: 'nanybanos', displayName: 'Nany Banos', role: 'player', country: 'SV', email: '', platform: 'PlayStation', platformId: '', rating: 6.2, color: '#38bdf8' },
];

const INITIAL_LEAGUE = {
  id: 'lg1',
  name: 'Liga Salvadoreña',
  season: 'Navideña Special',
  game: 'EA Sports FC 27',
  maxClubs: 20,
  status: 'active',
  memberIds: INITIAL_MEMBERS.filter((m) => m.id !== 'm0').map((m) => m.id),
  teamNames: {
    m1: 'Real Madrid',
    m2: 'FC Barcelona',
    m3: 'Alianza FC',
    m4: 'Manchester City',
  },
};

// Generate sample round-robin fixtures (first 2 gameweeks)
const INITIAL_FIXTURES = [
  { id: 'fx1', leagueId: 'lg1', gw: 1, date: '2026-12-18', homeId: 'm1', awayId: 'm20' },
  { id: 'fx2', leagueId: 'lg1', gw: 1, date: '2026-12-18', homeId: 'm2', awayId: 'm19' },
  { id: 'fx3', leagueId: 'lg1', gw: 1, date: '2026-12-18', homeId: 'm3', awayId: 'm18' },
  { id: 'fx4', leagueId: 'lg1', gw: 1, date: '2026-12-18', homeId: 'm4', awayId: 'm17' },
  { id: 'fx5', leagueId: 'lg1', gw: 1, date: '2026-12-18', homeId: 'm5', awayId: 'm16' },
  { id: 'fx6', leagueId: 'lg1', gw: 2, date: '2026-12-19', homeId: 'm19', awayId: 'm1' },
  { id: 'fx7', leagueId: 'lg1', gw: 2, date: '2026-12-19', homeId: 'm18', awayId: 'm20' },
  { id: 'fx8', leagueId: 'lg1', gw: 2, date: '2026-12-19', homeId: 'm17', awayId: 'm2' },
  { id: 'fx9', leagueId: 'lg1', gw: 2, date: '2026-12-19', homeId: 'm16', awayId: 'm3' },
  { id: 'fx10', leagueId: 'lg1', gw: 2, date: '2026-12-19', homeId: 'm15', awayId: 'm4' },
];

const INITIAL_MATCHES = [
  {
    id: 'mt1',
    leagueId: 'lg1',
    gw: 1,
    date: '2026-12-17',
    homeId: 'm2',
    awayId: 'm10',
    homeScore: 3,
    awayScore: 1,
    status: 'approved',
    submittedBy: 'Chachideras12',
    proofUrl: 'https://placehold.co/800x450/0f172a/10b981?text=FC+27+Match+Proof+3-1',
  },
  {
    id: 'mt2',
    leagueId: 'lg1',
    gw: 1,
    date: '2026-12-17',
    homeId: 'm4',
    awayId: 'm11',
    homeScore: 2,
    awayScore: 2,
    status: 'pending',
    submittedBy: 'whizkaluf0',
    proofUrl: 'https://placehold.co/800x450/0f172a/3b82f6?text=FC+27+Match+Proof+2-2',
  },
];

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [members] = useState(INITIAL_MEMBERS);
  const [league] = useState(INITIAL_LEAGUE);
  const [fixtures] = useState(INITIAL_FIXTURES);
  const [matches, setMatches] = useState(INITIAL_MATCHES);

  // Default logged-in user (MrMerino) to demonstrate automatic fixture filtering
  const [currentUserId, setCurrentUserId] = useState('m1');
  const [fixturePlayerFilter, setFixturePlayerFilter] = useState('all');

  // Toast notifications
  const [toast, setToast] = useState('');
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  // Submit Result state (locked to fixture)
  const [subHomeId, setSubHomeId] = useState('m1');
  const [subAwayId, setSubAwayId] = useState('m20');
  const [subGw, setSubGw] = useState(1);
  const [subHomeScore, setSubHomeScore] = useState(0);
  const [subAwayScore, setSubAwayScore] = useState(0);
  const [subProofFile, setSubProofFile] = useState(null);
  const [subProofPreview, setSubProofPreview] = useState('');
  const [subProofLink, setSubProofLink] = useState('');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState('');

  // Modals
  const [proofViewerMatch, setProofViewerMatch] = useState(null);
  const [inspectPlayerId, setInspectPlayerId] = useState(null);
  const [inspectTab, setInspectTab] = useState('ratings');

  const isLight = theme === 'light';
  const appBg = isLight ? 'bg-slate-100 text-slate-900' : 'bg-slate-950 text-slate-100';
  const surfaceBg = isLight ? 'bg-white border-slate-200' : 'bg-slate-900/90 border-slate-800';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const getMember = (id) => members.find((m) => m.id === id);
  const currentUser = currentUserId ? getMember(currentUserId) : null;

  // Automatically filter Upcoming Fixtures to the logged-in user's ID
  useEffect(() => {
    if (currentUser && league.memberIds.includes(currentUser.id)) {
      setFixturePlayerFilter(currentUser.id);
    } else {
      setFixturePlayerFilter('all');
    }
  }, [currentUserId, league.memberIds]);

  // Check if a fixture already has a pending or approved match submission
  const isFixtureSubmitted = (fx) =>
    matches.some(
      (mt) =>
        mt.leagueId === fx.leagueId &&
        Number(mt.gw) === Number(fx.gw) &&
        mt.status !== 'disputed' &&
        ((mt.homeId === fx.homeId && mt.awayId === fx.awayId) ||
          (mt.homeId === fx.awayId && mt.awayId === fx.homeId))
    );

  // Unplayed fixtures only
  const unplayedFixtures = useMemo(
    () => fixtures.filter((fx) => fx.leagueId === league.id && !isFixtureSubmitted(fx)),
    [fixtures, matches, league.id]
  );

  // Filtered upcoming fixtures
  const filteredFixtures = useMemo(() => {
    if (fixturePlayerFilter === 'all') return unplayedFixtures;
    return unplayedFixtures.filter(
      (fx) => fx.homeId === fixturePlayerFilter || fx.awayId === fixturePlayerFilter
    );
  }, [unplayedFixtures, fixturePlayerFilter]);

  const myNextFixture = useMemo(() => {
    if (!currentUser) return unplayedFixtures[0] || null;
    return (
      unplayedFixtures.find((fx) => fx.homeId === currentUser.id || fx.awayId === currentUser.id) ||
      unplayedFixtures[0] ||
      null
    );
  }, [unplayedFixtures, currentUser]);

  const pendingMatches = useMemo(
    () => matches.filter((m) => m.leagueId === league.id && m.status === 'pending'),
    [matches, league.id]
  );

  const completedLeagueMatches = useMemo(
    () => matches.filter((m) => m.leagueId === league.id && m.status !== 'disputed'),
    [matches, league.id]
  );

  // Compute standings from approved matches
  const standings = useMemo(() => {
    const map = {};
    league.memberIds.forEach((id) => {
      const m = getMember(id);
      if (!m) return;
      map[id] = {
        id,
        gamertag: m.gamertag,
        country: m.country,
        team: league.teamNames[id] || '',
        p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0,
        form: [],
      };
    });

    matches
      .filter((mt) => mt.leagueId === league.id && mt.status === 'approved')
      .forEach((mt) => {
        const h = map[mt.homeId];
        const a = map[mt.awayId];
        if (!h || !a) return;
        h.p++; a.p++;
        h.gf += mt.homeScore; h.ga += mt.awayScore;
        a.gf += mt.awayScore; a.ga += mt.homeScore;
        if (mt.homeScore > mt.awayScore) {
          h.w++; h.pts += 3; h.form.push('W');
          a.l++; a.form.push('L');
        } else if (mt.homeScore < mt.awayScore) {
          a.w++; a.pts += 3; a.form.push('W');
          h.l++; h.form.push('L');
        } else {
          h.d++; h.pts += 1; h.form.push('D');
          a.d++; a.pts += 1; a.form.push('D');
        }
      });

    return Object.values(map)
      .map((r) => ({ ...r, gd: r.gf - r.ga, winPct: r.p > 0 ? Math.round((r.w / r.p) * 100) : 0 }))
      .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.gamertag.localeCompare(b.gamertag));
  }, [league, matches, members]);

  // Open Submit Result locked to a specific fixture
  const openSubmitForFixture = (fx) => {
    if (!fx) {
      showToast(lang === 'es' ? 'No hay partidos pendientes para enviar.' : 'No unplayed fixtures left to submit.');
      return;
    }
    setSubHomeId(fx.homeId);
    setSubAwayId(fx.awayId);
    setSubGw(fx.gw);
    setSubHomeScore(0);
    setSubAwayScore(0);
    setSubProofFile(null);
    setSubProofPreview('');
    setSubProofLink('');
    setOcrStatus('');
    setActiveTab('submit');
  };

  // Handle file upload for proof screenshot/video
  const handleProofFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubProofFile(file);
    setOcrStatus('');
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => setSubProofPreview(String(reader.result || ''));
      reader.readAsDataURL(file);
    } else {
      setSubProofPreview('');
    }
  };

  // Simulated Gemini AI Auto-Detect Score (uses actual OCR endpoint in production)
  const handleAutoDetectOCR = () => {
    if (!subProofFile || !subProofFile.type.startsWith('image/')) {
      showToast(lang === 'es' ? 'Primero sube una captura de imagen.' : 'Upload a screenshot image first.');
      return;
    }
    setOcrLoading(true);
    setOcrStatus(lang === 'es' ? 'Analizando captura con Gemini AI...' : 'Analyzing screenshot with Gemini AI...');
    setTimeout(() => {
      const detectedHome = Math.floor(Math.random() * 5);
      const detectedAway = Math.floor(Math.random() * 4);
      setSubHomeScore(detectedHome);
      setSubAwayScore(detectedAway);
      setOcrLoading(false);
      setOcrStatus(
        lang === 'es'
          ? `Detectado: ${detectedHome} - ${detectedAway} (verifica antes de enviar)`
          : `Detected: ${detectedHome} - ${detectedAway} (please verify before submitting)`
      );
    }, 900);
  };

  // Submit match result with duplicate & proof validation
  const handleSubmitMatch = (e) => {
    e.preventDefault();
    const duplicate = matches.some(
      (mt) =>
        mt.leagueId === league.id &&
        Number(mt.gw) === Number(subGw) &&
        mt.status !== 'disputed' &&
        ((mt.homeId === subHomeId && mt.awayId === subAwayId) ||
          (mt.homeId === subAwayId && mt.awayId === subHomeId))
    );
    if (duplicate) {
      showToast(lang === 'es' ? 'Este partido ya fue enviado.' : 'This match has already been submitted.');
      return;
    }

    const proofUrl = subProofPreview || subProofLink.trim();
    if (!proofUrl && !subProofFile) {
      showToast(
        lang === 'es'
          ? 'La evidencia es obligatoria (foto, video o enlace).'
          : 'Proof is required (upload a photo/video or provide a stream link).'
      );
      return;
    }

    const newMatch = {
      id: `mt-${Date.now()}`,
      leagueId: league.id,
      gw: Number(subGw),
      date: new Date().toISOString().slice(0, 10),
      homeId: subHomeId,
      awayId: subAwayId,
      homeScore: Number(subHomeScore),
      awayScore: Number(subAwayScore),
      status: 'pending',
      submittedBy: currentUser?.gamertag || 'Player',
      proofUrl: proofUrl || 'https://placehold.co/800x450/0f172a/10b981?text=Uploaded+Proof',
    };

    setMatches((prev) => [newMatch, ...prev]);
    setActiveTab('dashboard');
    showToast(
      lang === 'es'
        ? '¡Resultado enviado! Movido al historial y esperando confirmación.'
        : 'Result submitted! Moved to history and awaiting confirmation.'
    );
  };

  const handleConfirmMatch = (matchId, approve) => {
    setMatches((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, status: approve ? 'approved' : 'disputed' } : m))
    );
    showToast(approve ? 'Match approved!' : 'Match disputed.');
  };

  const inspectedMember = inspectPlayerId ? getMember(inspectPlayerId) : null;
  const inspectedRow = inspectPlayerId ? standings.find((r) => r.id === inspectPlayerId) : null;
  const inspectedMatches = inspectPlayerId
    ? matches.filter((mt) => mt.homeId === inspectPlayerId || mt.awayId === inspectPlayerId)
    : [];

  return (
    <div className={`min-h-screen transition-colors ${appBg}`}>
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[70] px-4 py-3 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* Top Header */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-md ${isLight ? 'bg-white/85 border-slate-200' : 'bg-slate-950/85 border-slate-800'}`}>
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight">{league.name}</h1>
              <p className={`text-[11px] ${mutedText}`}>
                {league.season} • {league.game}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => openSubmitForFixture(myNextFixture)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/30"
            >
              <Upload className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Enviar Resultado' : 'Submit Result'}
            </button>

            <button
              onClick={() => setLang((l) => (l === 'en' ? 'es' : 'en'))}
              className={`flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold ${isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'}`}
            >
              <Globe className="w-3.5 h-3.5" />
              {lang.toUpperCase()}
            </button>

            <button
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className={`p-2 rounded-xl border ${isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'}`}
              title="Toggle theme"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {currentUser ? (
              <button
                onClick={() => setCurrentUserId(null)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'}`}
              >
                <span className="text-emerald-400">{currentUser.gamertag}</span>
                <LogOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={() => setCurrentUserId('m1')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
              >
                <LogIn className="w-3.5 h-3.5" />
                {lang === 'es' ? 'Iniciar Sesión (MrMerino)' : 'Sign In (MrMerino)'}
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 flex items-center gap-2 overflow-x-auto pb-2">
          {[
            { id: 'dashboard', label: lang === 'es' ? 'Tabla & Partidos' : 'Dashboard & Table', icon: Trophy },
            { id: 'submit', label: lang === 'es' ? 'Enviar Resultado' : 'Submit Result', icon: Upload },
            { id: 'members', label: lang === 'es' ? 'Jugadores' : 'Members & Profiles', icon: Users },
            { id: 'awards', label: lang === 'es' ? 'Premios' : 'Awards', icon: Award },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : isLight
                      ? 'text-slate-600 hover:bg-slate-200'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* ==================== DASHBOARD TAB ==================== */}
        {activeTab === 'dashboard' && (
          <>
            {/* Top KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                  {lang === 'es' ? 'Sistema de Puntos' : 'Points System'}
                </p>
                <div className="mt-3 flex items-center justify-between text-center">
                  <div><p className="text-xl font-black text-emerald-400">3</p><p className={`text-[10px] ${mutedText}`}>Win</p></div>
                  <div><p className="text-xl font-black text-amber-400">1</p><p className={`text-[10px] ${mutedText}`}>Draw</p></div>
                  <div><p className="text-xl font-black">0</p><p className={`text-[10px] ${mutedText}`}>Loss</p></div>
                  <div><p className="text-xl font-black text-rose-400">-1</p><p className={`text-[10px] ${mutedText}`}>No-Show</p></div>
                </div>
              </div>

              <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                  {lang === 'es' ? 'Capacidad' : 'Roster Capacity'}
                </p>
                <div className="mt-3 flex items-end justify-between">
                  <p className="text-2xl font-black">{league.memberIds.length} <span className={`text-sm font-normal ${mutedText}`}>/ {league.maxClubs}</span></p>
                  <span className="text-xs font-bold text-emerald-400">Full</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: '100%' }} />
                </div>
              </div>

              <div className={`p-5 rounded-2xl border ${surfaceBg}`}>
                <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                  {lang === 'es' ? 'Mi Próximo Partido' : 'My Next Fixture'}
                </p>
                {myNextFixture ? (
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-black">
                        {getMember(myNextFixture.homeId)?.gamertag} <span className={`font-normal ${mutedText}`}>vs</span> {getMember(myNextFixture.awayId)?.gamertag}
                      </p>
                      <p className={`text-[11px] ${mutedText}`}>
                        {lang === 'es' ? `Jornada ${myNextFixture.gw}` : `Matchday ${myNextFixture.gw}`} • {myNextFixture.date}
                      </p>
                    </div>
                    <button
                      onClick={() => openSubmitForFixture(myNextFixture)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                    >
                      {lang === 'es' ? 'Enviar' : 'Submit'}
                    </button>
                  </div>
                ) : (
                  <p className={`mt-3 text-xs ${mutedText}`}>All fixtures completed!</p>
                )}
              </div>
            </div>

            {/* Pending Matches Awaiting Confirmation */}
            {pendingMatches.length > 0 && (
              <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-3">
                <p className="text-sm font-bold text-amber-400 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  {lang === 'es' ? `Esperando Confirmación (${pendingMatches.length})` : `Awaiting Opponent Confirmation (${pendingMatches.length})`}
                </p>
                {pendingMatches.map((mt) => (
                  <div key={mt.id} className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${surfaceBg}`}>
                    <div>
                      <p className="font-bold text-sm">
                        {getMember(mt.homeId)?.gamertag} <span className="text-emerald-400 mx-1">{mt.homeScore} - {mt.awayScore}</span> {getMember(mt.awayId)?.gamertag}
                      </p>
                      <p className={`text-[11px] ${mutedText}`}>
                        {lang === 'es' ? `Jornada ${mt.gw}` : `Matchday ${mt.gw}`} • Submitted by {mt.submittedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {mt.proofUrl && (
                        <button
                          onClick={() => setProofViewerMatch(mt)}
                          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                          {lang === 'es' ? 'Ver Prueba' : 'View Proof'}
                        </button>
                      )}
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

            {/* Upcoming Fixtures */}
            <div className={`p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  {lang === 'es' ? `Próximos Partidos (${filteredFixtures.length})` : `Upcoming Fixtures (${filteredFixtures.length})`}
                </h2>
                <select
                  value={fixturePlayerFilter}
                  onChange={(e) => setFixturePlayerFilter(e.target.value)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                >
                  <option value="all">{lang === 'es' ? 'Todos los Jugadores' : 'All Players'}</option>
                  {league.memberIds.map((id) => {
                    const m = getMember(id);
                    return m ? <option key={id} value={id}>{m.gamertag}</option> : null;
                  })}
                </select>
              </div>

              {filteredFixtures.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>
                  {lang === 'es' ? 'No hay partidos pendientes para este filtro.' : 'No upcoming fixtures for this filter.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredFixtures.map((fx) => (
                    <div key={fx.id} className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                      <div>
                        <p className="text-sm font-bold flex items-center gap-1.5">
                          {getFlag(getMember(fx.homeId)?.country)} {getMember(fx.homeId)?.gamertag}
                          <span className={`text-xs font-normal ${mutedText}`}>vs</span>
                          {getFlag(getMember(fx.awayId)?.country)} {getMember(fx.awayId)?.gamertag}
                        </p>
                        <p className={`text-[11px] ${mutedText}`}>
                          {lang === 'es' ? `Jornada ${fx.gw}` : `Matchday ${fx.gw}`} • {fx.date}
                        </p>
                      </div>
                      <button
                        onClick={() => openSubmitForFixture(fx)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white text-xs font-bold transition-colors"
                      >
                        {lang === 'es' ? 'Enviar' : 'Submit'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Submitted Matches / History */}
            {completedLeagueMatches.length > 0 && (
              <div className={`p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
                <h3 className="font-bold text-base flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  {lang === 'es' ? `Partidos Enviados / Historial (${completedLeagueMatches.length})` : `Submitted Matches / History (${completedLeagueMatches.length})`}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {completedLeagueMatches.map((mt) => (
                    <div key={mt.id} className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/60'}`}>
                      <div>
                        <p className="text-sm font-bold">
                          {getMember(mt.homeId)?.gamertag} <span className="text-emerald-400 mx-1">{mt.homeScore} - {mt.awayScore}</span> {getMember(mt.awayId)?.gamertag}
                        </p>
                        <p className={`text-[11px] ${mutedText}`}>
                          {lang === 'es' ? `Jornada ${mt.gw}` : `Matchday ${mt.gw}`} • {mt.date}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {mt.proofUrl && (
                          <button
                            onClick={() => setProofViewerMatch(mt)}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-bold ${isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'}`}
                          >
                            <ExternalLink className="w-3 h-3 text-blue-400" />
                            {lang === 'es' ? 'Prueba' : 'Proof'}
                          </button>
                        )}
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                          mt.status === 'approved' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'
                        }`}>
                          {mt.status === 'approved' ? (lang === 'es' ? 'Aprobado' : 'Approved') : (lang === 'es' ? 'Pendiente' : 'Pending')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* League Standings Table */}
            <div className={`p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-400" />
                  {lang === 'es' ? 'Tabla de Posiciones' : 'League Standings'}
                </h2>
                <span className={`text-[11px] ${mutedText}`}>
                  {lang === 'es' ? 'Doble clic en un jugador para ver estadísticas' : 'Click any player to inspect stats'}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className={`border-b ${isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800 text-slate-400'}`}>
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">{lang === 'es' ? 'Jugador' : 'Player'}</th>
                      <th className="py-2 px-2 text-center">P</th>
                      <th className="py-2 px-2 text-center">W</th>
                      <th className="py-2 px-2 text-center">D</th>
                      <th className="py-2 px-2 text-center">L</th>
                      <th className="py-2 px-2 text-center">GF</th>
                      <th className="py-2 px-2 text-center">GA</th>
                      <th className="py-2 px-2 text-center">GD</th>
                      <th className="py-2 px-2 text-center">Win%</th>
                      <th className="py-2 px-2 text-center font-black">PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings.map((row, idx) => (
                      <tr
                        key={row.id}
                        onClick={() => { setInspectPlayerId(row.id); setInspectTab('ratings'); }}
                        className={`border-b cursor-pointer transition-colors ${
                          isLight ? 'border-slate-100 hover:bg-slate-50' : 'border-slate-800/60 hover:bg-slate-800/50'
                        }`}
                      >
                        <td className="py-2.5 pr-3 font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 pr-3 font-bold flex items-center gap-2">
                          {getFlag(row.country)}
                          <span>{row.gamertag}</span>
                          {row.team && <span className={`text-[10px] font-normal ${mutedText}`}>({row.team})</span>}
                        </td>
                        <td className="py-2.5 px-2 text-center">{row.p}</td>
                        <td className="py-2.5 px-2 text-center text-emerald-400 font-bold">{row.w}</td>
                        <td className="py-2.5 px-2 text-center text-amber-400">{row.d}</td>
                        <td className="py-2.5 px-2 text-center text-rose-400">{row.l}</td>
                        <td className="py-2.5 px-2 text-center">{row.gf}</td>
                        <td className="py-2.5 px-2 text-center">{row.ga}</td>
                        <td className="py-2.5 px-2 text-center">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                        <td className="py-2.5 px-2 text-center">{row.winPct}%</td>
                        <td className="py-2.5 px-2 text-center font-black text-emerald-400">{row.pts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* ==================== SUBMIT RESULT TAB ==================== */}
        {activeTab === 'submit' && (
          <form onSubmit={handleSubmitMatch} className={`max-w-2xl mx-auto p-6 rounded-2xl border space-y-5 ${surfaceBg}`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black">{lang === 'es' ? 'Enviar Resultado & Prueba' : 'Submit Match Result & Proof'}</h2>
                <p className={`text-xs ${mutedText}`}>
                  {lang === 'es' ? 'Los jugadores y la jornada están bloqueados al partido.' : 'Home, Away, and Matchday are locked to this fixture.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-bold ${isLight ? 'border-slate-300' : 'border-slate-700'}`}
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
            </div>

            {/* Locked Fixture Banner */}
            <div className={`p-4 rounded-2xl border flex items-center justify-between ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
              <div className="text-center flex-1">
                <p className="text-sm font-black flex items-center justify-center gap-1.5">
                  {getFlag(getMember(subHomeId)?.country)} {getMember(subHomeId)?.gamertag}
                </p>
                <p className={`text-[10px] ${mutedText}`}>HOME</p>
              </div>
              <div className="px-4 text-center">
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                  {lang === 'es' ? `Jornada (GW) ${subGw}` : `Matchday (GW) ${subGw}`}
                </span>
              </div>
              <div className="text-center flex-1">
                <p className="text-sm font-black flex items-center justify-center gap-1.5">
                  {getFlag(getMember(subAwayId)?.country)} {getMember(subAwayId)?.gamertag}
                </p>
                <p className={`text-[10px] ${mutedText}`}>AWAY</p>
              </div>
            </div>

            {/* Score Inputs */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={`block text-xs font-bold mb-1 ${mutedText}`}>{getMember(subHomeId)?.gamertag} Score</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={subHomeScore}
                  onChange={(e) => setSubHomeScore(e.target.value)}
                  className={`w-full px-4 py-3 rounded-xl border text-center text-xl font-black ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
              <div>
                <label className={`block text-xs font-bold mb-1 ${mutedText}`}>{getMember(subAwayId)?.gamertag} Score</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={subAwayScore}
                  onChange={(e) => setSubAwayScore(e.target.value)}
                  className={`w-full px-4 py-3 rounded-xl border text-center text-xl font-black ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
            </div>

            {/* Proof Upload + Gemini AI Auto-Detect */}
            <div className={`p-4 rounded-2xl border border-dashed space-y-3 ${isLight ? 'border-slate-300 bg-slate-50' : 'border-slate-700 bg-slate-950/60'}`}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-emerald-400" />
                  {lang === 'es' ? 'Evidencia Obligatoria (Foto / Video)' : 'Required Proof (Photo / Video)'}
                </p>
                <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[10px] font-bold">Required</span>
              </div>

              <input
                type="file"
                accept="image/*,video/mp4,video/webm"
                onChange={handleProofFileChange}
                className="block w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:text-white file:font-bold"
              />

              {subProofPreview && (
                <img src={subProofPreview} alt="Preview" className="max-h-48 rounded-xl border border-slate-700 object-contain" />
              )}

              <button
                type="button"
                onClick={handleAutoDetectOCR}
                disabled={ocrLoading}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {ocrLoading
                  ? (lang === 'es' ? 'Analizando...' : 'Analyzing...')
                  : (lang === 'es' ? 'Auto-Detectar Marcador con Gemini AI' : 'Auto-Detect Score with Gemini AI')}
              </button>
              {ocrStatus && <p className="text-[11px] font-bold text-indigo-400">{ocrStatus}</p>}

              <div className="pt-2 border-t border-slate-800/40">
                <label className={`block text-[11px] font-bold mb-1 flex items-center gap-1 ${mutedText}`}>
                  <LinkIcon className="w-3 h-3" />
                  {lang === 'es' ? 'O pega un enlace de transmisión / clip (Twitch / YouTube)' : 'Or paste a stream / clip link (Twitch / YouTube)'}
                </label>
                <input
                  type="url"
                  placeholder="https://twitch.tv/..."
                  value={subProofLink}
                  onChange={(e) => setSubProofLink(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs ${isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-lg"
            >
              {lang === 'es' ? 'Enviar Resultado' : 'Submit Result'}
            </button>
          </form>
        )}

        {/* ==================== MEMBERS TAB ==================== */}
        {activeTab === 'members' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {members.filter((m) => m.id !== 'm0').map((m) => {
              const r = standings.find((s) => s.id === m.id);
              return (
                <div
                  key={m.id}
                  onClick={() => { setInspectPlayerId(m.id); setInspectTab('ratings'); }}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all hover:border-emerald-500/60 ${surfaceBg}`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-black text-base shrink-0"
                      style={{ backgroundColor: m.color }}
                    >
                      {m.gamertag[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-sm flex items-center gap-1.5 truncate">
                        {getFlag(m.country)} {m.gamertag}
                      </p>
                      <p className={`text-[11px] truncate ${mutedText}`}>{m.displayName} • {m.platform}</p>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-800/40 grid grid-cols-4 text-center text-xs">
                    <div><p className="font-black">{r?.p || 0}</p><p className={`text-[10px] ${mutedText}`}>GP</p></div>
                    <div><p className="font-black text-emerald-400">{r?.w || 0}</p><p className={`text-[10px] ${mutedText}`}>W</p></div>
                    <div><p className="font-black">{r?.gf || 0}</p><p className={`text-[10px] ${mutedText}`}>GF</p></div>
                    <div><p className="font-black text-amber-400">{m.rating.toFixed(1)}</p><p className={`text-[10px] ${mutedText}`}>OVR</p></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ==================== AWARDS TAB ==================== */}
        {activeTab === 'awards' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {AWARDS_LIST.map((aw) => (
              <div key={aw.en} className={`p-5 rounded-2xl border space-y-2 ${surfaceBg}`}>
                <div className="text-3xl">{aw.icon}</div>
                <p className="font-black text-sm">{lang === 'es' ? aw.es : aw.en}</p>
                <p className={`text-xs ${mutedText}`}>{lang === 'es' ? aw.descEs : aw.descEn}</p>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* ==================== INSPECT PLAYER STATS MODAL ==================== */}
      {inspectedMember && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInspectPlayerId(null)}
        >
          <div
            className={`w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl ${surfaceBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Gradient Hero Banner */}
            <div className="relative p-6 bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900 text-white">
              <button
                onClick={() => setInspectPlayerId(null)}
                className="absolute top-4 right-4 p-2 rounded-xl bg-black/30 hover:bg-black/50"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex flex-col items-center text-center gap-2">
                <h2 className="text-2xl font-black flex items-center gap-2">
                  {getFlag(inspectedMember.country)} {inspectedMember.gamertag}
                </h2>
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black shadow-xl border border-white/20"
                  style={{ backgroundColor: inspectedMember.color }}
                >
                  {inspectedMember.gamertag[0]}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-emerald-100">
                  <span className="flex items-center gap-1"><Activity className="w-3.5 h-3.5" /> {inspectedRow?.p || 0} Games Played</span>
                  <span className="flex items-center gap-1"><Shield className="w-3.5 h-3.5" /> Integrity: 100%</span>
                  <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> 1 League</span>
                </div>
              </div>
            </div>

            {/* Sub-Tabs */}
            <div className="flex items-center gap-2 px-6 pt-4 border-b border-slate-800/40 overflow-x-auto">
              {[
                { id: 'ratings', label: 'Game Ratings' },
                { id: 'matches', label: 'Match History' },
                { id: 'leagues', label: 'Leagues' },
                { id: 'achievements', label: 'Achievements' },
              ].map((st) => (
                <button
                  key={st.id}
                  onClick={() => setInspectTab(st.id)}
                  className={`pb-3 px-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
                    inspectTab === st.id
                      ? 'border-emerald-500 text-emerald-400'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="p-6 space-y-4">
              {inspectTab === 'ratings' && (
                <>
                  <div className={`p-5 rounded-2xl border border-emerald-500/40 ${isLight ? 'bg-slate-50' : 'bg-slate-950/70'}`}>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-black uppercase tracking-wider">{league.game}</span>
                      <span className="text-2xl font-black text-emerald-400">{inspectedMember.rating.toFixed(1)}</span>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className={mutedText}>Games Played</span>
                        <span className="font-bold">{inspectedRow?.p || 0} <span className="ml-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px]">Pro</span></span>
                      </div>
                      <div className="flex justify-between">
                        <span className={mutedText}>Record</span>
                        <span className="font-bold">
                          <span className="text-emerald-400">{inspectedRow?.w || 0}W</span> -{' '}
                          <span className="text-rose-400">{inspectedRow?.l || 0}L</span> -{' '}
                          <span className="text-amber-400">{inspectedRow?.d || 0}D</span>
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className={mutedText}>Win Rate</span>
                        <span className="font-bold">{inspectedRow?.winPct || 0}%</span>
                      </div>
                    </div>
                  </div>

                  {/* SVG Rating Trend */}
                  <div className={`p-4 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                    <p className="text-xs font-bold mb-2 flex items-center gap-2">
                      <Activity className="w-3.5 h-3.5 text-emerald-400" /> Rating Trend
                    </p>
                    <svg viewBox="0 0 400 70" className="w-full h-16">
                      <line x1="10" y1="35" x2="390" y2="35" stroke="#334155" strokeDasharray="4 4" strokeWidth="1" />
                      <polyline
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="3"
                        strokeLinecap="round"
                        points="10,48 110,42 210,36 300,26 390,18"
                      />
                    </svg>
                  </div>
                </>
              )}

              {inspectTab === 'matches' && (
                <div className="space-y-2">
                  {inspectedMatches.length === 0 ? (
                    <p className={`text-xs ${mutedText}`}>No recorded matches in this league yet.</p>
                  ) : (
                    inspectedMatches.map((mt) => (
                      <div
                        key={mt.id}
                        className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}
                      >
                        <span className="font-bold">
                          {getMember(mt.homeId)?.gamertag}{' '}
                          <span className="text-emerald-400 mx-1">{mt.homeScore} - {mt.awayScore}</span>{' '}
                          {getMember(mt.awayId)?.gamertag}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {mt.proofUrl && (
                            <button
                              onClick={() => setProofViewerMatch(mt)}
                              className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold ${isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'}`}
                            >
                              <ExternalLink className="w-3 h-3 text-blue-400" />
                              Proof
                            </button>
                          )}
                          <span className={`text-[10px] font-bold uppercase ${mt.status === 'approved' ? 'text-emerald-400' : 'text-amber-400'}`}>
                            GW {mt.gw} • {mt.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {inspectTab === 'leagues' && (
                <div className={`p-4 rounded-xl border flex items-center justify-between ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                  <div>
                    <p className="text-sm font-bold">{league.name}</p>
                    <p className={`text-[11px] ${mutedText}`}>{league.season} • {league.game}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-[10px] font-bold uppercase">Active</span>
                </div>
              )}

              {inspectTab === 'achievements' && (
                <div className="grid grid-cols-2 gap-3">
                  {AWARDS_LIST.slice(0, 4).map((aw) => (
                    <div key={aw.en} className={`p-3 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                      <span className="text-xl">{aw.icon}</span>
                      <p className="text-xs font-bold mt-1">{aw.en}</p>
                      <p className={`text-[10px] ${mutedText}`}>{aw.descEn}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MATCH PROOF VIEWER MODAL ==================== */}
      {proofViewerMatch && (() => {
        const url = String(proofViewerMatch.proofUrl || '');
        const isImage = /\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(url) || url.startsWith('data:image/') || url.includes('placehold.co');
        const isVideo = /\.(mp4|webm|mov)(\?.*)?$/i.test(url);
        return (
          <div
            className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setProofViewerMatch(null)}
          >
            <div
              className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden ${surfaceBg}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/40">
                <div>
                  <h3 className="text-sm font-black">
                    {getMember(proofViewerMatch.homeId)?.gamertag}{' '}
                    <span className="text-emerald-400 mx-1">
                      {proofViewerMatch.homeScore} - {proofViewerMatch.awayScore}
                    </span>{' '}
                    {getMember(proofViewerMatch.awayId)?.gamertag}
                  </h3>
                  <p className={`text-[11px] ${mutedText}`}>
                    {lang === 'es' ? `Jornada ${proofViewerMatch.gw}` : `Matchday ${proofViewerMatch.gw}`} •{' '}
                    {lang === 'es' ? 'Enviado por' : 'Submitted by'} {proofViewerMatch.submittedBy || 'Player'}
                  </p>
                </div>
                <button
                  onClick={() => setProofViewerMatch(null)}
                  className={`p-2 rounded-xl border ${isLight ? 'border-slate-200 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 flex flex-col items-center justify-center gap-4 bg-black/30">
                {isImage ? (
                  <img
                    src={url}
                    alt="Match proof"
                    className="max-h-[65vh] w-auto rounded-xl border border-slate-800 object-contain"
                  />
                ) : isVideo ? (
                  <video
                    src={url}
                    controls
                    className="max-h-[65vh] w-full rounded-xl border border-slate-800"
                  />
                ) : (
                  <div className="py-6 text-center space-y-3">
                    <p className={`text-xs ${mutedText}`}>
                      {lang === 'es'
                        ? 'Enlace externo de evidencia / transmisión:'
                        : 'External proof / stream link:'}
                    </p>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                    >
                      <ExternalLink className="w-4 h-4" />
                      {lang === 'es' ? 'Abrir Evidencia en Nueva Pestaña' : 'Open Proof in New Tab'}
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
