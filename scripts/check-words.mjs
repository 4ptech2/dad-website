// Checks the words in src/content and lists the questions that are still open. Run by "npm run check".
// The public site leaves out a line with an open question. One for the lawyer holds the whole site back instead.
import { globSync, readFileSync } from 'node:fs';
import { factsFrom } from '../src/lib/facts.ts';
import { readSite, siteFile } from '../src/lib/read-site.ts';
import { readFaq, readForm, readHome, readPage, readVideos } from '../src/lib/read-words.ts';
import { describeProblems } from '../src/lib/read-yaml.ts';
import { bracketSlips, openQuestions } from '../src/lib/words.ts';
import { annotate } from './annotate.mjs';

const readers = {
  'src/content/home.yaml': readHome,
  'src/content/form.yaml': readForm,
  'src/content/faq.yaml': readFaq,
  'src/content/videos.yaml': readVideos,
  ...Object.fromEntries(globSync('src/content/pages/*.md').sort().map((file) => [file, readPage])),
};

const { site, problems } = readSite(readFileSync(siteFile, 'utf8'));
if (site) checkWords(site);
else fail(describeProblems(problems, siteFile));

function checkWords(site) {
  const isPublic = site.mode === 'waitlist' || site.mode === 'open';
  const questions = [];
  let slips = 0;

  for (const [file, read] of Object.entries(readers)) {
    const text = readFileSync(file, 'utf8');
    const { value, problems } = read(text);
    const facts = factsFrom(site, value ?? {});
    // Notes in a YAML file start with # and are not part of the words. In Markdown, # is a heading.
    const words = file.endsWith('.md') ? text : text.replace(/^#.*$/gm, '');
    const found = value ? bracketSlips(words, facts).map((slip) => ({ setting: '', ...slip })) : problems;

    if (found.length === 0) {
      const open = openQuestions(words, facts);
      questions.push(...open.map(({ line, question }) => `  ${file}, line ${line}: ${question}`));
      if (isPublic) found.push(...open.flatMap(forTheLawyer));
    }
    if (found.length === 0) continue;
    slips += found.length;
    for (const { line, message } of found) annotate(message, { file, line, title: 'Words' });
    console.error(describeProblems(found, file));
  }

  // Nothing may hold up an emergency pause: the paused site shows none of these words.
  if (slips > 0 && site.mode !== 'paused') process.exitCode = 1;
  if (slips === 0) console.log('The words in src/content are fine.');
  if (questions.length > 0) {
    console.log(`Questions still open: ${questions.length}. The public site leaves these lines out.`);
    console.log(questions.join('\n'));
  }
}

function forTheLawyer({ line, question }) {
  const [, asked] = /^lawyer: *(.*)$/.exec(question) ?? [];
  if (!asked) return [];
  return { line, setting: '', message: `The lawyer hasn’t answered this yet: ${asked} Once they have, put their answer here or take the line out.` };
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}
