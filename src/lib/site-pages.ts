import { readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import type { AstroIntegration } from 'astro';
import { securityHeaders } from './headers.ts';
import { readSite, siteFile } from './read-site.ts';
import { describeProblems } from './read-yaml.ts';
import { type Build, builds, pagesFor, routesFor } from './which-pages.ts';

/** Cloudflare's own test key, which lets everyone through. Drafts use it, so they need no key of their own. */
const testKey = '1x00000000000000000000AA';

/**
 * Adds the pages and live routes this build should have. Pages it leaves out are not built at all, so nobody can reach
 * a draft by guessing its address. SITE_BUILD says who the build is for: see which-pages.ts.
 */
export function sitePages(): AstroIntegration {
  let headers: Record<string, string>;
  return {
    name: 'site-pages',
    hooks: {
      'astro:config:setup': ({ config, addWatchFile, injectRoute, updateConfig }) => {
        const build = whoFor(process.env.SITE_BUILD);
        const file = new URL(siteFile, config.root);
        const { site, problems } = readSite(readFileSync(file, 'utf8'));
        if (!site) throw new Error(describeProblems(problems, siteFile));

        addWatchFile(file);
        for (const { path, view } of pagesFor(site.mode, build)) {
          injectRoute({ pattern: path, entrypoint: new URL(`src/views/${view}.astro`, config.root), prerender: true });
        }
        for (const { path, file } of routesFor(site.mode, build)) {
          injectRoute({ pattern: path, entrypoint: new URL(`src/routes/${file}`, config.root), prerender: false });
        }
        const siteKey = build === 'offline' ? '' : process.env.TURNSTILE_SITE_KEY || (build === 'preview' ? testKey : '');
        updateConfig({
          vite: { define: { SITE_BUILD: JSON.stringify(build), TURNSTILE_SITE_KEY: JSON.stringify(siteKey) } },
        });
        headers = securityHeaders(site, build);
      },
      // Cloudflare sends these with every file. Next the adapter adds a rule of its own to this file, which
      // lets browsers keep styles, scripts and pictures. Written any later, this would replace that rule.
      'astro:build:generated': async ({ dir }) => {
        const lines = Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`);
        await writeFile(new URL('_headers', dir), ['/*', ...lines, ''].join('\n'));
      },
    },
  };
}

/** A slip here stops the build. Guessing could put drafts on the public site. */
function whoFor(name = 'public'): Build {
  const build = builds.find((each) => each === name);
  if (!build) throw new Error(`SITE_BUILD must be one of: ${builds.join(', ')}.`);
  return build;
}
