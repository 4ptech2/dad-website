// Reads npm's report on the packages this site is made with, and stops a change from going online if one of them has
// a serious known problem. Used as: npm audit --json | node scripts/check-dependencies.mjs
import { readFileSync } from 'node:fs';
import { annotate } from './annotate.mjs';

/**
 * Serious ones that were looked at and can't touch this site. Take one out once npm no longer reports it.
 * GHSA-42h4-gpjh-8xhf and GHSA-67qx-9g9r-35qr are in "domutils", which Astro only uses to make SVG pictures smaller
 * when a site is built. This site doesn't use that, and visitors can't send it anything to build. (25 December 2026)
 */
const accepted = ['GHSA-42h4-gpjh-8xhf', 'GHSA-67qx-9g9r-35qr'];

const report = read();
if (report?.vulnerabilities) check(Object.values(report.vulnerabilities));
else warn('npm could not say whether the packages have known problems, so this was not checked.');

function read() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return null;
  }
}

function check(packages) {
  // A package is also listed when only something inside it has a problem. Those are given by name, not described.
  const serious = packages.flatMap(({ via }) => via.filter(({ severity }) => severity === 'high' || severity === 'critical'));
  const id = ({ url }) => url.split('/').pop();
  const reported = new Set(serious.map(id));

  const problems = serious.filter((problem) => !accepted.includes(id(problem)));
  for (const { name, title, url } of problems) {
    annotate(`${name}: ${title}. ${url}`, { title: 'A package has a serious known problem' });
    console.error(`${name}: ${title}\n  ${url}`);
  }
  if (problems.length > 0) {
    console.error('Update these packages. If a problem can’t touch this site, say why in scripts/check-dependencies.mjs.');
    process.exitCode = 1;
  } else {
    console.log('No package has a serious known problem that can touch this site.');
  }

  for (const id of accepted) {
    if (reported.has(id)) console.log(`${id} is accepted: scripts/check-dependencies.mjs says why.`);
    else warn(`${id} is no longer reported. Take it out of scripts/check-dependencies.mjs.`);
  }
}

function warn(message) {
  annotate(message, { level: 'warning', title: 'Known problems in the packages' });
  console.log(message);
}
