import { readFileSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { securityHeaders } from './headers.ts';
import { readSite, siteFile } from './read-site.ts';
import { readHome } from './read-words.ts';
import { describeProblems } from './read-yaml.ts';
import { robots, sharingWords, sitemap } from './search.ts';
import type { Site } from './site-schema.ts';
import { type Build, builds, hasWholeSite, listedPaths, pagesFor, routesFor } from './which-pages.ts';

/** Cloudflare's own test key, which lets everyone through. Drafts use it, so they need no key of their own. */
const testKey = '1x00000000000000000000AA';

/**
 * Adds the pages and live routes this build should have. Pages it leaves out are not built at all, so nobody can reach
 * a draft by guessing its address. SITE_BUILD says who the build is for: see which-pages.ts.
 */
export function sitePages(): AstroIntegration {
  /** Written beside the finished pages, by name. */
  const files: Record<string, string | Buffer> = {};
  /** Everything in public/ that a holding screen must not give away. */
  const secret: string[] = [];
  return {
    name: 'site-pages',
    hooks: {
      'astro:config:setup': async ({ config, addWatchFile, injectRoute, updateConfig }) => {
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
        // Phones ask for these by themselves, even when no page mentions them. The spade hints at cards.
        if (!hasWholeSite(site.mode, build)) secret.push('icon.svg', 'apple-touch-icon.png');
        const siteKey = build === 'offline' ? '' : process.env.TURNSTILE_SITE_KEY || (build === 'preview' ? testKey : '');
        const sharing = await forSearchAndSharing(site, build, config.root);
        const { videos, files: videoFiles } = await forVideos(site, build, config.root);
        updateConfig({
          vite: {
            define: {
              SITE_BUILD: JSON.stringify(build),
              TURNSTILE_SITE_KEY: JSON.stringify(siteKey),
              SHARING_PICTURE: JSON.stringify(sharing.picture),
              VIDEOS: JSON.stringify(videos),
            },
          },
        });
        const headers = Object.entries(securityHeaders(site, build)).map(([name, value]) => `  ${name}: ${value}`);
        Object.assign(files, sharing.files, videoFiles, { _headers: ['/*', ...headers, ''].join('\n') });
      },
      // Next, the adapter adds a rule of its own to _headers, which lets browsers keep styles, scripts and
      // pictures. Written any later, this would replace that rule.
      'astro:build:generated': async ({ dir }) => {
        for (const name of secret) await rm(new URL(name, dir), { force: true });
        for (const [name, content] of Object.entries(files)) await writeFile(new URL(name, dir), content);
      },
    },
  };
}

/** Only for a site that the public can find, so that a slip in here can never hold up a pause. */
async function forSearchAndSharing(site: Site, build: Build, root: URL) {
  const paths = listedPaths(site.mode, build);
  if (paths.length === 0 || !site.website) return { picture: '', files: {} };

  const { value, problems } = readHome(readFileSync(new URL('src/content/home.yaml', root), 'utf8'));
  if (!value) throw new Error(describeProblems(problems, 'src/content/home.yaml'));
  const { drawSharingPicture } = await import('./sharing-picture.ts');
  const { file, picture } = await drawSharingPicture(sharingWords(site, value));
  return {
    picture: file,
    files: { 'robots.txt': robots(site.website), 'sitemap.xml': sitemap(site.website, paths), [file]: picture },
  };
}

/** Not for a locked or paused site, which must give nothing away and can't wait for anyone to fix a video. */
async function forVideos(site: Site, build: Build, root: URL) {
  if (!hasWholeSite(site.mode, build)) return { videos: [], files: {} };
  const { publishVideos } = await import('./videos.ts');
  // The offline copy has to work without the internet, where the videos are. Their places need no internet.
  return publishVideos(build === 'offline' ? { ...site, media: null } : site, fileURLToPath(root));
}

/** A slip here stops the build. Guessing could put drafts on the public site. */
function whoFor(name = 'public'): Build {
  const build = builds.find((each) => each === name);
  if (!build) throw new Error(`SITE_BUILD must be one of: ${builds.join(', ')}.`);
  return build;
}
