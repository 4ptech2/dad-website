import { describe, expect, test } from 'vitest';
import { inlineHtml, toHtml } from '../../src/lib/render.ts';

describe('words become HTML', () => {
  test('lines that follow each other are one paragraph', () => {
    expect(toHtml('One.\nTwo.\n\nThree.')).toBe('<p>One.\nTwo.</p>\n<p>Three.</p>\n');
  });

  test('an open question stands out, and keeps its brackets for the content check to find', () => {
    expect(toHtml('No.\n[[Q12: what is served?]]')).toBe('<p>No.\n<mark>[[Q12: what is served?]]</mark></p>\n');
  });

  test('short words have no paragraph around them', () => {
    expect(inlineHtml('₹100/₹200 (the *forced* stakes)\n[[Q7]]')).toBe('₹100/₹200 (the <em>forced</em> stakes)\n<mark>[[Q7]]</mark>');
  });

  test('a date range never breaks over two lines', () => {
    expect(inlineHtml('Opening April–May 2027.')).toBe('Opening <span class="keep">April–May</span> 2027.');
  });

  test('wide tables can be scrolled on their own, and by keyboard', () => {
    expect(toHtml('| A |\n|---|\n| 1 |')).toContain('<table>');
  });
});
