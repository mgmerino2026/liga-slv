const ALLOWED_DISCORD_HOSTS = new Set([
  'discord.com',
  'discordapp.com',
  'ptb.discord.com',
  'canary.discord.com',
]);

const DISCORD_WEBHOOK_PATH_RE = /^\/api\/webhooks\/\d{15,25}\/[A-Za-z0-9_-]{20,120}\/?$/;

const ALLOWED_IMAGE_MIME = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const MAX_IMAGE_BYTES = 7.5 * 1024 * 1024; // Keep safely under Discord's 8MB webhook limit

function clampText(val, maxLen = 120) {
  return String(val ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function validateDiscordWebhookUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 300) {
    return { valid: false, url: '' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, url: '' };
    }
    if (!ALLOWED_DISCORD_HOSTS.has(parsed.hostname.toLowerCase())) {
      return { valid: false, url: '' };
    }
    if (!DISCORD_WEBHOOK_PATH_RE.test(parsed.pathname)) {
      return { valid: false, url: '' };
    }
    if (parsed.username || parsed.password) {
      return { valid: false, url: '' };
    }
    return { valid: true, url: `https://${parsed.hostname.toLowerCase()}${parsed.pathname}` };
  } catch {
    return { valid: false, url: '' };
  }
}

function parseImageDataUrl(raw) {
  const str = String(raw || '').trim();
  const match = str.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const ext = ALLOWED_IMAGE_MIME[mime];
  if (!ext) return null;
  const b64 = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(b64, 'base64');
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return null;
  return { mime, ext, buffer };
}

function validateSafeHttpsUrl(raw) {
  const str = String(raw || '').trim();
  if (!str || str.length > 2000) return '';
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function isLikelyImageUrl(url) {
  return /\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(url);
}

export async function postMatchToDiscord(payload = {}) {
  const { valid, url } = validateDiscordWebhookUrl(payload.webhookUrl);
  if (!valid) {
    return {
      status: 400,
      body: { error: 'Invalid Discord Webhook URL.' },
    };
  }

  const isEs = payload.lang === 'es';
  const leagueName = clampText(payload.leagueName || 'Liga Salvadoreña', 80);
  const season = clampText(payload.season || '', 40);
  const isTest = Boolean(payload.isTest);

  let discordPayload;
  let attachedImage = null;

  if (isTest) {
    discordPayload = {
      username: 'Liga Salvadoreña',
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: isEs
            ? '✅ Webhook de Discord Conectado'
            : '✅ Discord Webhook Connected',
          description: isEs
            ? `Los partidos y capturas subidos en **${leagueName}** se publicarán automáticamente en este canal con el ganador, perdedor y marcador.`
            : `Match uploads and screenshots from **${leagueName}** will now post automatically to this channel with winner, loser, and final score.`,
          color: 0x10b981,
          footer: {
            text: season ? `${leagueName} · ${season}` : leagueName,
          },
          timestamp: new Date().toISOString(),
        },
      ],
    };
  } else {
    const homePlayer = clampText(payload.homePlayer || 'Home', 60);
    const awayPlayer = clampText(payload.awayPlayer || 'Away', 60);
    const homeClub = clampText(payload.homeClub || '', 50);
    const awayClub = clampText(payload.awayClub || '', 50);
    const homeScore = Math.max(0, Math.min(99, Math.round(Number(payload.homeScore) || 0)));
    const awayScore = Math.max(0, Math.min(99, Math.round(Number(payload.awayScore) || 0)));
    const gw = Math.max(1, Math.min(999, Math.round(Number(payload.gw) || 1)));
    const submittedBy = clampText(payload.submittedBy || '', 60);
    const isApproved = payload.status === 'approved';
    const matchDate = clampText(payload.date || new Date().toISOString().slice(0, 10), 30);

    const homeLabel = homeClub ? `${homePlayer} (${homeClub})` : homePlayer;
    const awayLabel = awayClub ? `${awayPlayer} (${awayClub})` : awayPlayer;

    let outcomeSummary;
    let embedColor;
    const fields = [];

    if (homeScore > awayScore) {
      embedColor = 0x10b981;
      outcomeSummary = isEs
        ? `🏆 **Ganador:** ${homePlayer}  •  ❌ **Perdedor:** ${awayPlayer}`
        : `🏆 **Winner:** ${homePlayer}  •  ❌ **Loser:** ${awayPlayer}`;
      fields.push(
        { name: isEs ? '🏆 Ganador' : '🏆 Winner', value: homeLabel, inline: true },
        { name: isEs ? '❌ Perdedor' : '❌ Loser', value: awayLabel, inline: true }
      );
    } else if (awayScore > homeScore) {
      embedColor = 0x10b981;
      outcomeSummary = isEs
        ? `🏆 **Ganador:** ${awayPlayer}  •  ❌ **Perdedor:** ${homePlayer}`
        : `🏆 **Winner:** ${awayPlayer}  •  ❌ **Loser:** ${homePlayer}`;
      fields.push(
        { name: isEs ? '🏆 Ganador' : '🏆 Winner', value: awayLabel, inline: true },
        { name: isEs ? '❌ Perdedor' : '❌ Loser', value: homeLabel, inline: true }
      );
    } else {
      embedColor = 0xf59e0b;
      outcomeSummary = isEs
        ? `🤝 **Empate** entre ${homePlayer} y ${awayPlayer}`
        : `🤝 **Draw** between ${homePlayer} and ${awayPlayer}`;
      fields.push(
        { name: isEs ? '🏠 Local' : '🏠 Home', value: homeLabel, inline: true },
        { name: isEs ? '✈️ Visitante' : '✈️ Away', value: awayLabel, inline: true }
      );
    }

    fields.push(
      {
        name: isEs ? '📅 Jornada' : '📅 Matchday',
        value: isEs ? `Jornada ${gw} · ${matchDate}` : `Matchday ${gw} · ${matchDate}`,
        inline: true,
      },
      {
        name: isEs ? '📌 Estado' : '📌 Status',
        value: isApproved
          ? isEs
            ? '✅ Aprobado Oficial'
            : '✅ Official Approved'
          : isEs
            ? '⏳ Pendiente de Confirmación'
            : '⏳ Pending Confirmation',
        inline: true,
      }
    );

    if (submittedBy) {
      fields.push({
        name: isEs ? '📤 Subido por' : '📤 Submitted By',
        value: submittedBy,
        inline: true,
      });
    }

    const embed = {
      title: `⚽ ${homePlayer}  ${homeScore} - ${awayScore}  ${awayPlayer}`,
      description: outcomeSummary,
      color: embedColor,
      fields,
      footer: {
        text: season ? `${leagueName} · ${season}` : leagueName,
      },
      timestamp: new Date().toISOString(),
    };

    const rawProof = String(payload.proofUrl || '').trim();
    const parsedDataImg = parseImageDataUrl(rawProof);
    if (parsedDataImg) {
      attachedImage = parsedDataImg;
      embed.image = {
        url: `attachment://match-proof.${parsedDataImg.ext}`,
      };
    } else {
      const safeProofUrl = validateSafeHttpsUrl(rawProof);
      if (safeProofUrl) {
        if (isLikelyImageUrl(safeProofUrl)) {
          embed.image = { url: safeProofUrl };
        } else {
          fields.push({
            name: isEs ? '🎬 Enlace de Prueba' : '🎬 Proof Link',
            value: safeProofUrl,
            inline: false,
          });
        }
      }
    }

    discordPayload = {
      username: 'Liga Salvadoreña',
      allowed_mentions: { parse: [] },
      embeds: [embed],
    };
  }

  try {
    let response;
    if (attachedImage) {
      const form = new FormData();
      form.append('payload_json', JSON.stringify(discordPayload));
      const blob = new Blob([attachedImage.buffer], { type: attachedImage.mime });
      form.append('files[0]', blob, `match-proof.${attachedImage.ext}`);
      response = await fetch(url, {
        method: 'POST',
        body: form,
        redirect: 'manual',
      });
    } else {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(discordPayload),
        redirect: 'manual',
      });
    }

    if (!response.ok) {
      return {
        status: 502,
        body: {
          error: isEs
            ? `Discord rechazó el webhook (HTTP ${response.status}). Verifica que la URL del webhook siga activa.`
            : `Discord rejected the webhook (HTTP ${response.status}). Verify that the webhook URL is still active.`,
        },
      };
    }

    return {
      status: 200,
      body: { ok: true },
    };
  } catch {
    return {
      status: 502,
      body: {
        error: isEs
          ? 'No se pudo conectar con Discord en este momento.'
          : 'Could not reach Discord right now.',
      },
    };
  }
}
