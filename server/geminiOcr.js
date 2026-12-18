import { GoogleGenAI } from '@google/genai';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

const MAX_BASE64_LENGTH = 10 * 1024 * 1024; // ~7.5MB binary image limit

function sanitizeLabel(value, fallback = '', maxLen = 80) {
  const cleaned = String(value || '')
    .replace(/[\r\n\t]/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

export function parseImageDataUrl(imageDataUrl) {
  if (typeof imageDataUrl !== 'string') {
    return { valid: false, error: 'Missing screenshot image data.' };
  }
  const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    return {
      valid: false,
      error: 'Please upload a valid PNG, JPG, WEBP, or GIF screenshot image.',
    };
  }

  let mimeType = match[1].toLowerCase();
  if (mimeType === 'image/jpg') {
    mimeType = 'image/jpeg';
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return {
      valid: false,
      error: 'Unsupported image format. Please use PNG, JPG, WEBP, or GIF.',
    };
  }

  const base64Data = match[2].replace(/\s+/g, '');
  if (!base64Data || base64Data.length > MAX_BASE64_LENGTH) {
    return {
      valid: false,
      error: 'Screenshot file is too large. Please upload an image under 7MB.',
    };
  }

  return { valid: true, mimeType, base64Data };
}

let cachedClient = null;
let cachedApiKey = '';

function resolveGeminiApiKey() {
  return String(
    process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.API_KEY ||
      ''
  ).trim();
}

function getGeminiClient() {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    return null;
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

export async function analyzeMatchScreenshot({
  imageDataUrl,
  homePlayer,
  awayPlayer,
  homeClub,
  awayClub,
  game,
}) {
  const parsedImage = parseImageDataUrl(imageDataUrl);
  if (!parsedImage.valid) {
    return { status: 400, body: { error: parsedImage.error } };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        error:
          'AI screenshot analysis requires GEMINI_API_KEY on the server. Add GEMINI_API_KEY in AI Studio (Settings > Secrets) or Vercel (Project Settings > Environment Variables) and reload, or enter the score manually.',
      },
    };
  }

  const safeHomePlayer = sanitizeLabel(homePlayer, 'Home Player');
  const safeAwayPlayer = sanitizeLabel(awayPlayer, 'Away Player');
  const safeHomeClub = sanitizeLabel(homeClub, '');
  const safeAwayClub = sanitizeLabel(awayClub, '');
  const safeGame = sanitizeLabel(game, 'EA Sports FC 27');

  const prompt = [
    `Inspect this ${safeGame} match result screenshot for the specific scheduled tournament match:`,
    `- Expected Home side: ${safeHomePlayer}${safeHomeClub ? ` (Club: ${safeHomeClub})` : ''}`,
    `- Expected Away side: ${safeAwayPlayer}${safeAwayClub ? ` (Club: ${safeAwayClub})` : ''}`,
    '',
    'Read the final scoreboard shown in the image:',
    '1. Identify the final score for the Home side and the Away side. If the clubs/gamertags on screen are ordered opposite to the expected Home/Away sides, map each score to the matching expected Home and Away player when identifiable; otherwise map left score to Home and right score to Away.',
    '2. Record the visible club names or gamertags shown on the scoreboard.',
    '3. Set matchesExpectedFixture to true if the image appears to be a genuine soccer/FC match result consistent with this fixture (or if no conflicting team names appear), and false if the image is clearly not a soccer scoreboard or shows a completely different match.',
    '4. Provide a concise one-sentence note explaining what score and teams were read so the player or admin can verify.',
  ].join('\n');

  const runInteraction = () =>
    ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        'You are a precise sports tournament referee assistant specializing in reading EA Sports FC and soccer match result screenshots. Never invent scores when none are visible; if unreadable, return homeScore: 0, awayScore: 0, confidence: "low", and explain why in notes.',
      input: [
        {
          type: 'image',
          mime_type: parsedImage.mimeType,
          data: parsedImage.base64Data,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            homeScore: {
              type: 'integer',
              description: 'Final goals scored by the expected home player (0-99).',
            },
            awayScore: {
              type: 'integer',
              description: 'Final goals scored by the expected away player (0-99).',
            },
            detectedHomeTeam: {
              type: 'string',
              description: 'Club name or gamertag detected for the home side, or empty string.',
            },
            detectedAwayTeam: {
              type: 'string',
              description: 'Club name or gamertag detected for the away side, or empty string.',
            },
            confidence: {
              type: 'string',
              description: 'Detection confidence: "high", "medium", or "low".',
            },
            matchesExpectedFixture: {
              type: 'boolean',
              description: 'Whether the screenshot appears to match this soccer fixture.',
            },
            notes: {
              type: 'string',
              description: 'Short plain-language summary of what was read from the screenshot.',
            },
          },
          required: [
            'homeScore',
            'awayScore',
            'detectedHomeTeam',
            'detectedAwayTeam',
            'confidence',
            'matchesExpectedFixture',
            'notes',
          ],
        },
      },
      store: false,
    });

  try {
    let interaction;
    try {
      interaction = await runInteraction();
    } catch (firstErr) {
      const code = Number(firstErr?.status) || 500;
      if (code >= 500) {
        await new Promise((r) => setTimeout(r, 600));
        interaction = await runInteraction();
      } else {
        throw firstErr;
      }
    }

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) {
      return {
        status: 502,
        body: { error: 'AI returned an empty response while reading the screenshot.' },
      };
    }

    const parsed = JSON.parse(rawText);
    const homeScore = Math.min(99, Math.max(0, Math.round(Number(parsed.homeScore) || 0)));
    const awayScore = Math.min(99, Math.max(0, Math.round(Number(parsed.awayScore) || 0)));
    const confidence = ['high', 'medium', 'low'].includes(String(parsed.confidence).toLowerCase())
      ? String(parsed.confidence).toLowerCase()
      : 'medium';

    return {
      status: 200,
      body: {
        homeScore,
        awayScore,
        detectedHomeTeam: sanitizeLabel(parsed.detectedHomeTeam, ''),
        detectedAwayTeam: sanitizeLabel(parsed.detectedAwayTeam, ''),
        confidence,
        matchesExpectedFixture: Boolean(parsed.matchesExpectedFixture),
        notes: sanitizeLabel(
          parsed.notes,
          `Detected score ${homeScore} - ${awayScore}. Please verify before submitting.`,
          240
        ),
      },
    };
  } catch (err) {
    const statusCode = Number(err?.status) || 500;
    if (statusCode === 400 || statusCode === 403) {
      return {
        status: statusCode,
        body: {
          error:
            'Unable to verify the Gemini API key. Please check your GEMINI_API_KEY in Settings > Secrets (or Vercel Environment Variables).',
        },
      };
    }
    if (statusCode === 429) {
      return {
        status: 429,
        body: {
          error: 'AI quota temporarily reached. Please retry in a moment or enter the score manually.',
        },
      };
    }
    return {
      status: 500,
      body: {
        error: 'Could not analyze the match screenshot right now. Please try again or enter the score manually.',
      },
    };
  }
}
