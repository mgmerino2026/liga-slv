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
