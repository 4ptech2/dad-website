import { beforeAll, describe, expect, test } from 'vitest';
import { type Build, buildSite } from '../support/build.ts';
import { cells, keepsEmails, lines, ownNotes, page } from '../support/read-page.ts';
import { readyForOpen, readyForWaitlist, settings } from '../support/settings.ts';

const everyPage = ['404.html', 'faq.html', 'index.html', 'legal.html', 'privacy.html', 'responsible-play.html', 'terms.html', 'welcome.html'];
const pagesIn = (build: Build | undefined) => Object.keys(build?.files ?? {}).filter((path) => path.endsWith('.html')).sort();
const everything = (build: Build | undefined) => Object.values(build?.files ?? {}).join('\n');

const builds: Record<string, Build> = {};

beforeAll(async () => {
  const early = { 'venue.address': '1 Made-up Street, Gurugram', 'venue.mapUrl': 'https://example.com/map', 'venue.hours': 'made-up hours' };
  const wanted: [string, string, 'public' | 'preview'][] = [
    // The address is filled in early here, to prove that it stays private.
    ['waitlist', settings({ ...readyForWaitlist, ...early }), 'public'],
    ['other-prices', settings({ ...readyForWaitlist, 'seatFee.amount': 900, 'seatFee.minutes': 60, 'rakeComparison.percent': 4, 'features.rakeExample': true }), 'public'],
    ['open', settings(readyForOpen), 'public'],
    ['draft', settings(), 'preview'],
  ];
  await Promise.all(
    wanted.map(async ([name, siteYaml, kind]) => {
      builds[name] = await buildSite(`full-${name}`, siteYaml, kind);
    }),
  );
}, 180_000);

describe('the public site before opening', () => {
  test('has every page, and nothing else', () => {
    expect(builds.waitlist?.log).toContain('Complete!');
    expect(pagesIn(builds.waitlist)).toEqual(everyPage);
  });

  test('the first screen says what the club is, where, when, and how to join', () => {
    expect(lines(page(builds.waitlist, 'index.html').querySelector('#hero'))).toEqual([
      'A private club for poker and mind sports',
      'Six tables, no alcohol, on Golf Course Extension Road, Gurugram. Opening April–May 2027.',
      'Join the waitlist',
      'Members only. 18 and over.',
      'Concept image',
    ]);
  });

  test('the seat fee is explained in the words of the brief', () => {
    const section = page(builds.waitlist, 'index.html').querySelector('#seat-fee');
    expect(lines(section)).toEqual(
      expect.arrayContaining([
        'You pay for time at the table, never from the pot',
        'One seat for 45 minutes costs ₹650. The club takes no rake, whatever the size of the pot. (Rake is a share that some rooms take from each pot.)',
        'The fee is the same whether you win or lose. Made-up tax wording.',
      ]),
    );
    expect(cells(section?.querySelector('table'))).toEqual([
      ['Time at the table', 'Seat fee'],
      ['45 minutes', '₹650'],
      ['1 hour 30 minutes', '₹1,300'],
      ['3 hours', '₹2,600'],
      ['4 hours 30 minutes', '₹3,900'],
    ]);
    expect(cells(section?.querySelectorAll('table')[1])).toEqual([
      ['Pot', 'Here', 'In a room that takes 5%, capped at ₹5,000'],
      ['₹10,000', '₹0', '₹500'],
      ['₹50,000', '₹0', '₹2,500'],
      ['₹1,00,000 or more', '₹0', '₹5,000'],
    ]);
  });

  test('the dial has words for people who can’t see it', () => {
    const dial = page(builds.waitlist, 'index.html').querySelector('#seat-fee [role="img"]');
    expect(dial?.getAttribute('aria-label')).toBe('₹650 for 45 minutes');
  });

  test('the room, and how to join', () => {
    const home = page(builds.waitlist, 'index.html');
    expect(cells(home.querySelector('#room table'))).toEqual([
      ['Game', 'No-limit hold’em'],
      ['Blinds', '₹100/₹200 (the forced opening stakes in each hand)'],
      ['Buy-in', '₹10,000 (the chips you sit down with)'],
    ]);
    expect(home.querySelectorAll('#join ol > li').map((step) => lines(step).join(' '))).toEqual([
      'Join the waitlist. Leave your name, number, email and area.',
      'We contact you before opening. Joining the list doesn’t guarantee membership.',
      'Bring your ID to the club. We verify every member in person with Aadhaar and PAN. Never send ID documents to us on WhatsApp, by email or through this site.',
      'Take your seat.',
    ]);
  });

  test('five questions on the home page, and the rest one tap away', () => {
    const home = page(builds.waitlist, 'index.html');
    expect(home.querySelectorAll('#questions h3').map((question) => question.text)).toEqual([
      'Is a seat fee always cheaper than a rake?',
      'Who can join?',
      'What ID will I need?',
      'Is this legal?',
      'Can I play online?',
    ]);
    expect(home.querySelector('#questions a[href="/faq"]')?.text).toBe('All questions');
  });

  test('questions nobody has answered yet are left out', () => {
    const asked = page(builds.waitlist, 'faq.html').querySelectorAll('h2').map((question) => question.text);
    expect(asked).toEqual([
      'When do you open?',
      'Where is the club?',
      'What does it cost to play?',
      'Do you take a rake?',
      'Is a seat fee always cheaper than a rake?',
      'Who can join?',
      'What ID will I need?',
      'Do you serve alcohol?',
      'Is this legal?',
      'Can I play online?',
      'What happens to my details?',
    ]);
  });

  test('no open question shows on any page', () => {
    expect(everything(builds.waitlist)).not.toBe('');
    expect(everything(builds.waitlist)).not.toContain('[[');
  });

  test('the address, map and hours stay private, even when they are filled in early', () => {
    expect(everything(builds.waitlist)).not.toMatch(/made-up street|example\.com\/map|made-up hours/i);
  });

  test('every page tells Cloudflare to leave email addresses as they are', () => {
    for (const file of everyPage) expect(keepsEmails(builds.waitlist!.files[file]!), file).toBe(true);
  });

  test('our own notes and the draft label stay out of it', () => {
    expect(ownNotes(everything(builds.waitlist))).toEqual([]);
    expect(everything(builds.waitlist)).not.toContain('Draft for review');
  });
});

describe('the prices follow site.yaml', () => {
  test('in the tables, the sentences and the dial', () => {
    const section = page(builds['other-prices'], 'index.html').querySelector('#seat-fee');
    expect(cells(section?.querySelector('table')).slice(1)).toEqual([
      ['1 hour', '₹900'],
      ['2 hours', '₹1,800'],
      ['4 hours', '₹3,600'],
      ['6 hours', '₹5,400'],
    ]);
    expect(cells(section?.querySelectorAll('table')[1])).toEqual([
      ['Pot', 'Here', 'In a room that takes 4%, capped at ₹5,000'],
      ['₹10,000', '₹0', '₹400'],
      ['₹50,000', '₹0', '₹2,000'],
      ['₹1,00,000', '₹0', '₹4,000'],
    ]);
    expect(section?.text).toContain('One seat for 60 minutes costs ₹900.');
    expect(section?.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('₹900 for 60 minutes');
    expect(page(builds['other-prices'], 'faq.html').text).toContain('₹900 for each 60 minutes at the table.');
    expect(everything(builds['other-prices'])).not.toContain('₹650');
  });
});

describe('the public site once open', () => {
  test('asks people to apply, and gives the address and hours', () => {
    expect(pagesIn(builds.open)).toEqual(everyPage);
    const home = page(builds.open, 'index.html');
    expect(lines(home.querySelector('#hero'))).toContain('Apply for membership');
    expect(home.text).not.toMatch(/waitlist/i);
    expect(home.text).not.toContain('April–May 2027');
    const faq = lines(page(builds.open, 'faq.html').querySelector('main'));
    expect(faq).toEqual(expect.arrayContaining(['When are you open?', 'made-up hours', 'Where is the club?', '1 Made-up Street, Gurugram']));
    expect(page(builds.open, 'legal.html').text).toContain('MADE-UP-001');
  });
});

describe('the draft the club looks at', () => {
  test('has every page, while the public site is still locked', () => {
    expect(pagesIn(builds.draft)).toEqual(everyPage);
  });

  test('says on every page that it is a draft, and keeps search engines away', () => {
    for (const file of everyPage) {
      const draft = page(builds.draft, file);
      expect(draft.querySelector('header')?.text, file).toContain('Draft for review');
      expect(draft.querySelector('meta[name="robots"]')?.getAttribute('content'), file).toBe('noindex');
    }
  });

  test('shows the open questions', () => {
    const marks = pagesIn(builds.draft).flatMap((file) => page(builds.draft, file).querySelectorAll('mark').map((mark) => mark.text));
    expect(marks).toEqual(expect.arrayContaining(['[[Q4: how a part-used block is charged]]', '[[Q10: are beginners welcome?]]', '[[Q15: contact email]]']));
  });
});

describe.each(['waitlist', 'open', 'draft'])('every link in the %s build', (name) => {
  test('leads to a page and a part of it that exist', () => {
    const build = builds[name];
    const links = pagesIn(build).flatMap((file) =>
      page(build, file).querySelectorAll('a').map((link) => ({ file, href: link.getAttribute('href') ?? '' })),
    );
    expect(links.length).toBeGreaterThan(20);
    for (const { file, href } of links) {
      const where = `${file}: ${href}`;
      if (/^(mailto:.+@.+|tel:\+?\d+|https:\/\/.+)/.test(href)) continue;
      const [path = '', part] = href.split('#');
      const target = path === '' ? file : path === '/' ? 'index.html' : `${path.slice(1)}.html`;
      expect(pagesIn(build), where).toContain(target);
      if (part) expect(page(build, target).querySelector(`#${part}`), where).not.toBeNull();
    }
  });
});
