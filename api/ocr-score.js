import { analyzeMatchScreenshot } from '../server/geminiOcr.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body = req.body || {};
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
  }

  const { imageDataUrl, homePlayer, awayPlayer, homeClub, awayClub, game } = body;
  const result = await analyzeMatchScreenshot({
    imageDataUrl,
    homePlayer,
    awayPlayer,
    homeClub,
    awayClub,
    game,
  });

  res.setHeader('Cache-Control', 'no-store');
  res.status(result.status).json(result.body);
}
