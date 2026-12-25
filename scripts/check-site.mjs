// Checks src/content/site.yaml and explains anything wrong in plain words. Run by "npm run check".
import { readFileSync } from 'node:fs';
import { openingHours } from '../src/lib/opening-hours.ts';
import { readSite, siteFile } from '../src/lib/read-site.ts';
import { describeProblems, whereIs } from '../src/lib/read-yaml.ts';
import { annotate } from './annotate.mjs';

const text = readFileSync(siteFile, 'utf8');
const { site, problems } = readSite(text);

if (site) {
  console.log(`${siteFile} is fine. Mode: ${site.mode}.`);
  if (site.venue.hours && !openingHours(site.venue.hours)) {
    const { line, setting } = whereIs(text, ['venue', 'hours']);
    const hint =
      'Visitors will see these hours, but search engines can’t read them. Write them like “Monday to Friday, 9 am to 5 pm; Saturday, 10 am to 2 pm”.';
    annotate(hint, { level: 'warning', file: siteFile, line, title: setting });
    console.log(`  Line ${line}, ${setting}: ${hint}`);
  }
} else {
  for (const { line, setting, message } of problems) annotate(message, { file: siteFile, line, title: setting || 'site.yaml' });
  console.error(describeProblems(problems, siteFile));
  process.exitCode = 1;
}
