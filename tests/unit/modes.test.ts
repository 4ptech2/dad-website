import { glob } from 'node:fs/promises';
import { parse } from 'node-html-parser';
import { beforeAll, describe, expect, test } from 'vitest';
import { type Build, buildSite, publishedFile } from '../support/build.ts';
import { keepsEmails, lines, ownNotes, page } from '../support/read-page.ts';
import { readyForOpen, readyForWaitlist, settings } from '../support/settings.ts';
import { mediaAddress, withVideos } from '../support/videos.ts';

/** The lines a visitor reads on a built page. */
const read = (build: Build | undefined, file: string) => lines(page(build, file).querySelector('body'));

const builds: Record<string, Build> = {};

beforeAll(async () => {
  const wanted = {
    'locked-blank': settings({ mode: 'locked' }),
    'locked-filled': settings({ ...readyForOpen, media: mediaAddress, mode: 'locked' }),
    'paused-blank': settings({ mode: 'paused' }),
    'paused-filled': settings({ ...readyForOpen, media: mediaAddress, mode: 'paused' }),
    'waitlist-blank': settings({ mode: 'waitlist' }),
    'open-blank': settings({ mode: 'open' }),
  };
  const broken = Object.fromEntries(['home.yaml', 'form.yaml', 'faq.yaml', 'videos.yaml', 'pages/legal.md'].map((name) => [`src/content/${name}`, '{broken']));
  // Switched on in every one of these, to prove that a locked or paused site gives nothing of it away.
  const video = await withVideos([{}]);
  const noPicture = { 'src/content/videos.yaml': video['src/content/videos.yaml']! };
  await Promise.all([
    ...Object.entries(wanted).map(async ([name, siteYaml]) => {
      builds[name] = await buildSite(`unit-${name}`, siteYaml, 'public', video);
    }),
    buildSite('unit-paused-slips', settings({ mode: 'paused', media: mediaAddress }), 'public', broken).then((build) => {
      builds['paused-slips'] = build;
    }),
    buildSite('unit-waitlist-video', settings({ ...readyForWaitlist, media: mediaAddress }), 'public', noPicture).then((build) => {
      builds['waitlist-video'] = build;
    }),
  ]);
}, 180_000);

describe('what visitors read', () => {
  test('locked, with no email yet', () => {
    expect(read(builds['locked-blank'], 'index.html')).toEqual([
      'Meridian Nine Mindsports',
      'Opening in Gurugram, April–May 2027.',
    ]);
  });

  test('locked, with an email', () => {
    expect(read(builds['locked-filled'], 'index.html')).toEqual([
      'Meridian Nine Mindsports',
      'Opening in Gurugram, April–May 2027.',
      'hello@example.com',
    ]);
  });

  test('paused, with no email: no offer to delete details that nobody could take up', () => {
    expect(read(builds['paused-blank'], 'index.html')).toEqual([
      'Meridian Nine Mindsports',
      'Our website is paused for now.',
      'Privacy notice',
    ]);
  });

  test('paused, with an email', () => {
    expect(read(builds['paused-filled'], 'index.html')).toEqual([
      'Meridian Nine Mindsports',
      'Our website is paused for now.',
      'If you’re on our waitlist, you can ask us to delete your details at any time:',
      'hello@example.com',
      'Privacy notice',
    ]);
  });

  test('a page that does not exist, with a way home', () => {
    expect(read(builds['locked-blank'], '404.html')).toEqual(['Meridian Nine Mindsports', 'Page not found', 'Go to the home page']);
    const links = parse(builds['locked-blank']?.files['404.html'] ?? '').querySelectorAll('a').map((link) => link.getAttribute('href'));
    expect(links).toEqual(['/', '/']);
  });
});

describe.each([
  ['locked-blank', ['404.html', 'index.html']],
  ['locked-filled', ['404.html', 'index.html']],
  // People on the list can still read what happens to their details.
  ['paused-blank', ['404.html', 'index.html', 'privacy.html']],
  ['paused-filled', ['404.html', 'index.html', 'privacy.html']],
])('%s', (name, wanted) => {
  test('builds (T17)', () => {
    expect(builds[name]?.log).toContain('Complete!');
    expect(builds[name]?.ok).toBe(true);
  });

  test('has these pages and no others, and asks search engines to stay away', () => {
    const pages = Object.entries(builds[name]?.files ?? {}).filter(([path]) => path.endsWith('.html'));
    expect(pages.map(([path]) => path).sort()).toEqual(wanted);
    for (const [path, html] of pages) {
      const robots = parse(html).querySelector('meta[name="robots"]')?.getAttribute('content');
      expect(robots, path).toBe('noindex');
    }
  });

  test('publishes nothing of a video, not even under a name that has to be guessed', async () => {
    const files: string[] = [];
    for await (const file of glob('**/*.*', { cwd: publishedFile(`unit-${name}`) })) files.push(file);
    expect(files).toContain('index.html');
    expect(files.filter((file) => /made-up|\.vtt$|\.avif$|\.mp4$/.test(file))).toEqual([]);
    // Phones ask for the icon by themselves, and it is a spade.
    expect(files.filter((file) => /icon/.test(file))).toEqual([]);
  });

  test('gives search engines and shared links nothing', () => {
    // Without a robots.txt they can read the pages, and find out there that they should stay away.
    expect(Object.keys(builds[name]?.files ?? {}).filter((path) => /robots|sitemap/.test(path))).toEqual([]);
    expect(Object.values(builds[name]?.files ?? {}).join('\n')).not.toMatch(/canonical|og:|ld\+json/);
  });

  test('mentions no poker, fees or form, even in the page source (T17)', () => {
    const everything = Object.values(builds[name]?.files ?? {}).join('\n');
    expect(everything).not.toBe('');
    expect(everything).not.toMatch(/poker|rummy|hold.em|blinds|buy-?in|\brake\b|\bfees?\b|₹|<form|<input|spade|\bcards?\b|<nav/i);
  });

  test('tells Cloudflare to leave email addresses as they are', () => {
    for (const file of wanted) expect(keepsEmails(builds[name]!.files[file]!), file).toBe(true);
  });

  test('keeps our own notes out of the page source', () => {
    for (const [path, text] of Object.entries(builds[name]?.files ?? {})) expect(ownNotes(text), path).toEqual([]);
  });

  test('gives away nothing that was filled in early (T18)', () => {
    const everything = Object.values(builds[name]?.files ?? {}).join('\n');
    expect(everything).not.toBe('');
    expect(everything).not.toMatch(/made-up/i);
  });
});

test('the privacy notice stays up while paused, and leads to no page that is gone', () => {
  for (const name of ['paused-blank', 'paused-filled']) {
    const privacy = page(builds[name], 'privacy.html');
    expect(lines(privacy.querySelector('main'))[0], name).toBe('Privacy notice');
    const inside = privacy.querySelectorAll('a').map((link) => link.getAttribute('href') ?? '').filter((href) => !href.startsWith('mailto:'));
    expect(inside, name).toEqual(['/']);
  }
});

test('a slip in the other words never holds up a pause', () => {
  expect(builds['paused-slips']?.log).toContain('Complete!');
  expect(builds['paused-slips']?.ok).toBe(true);
});

describe('a public mode', () => {
  test('does not build with a video that would not work', () => {
    expect(builds['waitlist-video']?.ok).toBe(false);
    expect(builds['waitlist-video']?.log).toContain('The videos can’t go online yet:');
    expect(builds['waitlist-video']?.log).toMatch(/src\/content\/videos\.yaml, line \d+, 1\.poster: There is no file with this name/);
  });

  test('waitlist does not build without approvals (T16)', () => {
    expect(builds['waitlist-blank']?.ok).toBe(false);
    expect(builds['waitlist-blank']?.log).toContain('approvals.legalCopy: The lawyer has not approved the public copy.');
  });

  test('open does not build without a registration number, address, map and hours (T16)', () => {
    expect(builds['open-blank']?.ok).toBe(false);
    expect(builds['open-blank']?.log).toContain('legal.dmRegistration: No District Magistrate registration number.');
    expect(builds['open-blank']?.log).toContain('venue: Address, map link and hours are required.');
  });
});
