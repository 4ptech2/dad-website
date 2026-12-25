// Only finished pages can use this. The Markdown engine is a native program, so it runs while the site
// is being built and not on Cloudflare's servers. For short words, use inline() from prepare.ts.
import { words } from './prepare.ts';
import { toHtml } from './render.ts';

/** Whole paragraphs, lists and tables from src/content, with the facts filled in. */
export const html = (...given: Parameters<typeof words>) => toHtml(words(...given));
