// What the pages use to show the words in src/content.
import { factsFrom } from './facts.ts';
import { describeProblems, type Reading } from './read-yaml.ts';
import { inlineHtml, toHtml } from './render.ts';
import { site } from './site.ts';
import { fillIn } from './words.ts';

/** Drafts show the open questions. The public site leaves those lines out. */
export const draft = SITE_BUILD !== 'public';

/** False while there is only a holding screen, so that nothing on it leads to the pages behind it. */
export const wholeSite = draft || site.mode === 'waitlist' || site.mode === 'open';

const siteFacts = factsFrom(site);

/** Facts filled in, and the lines that shouldn't show gone. Empty when nothing is left. */
export const words = (text: string, facts = siteFacts) => fillIn(text, facts, { draft });

/** The same as HTML: whole paragraphs, or just the words for a heading, label or table cell. */
export const html = (text: string, facts = siteFacts) => toHtml(words(text, facts));
export const inline = (text: string, facts = siteFacts) => inlineHtml(words(text, facts));

/** What a content file holds. A slip in it stops the build and says where it is. */
export function valueOf<T>({ value, problems }: Reading<T>, file: string): T {
  if (value === null) throw new Error(describeProblems(problems, file));
  return value;
}
