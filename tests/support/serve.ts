// Builds every version in versions.ts, or only those named, and serves each in Cloudflare's own runtime.
// Playwright starts and stops this.
import { type ChildProcess, spawn } from 'node:child_process';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { buildSite, copyOf, quietly } from './build.ts';
import { address, everyVersion, type Version, versions } from './versions.ts';
import { withVideos } from './videos.ts';

const astro = join(import.meta.dirname, '../../node_modules/.bin/astro');
const servers: ChildProcess[] = [];
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    stopping = true;
    for (const server of servers) server.kill();
    process.exit();
  });
}

const answers = (version: Version) => fetch(address(version)).then(() => true, () => false);

async function serve(version: Version) {
  // Otherwise the tests could pass by looking at some other site.
  if (await answers(version)) throw new Error(`Something is already running on ${address(version)}. Stop it first.`);

  const name = `e2e-${version}`;
  const { port, siteYaml, kind, env, videos } = { env: {}, videos: [], ...versions[version] };
  const { ok, log } = await buildSite(name, siteYaml, kind, videos.length > 0 ? await withVideos(videos) : {}, env);
  if (!ok) throw new Error(log);

  // --ignore-lock keeps the server in the foreground, so that it stops when the tests do.
  const server = spawn(astro, ['preview', '--port', String(port), '--ignore-lock'], {
    cwd: copyOf(name),
    env: quietly,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  server.on('exit', (code) => {
    if (!stopping) throw new Error(`The "${version}" server stopped by itself (exit code ${code}).`);
  });
  servers.push(server);
  while (!(await answers(version))) await pause(100);
}

const named = everyVersion.filter((version) => process.argv.includes(version));
await Promise.all((named.length > 0 ? named : everyVersion).map(serve));
console.log('Every version is ready.');
