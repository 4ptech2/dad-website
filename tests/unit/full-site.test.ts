import { glob, readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { beforeAll, describe, expect, test } from 'vitest';
import { type Build, buildSite, type Changes, publishedFile } from '../support/build.ts';
import { cells, keepsEmails, lines, ownNotes, page } from '../support/read-page.ts';
import { givesItAway, readyForOpen, readyForWaitlist, settings, whereItIs, withCounts, withPixel } from '../support/settings.ts';
import { mediaAddress, withVideos } from '../support/videos.ts';

const everyPage = ['404.html', 'faq.html', 'index.html', 'legal.html', 'privacy.html', 'responsible-play.html', 'terms.html', 'welcome.html'];
const pagesIn = (build: Build | undefined) => Object.keys(build?.files ?? {}).filter((path) => path.endsWith('.html')).sort();
const everything = (build: Build | undefined) => Object.values(build?.files ?? {}).join('\n');

const builds: Record<string, Build> = {};

beforeAll(async () => {
  const wanted: [string, string, 'public' | 'preview' | 'offline', Changes?][] = [
    // The address is filled in early here, to prove that it stays private.
    ['waitlist', settings({ ...readyForWaitlist, ...whereItIs, media: mediaAddress }), 'public', await withVideos([{ show: 'nothing' }])],
    ['other-prices', settings({ ...readyForWaitlist, 'seatFee.amount': 900, 'seatFee.minutes': 60, 'rakeComparison.percent': 4, 'features.rakeExample': true }), 'public'],
    ['open', settings({ ...readyForOpen, media: mediaAddress }), 'public', await withVideos([{ id: 'seat-fee' }, { show: 'nothing' }, {}])],
    ['places', settings({ ...readyForWaitlist, 'features.rakeExample': false }), 'public'],
    ['no-videos', settings({ ...readyForWaitlist, 'features.videos': false }), 'public'],
    ['draft', settings({ media: mediaAddress }), 'preview', await withVideos([{}])],
    ['counted', settings(withCounts), 'public'],
    ['offline', settings({ ...withCounts, ...withPixel, mode: 'locked', media: mediaAddress }), 'offline', await withVideos([{}, { id: 'first-visit', show: 'place' }])],
  ];
  await Promise.all(
    wanted.map(async ([name, siteYaml, kind, changes]) => {
      builds[name] = await buildSite(`full-${name}`, siteYaml, kind, changes);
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
      'Concept image',
      'A private club for poker and mind sports',
      'Six tables, no alcohol, on Golf Course Extension Road, Gurugram. Opening April–May 2027.',
      'Join the waitlist',
      'Members only. 18 and over.',
    ]);
  });

  test('four numbers follow it', () => {
    expect(page(builds.waitlist, 'index.html').querySelectorAll('#hero + ul > li').map((each) => lines(each).join(' '))).toEqual([
      '6 tables',
      '₹650 for 45 minutes',
      '₹0 from any pot',
      '18+ members only',
    ]);
  });

  test('the seat fee is explained in the words of the brief', () => {
    const section = page(builds.waitlist, 'index.html').querySelector('#seat-fee');
    expect(lines(section)).toEqual(
      expect.arrayContaining([
        'You pay for time at the table, never from the pot',
        'The fee is the same whether you win or lose. The club takes no rake, whatever the size of the pot. (Rake is a share that some rooms take from each pot.) Made-up tax wording.',
      ]),
    );
    expect(cells(section?.querySelector('table'))).toEqual([
      ['Time at the table', 'Seat fee'],
      ['45 min', '₹650'],
      ['1 hour 30 min', '₹1,300'],
      ['3 hours', '₹2,600'],
      ['4 hours 30 min', '₹3,900'],
    ]);
    expect(section?.querySelectorAll('tbody tr').map((row) => row.querySelectorAll('[aria-hidden="true"] i').length), 'one block for each 45 minutes').toEqual([1, 2, 4, 6]);
    expect(section?.querySelectorAll('.rake h3, .rake p').map((each) => lines(each).join(' '))).toEqual([
      'What comes out of a ₹50,000 pot',
      '₹0 Here',
      '₹2,500 In a room that takes 5%, capped at ₹5,000',
    ]);
  });

  test('the comparison and the question about it go together', () => {
    const home = page(builds.places, 'index.html');
    expect(home.querySelector('.rake')).toBeNull();
    expect(home.querySelectorAll('#questions h3')).toHaveLength(4);
    expect(everything(builds.places)).not.toMatch(/₹2,500|cheaper than a rake/);
  });

  test('the room, and how to join', () => {
    const home = page(builds.waitlist, 'index.html');
    expect(cells(home.querySelector('#room table'))).toEqual([
      ['Game', 'No-limit hold’em'],
      ['Blinds', '₹100/₹200 (the forced opening stakes in each hand)'],
      ['Buy-in', '₹10,000 (the chips you sit down with)'],
    ]);
    expect(home.querySelectorAll('#join ol > li').map((step) => lines(step).join(' '))).toEqual([
      'Join the waitlist Leave your name, number, email and area.',
      'We contact you before opening Joining the list doesn’t guarantee membership.',
      'Bring your ID to the club We verify every member in person with Aadhaar and PAN. Never send ID documents to us on WhatsApp, by email or through this site.',
      'Take your seat',
    ]);
  });

  test('five questions on the home page, and the rest one tap away', () => {
    const home = page(builds.waitlist, 'index.html');
    expect(home.querySelectorAll('#questions h3').map((question) => question.text)).toEqual([
      'Where is the club?',
      'Is a seat fee always cheaper than a rake?',
      'Who can join?',
      'Can I play online?',
      'What happens to my details?',
    ]);
    expect(home.querySelectorAll('#questions details[open]'), 'closed until someone taps them').toEqual([]);
    expect(page(builds.waitlist, 'faq.html').querySelectorAll('main details'), 'open on their own page').toEqual([]);
    expect(home.querySelector('#questions a[href="/faq"]')?.text).toBe('All questions');
  });

  test('the line about the law has the words of the answer to “Is this legal?”', () => {
    const law = page(builds.waitlist, 'index.html').querySelector('.law');
    expect(lines(law).join(' ')).toBe('Haryana notified poker and rummy as games of skill on 10 September 2026, with conditions for clubs. Our legal page explains them.');
    expect(law?.querySelector('a')?.getAttribute('href')).toBe('/legal');
    expect(lines(page(builds.waitlist, 'faq.html').querySelector('main'))).toEqual(expect.arrayContaining(lines(law)));
  });

  test('the page ends with the sign, the date and the button', () => {
    expect(lines(page(builds.waitlist, 'index.html').querySelector('#closing'))).toEqual(['Concept image', 'Opening April–May 2027', 'Join the waitlist', 'Joining the list doesn’t guarantee membership.']);
    expect(lines(page(builds.open, 'index.html').querySelector('#closing'))).toEqual(['Concept image', 'Golf Course Extension Road, Gurugram', 'Apply for membership', 'Applying doesn’t guarantee membership.']);
  });

  test('every page has the logo, the menu and the button at the top', () => {
    for (const file of everyPage) {
      const top = page(builds.waitlist, file).querySelector('header');
      expect(top?.querySelector('a[href="/"] svg.logo'), file).toBeTruthy();
      for (const menu of top?.querySelectorAll('nav') ?? []) {
        expect(menu.querySelectorAll('a').map((link) => [link.text, link.getAttribute('href')]), file).toEqual([
          ['Seat fee', '/#seat-fee'],
          ['The club', '/#room'],
          ['Membership', '/#join'],
          ['Questions', '/#questions'],
          ['Contact', '#contact'],
        ]);
      }
      expect(lines(top!.querySelector('a.button')).join(' '), file).toBe('Join Join the waitlist');
      expect(lines(page(builds.open, file).querySelector('header a.button')).join(' '), file).toBe('Apply Apply for membership');
    }
  });

  test('every picture is described, and says that it is a concept image', () => {
    const home = page(builds.places, 'index.html');
    const pictures = home.querySelectorAll('main img');
    expect(pictures).toHaveLength(5);
    for (const picture of pictures) {
      expect(picture.getAttribute('alt')).toMatch(/.{40,}/);
      expect(picture.closest('div')?.text).toContain('Concept image');
    }
  });

  test('nothing mentions the M9 promotion or founding members', () => {
    for (const file of everyPage) expect(page(builds.waitlist, file).text, file).not.toMatch(/\bM9\b|founding/i);
  });

  test('questions nobody has answered yet are left out', () => {
    const asked = page(builds.waitlist, 'faq.html').querySelectorAll('main h2').map((question) => question.text);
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

  test('the address, map and hours stay private, even when they are filled in early (T18)', () => {
    expect(everything(builds.waitlist)).not.toMatch(givesItAway);
  });

  test('every page tells Cloudflare to leave email addresses as they are', () => {
    for (const file of everyPage) expect(keepsEmails(builds.waitlist!.files[file]!), file).toBe(true);
  });

  test('our own notes and the draft label stay out of it', () => {
    expect(ownNotes(everything(builds.waitlist))).toEqual([]);
    expect(everything(builds.waitlist)).not.toContain('Draft for review');
  });
});

describe.each(['waitlist', 'open'])('what search engines and shared links get in "%s"', (name) => {
  const site = 'https://club.example.com';
  const listed: [string, string][] = [
    ['index.html', '/'],
    ['faq.html', '/faq'],
    ['legal.html', '/legal'],
    ['privacy.html', '/privacy'],
    ['responsible-play.html', '/responsible-play'],
    ['terms.html', '/terms'],
  ];
  const tag = (file: string, what: string) => page(builds[name], file).querySelector(`meta[property="${what}"], meta[name="${what}"]`)?.getAttribute('content');

  test('each page has one address, and the thank-you and “not found” pages stay out of search results', () => {
    for (const [file, path] of listed) {
      expect(page(builds[name], file).querySelector('link[rel="canonical"]')?.getAttribute('href'), file).toBe(site + path);
      expect(tag(file, 'robots'), file).toBeUndefined();
    }
    for (const file of ['welcome.html', '404.html']) {
      expect(page(builds[name], file).querySelector('link[rel="canonical"]'), file).toBeNull();
      expect(tag(file, 'robots'), file).toBe('noindex');
    }
  });

  test('the list of pages for search engines has exactly those', () => {
    const list = builds[name]?.files['sitemap.xml'];
    expect(list).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
    expect([...list!.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address)).toEqual(listed.map(([, path]) => site + path));
    expect(builds[name]?.files['robots.txt']).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
  });

  test('a shared link shows the page’s own title and words, and a picture', () => {
    expect(tag('index.html', 'og:title')).toBe('Meridian Nine: private poker and mind-sports club, Gurugram');
    for (const [file, path] of listed) {
      const shared = page(builds[name], file);
      expect(tag(file, 'og:title'), file).toBe(shared.querySelector('title')?.text);
      expect(tag(file, 'og:description'), file).toBe(tag(file, 'description'));
      expect(tag(file, 'og:description'), file).toMatch(/^[^\n]{20,}$/);
      expect(tag(file, 'og:url'), file).toBe(site + path);
      expect(tag(file, 'og:image'), file).toMatch(/^https:\/\/club\.example\.com\/sharing-[0-9a-f]{8}\.png$/);
      expect(tag(file, 'og:image:alt'), file).toBe(name === 'open' ? 'Meridian Nine. Golf Course Extension Road, Gurugram' : 'Meridian Nine. Opening April–May 2027');
      expect(tag(file, 'twitter:card'), file).toBe('summary_large_image');
    }
  });

  test('that picture is 1200 × 630, under 300 KB, and whole when an app cuts it to a square', async () => {
    const picture = await readFile(publishedFile(`full-${name}`, new URL(tag('index.html', 'og:image')!).pathname));
    expect(picture.byteLength).toBeLessThan(300_000);
    expect(await sharp(picture).metadata()).toMatchObject({ format: 'png', width: 1200, height: 630 });
    for (const left of [0, 915]) {
      const { channels } = await sharp(await sharp(picture).extract({ left, top: 26, width: 285, height: 578 }).toBuffer()).stats();
      expect(channels.map(({ min, max }) => [min, max]), 'only the green background').toEqual([[14, 14], [36, 36], [26, 26]]);
    }
  });

  test('the home page says who runs the club, without an address before it opens', () => {
    const [data, ...rest] = page(builds[name], 'index.html').querySelectorAll('script[type="application/ld+json"]');
    expect(rest).toEqual([]);
    expect(JSON.parse(data!.text)).toMatchObject({
      '@context': 'https://schema.org',
      name: 'Meridian Nine Mindsports',
      legalName: 'Meridian Nine Mindsports LLP',
      url: `${site}/`,
      logo: `${site}/apple-touch-icon.png`,
      email: 'hello@example.com',
    });
    if (name === 'waitlist') {
      expect(JSON.parse(data!.text)['@type']).toBe('Organization');
      expect(data!.text).not.toMatch(/address|geo|hours|road|street/i);
    } else {
      // An Organization can't have opening hours. A LocalBusiness is one that can.
      expect(JSON.parse(data!.text)).toMatchObject({
        '@type': 'LocalBusiness',
        address: { '@type': 'PostalAddress', streetAddress: '1 Made-up Street, Gurugram', addressCountry: 'IN' },
        hasMap: 'https://example.com/map',
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
            opens: '03:00',
            closes: '04:00',
          },
        ],
      });
    }
  });
});

describe('the videos on the home page', () => {
  /** Every published file with this in its name. */
  const published = async (build: string, name: string) => {
    const files: string[] = [];
    for await (const file of glob(`**/*${name}*`, { cwd: publishedFile(`full-${build}`) })) files.push(file);
    return files.sort();
  };

  test('stand in their own parts of the page, and any other before the questions', () => {
    const home = page(builds.open, 'index.html');
    expect(home.querySelectorAll('main > section').map(({ id }) => id)).toEqual(['hero', 'seat-fee', 'room', 'join', 'first-visit', 'videos', 'questions', 'closing']);
    const slots = (part: string) => home.querySelectorAll(`${part} figure`).map((slot) => [slot.querySelector('button')?.text.trim(), ...lines(slot.querySelector('figcaption'))]);
    expect(slots('#seat-fee')).toEqual([['Watch: Made-up video 1', 'Made-up video 1', '2 seconds']]);
    expect(slots('#first-visit')).toEqual([]);
    expect(slots('#videos')).toEqual([['Watch: Made-up video 3', 'Made-up video 3', '2 seconds']]);
  });

  test('that aren’t ready have a place with a drawn picture, which can’t be pressed', () => {
    const home = page(builds.places, 'index.html');
    expect(home.querySelectorAll('figure').map((slot) => lines(slot))).toEqual([
      ['Concept image', 'How the seat fee works', 'Video coming soon'],
      ['Concept image', 'Your first visit', 'Video coming soon'],
    ]);
    expect(home.querySelectorAll('video, figure button, figure a, figure [tabindex], #videos')).toEqual([]);
  });

  test('all go with one line in site.yaml', () => {
    const home = page(builds['no-videos'], 'index.html');
    expect(home.querySelectorAll('figure')).toEqual([]);
    expect(home.text).not.toMatch(/coming soon/i);
    expect(home.querySelectorAll('#seat-fee, #first-visit')).toHaveLength(2);
  });

  test('have a name, normal controls and captions, and wait for a tap', () => {
    const [video, other] = page(builds.open, 'index.html').querySelectorAll('video');
    expect(other?.getAttribute('src')).toBe(`${mediaAddress}/made-up-3-v1.mp4`);
    expect(video?.attributes).toMatchObject({
      'aria-label': 'Made-up video 1',
      src: `${mediaAddress}/seat-fee-v1.mp4`,
      controls: '',
      playsinline: '',
      preload: 'none',
    });
    const [track, ...rest] = video!.querySelectorAll('track');
    expect(rest).toEqual([]);
    expect(track?.attributes).toMatchObject({ kind: 'captions', srclang: 'en', label: 'English' });
    // It would make browsers fetch the captions before the tap.
    expect(track?.hasAttribute('default')).toBe(false);
    expect(builds.open?.files[track!.getAttribute('src')!.slice(1)]).toContain('You pay for time at the table.');
  });

  test('show a picture made for phones, whatever was put in the folder', async () => {
    const poster = page(builds.open, 'index.html').querySelector('#seat-fee video')?.getAttribute('poster') ?? '';
    expect(poster).toMatch(/^\/_astro\/seat-fee-v1\.[0-9a-f]{8}\.avif$/);
    const picture = await readFile(publishedFile('full-open', poster));
    expect(picture.byteLength).toBeLessThan(60_000);
    expect(await sharp(picture).metadata()).toMatchObject({ mediaType: 'image/avif', width: 720, height: 900 });
  });

  test('leave no trace while they are switched off', async () => {
    expect(await published('open', 'seat-fee-v1')).toHaveLength(2);
    expect(await published('open', 'made-up-2')).toEqual([]);
    expect(everything(builds.open)).not.toContain('Made-up video 2');

    const home = page(builds.waitlist, 'index.html');
    expect(home.querySelector('figure, video')).toBeNull();
    expect(home.text).not.toMatch(/coming soon|video/i);
    expect(await published('waitlist', 'made-up')).toEqual([]);
  });
});

describe('Cloudflare’s visitor counts', () => {
  test('are off until there is a token for them', () => {
    for (const name of ['waitlist', 'open', 'draft']) expect(everything(builds[name]), name).not.toMatch(/insights|counts visits/i);
  });

  test('then cover every page, and the privacy notice says so', () => {
    for (const file of everyPage) {
      const [script, ...rest] = page(builds.counted, file).querySelectorAll('script[src^="https://"]');
      expect(rest, file).toEqual([]);
      expect(script?.getAttribute('src'), file).toBe('https://static.cloudflareinsights.com/beacon.min.js');
      expect(script?.getAttribute('type'), file).toBe('module');
      expect(JSON.parse(script!.getAttribute('data-cf-beacon')!), file).toEqual({ token: '0123456789abcdef0123456789abcdef' });
    }
    expect(page(builds.counted, 'privacy.html').text).toContain('It also counts visits to each page, without cookies and without telling us who visited.');
  });
});

describe('the prices follow site.yaml (T15)', () => {
  test('in the numbers, the table, the comparison and the sentences', () => {
    const section = page(builds['other-prices'], 'index.html').querySelector('#seat-fee');
    expect(cells(section?.querySelector('table')).slice(1)).toEqual([
      ['1 hour', '₹900'],
      ['2 hours', '₹1,800'],
      ['4 hours', '₹3,600'],
      ['6 hours', '₹5,400'],
    ]);
    expect(lines(section!.querySelector('.rake')).join(' ')).toBe('What comes out of a ₹50,000 pot ₹0 Here ₹2,000 In a room that takes 4%, capped at ₹5,000');
    expect(lines(section!.querySelector('.price p')).join(' ')).toBe('₹900 for 60 minutes in your seat');
    expect(page(builds['other-prices'], 'faq.html').text).toContain('₹900 for each 60 minutes at the table.');
    expect(everything(builds['other-prices'])).not.toContain('₹650');
  });
});

describe('the public site once open', () => {
  const mapIn = (file: string) => page(builds.open, file).querySelector('main a[href="https://example.com/map"]')?.text;

  test('asks people to apply', () => {
    expect(pagesIn(builds.open)).toEqual(everyPage);
    expect(lines(page(builds.open, 'index.html').querySelector('#hero'))).toContain('Apply for membership');
    expect(page(builds.open, 'index.html').querySelector('#waitlist button[type="submit"]')?.text.trim()).toBe('Apply for membership');
  });

  test('gives the address, the hours and a link to the map, for members', () => {
    expect(cells(page(builds.open, 'index.html').querySelector('#room table')).slice(0, 3)).toEqual([
      ['Address', '1 Made-up Street, Gurugram Open the map'],
      ['Opening hours', 'Every day, 3 am to 4 am. For members only.'],
      ['Game', 'No-limit hold’em'],
    ]);
    expect(mapIn('index.html')).toBe('Open the map');

    const faq = lines(page(builds.open, 'faq.html').querySelector('main'));
    expect(faq).toEqual(expect.arrayContaining(['When are you open?', 'Every day, 3 am to 4 am. For members only.', 'Where is the club?', '1 Made-up Street, Gurugram']));
    expect(mapIn('faq.html')).toBe('Open the map');
  });

  test('gives the registration number on the legal page, and at the foot of every page', () => {
    expect(page(builds.open, 'legal.html').querySelector('main')?.text).toContain('Our registration number with the District Magistrate is MADE-UP-001.');
    for (const file of everyPage) expect(page(builds.open, file).querySelector('footer')?.text, file).toContain('District Magistrate registration number: MADE-UP-001.');
  });

  test('has nothing left over from before the opening', () => {
    for (const file of everyPage.filter((each) => each !== 'privacy.html')) {
      expect(page(builds.open, file).text, file).not.toMatch(/waitlist|April|before we open|plan to open|setting up/i);
      expect(page(builds.open, file).querySelector('meta[name="description"]')?.getAttribute('content') ?? '', file).not.toMatch(/waitlist|April|being set up/i);
    }
  });

  test('has the same privacy notice as before, so that its number still says which words someone saw', () => {
    const [before, after] = [builds.waitlist, builds.open].map((build) => lines(page(build, 'privacy.html').querySelector('main')));
    expect(before?.join('\n')).toContain('join the waitlist or apply for membership');
    expect(after).toEqual(before);
  });
});

describe('the draft the club looks at', () => {
  test('has every page, while the public site is still locked', () => {
    expect(pagesIn(builds.draft)).toEqual(everyPage);
  });

  test('shows a new video, and may load it, so that someone can watch it before it goes online', () => {
    expect(page(builds.draft, 'index.html').querySelectorAll('#videos video').map((video) => video.getAttribute('src'))).toEqual([`${mediaAddress}/made-up-1-v1.mp4`]);
    expect(builds.draft?.files._headers).toContain(`media-src 'self' ${mediaAddress};`);
  });

  test('says on every page that it is a draft, and keeps search engines away', () => {
    for (const file of everyPage) {
      const draft = page(builds.draft, file);
      expect(draft.querySelector('.draft')?.text, file).toContain('Draft for review');
      expect(draft.querySelector('meta[name="robots"]')?.getAttribute('content'), file).toBe('noindex');
    }
  });

  test('gives search engines and shared links nothing', () => {
    expect(Object.keys(builds.draft?.files ?? {}).filter((path) => /robots|sitemap/.test(path))).toEqual([]);
    expect(everything(builds.draft)).not.toMatch(/canonical|og:|ld\+json/);
  });

  test('shows the open questions', () => {
    const marks = pagesIn(builds.draft).flatMap((file) => page(builds.draft, file).querySelectorAll('mark').map((mark) => mark.text));
    expect(marks).toEqual(expect.arrayContaining(['[[Q4: how a part-used block is charged]]', '[[Q10: are beginners welcome?]]', '[[Q15: contact email]]']));
  });
});

describe('the copy that opens without the internet', () => {
  test('has every page, and says on each that it is a draft', () => {
    expect(pagesIn(builds.offline)).toEqual(everyPage);
    for (const file of everyPage) expect(page(builds.offline, file).querySelector('.draft')?.text, file).toContain('Draft for review');
  });

  test('has a form that sends nothing, even without its script', () => {
    const form = page(builds.offline, 'index.html').querySelector('form');
    // "dialog" leaves the button with nothing to do.
    expect([form?.getAttribute('method'), form?.getAttribute('action')]).toEqual(['dialog', undefined]);
    expect(everything(builds.offline)).not.toMatch(/api\/waitlist/);
  });

  test('asks the internet for nothing: no bot check, pixel, visitor counts or video', () => {
    const html = pagesIn(builds.offline).map((file) => builds.offline?.files[file]).join('\n');
    const used = Object.entries(builds.offline?.files ?? {}).filter(([file]) => html.includes(file) || file.endsWith('.css'));
    expect(used.length).toBeGreaterThan(5);
    // An SVG picture names its own format like an address. Nothing loads it.
    for (const [file, text] of used) expect(text.replaceAll('xmlns="http://www.w3.org/2000/svg"', ''), file).not.toMatch(/https?:\/\//);
    expect(html).not.toMatch(/<video|data-pixel|beacon/);
  });

  test('has the place of a video that isn’t ready, because it needs no internet', () => {
    expect(page(builds.offline, 'index.html').querySelectorAll('figure').map((slot) => lines(slot).at(-1))).toEqual(['Video coming soon']);
  });

  test('leads to the two pages that nobody reaches by a link on the real site', () => {
    const links = page(builds.offline, 'index.html').querySelectorAll('form a').map((link) => link.getAttribute('href'));
    expect(links).toEqual(expect.arrayContaining(['/welcome', '/404']));
    for (const name of ['waitlist', 'open', 'draft']) expect(page(builds[name], 'index.html').querySelectorAll('a[href="/welcome"], a[href="/404"]'), name).toEqual([]);
  });
});

describe.each(['waitlist', 'open', 'draft', 'offline'])('every link in the %s build', (name) => {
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
