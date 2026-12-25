import { type Node, NodeType, parse } from 'node-html-parser';

/** From section 11.6 of the brief. A plural "s" is caught as well. */
const BANNED = [
  'casino',
  'jackpot',
  'lucky',
  'betting',
  'wager',
  'win big',
  'win back',
  'recover your losses',
  'easy money',
  'guaranteed win',
  'risk-free',
  'earn',
  'profit',
  'play now',
  'licensed',
  'government approved',
  '100% legal',
];

/**
 * Reasons a built page can't be published in a public mode. "hidden" holds the address and map link
 * while they are still private, and is empty once the club is open. Drafts may show open questions.
 */
export function contentProblems(path: string, html: string, hidden: string[], draft = false): string[] {
  const words = visibleWords(html);
  const uses = (phrase: string) => new RegExp(`\\b${phrase}s?\\b`, 'i').test(words);

  const markers = draft ? [] : (words.match(/\[\[[^\]]{0,60}(\]\])?/g) ?? []);
  const problems = markers.map((marker) => `An open question is still showing: ${marker.trim()}`);
  for (const phrase of BANNED.filter(uses)) {
    problems.push(`“${phrase}” is one of the phrases the site must not use.`);
  }
  if (uses('gambling') && path !== '/legal') problems.push('“gambling” may only appear on /legal.');

  // The whole source counts here, not only what is visible.
  const source = lettersOnly(html);
  if (hidden.some((detail) => source.includes(lettersOnly(detail)))) {
    problems.push('The address or map link is in this page. Both stay private until the club opens.');
  }
  return problems;
}

/** Everything a visitor can read, hear from a screen reader, or see in a search result. */
function visibleWords(html: string): string {
  const page = parse(html);
  for (const code of page.querySelectorAll('script, style')) code.remove();

  const attributes = page
    .querySelectorAll('*')
    .flatMap((element) => ['content', 'alt', 'aria-label', 'placeholder', 'title'].map((name) => element.getAttribute(name) ?? ''));
  return [...textIn(page), ...attributes].join(' ').replace(/\s+/g, ' ').replace(/[‐‑]/g, '-');
}

function textIn(node: Node): string[] {
  return node.nodeType === NodeType.TEXT_NODE ? [node.text] : node.childNodes.flatMap(textIn);
}

/** Drops spaces, punctuation and line breaks, so the same address matches however it was laid out. */
function lettersOnly(text: string): string {
  return text
    .replace(/<br\b[^>]*>|&#?\w+;/gi, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}
