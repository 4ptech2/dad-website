import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { factsFrom } from '../../src/lib/facts.ts';
import { readSite } from '../../src/lib/read-site.ts';
import { bracketSlips, fillIn, openQuestions } from '../../src/lib/words.ts';
import { readyForOpen, readyForWaitlist, settings } from '../support/settings.ts';

const facts = (changes: Record<string, unknown> = {}, page: { version?: number } = {}) => {
  const { site, problems } = readSite(settings(changes));
  if (!site) throw new Error(JSON.stringify(problems));
  return factsFrom(site, page);
};
const publicly = (text: string, changes?: Record<string, unknown>) => fillIn(text, facts(changes), { draft: false });
const onPreview = (text: string, changes?: Record<string, unknown>) => fillIn(text, facts(changes), { draft: true });

describe('facts from site.yaml', () => {
  test.each([
    ['One seat for {minutes} minutes costs {seat fee}.', 'One seat for 45 minutes costs ₹650.'],
    ['{Tables} tables, no alcohol, on {area}.', 'Six tables, no alcohol, on Golf Course Extension Road, Gurugram.'],
    ['{Size} and {tables} tables.', 'About 3,000 sq. ft. and six tables.'],
    ['You need a {buy-in} buy-in.', 'You need a ₹10,000 buy-in.'],
    ['{game}, {blinds}', 'No-limit hold’em, ₹100/₹200'],
    ['{legal name}', 'Meridian Nine Mindsports LLP'],
  ])('%s', (text, filled) => {
    expect(publicly(text)).toBe(filled);
  });

  test('change with the file', () => {
    expect(publicly('{seat fee} for {minutes} minutes', { 'seatFee.amount': 700, 'seatFee.minutes': 60 })).toBe('₹700 for 60 minutes');
    expect(publicly('{Tables} tables', { 'venue.tables': 14 })).toBe('14 tables');
  });

  test('a name that is not a fact is reported, with its line', () => {
    expect(bracketSlips('One seat costs {seat fee}.\nIt has {tabels} tables.', facts())).toEqual([
      { line: 2, message: '{tabels} isn’t one of the names that can be filled in. Check the spelling.' },
    ]);
  });

  test('and stops the page, so that it can never be published', () => {
    expect(() => publicly('It has {tabels} tables.')).toThrow('{tabels}');
  });
});

describe('a line with an open question', () => {
  const text = 'The fee is the same whether you win or lose.\n[[Q4: how a part-used block is charged]]\nNo rake.';

  test('stays off the public site, and its neighbours stay on', () => {
    expect(publicly(text)).toBe('The fee is the same whether you win or lose.\nNo rake.');
  });

  test('shows on the preview', () => {
    expect(onPreview(text)).toBe(text);
  });

  test('is listed for the owner, with its line', () => {
    expect(openQuestions(text, facts())).toEqual([{ line: 2, question: 'Q4: how a part-used block is charged' }]);
  });

  test('a question whose closing brackets are missing is still kept off the public site', () => {
    expect(publicly('Yes.\n[[Q7: the buy-in')).toBe('Yes.');
  });
});

describe('a fact nobody has given yet', () => {
  test('shows as an open question on the preview, and its line stays off the public site', () => {
    expect(onPreview('Write to {email}.')).toBe('Write to [[Q15: contact email]].');
    expect(publicly('Hello.\nWrite to {email}.')).toBe('Hello.');
  });

  test('is listed for the owner too, until someone gives it', () => {
    const text = 'Hello.\nWrite to {email}.';
    expect(openQuestions(text, facts())).toEqual([{ line: 2, question: 'Q15: contact email' }]);
    expect(openQuestions(text, facts({ 'contact.email': 'hello@example.com' }))).toEqual([]);
  });

  test('appears once it is filled in', () => {
    expect(publicly('Write to {email}.', { 'contact.email': 'hello@example.com' })).toBe('Write to hello@example.com.');
  });

  test('the privacy notice names who to ask about your details', () => {
    const file = readFileSync(new URL('../../src/content/pages/privacy.md', import.meta.url), 'utf8');
    const notice = (changes: Record<string, unknown>) => fillIn(file, facts(changes, { version: 1 }), { draft: false });
    expect(notice(readyForWaitlist)).not.toContain('answers questions about your details');
    expect(notice({ ...readyForWaitlist, 'contact.person': 'our made-up manager' })).toContain('Our made-up manager answers questions about your details.');
  });

  test('GST wording', () => {
    expect(onPreview('{tax wording}')).toBe('[[Q5: whether prices include GST]]');
    expect(publicly('{tax wording}', readyForWaitlist)).toBe('made-up tax wording');
  });
});

describe('lines for one stage only', () => {
  const text = '{before opening} We plan to open in {opening}.\n{once open} {hours}';

  test('before opening', () => {
    expect(publicly(text, readyForWaitlist)).toBe('We plan to open in April–May 2027.');
    expect(onPreview(text)).toBe('We plan to open in April–May 2027.');
  });

  test('once open', () => {
    expect(publicly(text, readyForOpen)).toBe('Every day, 3 am to 4 am');
  });

  test('the hours never end in two full stops, whether or not site.yaml has one', () => {
    for (const hours of ['Every day', 'Every day.']) expect(publicly('{hours}.', { ...readyForOpen, 'venue.hours': hours })).toBe('Every day.');
  });

  test('the address never shows before the club is open, even when it is already filled in', () => {
    const early = { ...readyForOpen, mode: 'waitlist' };
    expect(publicly('Come to {address}.\nHello.', early)).toBe('Hello.');
    expect(onPreview('Come to {address}.\nHello.', early)).toBe('Hello.');
    expect(publicly('Come to {address}.', readyForOpen)).toBe('Come to 1 Made-up Street, Gurugram.');
  });
});

test('lines about WhatsApp and the pixel follow the switches in site.yaml', () => {
  const text = '{with WhatsApp} Updates on WhatsApp.\n{with the pixel} Meta’s pixel.\n{without the pixel} No cookies.';
  expect(publicly(text)).toBe('No cookies.');
  expect(publicly(text, { 'features.whatsapp': true, 'features.metaPixel': true })).toBe('Updates on WhatsApp.\nMeta’s pixel.');
});

test('the other games follow the list in site.yaml, and so does the line about asking for them', () => {
  const text = 'We ask for:\n{with games} - what you would like to play';
  expect(onPreview('{other games}')).toBe('[[Q6: which other games?]]');
  expect(publicly(text)).toBe('We ask for:');
  expect(publicly('{other games}', { 'game.others': ['Bridge', 'Chess', 'Go'] })).toBe('Bridge, Chess and Go');
  expect(publicly(text, { 'game.others': ['Chess'] })).toBe('We ask for:\n- what you would like to play');
});

test('a page can say which version of itself this is', () => {
  expect(fillIn('Version {notice version}.', facts({}, { version: 3 }), { draft: false })).toBe('Version 3.');
});

test('blank lines between paragraphs survive, but none are left behind by lines that go', () => {
  expect(publicly('First.\n\n[[Q8: membership fee]]\n\nLast.')).toBe('First.\n\nLast.');
});
