// Checks src/content/site.yaml and explains anything wrong in plain words. Run by "npm run check".
import { readFileSync } from 'node:fs';
import { readSite, siteFile } from '../src/lib/read-site.ts';
import { describeProblems } from '../src/lib/read-yaml.ts';
import { annotate } from './annotate.mjs';

const { site, problems } = readSite(readFileSync(siteFile, 'utf8'));

if (site) {
  console.log(`${siteFile} is fine. Mode: ${site.mode}.`);
} else {
  for (const { line, setting, message } of problems) annotate(message, { file: siteFile, line, title: setting || 'site.yaml' });
  console.error(describeProblems(problems, siteFile));
  process.exitCode = 1;
}
