import { markdownToHtml } from 'satteri';
import { markUp } from './inline.ts';

/** Paragraphs, lists and tables from Markdown. */
export const toHtml = (markdown: string) => markUp(markdownToHtml(markdown).html);
