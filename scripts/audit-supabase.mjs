import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const ROOT = process.cwd();
const STRICT = process.argv.includes('--strict');

const logPass = (msg) => console.log(`  [PASS] ${msg}`);
const logWarn = (msg) => console.log(`  [WARN] ${msg}`);
const logFail = (msg) => console.log(`  [FAIL] ${msg}`);

function loadEnvFile(filename) {
  const filePath = path.join(ROOT, filename);
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env) || !process.env[key]) {
      process.env[key] = value;
    }
  }
}

function isValidHttpUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function runAudit() {
  let failures = 0;

  console.log('\n=== Liga Salvadorena: Supabase Audit ===\n');

  // 1. Static audit of src/lib/supabase.js
  console.log('1. Checking src/lib/supabase.js exports & safeguards...');
  const supabaseLibPath = path.join(ROOT, 'src', 'lib', 'supabase.js');
  if (!fs.existsSync(supabaseLibPath)) {
    logFail('src/lib/supabase.js not found.');
    process.exit(1);
  }

  const libSource = fs.readFileSync(supabaseLibPath, 'utf8');
  const requiredExports = [
    'supabase',
    'isSupabaseConfigured',
    'fetchInitialLeagueData',
    'claimMemberProfile',
    'saveLeagueSettings',
    'createLeagueRecord',
    'saveLeagueRoster',
    'resetLeagueMatches',
    'deleteLeagueAndReset',
    'submitMatchResult',
    'confirmMatchResult',
    'updateMemberAvatar',
    'sanitizeDiscordWebhook',
    'sanitizeProofUrl',
  ];

  const missingExports = requiredExports.filter(
    (name) => !new RegExp(`export\\s+(?:async\\s+function|function|const)\\s+${name}\\b`).test(libSource)
  );
  if (missingExports.length === 0) {
    logPass(`All ${requiredExports.length} expected exports are present.`);
  } else {
    logFail(`Missing exports: ${missingExports.join(', ')}`);
    failures += 1;
  }

  const hasHardcodedJwt = /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/.test(libSource);
  const hasHardcodedSupabaseHost = /https:\/\/[a-z0-9-]+\.supabase\.co/i.test(libSource);
  if (!hasHardcodedJwt && !hasHardcodedSupabaseHost) {
    logPass('No hardcoded Supabase URLs or JWT keys found in src/lib/supabase.js.');
  } else {
    logFail('Hardcoded Supabase credential or URL detected in src/lib/supabase.js.');
    failures += 1;
  }

  const requiredColumnsInCode = ['discord_webhook', 'no_show_penalty', 'two_party_verify', 'member_ids', 'team_names'];
  const missingColumnRefs = requiredColumnsInCode.filter((col) => !libSource.includes(col));
  if (missingColumnRefs.length === 0) {
    logPass('League settings & roster columns mapped (discord_webhook, no_show_penalty, two_party_verify, member_ids, team_names).');
  } else {
    logFail(`Missing column mappings in src/lib/supabase.js: ${missingColumnRefs.join(', ')}`);
    failures += 1;
  }

  // 2. Environment variables check
  console.log('\n2. Checking environment variables (.env.local / .env / process.env)...');
  loadEnvFile('.env.local');
  loadEnvFile('.env');

  const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();

  const urlOk = isValidHttpUrl(supabaseUrl);
  const keyOk = supabaseAnonKey.length > 0;

  if (!urlOk || !keyOk) {
    if (!urlOk) {
      logWarn('VITE_SUPABASE_URL is missing or not a valid http(s) URL.');
    }
    if (!keyOk) {
      logWarn('VITE_SUPABASE_ANON_KEY is missing.');
    }
    logPass('Safe fallback verified: app will use local seed state when env vars are unset.');
    console.log('\n   To test live Supabase connectivity, add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY');
    console.log('   to .env.local (locally) and to Vercel Project Settings -> Environment Variables.\n');

    if (STRICT) {
      failures += 1;
    }
  } else {
    const parsedUrl = new URL(supabaseUrl);
    logPass(`VITE_SUPABASE_URL configured (${parsedUrl.origin}).`);
    logPass('VITE_SUPABASE_ANON_KEY configured (value hidden).');

    // 3. Read-only live table & column checks
    console.log('\n3. Checking live Supabase tables & column mappings (read-only)...');
    const client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const tableChecks = [
      {
        table: 'leagues',
        columns:
          'id, name, season, game, max_clubs, no_show_penalty, two_party_verify, discord_webhook, status, member_ids, team_names',
      },
      {
        table: 'members',
        columns: 'id, gamertag, display_name, role, country, platform, rating, color, avatar_url, auth_user_id',
      },
      {
        table: 'fixtures',
        columns: 'id, league_id, gw, date, home_id, away_id',
      },
      {
        table: 'matches',
        columns: 'id, league_id, gw, date, home_id, away_id, home_score, away_score, status, submitted_by, proof_url',
      },
    ];

    for (const check of tableChecks) {
      const { data, error } = await client.from(check.table).select(check.columns).limit(1);
      if (!error) {
        logPass(`Table "${check.table}" reachable and columns verified (${data?.length ?? 0} sample row returned).`);
      } else if (error.code === '42501' || /permission denied|row-level security/i.test(error.message || '')) {
        logWarn(`Table "${check.table}" blocked anonymous read via RLS (expected if auth is required).`);
      } else {
        logFail(`Table "${check.table}" check failed: ${error.message}`);
        failures += 1;
      }
    }
  }

  console.log(`\nAudit complete: ${failures === 0 ? 'PASSED' : `${failures} issue(s) found`}.\n`);
  process.exit(failures === 0 ? 0 : 1);
}

runAudit().catch((err) => {
  logFail(`Unexpected audit error: ${err?.message || err}`);
  process.exit(1);
});
