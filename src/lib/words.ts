import type { Fact, Facts } from './facts.ts';

// The rules the content files follow, one line of text at a time:
//   {seat fee}         is filled in from site.yaml, so a price or a date is changed once, there.
//   {before opening}   at the start of a line shows it only until the club opens. {once open} is the opposite.
//   [[Q4: a question]] is still open. The preview shows it. The public site leaves the whole line out.

const FACT = /\{([^{}\n]*)\}( *)/g;
const QUESTION = /\[\[([^\]\n]*)(\]\])?/g;

/** Fills in the facts, and drops the lines that shouldn't show. */
export function fillIn(text: string, facts: Facts, { draft }: { draft: boolean }): string {
  return text
    .split('\n')
    .map((line) => fillLine(line, facts))
    .filter((line): line is string => line !== null && (draft || !line.includes('[[')))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Every question still open, with the line it is on, counting from 1. */
export function openQuestions(text: string, facts: Facts): { line: number; question: string }[] {
  return text.split('\n').flatMap((line, i) =>
    [...(fillLine(line, facts) ?? '').matchAll(QUESTION)].map(([, question = '']) => ({ line: i + 1, question: question.trim() })),
  );
}

/** Slips in the brackets, line by line: a name that isn't a fact, or a question that is never closed. */
export function bracketSlips(text: string, facts: Facts): { line: number; message: string }[] {
  return text.split('\n').flatMap((line, i) => {
    const messages = [...line.matchAll(FACT)]
      .filter(([, name = '']) => find(name, facts) === undefined)
      .map(([, name]) => `{${name}} isn’t one of the names that can be filled in. Check the spelling.`);
    if (line.split('[[').length !== line.split(']]').length) {
      messages.push(line.includes('[[') ? 'This line has [[ but no ]]. Put both, or neither.' : 'This line has ]] but no [[. Put both, or neither.');
    }
    return messages.map((message) => ({ line: i + 1, message }));
  });
}

/** A line with its facts filled in, or null if one of them doesn't apply. */
function fillLine(line: string, facts: Facts): string | null {
  let applies = true;
  const filled = line.replace(FACT, (_, name: string, spaces: string) => {
    const fact = find(name, facts);
    if (fact === undefined) throw new Error(`There is no fact called {${name}}.`);
    if (fact === null) applies = false;
    if (fact === null || fact === '') return '';
    return (typeof fact === 'string' ? fact : `[[${fact.question}]]`) + spaces;
  });
  return applies ? filled : null;
}

/** {Tables} is the fact {tables} with a capital, for the start of a sentence. */
function find(name: string, facts: Facts): Fact | undefined {
  if (Object.hasOwn(facts, name)) return facts[name];
  const small = name.charAt(0).toLowerCase() + name.slice(1);
  if (!Object.hasOwn(facts, small)) return undefined;
  const fact = facts[small];
  return typeof fact === 'string' ? fact.charAt(0).toUpperCase() + fact.slice(1) : fact;
}
