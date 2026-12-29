import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

const playerFacingFiles = [
  'index.html',
  'js/app.js',
  'js/ads.js',
];

const forbiddenPlayerCopy = [
  /supabase/i,
  /js\/config\.js/i,
  /chave p[uú]blica/i,
  /chaves do supabase/i,
  /modo local ativo/i,
  /ranking mundial real/i,
  /an[uú]ncio de teste/i,
  /no app android real/i,
];

let failed = 0;

function fail(message) {
  failed += 1;
  console.error(`FAIL: ${message}`);
}

function pass(message) {
  console.log(`PASS: ${message}`);
}

function playerVisibleSource(rel, text) {
  if (rel.endsWith('.html')) {
    return text
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '');
  }
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

for (const rel of playerFacingFiles) {
  const full = path.join(root, rel);
  const text = playerVisibleSource(rel, fs.readFileSync(full, 'utf8'));
  for (const pattern of forbiddenPlayerCopy) {
    if (pattern.test(text)) {
      fail(`${rel} still contains player-facing developer copy matching ${pattern}`);
    }
  }
}

const appJs = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
if (!appJs.includes('Ranking local (neste aparelho)')) {
  fail('local ranking is missing the player-friendly label "Ranking local (neste aparelho)"');
} else {
  pass('local ranking uses a player-friendly device label');
}

if (!/LB\.getConfig\(\)\.configured/.test(appJs) || !/fetchDailyLeaderboard/.test(appJs)) {
  fail('online ranking path is missing');
} else {
  pass('online ranking path is still present');
}

if (failed) {
  console.error(`\n${failed} player-UI check(s) failed`);
  process.exit(1);
}

console.log('\nAll player-UI checks passed');
