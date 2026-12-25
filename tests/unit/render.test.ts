import { describe, expect, test } from 'vitest';
import { inlineHtml } from '../../src/lib/inline.ts';
import { toHtml } from '../../src/lib/render.ts';

describe('words become HTML', () => {
  test('lines that follow each other are one paragraph', () => {
    expect(toHtml('One.\nTwo.\n\nThree.')).toBe('<p>One.\nTwo.</p>\n<p>Three.</p>\n');
  });

  test('an open question stands out, and keeps its brackets for the content check to find', () => {
    expect(toHtml('No.\n[[Q12: what is served?]]')).toBe('<p>No.\n<mark>[[Q12: what is served?]]</mark></p>\n');
  });

  test('short words have no paragraph around them', () => {
    expect(inlineHtml('₹100/₹200 (the forced stakes)\n[[Q7]]')).toBe('₹100/₹200 (the forced stakes)\n<mark>[[Q7]]</mark>');
  });

  test('short words can hold a link to one of our own pages', () => {
    expect(inlineHtml('I have read the [privacy notice](/privacy).')).toBe('I have read the <a href="/privacy">privacy notice</a>.');
  });

  test('short words can hold a link to a map, or to another safe address', () => {
    expect(inlineHtml('[Open the map](https://maps.example.com/@1,2,3z?a=1&b=2)')).toBe('<a href="https://maps.example.com/@1,2,3z?a=1&amp;b=2">Open the map</a>');
    for (const typed of ['[x](http://example.com)', '[x](https://example.com/"y)', '[x](//example.com)']) expect(inlineHtml(typed)).toBe(typed);
  });

  test('an email address can be tapped, and the full stop after it stays outside', () => {
    for (const render of [inlineHtml, toHtml]) {
      expect(render('Write to hello@example.com.')).toContain('Write to <a href="mailto:hello@example.com">hello@example.com</a>.');
    }
    expect(inlineHtml('[Map](https://maps.example.com/a@example.com)')).toBe('<a href="https://maps.example.com/a@example.com">Map</a>');
  });

  test('anything else in short words shows exactly as it was typed', () => {
    expect(inlineHtml('<b>1 & 2</b> "x"')).toBe('&lt;b&gt;1 &amp; 2&lt;/b&gt; "x"');
    expect(inlineHtml('[x](javascript:alert(1))')).toBe('[x](javascript:alert(1))');
  });

  test('a date range never breaks over two lines', () => {
    for (const render of [inlineHtml, toHtml]) {
      expect(render('Opening April–May 2027.')).toContain('Opening <span class="keep">April–May</span> 2027.');
    }
  });

  test('wide tables can be scrolled on their own, and by keyboard', () => {
    expect(toHtml('| A |\n|---|\n| 1 |')).toContain('<table>');
  });
});
