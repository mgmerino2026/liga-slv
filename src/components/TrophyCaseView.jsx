import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Eye,
  Medal,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import Flag from './Flag';
import { AWARDS_LIST } from '../data/seed';
import {
  computeLeagueAwards,
  computeLeagueStandings,
  computeTrophyCaseData,
  formatRecord,
} from '../lib/stats';
import { formatLeagueOptionLabel, isUltimateTeamLeague } from '../lib/gameEditions';

const PLAQUE_PRESETS = [
  { category: 'mvp', en: 'Tournament MVP', es: 'MVP del Torneo' },
  { category: 'goal', en: 'Goal of the Season', es: 'Gol de la Temporada' },
  { category: 'fairplay', en: 'Sportsmanship Captain', es: 'Capitán Juego Limpio' },
  { category: 'special', en: 'Most Improved Player', es: 'Jugador Más Mejorado' },
];

export function TrophyCaseView({
  leagues,
  activeLeague,
  matches,
  members,
  customAwards,
  trophyCaseData,
  isAdmin,
  currentUser,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onInspectMember,
  onViewProof,
  onCreateCustomAward,
  onDeleteCustomAward,
  onCompleteLeagueSeason,
  onSelectLeague,
}) {
  const [selectedTournamentId, setSelectedTournamentId] = useState(
    () => activeLeague?.id || leagues?.[0]?.id || ''
  );
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);

  // Keep Trophy Case synchronized when user switches active tournament
  useEffect(() => {
    if (activeLeague?.id) {
      setSelectedTournamentId(activeLeague.id);
    }
  }, [activeLeague?.id]);

  // Custom plaque form state
  const [plaqueMemberId, setPlaqueMemberId] = useState('');
  const [plaqueLeagueId, setPlaqueLeagueId] = useState(
    () => activeLeague?.id || leagues?.[0]?.id || ''
  );
  const [plaqueCategory, setPlaqueCategory] = useState('mvp');
  const [plaqueTitle, setPlaqueTitle] = useState('');
  const [plaqueNote, setPlaqueNote] = useState('');
  const [plaqueError, setPlaqueError] = useState('');
  const [savingPlaque, setSavingPlaque] = useState(false);

  // Complete season form state
  const completableLeagues = useMemo(
    () => (leagues || []).filter((lg) => lg.status !== 'completed'),
    [leagues]
  );
  const [targetCompleteLeagueId, setTargetCompleteLeagueId] = useState(
    () =>
      activeLeague?.status !== 'completed'
        ? activeLeague?.id || ''
        : completableLeagues[0]?.id || ''
  );
  const [overrideChampionId, setOverrideChampionId] = useState('');
  const [completingSeason, setCompletingSeason] = useState(false);

  const memberList = useMemo(
    () => (members || []).filter((m) => m.id !== 'm0'),
    [members]
  );
  const memberMap = useMemo(
    () => new Map(memberList.map((m) => [m.id, m])),
    [memberList]
  );
  const leagueMap = useMemo(
    () => new Map((leagues || []).map((lg) => [lg.id, lg])),
    [leagues]
  );

  const selectedTournament = useMemo(
    () =>
      leagueMap.get(selectedTournamentId) ||
      activeLeague ||
      (leagues || [])[0] ||
      null,
    [selectedTournamentId, leagueMap, activeLeague, leagues]
  );

  const isSelectedUltimateTeam = isUltimateTeamLeague(selectedTournament);

  // Strict per-tournament trophy computation (zero mixing across parallel tournaments)
  const scopedTrophyData = useMemo(() => {
    if (!selectedTournament?.id) return trophyCaseData;
    return computeTrophyCaseData(leagues, matches, members, customAwards, {
      scopeLeagueId: selectedTournament.id,
    });
  }, [selectedTournament?.id, leagues, matches, members, customAwards, trophyCaseData]);

  const leagueAwardsSummary = useMemo(
    () => computeLeagueAwards(selectedTournament, matches, members, leagues, lang),
    [selectedTournament, matches, members, leagues, lang]
  );

  const plaqueTargetLeague = useMemo(
    () => leagueMap.get(plaqueLeagueId) || selectedTournament || null,
    [leagueMap, plaqueLeagueId, selectedTournament]
  );

  const plaqueRosterMembers = useMemo(() => {
    const ids = plaqueTargetLeague?.memberIds;
    if (Array.isArray(ids) && ids.length > 0) {
      const rosterSet = new Set(ids.map(String));
      const enrolled = memberList.filter((m) => rosterSet.has(String(m.id)));
      if (enrolled.length > 0) return enrolled;
    }
    return memberList;
  }, [plaqueTargetLeague, memberList]);

  useEffect(() => {
    if (!showCustomModal) return;
    if (
      plaqueRosterMembers.length > 0 &&
      !plaqueRosterMembers.some((m) => m.id === plaqueMemberId)
    ) {
      setPlaqueMemberId(plaqueRosterMembers[0].id);
    }
  }, [showCustomModal, plaqueRosterMembers, plaqueMemberId]);

  const handleTournamentChange = (nextId) => {
    setSelectedTournamentId(nextId);
    if (nextId && nextId !== activeLeague?.id) {
      onSelectLeague?.(nextId);
    }
  };

  const targetCompleteLeague = useMemo(
    () =>
      completableLeagues.find((lg) => lg.id === targetCompleteLeagueId) ||
      completableLeagues[0] ||
      null,
    [completableLeagues, targetCompleteLeagueId]
  );

  const targetCompleteStandings = useMemo(
    () =>
      targetCompleteLeague
        ? computeLeagueStandings(targetCompleteLeague, matches, members)
        : [],
    [targetCompleteLeague, matches, members]
  );

  const openCustomPlaqueModal = () => {
    const defaultLeague = selectedTournament || activeLeague || (leagues || [])[0] || null;
    const defaultRosterIds = new Set((defaultLeague?.memberIds || []).map(String));
    const defaultRoster =
      defaultRosterIds.size > 0
        ? memberList.filter((m) => defaultRosterIds.has(String(m.id)))
        : memberList;
    setPlaqueError('');
    setPlaqueLeagueId(defaultLeague?.id || '');
    setPlaqueMemberId(defaultRoster[0]?.id || memberList[0]?.id || '');
    setPlaqueCategory('mvp');
    setPlaqueTitle('');
    setPlaqueNote('');
    setShowCustomModal(true);
  };

  const openCompleteSeasonModal = () => {
    const initial =
      selectedTournament?.status !== 'completed'
        ? selectedTournament
        : completableLeagues[0] || null;
    setTargetCompleteLeagueId(initial?.id || '');
    setOverrideChampionId('');
    setShowCompleteModal(true);
  };

  const handleSaveCustomPlaque = async (e) => {
    e.preventDefault();
    const trimmedTitle = plaqueTitle.trim();
    const resolvedLeagueId = plaqueLeagueId || selectedTournament?.id || '';
    if (!plaqueMemberId || !trimmedTitle || !resolvedLeagueId) {
      setPlaqueError(
        lang === 'es'
          ? 'Selecciona un torneo, un jugador e ingresa el título de la placa.'
          : 'Please select a tournament, a player, and enter a plaque title.'
      );
      return;
    }
    setSavingPlaque(true);
    setPlaqueError('');
    try {
      const res = await onCreateCustomAward?.({
        memberId: plaqueMemberId,
        leagueId: resolvedLeagueId,
        category: plaqueCategory,
        title: trimmedTitle,
        note: plaqueNote.trim(),
        awardedBy: currentUser?.gamertag || 'Admin',
      });
      if (res && res.ok === false) {
        setPlaqueError(res.error || 'Could not save plaque.');
      } else {
        setShowCustomModal(false);
      }
    } finally {
      setSavingPlaque(false);
    }
  };

  const handleConfirmCompleteSeason = async () => {
    if (!targetCompleteLeague) return;
    const chosenChampionId =
      overrideChampionId || targetCompleteStandings[0]?.id || '';
    setCompletingSeason(true);
    try {
      const ok = await onCompleteLeagueSeason?.(targetCompleteLeague, chosenChampionId);
      if (ok !== false) {
        handleTournamentChange(targetCompleteLeague.id);
        setShowCompleteModal(false);
      }
    } finally {
      setCompletingSeason(false);
    }
  };

  const plaqueSurface = isLight
    ? 'bg-gradient-to-b from-amber-50/90 via-white to-slate-50 border-amber-300/80 text-slate-900'
    : 'bg-gradient-to-b from-[#17140d] via-slate-900/95 to-slate-950 border-amber-500/35 text-slate-100';

  const subtleDivider = isLight ? 'border-slate-200' : 'border-slate-800/80';
  const inputClass = `w-full px-3 py-2 rounded-xl border text-xs font-medium ${
    isLight
      ? 'bg-slate-50 border-slate-300 text-slate-900'
      : 'bg-slate-950 border-slate-700 text-slate-100'
  }`;

  const categoryLabel = (category) => {
    if (category === 'mvp') return 'MVP';
    if (category === 'goal') return lang === 'es' ? 'Gol de Temporada' : 'Goal of Season';
    if (category === 'fairplay') return lang === 'es' ? 'Juego Limpio' : 'Fair Play';
    return lang === 'es' ? 'Honor Especial' : 'Special Honour';
  };

  const championsPlaque = scopedTrophyData?.championsPlaque || [];
  const completedSeasons = scopedTrophyData?.completedSeasons || [];
  const milestoneSummary = scopedTrophyData?.milestoneSummary || [];
  const scopedCustomAwards = scopedTrophyData?.customAwards || [];

  return (
    <div className="space-y-8">
      {/* ==================== PAGE HEADER ==================== */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-black tracking-tight flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
              <span>
                {lang === 'es' ? 'Vitrina de Trofeos y Premios' : 'Trophy Case & Awards'}
              </span>
            </h2>
            {isSelectedUltimateTeam && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-400 text-[10px] font-black uppercase tracking-wide">
                <Sparkles className="w-3 h-3" />
                Ultimate Team
              </span>
            )}
          </div>
          <div className={`flex flex-wrap items-center gap-2 text-xs tabular-nums ${mutedText}`}>
            {selectedTournament && (
              <>
                <span className={`font-bold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                  {selectedTournament.name} · {selectedTournament.season}
                </span>
                <span aria-hidden="true">·</span>
                <span>{selectedTournament.game || 'EA Sports FC 27'}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>
              {scopedTrophyData?.totalTitlesAwarded || 0}{' '}
              {lang === 'es' ? 'título grabado' : 'title engraved'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {scopedCustomAwards.length}{' '}
              {lang === 'es' ? 'placas especiales' : 'special plaques'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(leagues || []).length > 1 && (
            <select
              value={selectedTournament?.id || ''}
              onChange={(e) => handleTournamentChange(e.target.value)}
              aria-label={lang === 'es' ? 'Seleccionar torneo' : 'Select tournament'}
              className={`px-3 py-2 rounded-xl border text-xs font-bold ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-900'
                  : 'bg-slate-900 border-slate-700 text-slate-100'
              }`}
            >
              {(leagues || []).map((lg) => (
                <option key={lg.id} value={lg.id}>
                  {formatLeagueOptionLabel(lg, lang)}
                </option>
              ))}
            </select>
          )}

          {isAdmin && completableLeagues.length > 0 && (
            <button
              type="button"
              onClick={openCompleteSeasonModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold whitespace-nowrap transition-colors"
            >
              <Crown className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Finalizar Temporada' : 'Complete Season'}
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={openCustomPlaqueModal}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors ${
                isLight
                  ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                  : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100'
              }`}
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              {lang === 'es' ? 'Otorgar Placa Especial' : 'Grant Special Plaque'}
            </button>
          )}
        </div>
      </div>

      {/* ==================== 1. ENGRAVED CHAMPIONSHIP PLAQUE (HALL OF FAME) ==================== */}
      <section className={`rounded-2xl border p-6 space-y-5 ${plaqueSurface}`}>
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-amber-500/20">
          <div className="space-y-1">
            <p className="text-xs font-bold text-amber-500 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Placa Oficial de Campeones' : 'Official Champions Plaque'}
            </p>
            <h3 className="text-lg font-black tracking-tight">
              {selectedTournament
                ? `${selectedTournament.name} — ${
                    lang === 'es' ? 'Campeón y Podio' : 'Champion & Podium'
                  }`
                : lang === 'es'
                  ? 'Salón de la Fama — Títulos de Torneo'
                  : 'Hall of Fame — Tournament Titles & Podiums'}
            </h3>
            <p className={`text-xs ${mutedText}`}>
              {lang === 'es'
                ? 'Los trofeos y podios se mantienen separados para este torneo únicamente. Al finalizar, el 1.º, 2.º y 3.º lugar quedan grabados aquí.'
                : 'Trophies and podiums are tracked exclusively for this tournament. Once completed, 1st, 2nd, and 3rd place are engraved here.'}
            </p>
          </div>
        </div>

        {championsPlaque.length === 0 ? (
          <div className="py-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center mx-auto">
              <Trophy className="w-6 h-6 text-amber-400" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm font-bold">
                {lang === 'es'
                  ? 'La placa está lista para el primer campeón'
                  : 'The championship plaque awaits its first engraving'}
              </p>
              <p className={`text-xs ${mutedText}`}>
                {lang === 'es'
                  ? 'Cuando una liga termine y un administrador la marque como Completada, los campeones y sus títulos aparecerán aquí.'
                  : 'Once a tournament finishes and an admin marks it Completed, each winner’s title count and championship seasons will be engraved here.'}
              </p>
            </div>
            {isAdmin && completableLeagues.length > 0 && (
              <button
                type="button"
                onClick={openCompleteSeasonModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors"
              >
                <Crown className="w-3.5 h-3.5" />
                {lang === 'es' ? 'Coronar Campeón y Finalizar Liga' : 'Crown Champion & Complete Season'}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className={`border-b ${subtleDivider} ${mutedText}`}>
                  <th className="py-2.5 pr-3 font-bold w-10">#</th>
                  <th className="py-2.5 px-3 font-bold">
                    {lang === 'es' ? 'Jugador' : 'Player'}
                  </th>
                  <th className="py-2.5 px-3 font-bold text-right">
                    {lang === 'es' ? 'Títulos (1.º)' : 'Titles (1st)'}
                  </th>
                  <th className="py-2.5 px-3 font-bold text-right">
                    {lang === 'es' ? '2.º' : '2nd'}
                  </th>
                  <th className="py-2.5 px-3 font-bold text-right">
                    {lang === 'es' ? '3.º' : '3rd'}
                  </th>
                  <th className="py-2.5 pl-4 font-bold">
                    {lang === 'es' ? 'Torneos Ganados' : 'Championships Engraved'}
                  </th>
                </tr>
              </thead>
              <tbody className={`divide-y ${subtleDivider}`}>
                {championsPlaque.map((entry, idx) => (
                  <tr
                    key={entry.member.id}
                    onClick={() => onInspectMember?.(entry.member.id)}
                    className={`cursor-pointer transition-colors ${
                      isLight ? 'hover:bg-amber-100/40' : 'hover:bg-amber-500/5'
                    }`}
                  >
                    <td className="py-3.5 pr-3 font-black tabular-nums text-amber-400">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-black text-xs shrink-0 overflow-hidden"
                          style={{ backgroundColor: entry.member.color }}
                        >
                          {entry.member.avatarUrl ? (
                            <img
                              src={entry.member.avatarUrl}
                              alt={entry.member.gamertag}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            (entry.member.gamertag || '?')[0]
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-black text-sm flex items-center gap-1.5">
                            <span className="truncate">{entry.member.gamertag}</span>
                            <Flag country={entry.member.country} />
                          </div>
                          <div className={`text-[11px] tabular-nums ${mutedText}`}>
                            {formatRecord(
                              entry.careerStats.w,
                              entry.careerStats.d,
                              entry.careerStats.l,
                              lang
                            )}
                            {' · '}
                            {entry.careerStats.gf} GF
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      <span className="text-base font-black text-amber-400">
                        {entry.goldCount > 0 ? `🏆 ×${entry.goldCount}` : '0'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-bold tabular-nums text-slate-400">
                      {entry.silverCount}
                    </td>
                    <td className="py-3.5 px-3 text-right font-bold tabular-nums text-amber-700 dark:text-amber-600">
                      {entry.bronzeCount}
                    </td>
                    <td className="py-3.5 pl-4">
                      {entry.titles.length > 0 ? (
                        <div className="space-y-0.5">
                          {entry.titles.map((t) => (
                            <p key={t.leagueId} className="text-xs">
                              <span className="font-bold">{t.leagueName}</span>
                              <span className={mutedText}>
                                {' · '}
                                {t.season}
                                {' · '}
                                <span className="tabular-nums">
                                  {typeof t.w === 'number'
                                    ? formatRecord(t.w, t.d, t.l, lang)
                                    : t.record}{' '}
                                  ({t.pts} pts)
                                </span>
                              </span>
                            </p>
                          ))}
                        </div>
                      ) : (
                        <span className={`text-[11px] ${mutedText}`}>
                          {lang === 'es' ? 'Podio en torneo' : 'Tournament podium finisher'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ==================== 2. LIVE & FINAL SEASON AWARDS (8 TROPHIES) ==================== */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-400" />
              {lang === 'es'
                ? 'Premios de Temporada (En Vivo y Finales)'
                : 'Season Awards (Live Leaders & Final Winners)'}
            </h3>
            <p className={`text-xs ${mutedText}`}>
              {leagueAwardsSummary.isFinal
                ? lang === 'es'
                  ? 'Temporada completada · Ganadores finales grabados.'
                  : 'Completed season · Official engraved winners.'
                : lang === 'es'
                  ? 'Calculado automáticamente con los resultados aprobados.'
                  : 'Automatically calculated from approved match results.'}
              {' · '}
              <span className="tabular-nums">
                {leagueAwardsSummary.approvedCount}{' '}
                {lang === 'es' ? 'partidos aprobados' : 'approved matches'}
              </span>
            </p>
          </div>

          {selectedTournament && (
            <span
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : 'bg-slate-900/70 border-slate-800 text-slate-200'
              }`}
            >
              {selectedTournament.name} · {selectedTournament.season}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {AWARDS_LIST.map((aw) => {
            const result = leagueAwardsSummary.awardsByKey[aw.en];
            const winner = result?.winner || null;
            return (
              <div
                key={aw.en}
                onClick={() => winner && onInspectMember?.(winner.id)}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-colors ${surfaceBg} ${
                  winner ? 'cursor-pointer hover:border-amber-500/50' : ''
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-2xl leading-none">{aw.icon}</span>
                    <span
                      className={`text-[11px] font-bold ${
                        winner
                          ? leagueAwardsSummary.isFinal
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                          : mutedText
                      }`}
                    >
                      {winner
                        ? leagueAwardsSummary.isFinal
                          ? lang === 'es'
                            ? 'Ganador Final'
                            : 'Final Winner'
                          : lang === 'es'
                            ? 'Líder Actual'
                            : 'Current Leader'
                        : lang === 'es'
                          ? 'Sin líder aún'
                          : 'Open'}
                    </span>
                  </div>
                  <h4 className="text-sm font-black">
                    {lang === 'es' ? aw.es : aw.en}
                  </h4>
                  <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                    {lang === 'es' ? aw.descEs : aw.descEn}
                  </p>
                </div>

                <div className={`pt-3 border-t ${subtleDivider}`}>
                  {winner ? (
                    <div className="space-y-2.5">
                      <div className="space-y-0.5">
                        <p className="text-xs font-black flex items-center gap-1.5">
                          <span className="truncate">{winner.gamertag}</span>
                          <Flag country={winner.country} />
                        </p>
                        <p className={`text-[11px] tabular-nums ${mutedText}`}>
                          {result.stat}
                        </p>
                      </div>

                      {aw.en === 'Promiscuous' && result.match && (() => {
                        const match = result.match;
                        const proofUrl = String(match.proofUrl || '');
                        const isImageProof =
                          /\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(proofUrl) ||
                          proofUrl.startsWith('data:image/') ||
                          proofUrl.includes('placehold.co');
                        const homeTag = memberMap.get(match.homeId)?.gamertag || match.homeId;
                        const awayTag = memberMap.get(match.awayId)?.gamertag || match.awayId;
                        const gwLabel = lang === 'es' ? `J${match.gw}` : `GW ${match.gw}`;
                        return (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewProof?.(match);
                            }}
                            className={`w-full text-left rounded-xl border overflow-hidden group transition-all ${
                              isLight
                                ? 'bg-slate-50 border-slate-200 hover:border-amber-400'
                                : 'bg-slate-950/70 border-slate-800 hover:border-amber-500/60'
                            }`}
                          >
                            {isImageProof && (
                              <div className="relative aspect-video w-full bg-black overflow-hidden">
                                <img
                                  src={proofUrl}
                                  alt={`${homeTag} ${match.homeScore}-${match.awayScore} ${awayTag}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                                />
                                <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-bold backdrop-blur-xs">
                                  <Eye className="w-3 h-3 text-amber-400" />
                                  {lang === 'es' ? 'Ver Prueba' : 'View Proof'}
                                </span>
                              </div>
                            )}
                            <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[11px] font-bold truncate">
                                  {homeTag}{' '}
                                  <span className="text-rose-400 font-black tabular-nums">
                                    {match.homeScore}-{match.awayScore}
                                  </span>{' '}
                                  {awayTag}
                                </p>
                                <p className={`text-[10px] tabular-nums ${mutedText}`}>
                                  {gwLabel}
                                  {match.date ? ` · ${match.date}` : ''}
                                </p>
                              </div>
                              {!isImageProof && (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 text-amber-400 text-[10px] font-bold shrink-0">
                                  <Eye className="w-3 h-3" />
                                  {lang === 'es' ? 'Ver' : 'Review'}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })()}
                    </div>
                  ) : (
                    <p className={`text-[11px] ${mutedText}`}>
                      {lang === 'es'
                        ? 'Esperando partidos aprobados'
                        : 'Awaiting approved matches'}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================== 3. SPECIAL PLAQUES & SEASON ARCHIVE ==================== */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Special Admin-Granted Plaques */}
        <div className={`p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                {lang === 'es' ? 'Placas Especiales' : 'Special Plaques & Custom Honours'}
              </h3>
              <p className={`text-[11px] ${mutedText}`}>
                {lang === 'es'
                  ? 'Reconocimientos otorgados por administradores (MVP, Gol de la Temporada, etc.).'
                  : 'Admin-granted honours such as Tournament MVP, Goal of the Season, or Fair Play Captain.'}
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={openCustomPlaqueModal}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap transition-colors"
              >
                + {lang === 'es' ? 'Otorgar' : 'Grant'}
              </button>
            )}
          </div>

          {scopedCustomAwards.length === 0 ? (
            <p className={`text-xs py-4 ${mutedText}`}>
              {lang === 'es'
                ? 'Aún no se han otorgado placas especiales para este torneo.'
                : 'No special plaques have been awarded for this tournament yet.'}
            </p>
          ) : (
            <div className={`divide-y ${subtleDivider}`}>
              {scopedCustomAwards.map((aw) => {
                const recipient = memberMap.get(aw.memberId);
                const linkedLeague = aw.leagueId ? leagueMap.get(aw.leagueId) : null;
                return (
                  <div
                    key={aw.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-black text-amber-400">{aw.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        {recipient ? (
                          <button
                            type="button"
                            onClick={() => onInspectMember?.(recipient.id)}
                            className="font-bold hover:text-emerald-400 inline-flex items-center gap-1 transition-colors"
                          >
                            <span>{recipient.gamertag}</span>
                            <Flag country={recipient.country} />
                          </button>
                        ) : (
                          <span className="font-bold">{aw.memberId}</span>
                        )}
                        <span className={mutedText} aria-hidden="true">·</span>
                        <span className={`text-[11px] ${mutedText}`}>
                          {categoryLabel(aw.category)}
                        </span>
                        {linkedLeague && (
                          <>
                            <span className={mutedText} aria-hidden="true">·</span>
                            <span className={`text-[11px] ${mutedText}`}>
                              {linkedLeague.name} ({linkedLeague.season})
                            </span>
                          </>
                        )}
                      </div>
                      {aw.note && (
                        <p className={`text-[11px] italic ${mutedText}`}>
                          &ldquo;{aw.note}&rdquo;
                        </p>
                      )}
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomAward?.(aw.id)}
                        title={lang === 'es' ? 'Eliminar placa' : 'Remove plaque'}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Season Roll of Honour (Completed Leagues Archive) */}
        <div className={`p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
          <div>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Medal className="w-4 h-4 text-amber-400" />
              {lang === 'es' ? 'Archivo de Temporadas' : 'Season Roll of Honour'}
            </h3>
            <p className={`text-[11px] ${mutedText}`}>
              {lang === 'es'
                ? 'Podio oficial (1.º, 2.º y 3.º) de este torneo una vez finalizado.'
                : 'Official 1st, 2nd, and 3rd place record for this tournament once completed.'}
            </p>
          </div>

          {completedSeasons.length === 0 ? (
            <p className={`text-xs py-4 ${mutedText}`}>
              {lang === 'es'
                ? 'Este torneo aún está en curso. Al marcarlo como Completado se archivará su podio aquí.'
                : 'This tournament is still underway. Once marked Completed, its final podium will be archived here.'}
            </p>
          ) : (
            <div className={`divide-y ${subtleDivider}`}>
              {completedSeasons.map((entry) => (
                <div key={entry.league.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-black">{entry.league.name}</p>
                    <p className={`text-[11px] tabular-nums ${mutedText}`}>
                      {entry.league.season}
                      {entry.league.endDate ? ` · ${entry.league.endDate}` : ''}
                      {' · '}
                      {entry.approvedMatchCount}{' '}
                      {lang === 'es' ? 'partidos' : 'matches'}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    {[
                      {
                        label: lang === 'es' ? '1.º Campeón' : '1st Champion',
                        data: entry.champion,
                        tone: 'text-amber-400',
                      },
                      {
                        label: lang === 'es' ? '2.º Subcampeón' : '2nd Runner-Up',
                        data: entry.runnerUp,
                        tone: isLight ? 'text-slate-600' : 'text-slate-300',
                      },
                      {
                        label: lang === 'es' ? '3.º Lugar' : '3rd Place',
                        data: entry.thirdPlace,
                        tone: 'text-amber-600',
                      },
                    ].map((slot) => (
                      <div key={slot.label} className="space-y-0.5">
                        <p className={`text-[10px] font-bold ${slot.tone}`}>{slot.label}</p>
                        {slot.data ? (
                          <button
                            type="button"
                            onClick={() => onInspectMember?.(slot.data.id)}
                            className="text-left hover:text-emerald-400 transition-colors"
                          >
                            <p className="font-bold truncate">{slot.data.gamertag}</p>
                            <p className={`text-[10px] tabular-nums ${mutedText}`}>
                              {slot.data.pts} pts ·{' '}
                              {formatRecord(slot.data.w, slot.data.d, slot.data.l, lang)}
                            </p>
                          </button>
                        ) : (
                          <p className={`text-[11px] ${mutedText}`}>—</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ==================== 4. CAREER MILESTONES LEDGER ==================== */}
      <section className="space-y-4">
        <div>
          <h3 className="text-base font-black flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            {lang === 'es' ? 'Hitos del Torneo' : 'Tournament Milestone Honours'}
          </h3>
          <p className={`text-xs ${mutedText}`}>
            {lang === 'es'
              ? 'Placas calculadas automáticamente solo con los partidos y jugadores de este torneo.'
              : 'Achievements tracked automatically from matches and players in this tournament only.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {milestoneSummary.map((ms) => {
            const topVal = ms.topProgress?.value || 0;
            const pct = Math.min(100, Math.round((topVal / ms.target) * 100));
            return (
              <div
                key={ms.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${surfaceBg}`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-black">
                      {lang === 'es' ? ms.es : ms.en}
                    </h4>
                    <span className="text-[11px] font-bold tabular-nums text-emerald-400">
                      {ms.unlockedMembers.length}{' '}
                      {lang === 'es' ? 'logrados' : 'earned'}
                    </span>
                  </div>
                  <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                    {lang === 'es' ? ms.descEs : ms.descEn}
                  </p>
                </div>

                <div className={`pt-2.5 border-t space-y-2 ${subtleDivider}`}>
                  {ms.unlockedMembers.length > 0 ? (
                    <div className="flex flex-wrap gap-x-2 gap-y-1 text-[11px]">
                      {ms.unlockedMembers.slice(0, 4).map((entry) => (
                        <button
                          key={entry.member.id}
                          type="button"
                          onClick={() => onInspectMember?.(entry.member.id)}
                          className="font-bold text-emerald-400 hover:underline tabular-nums"
                        >
                          {entry.member.gamertag} ({entry.value})
                        </button>
                      ))}
                      {ms.unlockedMembers.length > 4 && (
                        <span className={mutedText}>
                          +{ms.unlockedMembers.length - 4}
                        </span>
                      )}
                    </div>
                  ) : ms.topProgress ? (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <button
                          type="button"
                          onClick={() => onInspectMember?.(ms.topProgress.member.id)}
                          className="font-bold hover:text-emerald-400 truncate"
                        >
                          {ms.topProgress.member.gamertag}
                        </button>
                        <span className={mutedText}>
                          {topVal}/{ms.target}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800/70 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <p className={`text-[11px] tabular-nums ${mutedText}`}>
                      0/{ms.target} {lang === 'es' ? ms.unitEs : ms.unitEn}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================== MODAL: GRANT SPECIAL PLAQUE (ADMIN) ==================== */}
      {showCustomModal && isAdmin && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCustomModal(false)}
        >
          <form
            onSubmit={handleSaveCustomPlaque}
            className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                {lang === 'es' ? 'Otorgar Placa Especial' : 'Grant Special Plaque'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <p className={`font-bold mb-1.5 ${mutedText}`}>
                  {lang === 'es' ? 'Plantillas rápidas' : 'Quick presets'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PLAQUE_PRESETS.map((preset) => (
                    <button
                      key={preset.en}
                      type="button"
                      onClick={() => {
                        setPlaqueCategory(preset.category);
                        setPlaqueTitle(lang === 'es' ? preset.es : preset.en);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                        isLight
                          ? 'border-slate-300 hover:bg-slate-100'
                          : 'border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      {lang === 'es' ? preset.es : preset.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Liga / Torneo *' : 'League / Tournament *'}
                  </label>
                  <select
                    required
                    value={plaqueLeagueId}
                    onChange={(e) => setPlaqueLeagueId(e.target.value)}
                    className={inputClass}
                  >
                    {(leagues || []).map((lg) => (
                      <option key={lg.id} value={lg.id}>
                        {formatLeagueOptionLabel(lg, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Jugador (Plantilla del Torneo) *' : 'Recipient Player (Tournament Roster) *'}
                  </label>
                  <select
                    required
                    value={plaqueMemberId}
                    onChange={(e) => setPlaqueMemberId(e.target.value)}
                    className={inputClass}
                  >
                    {plaqueRosterMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.gamertag}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Título de la Placa *' : 'Plaque Title *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={plaqueTitle}
                    onChange={(e) => setPlaqueTitle(e.target.value)}
                    placeholder={lang === 'es' ? 'Ej. MVP Navideña 2026' : 'e.g. Tournament MVP'}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Categoría' : 'Category'}
                  </label>
                  <select
                    value={plaqueCategory}
                    onChange={(e) => setPlaqueCategory(e.target.value)}
                    className={inputClass}
                  >
                    <option value="mvp">MVP</option>
                    <option value="goal">
                      {lang === 'es' ? 'Gol de la Temporada' : 'Goal of the Season'}
                    </option>
                    <option value="fairplay">
                      {lang === 'es' ? 'Juego Limpio' : 'Fair Play'}
                    </option>
                    <option value="special">
                      {lang === 'es' ? 'Honor Especial' : 'Special Honour'}
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${mutedText}`}>
                  {lang === 'es' ? 'Inscripción / Nota (opcional)' : 'Engraving Note (optional)'}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={plaqueNote}
                  onChange={(e) => setPlaqueNote(e.target.value)}
                  placeholder={
                    lang === 'es'
                      ? 'Ej. Remontada 4-3 en la jornada final'
                      : 'e.g. Unstoppable bicycle kick in Matchday 5'
                  }
                  className={inputClass}
                />
              </div>
            </div>

            {plaqueError && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs font-bold">
                {plaqueError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                  isLight ? 'border-slate-300' : 'border-slate-700'
                }`}
              >
                {lang === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={savingPlaque}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {savingPlaque
                  ? lang === 'es'
                    ? 'Guardando...'
                    : 'Saving...'
                  : lang === 'es'
                    ? 'Grabar Placa'
                    : 'Engrave Plaque'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: COMPLETE SEASON & CROWN CHAMPION (ADMIN) ==================== */}
      {showCompleteModal && isAdmin && targetCompleteLeague && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCompleteModal(false)}
        >
          <div
            className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-400" />
                {lang === 'es'
                  ? 'Finalizar Temporada y Grabar Trofeos'
                  : 'Complete Season & Engrave Trophies'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCompleteModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className={`block font-bold mb-1 ${mutedText}`}>
                  {lang === 'es' ? 'Selecciona la Liga a Finalizar' : 'Select League to Complete'}
                </label>
                <select
                  value={targetCompleteLeague.id}
                  onChange={(e) => {
                    setTargetCompleteLeagueId(e.target.value);
                    setOverrideChampionId('');
                  }}
                  className={inputClass}
                >
                  {completableLeagues.map((lg) => (
                    <option key={lg.id} value={lg.id}>
                      {lg.name} ({lg.season})
                    </option>
                  ))}
                </select>
              </div>

              <div className={`p-3.5 rounded-xl border space-y-2 ${subtleDivider}`}>
                <p className="font-bold text-amber-400">
                  {lang === 'es'
                    ? 'Vista previa del podio según tabla actual:'
                    : 'Current standings podium preview:'}
                </p>
                {targetCompleteStandings.length === 0 ? (
                  <p className={mutedText}>
                    {lang === 'es'
                      ? 'Esta liga no tiene jugadores asignados todavía.'
                      : 'This league has no players on its roster yet.'}
                  </p>
                ) : (
                  <div className="space-y-1 tabular-nums">
                    {targetCompleteStandings.slice(0, 3).map((row, idx) => (
                      <div key={row.id} className="flex items-center justify-between">
                        <span className="font-bold">
                          {idx === 0
                            ? lang === 'es'
                              ? '1.º 🏆'
                              : '1st 🏆'
                            : idx === 1
                              ? lang === 'es'
                                ? '2.º 🥈'
                                : '2nd 🥈'
                              : lang === 'es'
                                ? '3.º 🥉'
                                : '3rd 🥉'}{' '}
                          {row.gamertag}
                        </span>
                        <span className={mutedText}>
                          {row.pts} pts · {formatRecord(row.w, row.d, row.l, lang)} ·{' '}
                          {lang === 'es' ? 'DG' : 'GD'} {row.gd >= 0 ? `+${row.gd}` : row.gd}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {targetCompleteStandings.length > 0 && (
                <div>
                  <label className={`block font-bold mb-1 ${mutedText}`}>
                    {lang === 'es'
                      ? 'Campeón Oficial (por defecto el 1.º de la tabla)'
                      : 'Official Champion (defaults to 1st in standings)'}
                  </label>
                  <select
                    value={overrideChampionId || targetCompleteStandings[0]?.id || ''}
                    onChange={(e) => setOverrideChampionId(e.target.value)}
                    className={inputClass}
                  >
                    {targetCompleteStandings.map((row, idx) => (
                      <option key={row.id} value={row.id}>
                        #{idx + 1} {row.gamertag} ({row.pts} pts)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCompleteModal(false)}
                className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                  isLight ? 'border-slate-300' : 'border-slate-700'
                }`}
              >
                {lang === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={completingSeason}
                onClick={handleConfirmCompleteSeason}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold disabled:opacity-50"
              >
                <Crown className="w-3.5 h-3.5" />
                {completingSeason
                  ? lang === 'es'
                    ? 'Finalizando...'
                    : 'Completing...'
                  : lang === 'es'
                    ? 'Finalizar y Grabar Campeón'
                    : 'Complete & Engrave Champion'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TrophyCaseView;
