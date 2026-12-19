import dotenv from 'dotenv';
import fs from 'node:fs';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (fs.existsSync('.env.local')) {
  dotenv.config({ path: '.env.local' });
}
dotenv.config();
import { analyzeMatchScreenshot } from './server/geminiOcr.js';
import { extractClientIp } from './server/clientIp.js';
import { getEaTeamSquad, getEaTeamsCatalog } from './server/eaTeams.js';
import { postMatchToDiscord } from './server/discordWebhook.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/client-ip', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ip: extractClientIp(req),
      serverTimestamp: new Date().toISOString(),
    });
  });

  app.post('/api/ocr-score', async (req, res) => {
    const { imageDataUrl, homePlayer, awayPlayer, homeClub, awayClub, game } = req.body || {};
    const result = await analyzeMatchScreenshot({
      imageDataUrl,
      homePlayer,
      awayPlayer,
      homeClub,
      awayClub,
      game,
    });
    res.status(result.status).json(result.body);
  });

  app.post('/api/discord-notify', async (req, res) => {
    const result = await postMatchToDiscord(req.body || {});
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.status).json(result.body);
  });

  app.get('/api/fc-teams', async (req, res) => {
    const teamId = req.query?.teamId;
    if (teamId) {
      const result = await getEaTeamSquad(String(teamId));
      res.status(result.status).json(result.body);
      return;
    }
    const leagueId = String(req.query?.leagueId || '');
    const gender = String(req.query?.gender ?? '0');
    const refresh = req.query?.refresh === '1';
    const result = await getEaTeamsCatalog({ leagueId, gender, refresh });
    res.status(result.status).json(result.body);
  });

  if (!isProd) {
    app.get(['/privacy', '/privacy/'], (_req, res) => {
      res.sendFile(path.join(__dirname, 'public', 'privacy', 'index.html'));
    });
    app.get(['/terms', '/terms/'], (_req, res) => {
      res.sendFile(path.join(__dirname, 'public', 'terms', 'index.html'));
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.get(['/privacy', '/privacy/'], (_req, res) => {
      res.sendFile(path.join(distDir, 'privacy', 'index.html'));
    });
    app.get(['/terms', '/terms/'], (_req, res) => {
      res.sendFile(path.join(distDir, 'terms', 'index.html'));
    });
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
