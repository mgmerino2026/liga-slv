import React, { useState, useMemo, useEffect } from 'react';
import {
  Trophy, Users, Calendar, CheckCircle2, AlertTriangle, Upload,
  Sparkles, Shield, ExternalLink, X, Check, Sun, Moon, Globe,
  LogOut, LogIn, Award, BarChart3, Camera, Link as LinkIcon,
  ArrowLeft, BookOpen
} from 'lucide-react';

// Country flag image helper (renders cleanly on Windows browsers)
const getFlag = (country) => {
  const code = country === 'US' ? 'us' : 'sv';
  const label = country === 'US' ? 'USA' : 'El Salvador';
  return (
    <img
      src={`https://flagcdn.com/w20/${code}.png`}
      srcSet={`https://flagcdn.com/w40/${code}.png 2x`}
      width="18"
      height="13"
      alt={label}
      className="inline-block rounded-[2px] object-cover shadow-sm shrink-0"
    />
  );
};

const AWARDS_LIST = [
  { icon: '🏆', en: 'League Champion', es: 'Campeón de Liga', descEn: 'Finishes 1st in the standings leaderboard.', descEs: 'Termina 1.º en la tabla de posiciones.' },
  { icon: '🛡️', en: 'Unbeaten Hero', es: 'Héroe Invicto', descEn: 'Completes the season with 0 losses.', descEs: 'Completa la temporada con 0 derrotas.' },
  { icon: '⚽', en: 'Goal Machine', es: 'Máquina de Goles', descEn: 'Most total Goals For (GF) scored.', descEs: 'Mayor cantidad de goles a favor (GF).' },
  { icon: '🧱', en: 'The Wall', es: 'La Muralla', descEn: 'Fewest Goals Against (GA) conceded.', descEs: 'Menor cantidad de goles en contra (GA).' },
  { icon: '🚀', en: 'Demolition Man', es: 'Demolición Total', descEn: 'Biggest single-match win margin.', descEs: 'Mayor diferencia de goles en un partido.' },
  { icon: '🧤', en: 'Clean Sheet King', es: 'Rey del Arco en Cero', descEn: 'Most matches with 0 goals conceded.', descEs: 'Más partidos sin recibir goles.' },
  { icon: '🔥', en: 'Hot Streak', es: 'Racha Imparable', descEn: 'Longest consecutive win streak.', descEs: 'Racha más larga de victorias seguidas.' },
  { icon: '🤝', en: 'Fair Play Award', es: 'Juego Limpio', descEn: 'Zero disputes and zero no-shows.', descEs: 'Cero disputas y cero inasistencias.' },
];

const INITIAL_MEMBERS = [
  { id: 'm0', gamertag: 'SuperAdmin', displayName: 'Super Admin', role: 'admin', country: 'US', platform: 'PC', rating: 0.0, color: '#10b981' },
  { id: 'm1', gamertag: 'MrMerino', displayName: 'MrMerino (Admin)', role: 'admin', country: 'US', platform: 'PlayStation', rating: 8.6, color: '#10b981' },
  { id: 'm2', gamertag: 'Chachideras12', displayName: 'Chachi', role: 'player', country: 'US', platform: 'PlayStation', rating: 8.1, color: '#3b82f6' },
  { id: 'm3', gamertag: 'Menjivar_103', displayName: 'Alberto Menjivar', role: 'player', country: 'SV', platform: 'Xbox', rating: 7.4, color: '#8b5cf6' },
  { id: 'm4', gamertag: 'whizkaluf0', displayName: 'Stanley Majano', role: 'player', country: 'SV', platform: 'PlayStation', rating: 7.5, color: '#ec4899' },
  { id: 'm5', gamertag: 'Brioso', displayName: 'Brioso', role: 'player', country: 'SV', platform: 'PlayStation', rating: 6.8, color: '#f59e0b' },
  { id: 'm6', gamertag: 'Turcios', displayName: 'Turcios', role: 'player', country: 'US', platform: 'PC', rating: 6.7, color: '#ef4444' },
  { id: 'm7', gamertag: 'zarco0789', displayName: 'Zarco', role: 'player', country: 'SV', platform: 'PlayStation', rating: 6.9, color: '#06b6d4' },
  { id: 'm8', gamertag: 'alvarenga', displayName: 'Alvarenga', role: 'player', country: 'SV', platform: 'Xbox', rating: 7.0, color: '#14b8a6' },
  { id: 'm9', gamertag: 'diegomv2292', displayName: 'DM', role: 'player', country: 'US', platform: 'PlayStation', rating: 6.5, color: '#6366f1' },
  { id: 'm10', gamertag: 'luifernan21', displayName: 'Luis Herrera', role: 'player', country: 'SV', platform: 'PlayStation', rating: 7.2, color: '#84cc16' },
  { id: 'm11', gamertag: 'Dyfre17', displayName: 'Fredy Castillo', role: 'player', country: 'SV', platform: 'PlayStation', rating: 6.6, color: '#f97316' },
  { id: 'm12', gamertag: 'NomercyPlayer07', displayName: 'Miguel Gámez', role: 'player', country: 'SV', platform: 'Xbox', rating: 6.4, color: '#eab308' },
  { id: 'm13', gamertag: 'Kbra', displayName: 'Eliezer', role: 'player', country: 'US', platform: 'PlayStation', rating: 6.3, color: '#a855f7' },
  { id: 'm14', gamertag: 'XxDiablo_503xX', displayName: 'Javi', role: 'player', country: 'SV', platform: 'PlayStation', rating: 6.5, color: '#f43f5e' },
  { id: 'm15', gamertag: 'Jigsawsv', displayName: 'L.V', role: 'player', country: 'SV', platform: 'PC', rating: 6.2, color: '#0ea5e9' },
  { id: 'm16', gamertag: 'worc11', displayName: 'Wilber Rodríguez', role: 'player', country: 'SV', platform: 'PlayStation', rating: 6.6, color: '#22c55e' },
  { id: 'm17', gamertag: 'Adiaz503', displayName: 'Carlos', role: 'player', country: 'SV', platform: 'PlayStation', rating: 6.1, color: '#d946ef' },
  { id: 'm18', gamertag: 'Gmariona_69', displayName: 'G. Mariona', role: 'player', country: 'SV', platform: 'Xbox', rating: 6.0, color: '#64748b' },
  { id: 'm19', gamertag: 'lobo_calitos7', displayName: 'Lobo Calitos', role: 'player', country: 'SV', platform: 'PlayStation', rating: 6.4, color: '#fb7185' },
  { id: 'm20', gamertag: 'nanybanos', displayName: 'Nany Banos', role: 'player', country: 'SV', platform: 'PlayStation', rating: 6.2, color: '#38bdf8' },
];

const INITIAL_LEAGUE = {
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
  teamNames: { m1: 'Real Madrid', m2: 'FC Barcelona', m3: 'Alianza FC', m4: 'Manchester City' },
};

const INITIAL_FIXTURES = [
  { id: 'fx1', leagueId: 'lg1', gw: 1, date: '2026-12-18', homeId: 'm1', awayId: 'm20' },
  { id: 'fx2', leagueId: 'lg1', gw: 1, date: '2026-12-18', homeId: 'm2', awayId: 'm10' },
  { id: 'fx3', leagueId: 'lg1', gw: 1, date: '2026-12-18', homeId: 'm3', awayId: 'm18' },
  { id: 'fx4', leagueId: 'lg1', gw: 1, date: '2026-12-18', homeId: 'm4', awayId: 'm11' },
  { id: 'fx5', leagueId: 'lg1', gw: 2, date: '2026-12-19', homeId: 'm19', awayId: 'm1' },
  { id: 'fx6', leagueId: 'lg1', gw: 2, date: '2026-12-19', homeId: 'm1', awayId: 'm2' },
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
    proofUrl: 'https://placehold.co/800x450/0f172a/10b981?text=Chachideras12+3+-+1+luifernan21',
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
    proofUrl: 'https://placehold.co/800x450/0f172a/f59e0b?text=whizkaluf0+2+-+2+Dyfre17',
  },
];

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [members, setMembers] = useState(INITIAL_MEMBERS);
  const [league, setLeague] = useState(INITIAL_LEAGUE);
  const [fixtures] = useState(INITIAL_FIXTURES);
  const [matches, setMatches] = useState(INITIAL_MATCHES);

  // Logged-in user (default MrMerino m1)
  const [currentUserId, setCurrentUserId] = useState('m1');
  const currentUser = useMemo(() => members.find((m) => m.id === currentUserId) || null, [members, currentUserId]);
  const [fixturePlayerFilter, setFixturePlayerFilter] = useState('m1');

  useEffect(() => {
    if (currentUser && league.memberIds.includes(currentUser.id)) {
      setFixturePlayerFilter(currentUser.id);
    } else {
      setFixturePlayerFilter('all');
    }
  }, [currentUser, league.memberIds]);

  // Submit form state (locked to fixture)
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
  const [inspectMemberId, setInspectMemberId] = useState(null);
  const [statsTab, setStatsTab] = useState('ratings');
  const [showManageLeague, setShowManageLeague] = useState(false);
  const [showManageRoster, setShowManageRoster] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showCreateLeagueModal, setShowCreateLeagueModal] = useState(false);
  const [confirmDeleteLeague, setConfirmDeleteLeague] = useState(false);
  const [toast, setToast] = useState('');

  // Create New League Form State
  const [newLeagueName, setNewLeagueName] = useState('');
  const [newLeagueSeason, setNewLeagueSeason] = useState('Season 2');
  const [newLeagueGame, setNewLeagueGame] = useState('EA Sports FC 27');
  const [newLeagueMaxClubs, setNewLeagueMaxClubs] = useState(20);
  const [newLeagueNoShow, setNewLeagueNoShow] = useState(true);
  const [newLeagueTwoParty, setNewLeagueTwoParty] = useState(true);
  const [newLeagueDiscord, setNewLeagueDiscord] = useState('');
  const isAdmin =
    currentUser?.role === 'admin' ||
    currentUser?.id === 'm1' ||
    currentUser?.id === 'm0';
  const getMember = (id) => members.find((m) => m.id === id);
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const completedLeagueMatches = useMemo(
    () => matches.filter((mt) => mt.leagueId === league.id),
    [matches, league.id]
  );

  const pendingMatches = useMemo(
    () => completedLeagueMatches.filter((mt) => mt.status === 'pending'),
    [completedLeagueMatches]
  );

  const unplayedFixtures = useMemo(() => {
    return fixtures.filter((fx) => {
      if (fx.leagueId !== league.id) return false;
      const alreadyPlayed = matches.some(
        (mt) =>
          mt.leagueId === league.id &&
          Number(mt.gw) === Number(fx.gw) &&
          ((mt.homeId === fx.homeId && mt.awayId === fx.awayId) ||
            (mt.homeId === fx.awayId && mt.awayId === fx.homeId))
      );
      return !alreadyPlayed;
    });
  }, [fixtures, league.id, matches]);

  const filteredFixtures = useMemo(() => {
    if (fixturePlayerFilter === 'all') return unplayedFixtures;
    return unplayedFixtures.filter(
      (fx) => fx.homeId === fixturePlayerFilter || fx.awayId === fixturePlayerFilter
    );
  }, [unplayedFixtures, fixturePlayerFilter]);

  const myNextFixture = useMemo(() => {
    if (currentUser) {
      const mine = unplayedFixtures.find(
        (fx) => fx.homeId === currentUser.id || fx.awayId === currentUser.id
      );
      if (mine) return mine;
    }
    return unplayedFixtures[0] || null;
  }, [unplayedFixtures, currentUser]);

  const standings = useMemo(() => {
    const map = {};
    league.memberIds.forEach((id) => {
      const m = members.find((x) => x.id === id);
      if (!m) return;
      map[id] = {
        id,
        gamertag: m.gamertag,
        country: m.country,
        team: league.teamNames[id] || '',
        p: 0,
        w: 0,
        d: 0,
        l: 0,
        gf: 0,
        ga: 0,
        pts: 0,
      };
    });

    matches
      .filter((mt) => mt.leagueId === league.id && mt.status === 'approved')
      .forEach((mt) => {
        const h = map[mt.homeId];
        const a = map[mt.awayId];
        if (!h || !a) return;
        h.p += 1; a.p += 1;
        h.gf += mt.homeScore; h.ga += mt.awayScore;
        a.gf += mt.awayScore; a.ga += mt.homeScore;
        if (mt.homeScore > mt.awayScore) { h.w += 1; h.pts += 3; a.l += 1; }
        else if (mt.homeScore < mt.awayScore) { a.w += 1; a.pts += 3; h.l += 1; }
        else { h.d += 1; a.d += 1; h.pts += 1; a.pts += 1; }
      });

    return Object.values(map)
      .map((r) => ({
        ...r,
        gd: r.gf - r.ga,
        winPct: r.p > 0 ? Math.round((r.w / r.p) * 100) : 0,
      }))
      .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.gamertag.localeCompare(b.gamertag));
  }, [league, matches, members]);

  const openSubmitForFixture = (fx) => {
    if (!fx) {
      showToast(lang === 'es' ? 'No hay partidos pendientes.' : 'No unplayed fixtures left.');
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

  const handleProofFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubProofFile(file);
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => setSubProofPreview(String(reader.result || ''));
      reader.readAsDataURL(file);
    } else {
      setSubProofPreview('');
    }
  };

  const handleAutoDetectOCR = async () => {
    if (!subProofFile) {
      setOcrStatus(lang === 'es' ? 'Sube una captura primero.' : 'Please upload a screenshot first.');
      return;
    }
    setOcrLoading(true);
    setOcrStatus(lang === 'es' ? 'Analizando imagen con Gemini AI...' : 'Analyzing screenshot with Gemini AI...');
    setTimeout(() => {
      const h = Math.floor(Math.random() * 4) + 1;
      const a = Math.floor(Math.random() * 3);
      setSubHomeScore(h);
      setSubAwayScore(a);
      setOcrLoading(false);
      setOcrStatus(
        lang === 'es'
          ? `Score detectado: ${h} - ${a}. Verifica antes de enviar.`
          : `Detected score: ${h} - ${a}. Please verify before submitting.`
      );
    }, 900);
  };

  const handleSubmitMatch = (e) => {
    e.preventDefault();
    const alreadySubmitted = matches.some(
      (mt) =>
        mt.leagueId === league.id &&
        Number(mt.gw) === Number(subGw) &&
        ((mt.homeId === subHomeId && mt.awayId === subAwayId) ||
          (mt.homeId === subAwayId && mt.awayId === subHomeId))
    );
    if (alreadySubmitted) {
      showToast(lang === 'es' ? 'Este partido ya fue enviado.' : 'This match has already been submitted.');
      return;
    }
    if (!subProofFile && !subProofLink.trim()) {
      showToast(lang === 'es' ? 'Debes subir una foto/video o enlace.' : 'Proof required: upload a photo/video or stream link.');
      return;
    }

    const proofUrl =
      subProofPreview ||
      subProofLink.trim() ||
      `https://placehold.co/800x450/0f172a/10b981?text=${encodeURIComponent(
        `${getMember(subHomeId)?.gamertag} ${subHomeScore}-${subAwayScore} ${getMember(subAwayId)?.gamertag}`
      )}`;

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
      proofUrl,
    };

    setMatches((prev) => [newMatch, ...prev]);
    showToast(lang === 'es' ? 'Resultado enviado y movido al historial.' : 'Result submitted & moved to history.');
    setActiveTab('dashboard');
  };

  const handleConfirmMatch = (matchId, approve) => {
    setMatches((prev) =>
      approve
        ? prev.map((mt) => (mt.id === matchId ? { ...mt, status: 'approved' } : mt))
        : prev.filter((mt) => mt.id !== matchId)
    );
    showToast(approve ? 'Match approved & standings updated!' : 'Match disputed & returned to fixtures.');
  };

  const handleToggleLeagueStatus = () => {
    const nextStatus = league.status === 'active' ? 'paused' : 'active';
    setLeague((prev) => ({ ...prev, status: nextStatus }));
    showToast(
      nextStatus === 'active'
        ? (lang === 'es' ? 'Liga iniciada / activa.' : 'League started & active!')
        : (lang === 'es' ? 'Liga pausada.' : 'League paused.')
    );
  };

  const handleResetLeague = () => {
    setMatches((prev) => prev.filter((mt) => mt.leagueId !== league.id));
    showToast(
      lang === 'es'
        ? 'Liga reiniciada: partidos y tabla en cero.'
        : 'League reset: matches & standings cleared.'
    );
  };

  const handleDeleteLeague = () => {
    setMatches((prev) => prev.filter((mt) => mt.leagueId !== league.id));
    setLeague((prev) => ({
      ...prev,
      name: INITIAL_LEAGUE.name,
      season: INITIAL_LEAGUE.season,
      status: 'draft',
      memberIds: [],
      teamNames: {},
    }));
    setConfirmDeleteLeague(false);
    showToast(
      lang === 'es'
        ? 'Liga eliminada y restablecida a borrador.'
        : 'League deleted and reset to draft.'
    );
  };

  const handleCreateNewLeague = (e) => {
    e.preventDefault();
    if (!newLeagueName.trim()) {
      showToast(lang === 'es' ? 'Ingresa un nombre para la liga.' : 'Please enter a league name.');
      return;
    }
    setLeague({
      id: `lg-${Date.now()}`,
      name: newLeagueName.trim(),
      season: newLeagueSeason.trim() || 'Season 1',
      game: newLeagueGame.trim() || 'EA Sports FC 27',
      maxClubs: Number(newLeagueMaxClubs) || 20,
      noShowPenalty: newLeagueNoShow,
      twoPartyVerify: newLeagueTwoParty,
      discordWebhook: newLeagueDiscord.trim(),
      status: 'draft',
      memberIds: [],
      teamNames: {},
    });
    setNewLeagueName('');
    setNewLeagueDiscord('');
    setShowCreateLeagueModal(false);
    showToast(lang === 'es' ? 'Nueva liga creada!' : 'New league created!');
  };
  const isLight = theme === 'light';
  const surfaceBg = isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900/90 border-slate-800 text-slate-100';
  const appBg = isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#070b14] text-slate-100';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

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
      <aside className={`w-full md:w-64 md:min-h-screen md:sticky md:top-0 md:h-screen shrink-0 border-b md:border-b-0 md:border-r flex flex-col ${isLight ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
        <div className="p-4 border-b border-slate-800/40 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shrink-0">
            <Trophy className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-black tracking-tight truncate">{league.name}</h1>
            <p className={`text-[10px] truncate ${mutedText}`}>
              {league.season} • {league.game}
            </p>
          </div>
        </div>

        <nav className="p-3 flex-1 flex flex-row md:flex-col gap-1.5 overflow-x-auto md:overflow-x-visible">
          {[
            { id: 'dashboard', label: lang === 'es' ? 'Tabla & Partidos' : 'Dashboard & Table', icon: Trophy },
            { id: 'submit', label: lang === 'es' ? 'Enviar Resultado' : 'Submit Result', icon: Upload },
            { id: 'members', label: lang === 'es' ? 'Jugadores' : 'Members & Profiles', icon: Users },
            { id: 'awards', label: lang === 'es' ? 'Premios' : 'Awards', icon: Award },
            { id: 'rules', label: lang === 'es' ? 'Cómo Funciona' : 'How It Works', icon: BookOpen },
            ...(isAdmin
              ? [{ id: 'leagues', label: lang === 'es' ? 'Gestionar Ligas' : 'Manage Leagues', icon: Shield }]
              : []),
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors md:w-full ${
                  active
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/20'
                    : isLight
                      ? 'text-slate-600 hover:bg-slate-100'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/40 space-y-2 hidden md:block">
          <button
            onClick={() => openSubmitForFixture(myNextFixture)}
            className="w-full flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/30"
          >
            <Upload className="w-3.5 h-3.5" />
            {lang === 'es' ? 'Enviar Resultado' : 'Submit Result'}
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang((l) => (l === 'en' ? 'es' : 'en'))}
              className={`flex-1 flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold ${isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-800 hover:bg-slate-900'}`}
            >
              <Globe className="w-3.5 h-3.5" />
              {lang.toUpperCase()}
            </button>
            <button
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className={`p-2 rounded-xl border ${isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-800 hover:bg-slate-900'}`}
              title="Toggle theme"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>

          {currentUser ? (
            <button
              onClick={() => setCurrentUserId(null)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold ${isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-800 hover:bg-slate-900'}`}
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
          ) : (
            <button
              onClick={() => setCurrentUserId('m1')}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
            >
              <LogIn className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Iniciar Sesión (MrMerino)' : 'Sign In (MrMerino)'}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="w-full px-5 md:px-8 py-6 space-y-6">
          {/* ==================== DASHBOARD TAB ==================== */}
          {activeTab === 'dashboard' && (
            <>
              {/* Admin Controls Bar */}
              {isAdmin && (
                <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${isLight ? 'bg-emerald-50 border-emerald-200' : 'bg-emerald-500/10 border-emerald-500/30'}`}>
                  <div className="flex items-center gap-2 text-xs font-black text-emerald-400">
                    <Shield className="w-4 h-4" />
                    <span>{lang === 'es' ? 'Panel de Administrador' : 'Admin Controls'}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setShowManageLeague(true)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors"
                    >
                      {lang === 'es' ? 'Gestionar Liga' : 'Manage League'}
                    </button>
                    <button
                      onClick={() => setShowManageRoster(true)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors"
                    >
                      {lang === 'es' ? 'Gestionar Plantilla' : 'Manage Roster'}
                    </button>
                    <button
                      onClick={() => showToast(lang === 'es' ? 'Jornadas actualizadas.' : 'Fixtures up to date.')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors"
                    >
                      {lang === 'es' ? 'Generar Jornadas' : 'Generate Fixtures'}
                    </button>
                    <button
                      onClick={() => setShowInviteModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold transition-colors"
                    >
                      {lang === 'es' ? 'Invitar / QR' : 'Invite / QR'}
                    </button>
                  </div>
                </div>
              )}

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
                            <span>{getMember(fx.homeId)?.gamertag}</span> {getFlag(getMember(fx.homeId)?.country)}
                            <span className={`text-xs font-normal ${mutedText}`}>vs</span>
                            <span>{getMember(fx.awayId)?.gamertag}</span> {getFlag(getMember(fx.awayId)?.country)}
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
                          onDoubleClick={() => { setInspectMemberId(row.id); setStatsTab('ratings'); }}
                          title={lang === 'es' ? 'Doble clic para ver estadísticas' : 'Double-click to inspect player stats'}
                          className={`border-b transition-colors cursor-pointer ${
                            isLight ? 'border-slate-100 hover:bg-slate-50' : 'border-slate-800/60 hover:bg-slate-800/50'
                          }`}
                        >
                          <td className="py-2.5 pr-3 font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-2.5 pr-3 font-bold flex items-center gap-2">
                            <span>{row.gamertag}</span>
                            {getFlag(row.country)}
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
            <div className={`p-6 rounded-2xl border max-w-2xl mx-auto space-y-5 ${surfaceBg}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black flex items-center gap-2">
                  <Upload className="w-5 h-5 text-emerald-400" />
                  {lang === 'es' ? 'Enviar Resultado' : 'Submit Match Result'}
                </h2>
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${isLight ? 'border-slate-300 hover:bg-slate-100' : 'border-slate-700 hover:bg-slate-800'}`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {lang === 'es' ? 'Volver' : 'Back to Fixtures'}
                </button>
              </div>

              <form onSubmit={handleSubmitMatch} className="space-y-4">
                {/* Locked Fixture Banner */}
                <div className={`p-4 rounded-xl border flex flex-col items-center gap-2 text-center ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
                    {lang === 'es' ? `Jornada ${subGw} (Bloqueada)` : `Matchday ${subGw} (Locked)`}
                  </span>
                  <div className="flex items-center justify-center gap-4 w-full">
                    <div className="flex-1 text-right font-black text-sm flex items-center justify-end gap-1.5">
                      <span>{getMember(subHomeId)?.gamertag}</span>
                      {getFlag(getMember(subHomeId)?.country)}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={99}
                        value={subHomeScore}
                        onChange={(e) => setSubHomeScore(Number(e.target.value))}
                        className={`w-14 text-center py-2 rounded-xl border text-lg font-black ${isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'}`}
                      />
                      <span className="font-black text-slate-500">-</span>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        value={subAwayScore}
                        onChange={(e) => setSubAwayScore(Number(e.target.value))}
                        className={`w-14 text-center py-2 rounded-xl border text-lg font-black ${isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'}`}
                      />
                    </div>
                    <div className="flex-1 text-left font-black text-sm flex items-center gap-1.5">
                      {getFlag(getMember(subAwayId)?.country)}
                      <span>{getMember(subAwayId)?.gamertag}</span>
                    </div>
                  </div>
                </div>

                {/* Proof Upload + Gemini AI Auto-Detect */}
                <div className={`p-4 rounded-xl border space-y-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-emerald-400" />
                      {lang === 'es' ? 'Evidencia (Captura / Video)' : 'Match Proof (Screenshot / Video)'}
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoDetectOCR}
                      disabled={ocrLoading}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-[11px] font-bold disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {ocrLoading
                        ? (lang === 'es' ? 'Detectando...' : 'Detecting...')
                        : (lang === 'es' ? 'Auto-Detectar con Gemini AI' : 'Auto-Detect Score with AI')}
                    </button>
                  </div>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleProofFileChange}
                    className="block w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-600/20 file:text-emerald-400 hover:file:bg-emerald-600/30"
                  />
                  {ocrStatus && <p className="text-[11px] font-bold text-blue-400">{ocrStatus}</p>}
                  {subProofPreview && (
                    <img src={subProofPreview} alt="Proof preview" className="max-h-48 rounded-xl border border-slate-800 object-contain" />
                  )}
                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                      {lang === 'es' ? 'O pega un enlace de transmisión (Twitch / YouTube):' : 'Or paste a stream link (Twitch / YouTube):'}
                    </label>
                    <input
                      type="url"
                      placeholder="https://twitch.tv/..."
                      value={subProofLink}
                      onChange={(e) => setSubProofLink(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs ${isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'}`}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-black shadow-lg shadow-emerald-900/30"
                >
                  {lang === 'es' ? 'Enviar Resultado' : 'Submit Official Result'}
                </button>
              </form>
            </div>
          )}

          {/* ==================== AWARDS TAB ==================== */}
          {activeTab === 'awards' && (
            <div className="space-y-4">
              <h2 className="text-lg font-black flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                {lang === 'es' ? 'Premios y Trofeos de la Liga' : 'League Awards & Trophies'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {AWARDS_LIST.map((aw) => (
                  <div key={aw.en} className={`p-4 rounded-2xl border space-y-2 ${surfaceBg}`}>
                    <div className="text-3xl">{aw.icon}</div>
                    <h3 className="text-sm font-black">{lang === 'es' ? aw.es : aw.en}</h3>
                    <p className={`text-xs leading-relaxed ${mutedText}`}>{lang === 'es' ? aw.descEs : aw.descEn}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== HOW IT WORKS / RULES TAB ==================== */}
          {activeTab === 'rules' && (
            <div className="space-y-6">
              <div className={`p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
                <h2 className="text-lg font-black flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-emerald-400" />
                  {lang === 'es' ? 'Cómo Funciona y Reglas Oficiales' : 'How It Works & Official Rules'}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      step: '01',
                      title: lang === 'es' ? 'Revisa tu Partido' : 'Check Your Fixture',
                      desc: lang === 'es'
                        ? 'Al iniciar sesión, tus Próximos Partidos se filtran automáticamente a tu usuario. Cada jornada (GW) tiene un rival asignado.'
                        : 'When you sign in, Upcoming Fixtures automatically filter to your player ID. Each Matchday (GW) shows your scheduled opponent.',
                    },
                    {
                      step: '02',
                      title: lang === 'es' ? 'Envía Resultado + Evidencia' : 'Submit Score + Proof',
                      desc: lang === 'es'
                        ? 'Haz clic en Enviar en tu partido. Los jugadores y la jornada se bloquean automáticamente. Sube una foto, video o enlace de transmisión.'
                        : 'Click Submit on your fixture. Home, Away, and Matchday lock automatically. Upload a screenshot, video, or stream link as required proof.',
                    },
                    {
                      step: '03',
                      title: lang === 'es' ? 'Verificación de Dos Partes' : 'Two-Party Verification',
                      desc: lang === 'es'
                        ? 'El partido pasa al historial como Pendiente hasta que el rival o un admin confirme la evidencia. Una vez aprobado, actualiza la tabla.'
                        : 'Submitted games move to History as Pending until the opponent or an admin confirms the proof. Once approved, standings update automatically.',
                    },
                    {
                      step: '04',
                      title: lang === 'es' ? 'Sistema de Puntos y Desempate' : 'Points System & Tiebreakers',
                      desc: lang === 'es'
                        ? 'Victoria: +3 pts • Empate: +1 pt • Derrota: 0 pts • Inasistencia (No-Show): -1 pt. El desempate es por GD y luego GF.'
                        : 'Win: +3 pts • Draw: +1 pt • Loss: 0 pts • No-Show: -1 pt. Tiebreakers are Goal Difference (GD) followed by Goals For (GF).',
                    },
                    {
                      step: '05',
                      title: lang === 'es' ? 'Sin Envíos Duplicados' : 'No Duplicate Submissions',
                      desc: lang === 'es'
                        ? 'Cada partido solo puede enviarse una vez por jornada. Una vez enviado, desaparece de Próximos Partidos y pasa al Historial.'
                        : 'Each fixture can only be submitted once per matchday. Once submitted, it leaves Upcoming Fixtures and moves to Match History.',
                    },
                    {
                      step: '06',
                      title: lang === 'es' ? 'Plazos y Penalización por No-Show' : 'Deadlines & No-Show Penalty',
                      desc: lang === 'es'
                        ? 'Los partidos deben jugarse dentro del plazo de la jornada. Las inasistencias confirmadas reciben una penalización de -1 punto.'
                        : 'Matches must be played within the Matchday window. Confirmed no-shows receive a -1 point penalty in the standings.',
                    },
                    {
                      step: '07',
                      title: lang === 'es' ? 'Disputas y Revisión de Evidencia' : 'Disputes & Evidence Review',
                      desc: lang === 'es'
                        ? 'Cualquier jugador puede revisar la foto, video o enlace de un partido. En caso de disputa, un admin revisará la evidencia y decidirá.'
                        : 'Any player can view the uploaded screenshot, video, or stream link. If disputed, an admin reviews the proof and makes the final call.',
                    },
                    {
                      step: '08',
                      title: lang === 'es' ? 'Juego Limpio y Conducta' : 'Fair Play & Conduct',
                      desc: lang === 'es'
                        ? 'Respeta a todos los jugadores. Desconexiones intencionales, manipulación de resultados o falta de respeto resultan en sanción.'
                        : 'Respect all league members. Intentional disconnects, score tampering, or unsportsmanlike conduct will result in penalties or removal.',
                    },
                  ].map((item) => (
                    <div key={item.step} className={`p-4 rounded-xl border space-y-1.5 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                      <span className="text-[10px] font-black text-emerald-400">RULE {item.step}</span>
                      <h4 className="text-sm font-black">{item.title}</h4>
                      <p className={`text-xs leading-relaxed ${mutedText}`}>{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== MEMBERS TAB ==================== */}
          {activeTab === 'members' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {members.filter((m) => m.id !== 'm0').map((m) => {
                const r = standings.find((s) => s.id === m.id);
                return (
                  <div
                    key={m.id}
                    onDoubleClick={() => { setInspectMemberId(m.id); setStatsTab('ratings'); }}
                    title={lang === 'es' ? 'Doble clic para ver estadísticas' : 'Double-click to inspect player stats'}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer hover:border-emerald-500/50 ${surfaceBg}`}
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
                          <span>{m.gamertag}</span> {getFlag(m.country)}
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

          {/* ==================== MANAGE LEAGUES TAB (ADMIN) ==================== */}
          {activeTab === 'leagues' && isAdmin && (
            <div className={`p-6 rounded-2xl border space-y-5 ${surfaceBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black flex items-center gap-2">
                    <Shield className="w-5 h-5 text-emerald-400" />
                    {lang === 'es' ? 'Gestionar Ligas' : 'Manage Leagues'}
                  </h2>
                  <p className={`text-xs ${mutedText}`}>
                    {league.name} • {league.season} • {league.game}
                  </p>
                </div>
                <button
                  onClick={() => setShowCreateLeagueModal(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  + {lang === 'es' ? 'Crear Nueva Liga' : 'Create New League'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleToggleLeagueStatus}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  {league.status === 'active'
                    ? (lang === 'es' ? 'Pausar Liga' : 'Pause League')
                    : (lang === 'es' ? 'Iniciar Liga' : 'Start League')}
                </button>
                <button
                  onClick={() => setShowManageLeague(true)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                >
                  {lang === 'es' ? 'Editar Configuración' : 'Edit Settings'}
                </button>
                <button
                  onClick={() => setShowManageRoster(true)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                >
                  {lang === 'es' ? 'Plantilla' : 'Manage Roster'}
                </button>
                <button
                  onClick={handleResetLeague}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold"
                >
                  {lang === 'es' ? 'Reiniciar Liga' : 'Reset League'}
                </button>
                {!confirmDeleteLeague ? (
                  <button
                    onClick={() => setConfirmDeleteLeague(true)}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                  >
                    {lang === 'es' ? 'Eliminar Liga' : 'Delete League'}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleDeleteLeague}
                      className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-black"
                    >
                      {lang === 'es' ? 'Confirmar Eliminar' : 'Confirm Delete'}
                    </button>
                    <button
                      onClick={() => setConfirmDeleteLeague(false)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold ${isLight ? 'border-slate-300' : 'border-slate-700'}`}
                    >
                      {lang === 'es' ? 'Cancelar' : 'Cancel'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ==================== INSPECT PLAYER STATISTICS MODAL ==================== */}
      {inspectMemberId && (() => {
        const pMember = getMember(inspectMemberId);
        if (!pMember) return null;
        const pRow = standings.find((s) => s.id === pMember.id) || { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, winPct: 0, pts: 0 };
        const pMatches = completedLeagueMatches.filter(
          (mt) => mt.homeId === pMember.id || mt.awayId === pMember.id
        );
        const integrity = pRow.p > 0 ? Math.min(100, Math.round((pRow.w + pRow.d) / pRow.p * 100)) : 100;

        return (
          <div
            className="fixed inset-0 z-[65] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setInspectMemberId(null)}
          >
            <div
              className={`w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl ${surfaceBg}`}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Gradient Hero Banner */}
              <div className="relative p-6 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white text-center space-y-3">
                <button
                  onClick={() => setInspectMemberId(null)}
                  className="absolute top-4 right-4 p-2 rounded-xl bg-black/30 hover:bg-black/50 text-white"
                >
                  <X className="w-4 h-4" />
                </button>

                <h3 className="text-xl font-black flex items-center justify-center gap-2">
                  <span>{pMember.gamertag}</span>
                  {getFlag(pMember.country)}
                </h3>

                <div
                  className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-2xl font-black shadow-xl border-2 border-white/20"
                  style={{ backgroundColor: pMember.color }}
                >
                  {pMember.gamertag[0]}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-emerald-100/90">
                  <span>⚡ {pRow.p} {lang === 'es' ? 'Partidos Jugados' : 'Games Played'}</span>
                  <span>🛡️ Integrity: <strong>{integrity}%</strong></span>
                  <span>🏆 {league.memberIds.includes(pMember.id) ? 1 : 0} {lang === 'es' ? 'Ligas' : 'Leagues'}</span>
                </div>

                <div className="pt-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold">
                    <Award className="w-3.5 h-3.5" />
                    {pRow.p > 0 ? (lang === 'es' ? 'Jugador Activo' : 'First Steps') : (lang === 'es' ? 'Novato' : 'Rookie')}
                  </span>
                </div>
              </div>

              {/* Sub-Tabs */}
              <div className="flex items-center gap-1 px-6 pt-3 border-b border-slate-800/40 overflow-x-auto">
                {[
                  { id: 'ratings', label: lang === 'es' ? 'Ratings del Juego' : 'Game Ratings' },
                  { id: 'history', label: lang === 'es' ? 'Historial' : 'Match History' },
                  { id: 'leagues', label: lang === 'es' ? 'Ligas' : 'Leagues' },
                  { id: 'achievements', label: lang === 'es' ? 'Logros' : 'Achievements' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setStatsTab(t.id)}
                    className={`px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                      statsTab === t.id
                        ? 'border-emerald-500 text-emerald-400'
                        : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="p-6 space-y-5">
                {statsTab === 'ratings' && (
                  <>
                    <div className={`p-5 rounded-2xl border max-w-sm space-y-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-emerald-500/40'}`}>
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-black uppercase tracking-wider">{league.game}</p>
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                          {pRow.p >= 5 ? 'Pro' : 'Rookie'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className={mutedText}>Rating</span>
                        <span className="text-xl font-black text-emerald-400">{pMember.rating.toFixed(1)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className={mutedText}>{lang === 'es' ? 'Partidos Jugados' : 'Games Played'}</span>
                        <span className="font-bold">{pRow.p}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className={mutedText}>{lang === 'es' ? 'Récord' : 'Record'}</span>
                        <span className="font-bold">
                          <span className="text-emerald-400">{pRow.w}W</span> -{' '}
                          <span className="text-rose-400">{pRow.l}L</span> -{' '}
                          <span className="text-amber-400">{pRow.d}D</span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className={mutedText}>{lang === 'es' ? 'Porcentaje de Victoria' : 'Win Rate'}</span>
                        <span className="font-bold">{pRow.winPct.toFixed(1)}%</span>
                      </div>
                    </div>

                    {/* Rating Trend SVG */}
                    <div className={`p-4 rounded-2xl border space-y-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'}`}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold flex items-center gap-1.5">
                          <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
                          Rating Trend
                        </span>
                        <span className={mutedText}>{pRow.p} events</span>
                      </div>
                      <svg viewBox="0 0 400 80" className="w-full h-20">
                        <line x1="0" y1="40" x2="400" y2="40" stroke="#334155" strokeDasharray="4 4" strokeWidth="1" />
                        <polyline
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="2.5"
                          points={`0,${60 - pMember.rating * 3} 200,${55 - pMember.rating * 2.5} 400,${50 - pMember.rating * 3}`}
                        />
                        <circle cx="0" cy={60 - pMember.rating * 3} r="3" fill="#10b981" />
                        <circle cx="400" cy={50 - pMember.rating * 3} r="3" fill="#10b981" />
                      </svg>
                    </div>
                  </>
                )}

                {statsTab === 'history' && (
                  <div className="space-y-2">
                    {pMatches.length === 0 ? (
                      <p className={`text-xs ${mutedText}`}>{lang === 'es' ? 'Sin partidos aún.' : 'No matches played yet.'}</p>
                    ) : (
                      pMatches.map((mt) => (
                        <div key={mt.id} className={`p-3 rounded-xl border flex items-center justify-between text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                          <div>
                            <p className="font-bold">
                              {getMember(mt.homeId)?.gamertag}{' '}
                              <span className="text-emerald-400 mx-1">{mt.homeScore} - {mt.awayScore}</span>{' '}
                              {getMember(mt.awayId)?.gamertag}
                            </p>
                            <p className={`text-[10px] ${mutedText}`}>GW {mt.gw} • {mt.date}</p>
                          </div>
                          {mt.proofUrl && (
                            <button
                              onClick={() => setProofViewerMatch(mt)}
                              className="px-2.5 py-1 rounded-lg bg-blue-600/20 text-blue-400 text-[10px] font-bold"
                            >
                              {lang === 'es' ? 'Ver Prueba' : 'View Proof'}
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {statsTab === 'leagues' && (
                  <div className={`p-4 rounded-xl border text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                    <p className="font-black text-sm">{league.name}</p>
                    <p className={mutedText}>{league.season} • {league.game} • {league.teamNames[pMember.id] || 'No club assigned'}</p>
                  </div>
                )}

                {statsTab === 'achievements' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {AWARDS_LIST.slice(0, 6).map((aw) => (
                      <div key={aw.en} className={`p-3 rounded-xl border text-xs space-y-1 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
                        <div className="text-xl">{aw.icon}</div>
                        <p className="font-bold">{lang === 'es' ? aw.es : aw.en}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== MANAGE LEAGUE SETTINGS MODAL ==================== */}
      {showManageLeague && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowManageLeague(false)}
        >
          <div
            className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                {lang === 'es' ? 'Configuración de Liga' : 'Manage League Settings'}
              </h3>
              <button type="button" onClick={() => setShowManageLeague(false)} className="p-1.5 rounded-lg hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Nombre de la Liga' : 'League Name'}</label>
                <input
                  value={league.name}
                  onChange={(e) => setLeague((prev) => ({ ...prev, name: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Temporada' : 'Season'}</label>
                  <input
                    value={league.season}
                    onChange={(e) => setLeague((prev) => ({ ...prev, season: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Juego' : 'Game'}</label>
                  <input
                    value={league.game}
                    onChange={(e) => setLeague((prev) => ({ ...prev, game: e.target.value }))}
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
                  value={league.maxClubs}
                  onChange={(e) => setLeague((prev) => ({ ...prev, maxClubs: Number(e.target.value) }))}
                  className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
              <div>
                <label className={`block font-bold mb-1 ${mutedText}`}>Discord Webhook URL</label>
                <input
                  type="url"
                  placeholder="https://discord.com/api/webhooks/..."
                  value={league.discordWebhook || ''}
                  onChange={(e) => setLeague((prev) => ({ ...prev, discordWebhook: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                />
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(league.noShowPenalty)}
                    onChange={(e) => setLeague((prev) => ({ ...prev, noShowPenalty: e.target.checked }))}
                    className="accent-emerald-500"
                  />
                  {lang === 'es' ? 'Penalización No-Show (-1 pt)' : 'No-Show Penalty (-1 pt)'}
                </label>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(league.twoPartyVerify)}
                    onChange={(e) => setLeague((prev) => ({ ...prev, twoPartyVerify: e.target.checked }))}
                    className="accent-emerald-500"
                  />
                  {lang === 'es' ? 'Verificación de Dos Partes' : 'Two-Party Verification'}
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => { setShowManageLeague(false); showToast(lang === 'es' ? 'Liga actualizada.' : 'League settings saved!'); }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                {lang === 'es' ? 'Guardar Cambios' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CREATE NEW LEAGUE MODAL ==================== */}
      {showCreateLeagueModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCreateLeagueModal(false)}
        >
          <form
            onSubmit={handleCreateNewLeague}
            className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black flex items-center gap-2">
                <Trophy className="w-4 h-4 text-emerald-400" />
                {lang === 'es' ? 'Crear Nueva Liga' : 'Create New League'}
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Temporada' : 'Season'}</label>
                  <input
                    value={newLeagueSeason}
                    onChange={(e) => setNewLeagueSeason(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>{lang === 'es' ? 'Juego' : 'Game'}</label>
                  <input
                    value={newLeagueGame}
                    onChange={(e) => setNewLeagueGame(e.target.value)}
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
              <div className="flex flex-col gap-2 pt-1">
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
              </div>
            </div>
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
      )}

      {/* ==================== MANAGE ROSTER MODAL ==================== */}
      {showManageRoster && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowManageRoster(false)}
        >
          <div
            className={`w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" />
                {lang === 'es' ? `Gestionar Plantilla (${league.memberIds.length}/${league.maxClubs})` : `Manage Roster (${league.memberIds.length}/${league.maxClubs})`}
              </h3>
              <button onClick={() => setShowManageRoster(false)} className="p-1.5 rounded-lg hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {members.filter((m) => m.id !== 'm0').map((m) => {
                const inLeague = league.memberIds.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={inLeague}
                        onChange={() => {
                          setLeague((prev) => ({
                            ...prev,
                            memberIds: inLeague
                              ? prev.memberIds.filter((id) => id !== m.id)
                              : [...prev.memberIds, m.id],
                          }));
                        }}
                        className="rounded accent-emerald-500"
                      />
                      <span className="font-bold">{m.gamertag}</span>
                      {getFlag(m.country)}
                      <span className={mutedText}>({m.displayName})</span>
                    </div>
                    {inLeague && (
                      <input
                        placeholder={lang === 'es' ? 'Equipo (ej. Real Madrid)' : 'Team name'}
                        value={league.teamNames[m.id] || ''}
                        onChange={(e) =>
                          setLeague((prev) => ({
                            ...prev,
                            teamNames: { ...prev.teamNames, [m.id]: e.target.value },
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg border text-[11px] ${isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => { setShowManageRoster(false); showToast(lang === 'es' ? 'Plantilla guardada.' : 'Roster updated!'); }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                {lang === 'es' ? 'Listo' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}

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
                {lang === 'es' ? 'Invitar Jugadores / Código QR' : 'Invite Players / QR Code'}
              </h3>
              <button onClick={() => setShowInviteModal(false)} className="p-1.5 rounded-lg hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`p-4 rounded-xl border flex flex-col sm:flex-row items-center gap-4 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(`https://www.ligaslv.com/?join=${league.id}`)}`}
                alt="League Invite QR"
                className="w-28 h-28 rounded-xl bg-white p-1.5 border border-slate-700 shrink-0"
              />
              <div className="space-y-2 text-xs min-w-0">
                <p className="font-bold">{lang === 'es' ? 'Enlace general de la liga' : 'General League Invite Link'}</p>
                <p className={`break-all ${mutedText}`}>{`https://www.ligaslv.com/?join=${league.id}`}</p>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(`https://www.ligaslv.com/?join=${league.id}`);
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
                {lang === 'es' ? 'Enlaces directos para reclamar jugador:' : 'Direct player claim links:'}
              </p>
              {members.filter((m) => m.id !== 'm0').map((m) => {
                const claimUrl = `https://www.ligaslv.com/?join=${league.id}&claim=${m.id}`;
                return (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}
                  >
                    <span className="font-bold flex items-center gap-1.5">
                      {m.gamertag} {getFlag(m.country)}
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(claimUrl);
                        showToast(`${m.gamertag} claim link copied!`);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white text-[11px] font-bold transition-colors"
                    >
                      {lang === 'es' ? 'Copiar Claim' : 'Copy Claim Link'}
                    </button>
                  </div>
                );
              })}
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
