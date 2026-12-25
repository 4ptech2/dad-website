import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { runScript } from '../support/run-script.ts';
import { readyForOpen, readyForWaitlist, settings } from '../support/settings.ts';

const content = new URL('../../src/content/', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, content), 'utf8');

/** The real words, with other settings and any file changed for the test. */
function check(changes: Record<string, string> = {}, siteYaml = settings(), environment?: Record<string, string>) {
  const names = ['home.yaml', 'form.yaml', 'faq.yaml', 'videos.yaml', ...readdirSync(new URL('pages/', content)).map((name) => `pages/${name}`)];
  const files = Object.fromEntries(names.map((name) => [`src/content/${name}`, read(name)]));
  return runScript('check-words.mjs', { ...files, 'src/content/site.yaml': siteYaml, ...changes }, environment);
}

test('the real words pass, and the open questions are listed by file and line', () => {
  const { status, stdout, stderr } = check();
  expect(stderr).toBe('');
  expect(status).toBe(0);
  const line = read('home.yaml').split('\n').findIndex((each) => each.includes('[[Q4:')) + 1;
  expect(stdout).toContain(`src/content/home.yaml, line ${line}: Q4: how a part-used block is charged`);
  expect(stdout).toContain('Q15: contact email');
});

test('a question that has been answered is no longer listed', () => {
  const { stdout } = check({}, settings(readyForWaitlist));
  expect(stdout).not.toContain('Q15: contact email');
});

test('notes at the top of a file are not mistaken for words', () => {
  expect(check({ 'src/content/faq.yaml': `# {anything} and [[anything]]\n${read('faq.yaml')}` }).status).toBe(0);
});

describe('a question for the lawyer', () => {
  // The words with every one of them answered, whatever the real ones say today.
  const answered = Object.fromEntries(
    readdirSync(new URL('pages/', content)).map((name) => [`src/content/pages/${name}`, read(`pages/${name}`).replace(/^.*\[\[lawyer:.*\n/gm, '')]),
  );
  const terms = 'src/content/pages/terms.md';
  const asking = (question: string) => ({ ...answered, [terms]: `${answered[terms]}${question}\n` });
  const line = answered[terms]!.split('\n').length;

  test.each([
    ['waitlist', readyForWaitlist],
    ['open', readyForOpen],
  ])('holds back "%s", even when the approvals are filled in', (_, ready) => {
    expect(check(answered, settings(ready)).status).toBe(0);
    const { status, stderr } = check(asking('[[lawyer: is this right?]]'), settings(ready));
    expect(status).toBe(1);
    expect(stderr).toBe(
      `${terms} needs fixing before the site can be built:\n  Line ${line}: The lawyer hasn’t answered this yet: is this right? Once they have, put their answer here or take the line out.\n`,
    );
  });

  test('is marked beside its line on GitHub', () => {
    const { stdout } = check(asking('[[lawyer: is this right?]]'), settings(readyForWaitlist), { GITHUB_ACTIONS: 'true' });
    expect(stdout).toContain(`::error file=${terms},line=${line},`);
  });

  test('about the time after the opening doesn’t hold back the waitlist', () => {
    const later = asking('{once open} [[lawyer: is this right?]]');
    expect(check(later, settings(readyForWaitlist)).status).toBe(0);
    expect(check(later, settings(readyForOpen)).status).toBe(1);
  });

  test('is only listed while the site is locked, and never holds up a pause', () => {
    const { status, stdout } = check(asking('[[lawyer: is this right?]]'));
    expect(status).toBe(0);
    expect(stdout).toContain(`${terms}, line ${line}: lawyer: is this right?`);
    expect(check(asking('[[lawyer: is this right?]]'), settings({ ...readyForOpen, mode: 'paused' })).status).toBe(0);
  });
});

describe('a slip stops the check, and says where it is', () => {
  const broken = { 'src/content/faq.yaml': '- question: What does it cost?\n  answer: |-\n    One seat costs {seat fe}.\n' };

  test('a name in curly brackets that does not exist', () => {
    const { status, stderr } = check(broken);
    expect(status).toBe(1);
    expect(stderr).toContain('src/content/faq.yaml needs fixing before the site can be built:');
    expect(stderr).toContain('Line 3: {seat fe} isn’t one of the names that can be filled in. Check the spelling.');
  });

  test('a file that breaks its own rules', () => {
    const { status, stderr } = check({ 'src/content/faq.yaml': '- question: What does it cost?\n' });
    expect(status).toBe(1);
    expect(stderr).toContain('Line 1, 1.answer: This line is missing. Put it back.');
  });

  test('square brackets that are never closed', () => {
    const { status, stderr } = check({ 'src/content/faq.yaml': '- question: What does it cost?\n  answer: |-\n    [[Q5: GST\n' });
    expect(status).toBe(1);
    expect(stderr).toContain('Line 3: This line has [[ but no ]]. Put both, or neither.');
  });

  test('it is also shown beside the line on GitHub', () => {
    const { stdout } = check(broken, settings(), { GITHUB_ACTIONS: 'true' });
    expect(stdout).toContain('::error file=src/content/faq.yaml,line=3');
  });

  test('but it never holds up an emergency pause', () => {
    const { status, stderr } = check(broken, settings({ mode: 'paused' }));
    expect(status).toBe(0);
    expect(stderr).toContain('Line 3: {seat fe}');
  });
});
