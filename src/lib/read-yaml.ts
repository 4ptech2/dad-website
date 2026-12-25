import type { z } from 'astro/zod';
import { type Document, isMap, isScalar, isSeq, LineCounter, type Node, parseDocument } from 'yaml';

export type Problem = { line: number; setting: string; message: string };
export type Reading<T> = { value: T; problems: [] } | { value: null; problems: Problem[] };

export type Rules<T> = {
  schema: z.ZodType<T>;
  /** Plain words for the slips people make. A rule with its own wording in the schema keeps it. */
  explain: z.core.$ZodErrorMap;
  /** What to check when the file itself makes no sense. */
  unreadable: string;
};

/**
 * Reads a YAML file and checks it. Messages never repeat what was typed: they end up in build logs,
 * and some settings are names, numbers or email addresses.
 */
export function readYaml<T>(text: string, { schema, explain, unreadable }: Rules<T>): Reading<T> {
  const lines = new LineCounter();
  const file = parseDocument(text, { lineCounter: lines, prettyErrors: false });
  const lineAt = (position: number) => lines.linePos(position).line;

  // One missing quote mark sets off a string of further errors, so only the first is worth showing.
  const [error] = file.errors;
  if (error) {
    const [start] = error.pos;
    if (error.code === 'DUPLICATE_KEY') {
      const message = 'This setting is in the file twice. Keep one and delete the other.';
      return { value: null, problems: [{ line: lineAt(start), setting: text.slice(start, text.indexOf(':', start)).trim(), message }] };
    }
    return { value: null, problems: [{ line: lineAt(start), setting: '', message: `${unreadable} (${error.message})` }] };
  }

  const result = schema.safeParse(file.toJS(), { error: explain });
  if (result.success) return { value: result.data, problems: [] };
  return {
    value: null,
    problems: result.error.issues
      .flatMap((issue) =>
        // A name nobody knows is reported where it stands, not on the group it is in.
        issue.code === 'unrecognized_keys' ? issue.keys.map((key) => ({ path: [...issue.path, key], message: issue.message })) : [issue],
      )
      .map(({ path, message }) => ({ line: lineAt(findSetting(file, path)), setting: nameOf(path), message })),
  };
}

/** Where a setting is in a file that can be read, for a problem that only shows once other files are looked at too. */
export function whereIs(text: string, path: PropertyKey[]): { line: number; setting: string } {
  const lines = new LineCounter();
  const start = findSetting(parseDocument(text, { lineCounter: lines }), path);
  return { line: lines.linePos(start).line, setting: nameOf(path) };
}

/** People count from 1. */
const nameOf = (path: PropertyKey[]) => path.map((step) => (typeof step === 'number' ? step + 1 : step)).join('.');

export function describeProblems(problems: Problem[], file: string): string {
  return [
    `${file} needs fixing before the site can be built:`,
    ...problems.map(({ line, setting, message }) => `  Line ${line}${setting && `, ${setting}`}: ${message}`),
  ].join('\n');
}

/** Where a setting starts in the text. For a deleted line, that is the group it belonged to. */
function findSetting(file: Document, path: PropertyKey[]): number {
  let start = 0;
  let node: unknown = file.contents;
  for (const step of path) {
    let found: Node | null | undefined;
    if (isMap(node)) {
      const pair = node.items.find((item) => isScalar(item.key) && item.key.value === step);
      found = pair?.key as Node | undefined;
      node = pair?.value;
    } else if (isSeq(node) && typeof step === 'number') {
      found = node.items[step] as Node | undefined;
      node = found;
    }
    if (!found?.range) break;
    start = found.range[0];
  }
  return start;
}
