// The guides in docs/ name files, buttons and settings. When one of those changes, the guide has to follow.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { parse } from 'yaml';
import { ours } from '../../offline/copy.ts';
import { openingHours } from '../../src/lib/opening-hours.ts';
import { statuses, statusName } from '../../src/lib/statuses.ts';

const project = fileURLToPath(new URL('../../', import.meta.url));
const read = (path: string) => readFileSync(join(project, path), 'utf8');
const guides = readdirSync(join(project, 'docs')).filter((name) => name.endsWith('.md'));
const onGitHub = 'https://github.com/4ptech2/dad-website/';

/** The text without its code blocks, where a bracket or a star is only an example. */
const prose = (guide: string) => read(`docs/${guide}`).replaceAll(/^( *)```.*?^\1```$/gms, '');
const links = (guide: string) => [...prose(guide).matchAll(/\[(?<text>[^\]]+)\]\((?<target>[^)\s]+)\)/g)].map(({ groups }) => groups as { text: string; target: string });
const pictures = (guide: string) => [...prose(guide).matchAll(/<img [^>]*>/g)].map(([tag]) => ({ tag, file: /src="([^"]+)"/.exec(tag)?.[1] ?? '' }));

/** GitHub turns "## 9. When something breaks" into #9-when-something-breaks. */
const anchors = (guide: string) =>
  [...prose(guide).matchAll(/^#+ (.+)$/gm)].map(([, title = '']) =>
    title
      .toLowerCase()
      .replaceAll(/[^\p{L}\p{N}\s_-]/gu, '')
      .replaceAll(' ', '-'),
  );

/** One chapter of the runbook, without its title. */
const chapter = (title: string) => prose('RUNBOOK.md').split(/^## /m).find((part) => part.startsWith(title))?.slice(title.length) ?? '';
const namesIn = (text: string) => [...text.matchAll(/\*\*(.+?)\*\*/g)].map(([, name = '']) => name);

type Workflow = { name: string; on: string | Record<string, { inputs?: Record<string, { description: string }> } | null> };
const workflow = (file: string) => parse(read(`.github/workflows/${file}`)) as Workflow;

test.each(guides)('every link inside %s goes somewhere', (guide) => {
  const broken = links(guide)
    .filter(({ target }) => !/^(https?|mailto):/.test(target))
    .filter(({ target }) => {
      const [file = '', part] = target.split('#');
      if (file && !existsSync(join(project, 'docs', file))) return true;
      return part !== undefined && !anchors(file || guide).includes(part);
    });
  expect(broken).toEqual([]);
});

test.each(guides)('every picture in %s is there, and is described', (guide) => {
  for (const { tag, file } of pictures(guide)) {
    expect(existsSync(join(project, 'docs', file)), file).toBe(true);
    expect(tag).toMatch(/ alt="[^"]{20,}"/);
    expect(tag).toMatch(/ width="\d+"/); // so that a sharp picture isn't shown at twice its size
  }
});

test.each(guides)('every link in %s to this project on GitHub opens something that exists', (guide) => {
  for (const { text, target } of links(guide).filter(({ target }) => target.startsWith(onGitHub))) {
    const [, kind, path = ''] = /^(actions\/workflows|edit\/main|pull)\/(.+)$/.exec(target.slice(onGitHub.length)) ?? [];
    if (kind === 'actions/workflows') {
      const { name, on } = workflow(path);
      expect(text).toBe(name);
      expect(on === 'workflow_dispatch' || Object.keys(on).includes('workflow_dispatch'), `${path} has a Run workflow button`).toBe(true);
    } else if (kind === 'edit/main') {
      expect(existsSync(join(project, path)), path).toBe(true);
    } else if (kind === 'pull') {
      expect(path).toMatch(/^\d+$/); // GitHub keeps every pull request, also a closed one
    } else {
      expect(['pulls', 'pulls?q=is%3Apr+is%3Amerged', 'actions']).toContain(target.slice(onGitHub.length));
    }
  }
});

test('the first page people see on GitHub leads to every guide', () => {
  const targets = [...read('README.md').matchAll(/\]\(docs\/([\w-]+\.md)(?:#([\w-]+))?\)/g)];
  expect([...new Set(targets.map(([, file]) => file))].sort()).toEqual(guides);
  for (const [, file = '', part] of targets) if (part) expect(anchors(file)).toContain(part);
});

test('the runbook has a chapter for everything the brief asks for', () => {
  const chapters = [...prose('RUNBOOK.md').matchAll(/^## (\d+)\. /gm)].map(([, number]) => Number(number));
  expect(chapters).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); // the last one is the logo
});

test('the setup guide has the hearing to wait for, and the note for ad review word for word', () => {
  const brief = read('docs/BRIEF.md');
  const note = /note ready for ad review: "([^"]+)"/.exec(brief)?.[1];
  const hearing = /Outcome of the (.+?) hearing checked/.exec(brief)?.[1];
  for (const needed of [note, hearing]) expect(prose('SETUP.md')).toContain(needed);
});

test('every button the runbook names in the admin is there', () => {
  const admin = [read('src/routes/admin.astro'), read('src/components/AdminPerson.astro'), ...statuses.map(statusName)].join('\n');
  const names = [...namesIn(chapter('5.')), ...namesIn(chapter('6.'))];
  expect(names.length).toBeGreaterThan(5);
  expect(names.filter((name) => !admin.includes(name))).toEqual([]);
});

test('the runbook asks for videos that the checks accept', () => {
  const asked = chapter('2.');
  const check = read('scripts/check-media.mjs') + read('src/lib/videos.ts');
  for (const limit of ['720 × 900', '1080 × 1350', '10 MB', 'H.264', 'AAC', 'fast start']) {
    expect(asked).toContain(limit);
    expect(check, limit).toContain(limit);
  }
});

test('the runbook shows how to write the hours, and search engines can read every example', () => {
  const [, given = ''] = /hours: "(.+)"/.exec(read('docs/RUNBOOK.md')) ?? [];
  const inText = [...chapter('3.').matchAll(/`([^`]+)`/g)].map(([, text = '']) => text).filter((text) => /day/i.test(text));
  const examples = [given, ...inText];
  expect(examples.length).toBeGreaterThan(1);
  for (const example of examples) expect(openingHours(example), example).not.toBeNull();
});

test('the runbook quotes the tick box that brings the site back', () => {
  const { on } = workflow('resume.yml');
  const agreed = typeof on === 'object' && on.workflow_dispatch?.inputs?.agreed?.description;
  expect(chapter('1.')).toContain(`**${String(agreed)}**`);
});

/** ["venue.address", "venue.hours"] and so on. A list or a filled-in approval counts as one setting. */
const settingsIn = (value: unknown, path: string[] = []): string[] =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && path[0] !== 'approvals'
    ? Object.entries(value).flatMap(([key, inner]) => settingsIn(inner, [...path, key]))
    : [path.join('.')];

test('every setting the guides tell people to change exists', () => {
  const site = parse(read('src/content/site.yaml')) as Record<string, unknown>;
  const known = [...settingsIn(site), ...Object.keys(site.approvals as object).map((name) => `approvals.${name}`)];
  const examples = ['RUNBOOK.md', 'SETUP.md']
    .flatMap((guide) => [...read(`docs/${guide}`).matchAll(/^( *)```yaml\n(.*?)^\1```$/gms)])
    .map(([, , text = '']) => parse(text) as Record<string, unknown>);
  expect(examples.length).toBeGreaterThan(2);
  for (const example of examples) {
    const { approvals, ...rest } = example as { approvals?: object };
    for (const name of [...settingsIn(rest), ...Object.keys(approvals ?? {}).map((each) => `approvals.${each}`)].filter(Boolean)) expect(known).toContain(name);
  }

  const everyLine = ['site.yaml', 'faq.yaml', 'home.yaml', 'form.yaml', 'videos.yaml', 'pages/privacy.md'].map((file) => read(`src/content/${file}`)).join('\n');
  const named = [...prose('RUNBOOK.md').matchAll(/`(\w+:)`/g)].map(([, name = '']) => name);
  expect(named.length).toBeGreaterThan(5);
  for (const name of named) expect(everyLine, name).toMatch(new RegExp(`^[\\s-]*${name}`, 'm'));
});

test('the commands in the runbook find someone who was deleted by accident, and nobody else', () => {
  const list = new DatabaseSync(':memory:');
  list.exec(read('migrations/0001_applications.sql'));
  list.exec(read('scripts/preview-people.sql'));
  // Dev is on the list twice, and only one of those entries stands in the record.
  const dev = ['00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000007'];
  list.exec(`INSERT INTO admin_events (at, actor, action, application_id) VALUES
    ('2027-03-01T09:40:00.000Z', 'admin@example.com', 'view', '${dev[1]}'),
    ('2027-03-01T09:41:00.000Z', 'admin@example.com', 'erase', '${dev[1]}')`);
  // Someone joined while the list was back in the past.
  const asha = '00000000-0000-4000-8000-000000000001';
  list.exec(`UPDATE applications SET created_at = '2027-03-01T11:00:00.000Z' WHERE id = '${asha}'`);

  const ask = (words: string, filledIn: Record<string, string> = {}) => {
    const [, sql = ''] = [...read('docs/RUNBOOK.md').matchAll(/--sql "([^"]+)"/g)].find(([, statement = '']) => statement.includes(words)) ?? [];
    return list.prepare(sql.replaceAll(/<(\w+)>/g, (gap, name: string) => filledIn[name] ?? gap)).all();
  };
  expect(ask('admin_events')).toEqual([{ at: '2027-03-01T09:41:00.000Z', actor: 'admin@example.com', application_id: dev[1] }]);
  const copied = ask('FROM applications', { MOMENT: '2027-03-01T09:40:30Z', application_id: dev[1]! });
  expect(copied.map(({ id }) => id).sort()).toEqual([asha, ...dev]);
});

test('the message about the offline copy names what is in the zip', () => {
  const guide = read('docs/OFFLINE-COPY.md');
  const [, message = ''] = /^```text\n(.+?)^```$/ms.exec(guide) ?? [];
  expect(message).toContain(`/raw/downloads/downloads/${ours.slug}-Offline-v3-05-01-2027.zip\nThis is version 3, built 05-01-2027.`);
  expect(message).toContain(`Delete the old ${ours.slug}-Offline folder.`);
  expect(message).toContain(`Double-click Start ${ours.name} (Windows).`);
  expect(message).toContain(`type localhost:${ours.port}.`);
  expect(guide).toContain('This offline copy can’t save entries.');

  const { scripts } = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
  for (const [, name = ''] of guide.matchAll(/npm run ([\w:-]+)/g)) expect(Object.keys(scripts)).toContain(name);
  const files = [...guide.matchAll(/`(offline\/[\w./-]+)`/g)].map(([, file = '']) => file);
  expect(files.length).toBeGreaterThan(5);
  for (const file of files) expect(existsSync(join(project, file)), file).toBe(true);
});

test('the table of tests has every test in the brief, word for word, and names one that covers it', () => {
  const inTheBrief = [...read('docs/BRIEF.md').matchAll(/^\| (T\d+) \| (.+) \|$/gm)].map(([, id, words]) => [id, words]);
  const rows = [...read('docs/TESTS.md').matchAll(/^\| (T\d+) \| (.+?) \| (Passed|Waiting) \| (.+) \|$/gm)];
  expect(rows.map(([, id, words]) => [id, words])).toEqual(inTheBrief);

  for (const [, id, , result, evidence = ''] of rows) {
    if (result === 'Waiting') continue;
    // Each test says its own number, like "(T3)", so that the table can't name one that covers something else.
    const files = [...evidence.matchAll(/\]\(\.\.\/([^)]+)\)/g)].map(([, file = '']) => read(file));
    expect(files.join('\n'), id).toMatch(new RegExp(`\\b${id}\\b`));
  }
});
