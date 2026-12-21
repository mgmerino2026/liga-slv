const EARLY_QUIT_TAG_REGEX =
  /\s*\[EQ:(home|away):(\d{1,2}):(\d{1,2}):(pending|reviewed)\]\s*$/i;

export const FULL_MATCH_MINUTES = 90;

export function parseQuitMinuteInput(rawValue) {
  if (rawValue === '' || rawValue == null) return null;
  const num = Number(rawValue);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  if (rounded < 0 || rounded > FULL_MATCH_MINUTES) return null;
  return rounded;
}

export function calculateEarlyQuitPenalty(minuteLeft) {
  const parsed = parseQuitMinuteInput(minuteLeft);
  if (parsed === null) {
    return {
      valid: false,
      quitMinute: null,
      minutesRemaining: 0,
      penaltyGoals: 0,
    };
  }
  const minutesRemaining = Math.max(0, FULL_MATCH_MINUTES - parsed);
  const penaltyGoals = Math.floor(minutesRemaining / 10);
  return {
    valid: true,
    quitMinute: parsed,
    minutesRemaining,
    penaltyGoals,
  };
}

export function applyEarlyQuitScore(homeScore, awayScore, quitSide, penaltyGoals) {
  const baseHome = Math.max(0, Number(homeScore) || 0);
  const baseAway = Math.max(0, Number(awayScore) || 0);
  const bonus = Math.max(0, Number(penaltyGoals) || 0);
  if (quitSide === 'home') {
    return {
      finalHomeScore: Math.min(99, baseHome),
      finalAwayScore: Math.min(99, baseAway + bonus),
    };
  }
  if (quitSide === 'away') {
    return {
      finalHomeScore: Math.min(99, baseHome + bonus),
      finalAwayScore: Math.min(99, baseAway),
    };
  }
  return {
    finalHomeScore: Math.min(99, baseHome),
    finalAwayScore: Math.min(99, baseAway),
  };
}

export function stripEarlyQuitTag(rawSubmittedBy) {
  return String(rawSubmittedBy || 'Player')
    .replace(EARLY_QUIT_TAG_REGEX, '')
    .trim() || 'Player';
}

export function parseSubmittedByWithEarlyQuit(rawSubmittedBy) {
  const raw = String(rawSubmittedBy || 'Player');
  const match = raw.match(EARLY_QUIT_TAG_REGEX);
  if (!match) {
    return {
      submittedBy: raw.trim() || 'Player',
      earlyQuit: false,
      quitSide: '',
      quitMinute: null,
      penaltyGoals: 0,
      adminReviewStatus: '',
    };
  }
  const quitSide = match[1].toLowerCase() === 'home' ? 'home' : 'away';
  const quitMinute = Math.min(FULL_MATCH_MINUTES, Math.max(0, Number(match[2]) || 0));
  const penaltyGoals = Math.min(9, Math.max(0, Number(match[3]) || 0));
  const adminReviewStatus =
    match[4].toLowerCase() === 'reviewed' ? 'reviewed' : 'pending';
  return {
    submittedBy: stripEarlyQuitTag(raw),
    earlyQuit: true,
    quitSide,
    quitMinute,
    penaltyGoals,
    adminReviewStatus,
  };
}

export function encodeSubmittedByWithEarlyQuit(submittedBy, meta) {
  const clean = stripEarlyQuitTag(submittedBy);
  if (!meta?.earlyQuit || (meta.quitSide !== 'home' && meta.quitSide !== 'away')) {
    return clean;
  }
  const quitMinute = Math.min(
    FULL_MATCH_MINUTES,
    Math.max(0, Math.round(Number(meta.quitMinute) || 0))
  );
  const penaltyGoals = Math.min(
    9,
    Math.max(
      0,
      Math.round(
        meta.penaltyGoals != null
          ? Number(meta.penaltyGoals)
          : Math.floor((FULL_MATCH_MINUTES - quitMinute) / 10)
      )
    )
  );
  const reviewState = meta.adminReviewStatus === 'reviewed' ? 'reviewed' : 'pending';
  return `${clean} [EQ:${meta.quitSide}:${quitMinute}:${penaltyGoals}:${reviewState}]`;
}
