import { type HTMLElement, parse } from 'node-html-parser';
import type { Build } from './build.ts';

export function page(build: Build | undefined, file: string): HTMLElement {
  const html = build?.files[file];
  if (html === undefined) throw new Error(`There is no ${file} in this build.\n${build?.log ?? ''}`);
  return parse(html);
}

/** A line break in the source is only a space on the page. */
const onOneLine = (element: HTMLElement) => parse(element.outerHTML.replaceAll('\n', ' '));

/** The words in part of a page, one line for each block, the way a visitor reads them. */
export function lines(element: HTMLElement | null): string[] {
  if (!element) return [];
  const copy = onOneLine(element);
  for (const hidden of copy.querySelectorAll('script, style, [aria-hidden="true"]')) hidden.remove();
  return copy.structuredText
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** A table as rows of cells, headings included. */
export const cells = (table: HTMLElement | null | undefined): string[][] =>
  (table?.querySelectorAll('tr') ?? []).map((row) =>
    row.querySelectorAll('th, td').map((cell) => onOneLine(cell).structuredText.replace(/\s+/g, ' ').trim()),
  );

const keepEmails = /<!--\/?email_off-->/g;

/** Notes to ourselves that were left in a page. The two that Cloudflare reads are meant to be there: see Base.astro. */
export const ownNotes = (html: string) => html.replace(keepEmails, '').match(/<!--.*?-->/gs) ?? [];

/** Whether Cloudflare leaves every email address on the page as it is. */
export const keepsEmails = (html: string) => /<body>\s*<!--email_off-->.*<!--\/email_off-->\s*<\/body>/s.test(html) && html.match(keepEmails)?.length === 2;
