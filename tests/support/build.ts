import { execFile } from 'node:child_process';
import { cp, glob, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Build as Kind } from '../../src/lib/which-pages.ts';

const project = fileURLToPath(new URL('../../', import.meta.url));
const needed = ['src', 'public', 'scripts', 'package.json', 'astro.config.mjs', 'cloudflare.config.ts', 'tsconfig.json'];

/** Where the copy of the project with this name lives. */
export const copyOf = (name: string) => join(project, '.tmp', name);

/** Where a file of that copy's finished site is. */
export const publishedFile = (name: string, path = '') => join(copyOf(name), '.cloudflare/output/v1/workers/default/assets', path);

/** Nothing in the tests should need the internet, or report to anyone. */
export const quietly = {
  ...process.env,
  ASTRO_TELEMETRY_DISABLED: '1',
  CF_SEND_TELEMETRY: 'false',
  CLOUDFLARE_CF_FETCH_ENABLED: 'false',
};

/** Files to put in the copy, by name. */
export type Changes = Record<string, string | Buffer>;

/** Makes a fresh copy of the project, with some of its files replaced, and returns its folder. */
export async function copyProject(name: string, changes: Changes): Promise<string> {
  const folder = copyOf(name);
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  for (const item of needed) await cp(join(project, item), join(folder, item), { recursive: true });
  for (const [path, content] of Object.entries(changes)) await writeFile(join(folder, path), content);
  return folder;
}

export type Build = { ok: boolean; log: string; files: Record<string, string> };

/**
 * Runs the real "npm run build" on a copy of the project with other settings, and returns every text
 * file it would publish. The owner's own site.yaml is never touched. "kind" is who the build is for,
 * "changes" replaces any other files in the copy, and "env" holds what GitHub would pass in.
 */
export async function buildSite(
  name: string,
  siteYaml: string,
  kind: Kind = 'public',
  changes: Changes = {},
  env: Record<string, string> = {},
): Promise<Build> {
  const folder = await copyProject(name, { 'src/content/site.yaml': siteYaml, ...changes });
  const { ok, log } = await new Promise<{ ok: boolean; log: string }>((done) => {
    execFile('npm', ['run', 'build'], { cwd: folder, env: { ...quietly, ...env, SITE_BUILD: kind } }, (error, stdout, stderr) =>
      done({ ok: !error, log: stdout + stderr }),
    );
  });

  const files: Record<string, string> = {};
  const published = publishedFile(name);
  if (ok) {
    for await (const path of glob('**/{_headers,*.{html,css,js,json,xml,txt,svg,vtt}}', { cwd: published })) {
      files[path] = await readFile(join(published, path), 'utf8');
    }
  }
  return { ok, log, files };
}
