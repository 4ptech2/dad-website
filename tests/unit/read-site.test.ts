import { describe, expect, test } from 'vitest';
import { readSite } from '../../src/lib/read-site.ts';
import { describeProblems } from '../../src/lib/read-yaml.ts';
import { readyForWaitlist, settings } from '../support/settings.ts';

const blank = settings();

/** The settings file with one line replaced, exactly as someone might type it. */
function withLine(start: string, replacement: string): { text: string; line: number } {
  const lines = blank.split('\n');
  const index = lines.findIndex((line) => line.startsWith(start));
  if (index < 0) throw new Error(`No line starts with "${start}"`);
  lines[index] = replacement;
  return { text: lines.join('\n'), line: index + 1 };
}

test('a good file gives its values back', () => {
  const { site, problems } = readSite(blank);
  expect(problems).toEqual([]);
  expect(site?.mode).toBe('locked');
  expect(site?.seatFee).toEqual({ amount: 650, minutes: 45, taxText: null });
  expect(site?.venue.sizeText).toBe('about 3,000 sq. ft.');
});

test('a value left blank counts as nothing there yet, the same as null', () => {
  const { text } = withLine('  email:', '  email:');
  expect(readSite(text).site?.contact.email).toBeNull();
});

describe('a slip is reported on its own line, in plain words', () => {
  test.each([
    ['a mode that does not exist', 'mode:', 'mode: lockd', 'mode', 'This must be one of: locked, waitlist, open, paused.'],
    ['required text left blank', 'name:', 'name:', 'name', 'This can’t be left empty.'],
    ['a price with a rupee sign', '  amount:', '  amount: ₹650', 'seatFee.amount', 'This should be a plain number, without ₹ or commas.'],
    ['a price with a comma', '  buyIn:', '  buyIn: 10,000', 'game.buyIn', 'This should be a plain number, without ₹ or commas.'],
    ['half a table', '  tables:', '  tables: 6.5', 'venue.tables', 'This should be a whole number.'],
    ['yes instead of true', '  m9:', '  m9: yes', 'features.m9', 'This should be true or false.'],
    ['an unfinished email address', '  email:', '  email: hello@', 'contact.email', 'This isn’t a complete email address.'],
    ['a map link without https', '  mapUrl:', '  mapUrl: example.com/map', 'venue.mapUrl', 'Paste the link that Google Maps gives you under Share. It starts with https://.'],
    ['digits without quote marks', '  whatsapp: null', '  whatsapp: 910000000000', 'contact.whatsapp', 'Put quote marks around this, so it is kept exactly as typed.'],
    ['spaces in the WhatsApp number', '  whatsapp: null', '  whatsapp: "91 00000 00000"', 'contact.whatsapp', 'Use digits only, with 91 in front.'],
    ['a token for visitor counts that is cut short', '  cloudflareToken:', '  cloudflareToken: 0123abcd', 'analytics.cloudflareToken', 'Copy the whole token. It has 32 letters and digits.'],
    ['letters in the pixel ID', '  metaPixelId:', '  metaPixelId: abc', 'analytics.metaPixelId', 'Use digits only, between 10 and 20 of them.'],
    ['"yes" as an approval', '  legalCopy:', '  legalCopy: yes', 'approvals.legalCopy', 'Write an approval as { by: "Name, firm", on: 2027-01-20 }, or null if there isn’t one yet.'],
    ['an approval with no date', '  legalCopy:', '  legalCopy: { by: "Made-up approver", on: }', 'approvals.legalCopy.on', 'Write an approval as { by: "Name, firm", on: 2027-01-20 }, or null if there isn’t one yet.'],
  ])('%s', (_, start, replacement, setting, message) => {
    const { text, line } = withLine(start, replacement);
    expect(readSite(text)).toEqual({ site: null, problems: [{ line, setting, message }] });
  });
});

test('a deleted line is reported where it belongs', () => {
  const lines = blank.split('\n').filter((line) => !line.startsWith('  phone:'));
  const contact = lines.indexOf('contact:') + 1;
  expect(readSite(lines.join('\n')).problems).toEqual([
    { line: contact, setting: 'contact.phone', message: 'This line is missing. Put it back, with null after the colon if there is nothing to fill in yet.' },
  ]);
});

test('an approval that is still missing is reported on its line', () => {
  const text = settings({ ...readyForWaitlist, 'approvals.legalCopy': null });
  const line = text.split('\n').findIndex((each) => each.startsWith('  legalCopy:')) + 1;
  expect(readSite(text).problems).toEqual([
    { line, setting: 'approvals.legalCopy', message: 'The lawyer has not approved the public copy.' },
  ]);
});

describe('a file that can’t be read at all is refused', () => {
  test('a quote mark that is never closed', () => {
    const { text, line } = withLine('name:', 'name: "Meridian Nine');
    const { site, problems } = readSite(text);
    expect(site).toBeNull();
    expect(problems[0]?.line).toBeGreaterThanOrEqual(line);
    expect(problems[0]?.message).toContain('Check this line and the one above it');
  });

  test('a second mode line instead of a changed one', () => {
    const text = `${blank}mode: waitlist\n`;
    const line = text.trimEnd().split('\n').length;
    const message = 'This setting is in the file twice. Keep one and delete the other.';
    expect(readSite(text)).toEqual({ site: null, problems: [{ line, setting: 'mode', message }] });
  });

  test('an empty file', () => {
    expect(readSite('').site).toBeNull();
    expect(readSite('').problems).toHaveLength(1);
  });
});

test('what someone typed is never repeated, because these messages end up in logs', () => {
  const { text } = withLine('  email:', '  email: made.up.person@');
  const { problems } = readSite(text);
  expect(problems).toHaveLength(1);
  expect(describeProblems(problems, 'src/content/site.yaml')).not.toContain('made.up.person');
});

test('problems read as a short list', () => {
  const problems = [
    { line: 1, setting: 'mode', message: 'This must be one of: locked, waitlist, open, paused.' },
    { line: 40, setting: 'approvals.legalCopy', message: 'The lawyer has not approved the public copy.' },
  ];
  expect(describeProblems(problems, 'src/content/site.yaml')).toBe(
    [
      'src/content/site.yaml needs fixing before the site can be built:',
      '  Line 1, mode: This must be one of: locked, waitlist, open, paused.',
      '  Line 40, approvals.legalCopy: The lawyer has not approved the public copy.',
    ].join('\n'),
  );
});
