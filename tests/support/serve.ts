// Builds every version in versions.ts and serves each in Cloudflare's own runtime. Playwright starts and stops this.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { buildSite, copyOf, quietly } from './build.ts';
import { address, everyVersion, type Version, versions } from './versions.ts';

const astro = join(import.meta.dirname, '../../node_modules/.bin/astro');
const answers = (version: Version) => fetch(address(version)).then(() => true, () => false);

async function serve(version: Version) {
  // Otherwise the tests could pass by looking at some other site.
  if (await answers(version)) throw new Error(`Something is already running on ${address(version)}. Stop it first.`);

  const name = `e2e-${version}`;
  const { port, siteYaml } = versions[version];
  const { ok, log } = await buildSite(name, siteYaml);
  if (!ok) throw new Error(log);

  // --ignore-lock keeps the server in the foreground, so that it stops when the tests do.
  const server = spawn(astro, ['preview', '--port', String(port), '--ignore-lock'], {
    cwd: copyOf(name),
    env: quietly,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  server.on('exit', (code) => {
    throw new Error(`The "${version}" server stopped by itself (exit code ${code}).`);
  });
  while (!(await answers(version))) await pause(100);
}

await Promise.all(everyVersion.map(serve));
console.log('Every version is ready.');
