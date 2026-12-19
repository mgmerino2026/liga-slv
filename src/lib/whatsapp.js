/**
 * Builds an official WhatsApp deep link (https://wa.me/<digits>) from an E.164 phone number.
 * Opens the native WhatsApp app on iOS/Android or WhatsApp Web on desktop.
 */
export function getWhatsAppDigits(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D+/g, '');
  if (digits.length < 7 || digits.length > 15) return '';
  return digits;
}

export function buildWhatsAppUrl(rawPhone, prefillText = '') {
  const digits = getWhatsAppDigits(rawPhone);
  if (!digits) return '';
  const base = `https://wa.me/${digits}`;
  const trimmed = String(prefillText || '').trim();
  if (!trimmed) return base;
  return `${base}?text=${encodeURIComponent(trimmed)}`;
}

export function buildLeagueWhatsAppMessage({
  targetGamertag = '',
  leagueName = 'Liga Salvadoreña',
  matchday = null,
  lang = 'en',
} = {}) {
  const namePart = targetGamertag ? ` ${targetGamertag}` : '';
  if (matchday) {
    return lang === 'es'
      ? `¡Hola${namePart}! Coordinemos nuestro partido de Jornada ${matchday} en ${leagueName}.`
      : `Hey${namePart}! Let's coordinate our Matchday ${matchday} game in ${leagueName}.`;
  }
  return lang === 'es'
    ? `¡Hola${namePart}! Te escribo desde ${leagueName}.`
    : `Hey${namePart}! Messaging you from ${leagueName}.`;
}

export function buildWhatsAppShareUrl(text = '') {
  const trimmed = String(text || '').trim();
  if (!trimmed) return 'https://wa.me/';
  return `https://wa.me/?text=${encodeURIComponent(trimmed)}`;
}

export function buildMatchResultWhatsAppText({
  leagueName = 'Liga Salvadoreña',
  gw = 1,
  homePlayer = 'Home',
  awayPlayer = 'Away',
  homeScore = 0,
  awayScore = 0,
  date = '',
  proofUrl = '',
  lang = 'es',
} = {}) {
  const hs = Number(homeScore) || 0;
  const as = Number(awayScore) || 0;
  const isEs = lang === 'es';

  let outcomeLine;
  if (hs > as) {
    outcomeLine = isEs
      ? `🏆 Ganador: ${homePlayer} | ❌ Perdedor: ${awayPlayer}`
      : `🏆 Winner: ${homePlayer} | ❌ Loser: ${awayPlayer}`;
  } else if (as > hs) {
    outcomeLine = isEs
      ? `🏆 Ganador: ${awayPlayer} | ❌ Perdedor: ${homePlayer}`
      : `🏆 Winner: ${awayPlayer} | ❌ Loser: ${homePlayer}`;
  } else {
    outcomeLine = isEs ? `🤝 Empate` : `🤝 Draw`;
  }

  const lines = [
    `⚽ *${leagueName}* (${isEs ? `Jornada ${gw}` : `Matchday ${gw}`}${date ? ` · ${date}` : ''})`,
    `*${homePlayer} ${hs} - ${as} ${awayPlayer}*`,
    outcomeLine,
  ];

  const safeHttpLink = /^https?:\/\//i.test(String(proofUrl || '').trim())
    ? String(proofUrl).trim()
    : '';
  if (safeHttpLink) {
    lines.push(`${isEs ? '📸 Prueba:' : '📸 Proof:'} ${safeHttpLink}`);
  }

  return lines.join('\n');
}
