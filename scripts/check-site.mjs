// Checks src/content/site.yaml and explains anything wrong in plain words. Run by "npm run check".
import { readFileSync } from 'node:fs';
import { describeProblems, readSite } from '../src/lib/read-site.ts';
import { annotate } from './annotate.mjs';

const file = 'src/content/site.yaml';
const { site, problems } = readSite(readFileSync(file, 'utf8'));

if (site) {
  console.log(`${file} is fine. Mode: ${site.mode}.`);
} else {
  for (const { line, setting, message } of problems) annotate(message, { file, line, title: setting || 'site.yaml' });
  console.error(describeProblems(problems));
  process.exitCode = 1;
}
