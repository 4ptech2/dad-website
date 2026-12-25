import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { siteSchema } from '../../src/lib/site-schema.ts';
import { readyForOpen, readyForWaitlist, settings } from '../support/settings.ts';

/** The settings that were refused, for example ["approvals.legalCopy"]. Empty means accepted. */
function refused(changes: Record<string, unknown>): string[] {
  const result = siteSchema.safeParse(parse(settings(changes)));
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
}

describe('locked and paused', () => {
  test.each(['locked', 'paused'])('%s is accepted with nothing approved or filled in', (mode) => {
    expect(refused({ mode })).toEqual([]);
  });

  test.each(['locked', 'paused'])('%s is accepted with every feature on and nothing approved', (mode) => {
    const everything = { m9: true, rakeExample: true, videos: true, whatsapp: true, metaPixel: true };
    expect(refused({ mode, features: everything })).toEqual([]);
  });
});

describe('waitlist', () => {
  test('is accepted once everything it needs is there', () => {
    expect(refused(readyForWaitlist)).toEqual([]);
  });

  test.each(['website', 'approvals.legalCopy', 'approvals.privacyNotice', 'approvals.rakeExample', 'contact.email', 'seatFee.taxText'])(
    'is refused without %s',
    (setting) => {
      expect(refused({ ...readyForWaitlist, [setting]: null })).toEqual([setting]);
    },
  );

  test('needs no approval for the rake example when that is switched off', () => {
    expect(refused({ ...readyForWaitlist, 'features.rakeExample': false, 'approvals.rakeExample': null })).toEqual([]);
  });

  test.each([
    ['m9', 'approvals.m9'],
    ['whatsapp', 'contact.whatsapp'],
    ['metaPixel', 'analytics.metaPixelId'],
  ])('is refused with %s switched on but %s empty', (feature, setting) => {
    expect(refused({ ...readyForWaitlist, [`features.${feature}`]: true })).toEqual([setting]);
  });

  // Section 3.4 of the brief: the section is built after both approvals, not before. Take this out when it exists.
  test('is refused with m9 switched on, even when approved, while there is no such section', () => {
    const approval = { by: 'Made-up approver', on: '2027-01-20' };
    expect(refused({ ...readyForWaitlist, 'features.m9': true, 'approvals.m9': approval })).toEqual(['features.m9']);
  });
});

test.each(['http://club.example.com', 'https://club.example.com/', 'https://club.example.com/home', 'club.example.com'])(
  'the website’s address is refused when it is written like %s',
  (website) => {
    expect(refused({ ...readyForWaitlist, website })).toEqual(['website']);
  },
);

test.each(['http://maps.example.com/a', 'maps.example.com/a', 'https://maps.example.com/a b', 'https://maps.example.com/(a)', 'https://maps.example.com/"a"'])(
  'the link to the map is refused when it is written like %s',
  (mapUrl) => {
    expect(refused({ 'venue.mapUrl': mapUrl })).toEqual(['venue.mapUrl']);
  },
);

test.each(['https://maps.app.goo.gl/MadeUp123', 'https://www.google.com/maps/place/Made+Up/@28.4,77.1,17z/data=!3m1!4b1?entry=ttu&hl=en'])('%s is accepted', (mapUrl) => {
  expect(refused({ 'venue.mapUrl': mapUrl })).toEqual([]);
});

describe('open', () => {
  test('is accepted once everything it needs is there', () => {
    expect(refused(readyForOpen)).toEqual([]);
  });

  test.each([
    ['legal.dmRegistration', 'legal.dmRegistration'],
    ['venue.address', 'venue'],
    ['venue.mapUrl', 'venue'],
    ['venue.hours', 'venue'],
    ['approvals.legalCopy', 'approvals.legalCopy'],
  ])('is refused without %s', (setting, reportedAt) => {
    expect(refused({ ...readyForOpen, [setting]: null })).toEqual([reportedAt]);
  });
});

describe('an approval', () => {
  test('is accepted when written the way the comment in site.yaml shows', () => {
    const approval = parse('{ by: "Name, firm", on: 2027-01-20 }');
    expect(refused({ ...readyForWaitlist, 'approvals.legalCopy': approval })).toEqual([]);
  });

  test.each([
    ['no name', { by: '', on: '2027-01-20' }],
    ['no date', { by: 'Made-up approver', on: null }],
    ['a date that does not exist', { by: 'Made-up approver', on: '2027-02-30' }],
    ['a year instead of a date', { by: 'Made-up approver', on: 2027 }],
    ['"yes" instead of a name and date', 'yes'],
  ])('is refused with %s', (_, approval) => {
    expect(refused({ ...readyForWaitlist, 'approvals.legalCopy': approval })).not.toEqual([]);
  });
});

test('an unknown mode is refused', () => {
  expect(refused({ mode: 'live' })).toEqual(['mode']);
});
