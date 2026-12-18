import { getEaTeamSquad, getEaTeamsCatalog } from '../server/eaTeams.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const teamId = req.query?.teamId;
  if (teamId) {
    const result = await getEaTeamSquad(teamId);
    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=1800');
    return res.status(result.status).json(result.body);
  }

  const leagueId = String(req.query?.leagueId || '');
  const gender = String(req.query?.gender ?? '0');
  const refresh = req.query?.refresh === '1';

  const result = await getEaTeamsCatalog({ leagueId, gender, refresh });
  res.setHeader(
    'Cache-Control',
    refresh ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=1200'
  );
  return res.status(result.status).json(result.body);
}
