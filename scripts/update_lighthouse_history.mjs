#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

for (const key of ['LHCI_MANIFEST', 'GH_RUN_ID', 'GH_SHA']) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}

const manifest = JSON.parse(process.env.LHCI_MANIFEST);
const links = process.env.LHCI_LINKS ? JSON.parse(process.env.LHCI_LINKS) : {};
if (!Array.isArray(manifest) || manifest.length === 0) {
  throw new Error('Lighthouse did not return a score manifest.');
}

const pathFor = url => {
  try {
    const pathname = new URL(url).pathname.replace(/^\/Portfolio-Website(?=\/|$)/, '') || '/';
    return pathname.endsWith('/') ? '/' : pathname;
  } catch {
    return null;
  }
};
const scoreValue = value => {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.round(number <= 1 ? number * 100 : number);
};

const pages = manifest
  .filter(item => item && item.url && item.isRepresentativeRun !== false)
  .map(item => {
    const summary = item.summary || {};
    return {
      url: item.url,
      path: pathFor(item.url),
      scores: {
        performance: scoreValue(summary.performance),
        accessibility: scoreValue(summary.accessibility),
        'best-practices': scoreValue(summary['best-practices']),
        seo: scoreValue(summary.seo)
      },
      reportUrl: links[item.url] || null
    };
  })
  .filter(page => page.path && Object.values(page.scores).some(value => value !== null));

if (!pages.length) throw new Error('No representative Lighthouse scores were found in the manifest.');

const filePath = 'data/lighthouse-history.json';
await mkdir('data', { recursive: true });
let history = { schemaVersion: 1, runs: [] };
try {
  history = JSON.parse(await readFile(filePath, 'utf8'));
  if (!Array.isArray(history.runs)) history.runs = [];
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const runId = String(process.env.GH_RUN_ID);
history.runs = history.runs.filter(run => String(run.runId) !== runId);
history.runs.push({
  runId,
  commit: process.env.GH_SHA,
  capturedAt: new Date().toISOString(),
  pages
});
history.runs.sort((a, b) => new Date(a.capturedAt) - new Date(b.capturedAt));
history.runs = history.runs.slice(-36);
history.updatedAt = new Date().toISOString();
await writeFile(filePath, JSON.stringify(history, null, 2) + '\n', 'utf8');

execFileSync('git', ['config', 'user.name', 'github-actions[bot]']);
execFileSync('git', ['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);
execFileSync('git', ['add', filePath]);
try {
  execFileSync('git', ['diff', '--cached', '--quiet']);
  process.stdout.write('Lighthouse history is unchanged; no commit is needed.\n');
} catch (error) {
  if (error.status !== 1) throw error;
  execFileSync('git', ['commit', '-m', 'Record Lighthouse score history [skip ci]'], { stdio: 'inherit' });
  execFileSync('git', ['push', 'origin', 'HEAD:main'], { stdio: 'inherit' });
  process.stdout.write(`Recorded ${pages.length} page scores in ${filePath}.\n`);
}
