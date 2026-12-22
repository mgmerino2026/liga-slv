export const GAME_EDITION_STANDARD = 'EA Sports FC 27';
export const GAME_EDITION_ULTIMATE_TEAM = 'EA Sports FC 27 — Ultimate Team';

export const GAME_EDITION_OPTIONS = [
  {
    value: GAME_EDITION_STANDARD,
    shortEn: 'Standard',
    shortEs: 'Estándar',
    labelEn: 'EA Sports FC 27 (Standard)',
    labelEs: 'EA Sports FC 27 (Estándar)',
    descEn: 'Real-world clubs & online friendlies',
    descEs: 'Clubes reales y amistosos en línea',
  },
  {
    value: GAME_EDITION_ULTIMATE_TEAM,
    shortEn: 'Ultimate Team',
    shortEs: 'Ultimate Team',
    labelEn: 'EA Sports FC 27 — Ultimate Team',
    labelEs: 'EA Sports FC 27 — Ultimate Team',
    descEn: 'Custom FUT squads & Ultimate Team mode',
    descEs: 'Plantillas FUT personalizadas y modo Ultimate Team',
  },
];

export function getRawGameName(leagueOrGame) {
  if (!leagueOrGame) return GAME_EDITION_STANDARD;
  if (typeof leagueOrGame === 'string') return leagueOrGame.trim() || GAME_EDITION_STANDARD;
  return String(leagueOrGame.game || '').trim() || GAME_EDITION_STANDARD;
}

export function isUltimateTeamLeague(leagueOrGame) {
  const game = getRawGameName(leagueOrGame);
  return /ultimate\s*teams?|\bfut\b/i.test(game);
}

export function getLeagueEditionMeta(leagueOrGame, lang = 'en') {
  const game = getRawGameName(leagueOrGame);
  const isUT = isUltimateTeamLeague(game);
  return {
    isUltimateTeam: isUT,
    gameLabel: game,
    shortBadge: isUT ? 'UT' : '',
    badgeText: isUT
      ? 'Ultimate Team'
      : lang === 'es'
        ? 'Estándar'
        : 'Standard',
  };
}

export function formatLeagueOptionLabel(lg, lang = 'en') {
  if (!lg) return '';
  const isUT = isUltimateTeamLeague(lg);
  const utTag = isUT ? ' · Ultimate Team' : '';
  const doneTag =
    lg.status === 'completed'
      ? lang === 'es'
        ? ' (Finalizada)'
        : ' (Completed)'
      : '';
  return `${lg.name} — ${lg.season}${utTag}${doneTag}`;
}
