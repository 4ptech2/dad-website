import { describe, expect, test } from 'vitest';
import { contentProblems } from '../../src/lib/content-rules.ts';

const page = (body: string, head = '') =>
  `<!doctype html><html lang="en-IN"><head><title>Meridian Nine</title>${head}</head><body>${body}</body></html>`;

const check = (body: string, { path = '/', head = '', hidden = [] as string[] } = {}) =>
  contentProblems(path, page(body, head), hidden);

test('copy from the brief passes', () => {
  expect(
    check(`<h1>A private club for poker and mind sports</h1>
      <p>Poker is a game of skill, and you can still lose money at it. Learn how a session works.</p>
      <p>No. Nothing is taken from any pot. ₹650 for each 45 minutes at the table.</p>`),
  ).toEqual([]);
});

describe('phrases the brief rules out', () => {
  test.each([
    'casino', 'jackpot', 'lucky', 'betting', 'wager', 'win big', 'win back', 'recover your losses',
    'easy money', 'guaranteed win', 'risk-free', 'earn', 'profit', 'play now', 'licensed',
    'government approved', '100% legal',
  ])('"%s"', (phrase) => {
    expect(check(`<p>Some words, ${phrase}, and more words.</p>`)).toEqual([
      `“${phrase}” is one of the phrases the site must not use.`,
    ]);
  });

  test.each([
    ['in capitals', '<p>PLAY NOW</p>', 'play now'],
    ['as a plural', '<p>Better than casinos</p>', 'casino'],
    ['over two lines', '<p>play\n   now</p>', 'play now'],
    ['with a space that does not break', '<p>100%&nbsp;legal</p>', '100% legal'],
    ['with a hyphen that does not break', '<p>risk\u2011free</p>', 'risk-free'],
    ['partly in bold', '<p><strong>Win</strong> big</p>', 'win big'],
    ['on a button', '<button>Play now</button>', 'play now'],
    ['in a picture’s description', '<img src="a.jpg" alt="A lucky seat">', 'lucky'],
    ['in a label only screen readers get', '<button aria-label="Play now"></button>', 'play now'],
  ])('%s', (_, body, phrase) => {
    expect(check(body)).toEqual([`“${phrase}” is one of the phrases the site must not use.`]);
  });

  test('in the description that search engines show', () => {
    expect(check('', { head: '<meta name="description" content="A licensed club">' })).toEqual([
      '“licensed” is one of the phrases the site must not use.',
    ]);
  });

  test.each(['learn', 'earnest', 'profitable', 'unlucky', 'unlicensed'])('but not inside "%s"', (word) => {
    expect(check(`<p>${word}</p>`)).toEqual([]);
  });

  test('but not in code that visitors never see', () => {
    expect(check('<script>const casino = 1;</script><style>.lucky{color:red}</style>')).toEqual([]);
  });
});

describe('“gambling”', () => {
  test('is allowed on the legal page, where it is part of the Act’s name', () => {
    expect(check('<p>Haryana Prevention of Public Gambling Act, 2025</p>', { path: '/legal' })).toEqual([]);
  });

  test('is refused everywhere else', () => {
    expect(check('<p>Not gambling</p>', { path: '/faq' })).toEqual(['“gambling” may only appear on /legal.']);
  });
});

describe('open questions', () => {
  test('are named, so the owner knows which to answer', () => {
    expect(check('<p>₹10,000 [[Q7]]</p><p>[[Q8: membership fee]]</p>')).toEqual([
      'An open question is still showing: [[Q7]]',
      'An open question is still showing: [[Q8: membership fee]]',
    ]);
  });

  test('are found even when the closing brackets are missing', () => {
    expect(check('<p>Buy-in [[Q7</p>')).toEqual(['An open question is still showing: [[Q7']);
  });
});

describe('where the club is, before it opens', () => {
  const address = '1 Made-up Street, St John’s Road, Gurugram';
  const mapUrl = 'https://example.com/map?q=made-up';
  const hidden = [address, mapUrl];
  const problem = ['The address or map link is in this page. Both stay private until the club opens.'];

  test.each([
    ['in the text', `<p>Find us at ${address}.</p>`],
    ['split over several lines', '<p>1 Made-up Street,<br>St John&#8217;s Road,<br />\n Gurugram</p>'],
    ['in structured data that visitors don’t see', `<script type="application/ld+json">{"streetAddress":"${address}"}</script>`],
    ['as a map link', `<a href="${mapUrl}">Map</a>`],
  ])('is found %s', (_, body) => {
    expect(check(body, { hidden })).toEqual(problem);
  });

  test('is not confused with the area, which is public', () => {
    expect(check('<p>On Golf Course Extension Road, Gurugram</p>', { hidden })).toEqual([]);
  });
});
