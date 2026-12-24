// Measures the built home page on a simulated mid-range phone, against section 12 of the brief.
// Run "npm run build" first. Single runs vary, so the middle value of three counts.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import { describeProblems, readSite } from '../src/lib/read-site.ts';
import { annotate } from './annotate.mjs';
import { compare } from './speed-budgets.mjs';

const { site, problems } = readSite(readFileSync('src/content/site.yaml', 'utf8'));
if (!site) throw new Error(describeProblems(problems));
// Both modes ask search engines to stay away, which Lighthouse would count as a fault.
const searchable = site.mode !== 'locked' && site.mode !== 'paused';

const [sitePort, browserPort] = [await freePort(), await freePort()];
const address = `http://localhost:${sitePort}/`;

const server = spawn(
  process.execPath,
  ['node_modules/astro/bin/astro.mjs', 'preview', '--port', String(sitePort), '--ignore-lock'],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);
const browser = await chromium.launch({ args: [`--remote-debugging-port=${browserPort}`] });

try {
  await untilReady();
  const runs = [];
  for (let run = 0; run < 3; run++) runs.push(await measure());

  const middle = Object.fromEntries(
    Object.keys(runs[0]).map((key) => [key, runs.map((run) => run[key]).sort((a, b) => a - b)[1]]),
  );
  const results = compare(middle, searchable);
  for (const { line, met } of results) {
    console.log(`${met ? 'ok  ' : 'FAIL'}  ${line}`);
    if (!met) annotate(line, { title: 'Speed budget' });
  }
  if (!searchable) console.log(`      Lighthouse SEO: not counted, because "${site.mode}" is hidden from search engines`);
  if (results.some(({ met }) => !met)) process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}

async function measure() {
  const { lhr } = await lighthouse(address, { port: browserPort, logLevel: 'error' });
  if (lhr.runtimeError) throw new Error(lhr.runtimeError.message);

  const files = lhr.audits['network-requests'].details.items;
  const kilobytes = (some) => round(some.reduce((sum, { transferSize }) => sum + transferSize, 0) / 1024, 1);
  const score = (name) => Math.round(lhr.categories[name].score * 100);
  return {
    lcpSeconds: round(lhr.audits['largest-contentful-paint'].numericValue / 1000, 2),
    cls: round(lhr.audits['cumulative-layout-shift'].numericValue, 3),
    tbtMs: Math.round(lhr.audits['total-blocking-time'].numericValue),
    scriptKB: kilobytes(files.filter(({ resourceType, url }) => resourceType === 'Script' && url.startsWith(address))),
    totalKB: kilobytes(files),
    performance: score('performance'),
    accessibility: score('accessibility'),
    bestPractices: score('best-practices'),
    seo: score('seo'),
  };
}

async function untilReady() {
  for (let tries = 0; tries < 100; tries++) {
    if (server.exitCode !== null) break;
    if (await fetch(address).then(({ ok }) => ok, () => false)) return;
    await pause(200);
  }
  throw new Error('The built site could not be started. Run "npm run build" first.');
}

function freePort() {
  return new Promise((done) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });
}

function round(value, digits) {
  return Number(value.toFixed(digits));
}
