/**
 * Client helper to dispatch match results (with uploaded screenshots) or test pings
 * through the backend /api/discord-notify proxy.
 */
export async function notifyDiscordMatchResult({
  webhookUrl,
  leagueName,
  season,
  gw,
  homePlayer,
  awayPlayer,
  homeClub = '',
  awayClub = '',
  homeScore,
  awayScore,
  status = 'pending',
  submittedBy = '',
  proofUrl = '',
  date = '',
  lang = 'en',
}) {
  const trimmed = String(webhookUrl || '').trim();
  if (!trimmed) return { ok: false, skipped: true };

  try {
    const res = await fetch('/api/discord-notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: trimmed,
        leagueName,
        season,
        gw,
        homePlayer,
        awayPlayer,
        homeClub,
        awayClub,
        homeScore,
        awayScore,
        status,
        submittedBy,
        proofUrl,
        date,
        lang,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Network error' };
  }
}

export async function sendDiscordTestMessage({
  webhookUrl,
  leagueName = 'Liga Salvadoreña',
  season = '',
  lang = 'en',
}) {
  const trimmed = String(webhookUrl || '').trim();
  if (!trimmed) {
    return {
      ok: false,
      error:
        lang === 'es'
          ? 'Ingresa primero una URL de Discord Webhook.'
          : 'Enter a Discord Webhook URL first.',
    };
  }

  try {
    const res = await fetch('/api/discord-notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: trimmed,
        leagueName,
        season,
        lang,
        isTest: true,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Network error' };
  }
}
