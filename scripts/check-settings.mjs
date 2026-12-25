// Checks that everything the public site needs from GitHub's settings is there and can be right, before
// anything is published. Never shows a value. docs/SETUP.md says where each one comes from.
import { readFileSync } from 'node:fs';
import { readSite, siteFile } from '../src/lib/read-site.ts';
import { describeProblems } from '../src/lib/read-yaml.ts';
import { annotate } from './annotate.mjs';

/** Cloudflare's test keys let everyone through, or nobody. They look like real ones but start differently. */
const botCheckKey = [/^0x[\w-]{8,}$/, 'should start with 0x. Cloudflare’s test keys, which start with 1x, 2x or 3x, let programs in.'];
const settings = {
  TURNSTILE_SITE_KEY: botCheckKey,
  TURNSTILE_SECRET_KEY: botCheckKey,
  ACCESS_TEAM_DOMAIN: [/^[a-z0-9-]+\.cloudflareaccess\.com$/, 'should end with .cloudflareaccess.com, with no https:// in front.'],
  ACCESS_AUD: [/^[0-9a-f]{64}$/, 'should be a code of 64 letters and digits.'],
  OWNER_NOTIFY_EMAIL: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'should be one email address.'],
};

const { site, problems } = readSite(readFileSync(siteFile, 'utf8'));
if (!site) throw new Error(describeProblems(problems, siteFile));

const wrong = Object.entries(settings).flatMap(([name, [pattern, rule]]) => {
  const value = process.env[name] ?? '';
  if (!value) return [`${name} is missing.`];
  return pattern.test(value) ? [] : [`${name} ${rule}`];
});
const list = wrong.map((problem) => `  ${problem}`).join('\n');

if (wrong.length === 0) {
  console.log('Every setting the public site needs is there.');
} else if (site.mode === 'waitlist' || site.mode === 'open') {
  for (const problem of wrong) annotate(`${problem} See docs/SETUP.md.`, { title: 'A setting is not right' });
  console.error(`The site can’t be published yet:\n${list}\ndocs/SETUP.md says where each one comes from.`);
  process.exitCode = 1;
} else {
  console.log(`Not needed while the site is ${site.mode}. Before the waitlist opens:\n${list}\ndocs/SETUP.md says where each one comes from.`);
}
