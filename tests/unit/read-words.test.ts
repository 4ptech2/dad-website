import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { readFaq, readForm, readHome, readPage, readVideos } from '../../src/lib/read-words.ts';
import { describeProblems } from '../../src/lib/read-yaml.ts';

const content = (name: string) => readFileSync(new URL(`../../src/content/${name}`, import.meta.url), 'utf8');

test('the real files can be read', () => {
  expect(readHome(content('home.yaml')).problems).toEqual([]);
  expect(readForm(content('form.yaml')).problems).toEqual([]);
  expect(readFaq(content('faq.yaml')).problems).toEqual([]);
  expect(readVideos(content('videos.yaml')).problems).toEqual([]);
  for (const page of ['legal', 'privacy', 'responsible-play', 'terms']) {
    expect(readPage(content(`pages/${page}.md`)).problems, page).toEqual([]);
  }
});

test('an answer keeps its lines, so that one of them can be left out', () => {
  const text = '- question: Do you serve alcohol?\n  answer: |-\n    No.\n    [[Q12: what is served?]]\n';
  expect(readFaq(text).value).toEqual([{ question: 'Do you serve alcohol?', home: false, law: false, answer: 'No.\n[[Q12: what is served?]]' }]);
});

describe('a slip is reported on its own line, in plain words', () => {
  test.each([
    [
      'an answer on the same line, starting with a curly bracket',
      '- question: What does it cost?\n  answer: {seat fee}\n',
      { line: 2, setting: '1.answer', message: 'Put the words on the next line, with “|-” after the colon.' },
    ],
    [
      'an answer that is only a number',
      '- question: One?\n  answer: Yes\n- question: How many tables?\n  answer: 6\n',
      { line: 4, setting: '2.answer', message: 'Put the words on the next line, with “|-” after the colon.' },
    ],
    [
      'an empty answer',
      '- question: What does it cost?\n  answer:\n',
      { line: 2, setting: '1.answer', message: 'This can’t be left empty.' },
    ],
    [
      'no answer at all',
      '- question: One?\n  answer: Yes\n\n- question: What does it cost?\n',
      { line: 4, setting: '2.answer', message: 'This line is missing. Put it back.' },
    ],
    [
      'a name that is spelt wrong',
      '- question: One?\n  hoem: true\n  answer: Yes\n',
      { line: 2, setting: '1.hoem', message: 'This name isn’t used here. Check the spelling.' },
    ],
  ])('%s', (_, text, problem) => {
    expect(readFaq(text)).toEqual({ value: null, problems: [problem] });
  });

  test('words with a colon in them, on the same line', () => {
    const { value, problems } = readFaq('- question: What does it cost?\n  answer: Two things: a seat fee and a buy-in.\n');
    expect(value).toBeNull();
    expect(problems[0]?.line).toBe(2);
    expect(problems[0]?.message).toContain('Put the words on the line below, with “|-” after the colon.');
  });

  test('a list of problems names the file', () => {
    const { problems } = readFaq('- question: What does it cost?\n  answer:\n');
    expect(describeProblems(problems, 'src/content/faq.yaml')).toBe(
      'src/content/faq.yaml needs fixing before the site can be built:\n  Line 2, 1.answer: This can’t be left empty.',
    );
  });
});

describe('a Markdown page', () => {
  test('gives its details, its heading and its words, and where the words start', () => {
    expect(readPage('---\ndescription: Some words.\nversion: 3\n---\n\n# Title\n\nText.\n').value).toEqual({
      description: 'Some words.',
      version: 3,
      title: 'Title',
      text: 'Text.',
    });
  });

  test('works when the file was saved by Windows', () => {
    expect(readPage('---\r\ndescription: Some words.\r\n---\r\n\r\n# Title\r\n\r\nOne.\r\nTwo.\r\n').value).toEqual({
      description: 'Some words.',
      title: 'Title',
      text: 'One.\nTwo.',
    });
  });

  test('needs its lines at the top, and a heading', () => {
    expect(readPage('# Title\n\nText.\n').problems).toEqual([
      { line: 1, setting: '', message: 'The page should start with a line of ---, then “description:”, then another line of ---.' },
    ]);
    expect(readPage('---\ndescription: Some words.\n---\n\nText.\n').problems).toEqual([
      { line: 5, setting: '', message: 'The page needs a heading here: # and a space, then the words.' },
    ]);
  });

  test('reports a slip at the top by its real place in the file', () => {
    expect(readPage('---\nversion: 3\ndescription:\n---\n\n# Title\n').problems).toEqual([
      { line: 3, setting: 'description', message: 'This can’t be left empty.' },
    ]);
  });
});

test('a video from before the places, with “show: true”, gets a message that names the three choices', () => {
  const { value, problems } = readVideos(content('videos.yaml').replace('show: place', 'show: true'));
  expect(value).toBeNull();
  expect(problems).toEqual([expect.objectContaining({ setting: '1.show', message: 'This should be nothing, place or video.' })]);
});
