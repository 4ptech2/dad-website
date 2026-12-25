// What the pages use to show the words in src/content.
import { factsFrom } from './facts.ts';
import { inlineHtml } from './inline.ts';
import { describeProblems, type Reading } from './read-yaml.ts';
import { site } from './site.ts';
import { hasWholeSite } from './which-pages.ts';
import { fillIn } from './words.ts';

/** Drafts show the open questions. The public site leaves those lines out. */
export const draft = SITE_BUILD !== 'public';

/** False while there is only a holding screen, so that nothing on it leads to the pages behind it. */
export const wholeSite = hasWholeSite(site.mode, SITE_BUILD);

/** Whether people are asked about Meta's pixel. Drafts ask too, but never load it: see analytics.ts. */
export const asksAboutCookies = wholeSite && site.features.metaPixel;

const siteFacts = factsFrom(site);

/** Facts filled in, and the lines that shouldn't show gone. Empty when nothing is left. */
export const words = (text: string, facts = siteFacts) => fillIn(text, facts, { draft });

/** The same as HTML, for a heading, label or table cell. */
export const inline = (text: string, facts = siteFacts) => inlineHtml(words(text, facts));

/** What a content file holds. A slip in it stops the build and says where it is. */
export function valueOf<T>({ value, problems }: Reading<T>, file: string): T {
  if (value === null) throw new Error(describeProblems(problems, file));
  return value;
}
