import type { z } from 'astro/zod';
import { type Document, isMap, isScalar, LineCounter, parseDocument } from 'yaml';
import { type Site, siteSchema } from './site-schema.ts';

export type Problem = { line: number; setting: string; message: string };
export type Reading = { site: Site; problems: [] } | { site: null; problems: Problem[] };

/**
 * Reads site.yaml and checks it against the schema. Messages never repeat what was typed:
 * they end up in build logs, and some settings are names, numbers or email addresses.
 */
export function readSite(text: string): Reading {
  const lines = new LineCounter();
  const file = parseDocument(text, { lineCounter: lines, prettyErrors: false });

  // One missing quote mark sets off a string of further errors, so only the first is worth showing.
  const [unreadable] = file.errors;
  if (unreadable) {
    const [start] = unreadable.pos;
    const line = lines.linePos(start).line;
    if (unreadable.code === 'DUPLICATE_KEY') {
      const message = 'This setting is in the file twice. Keep one and delete the other.';
      return { site: null, problems: [{ line, setting: text.slice(start, text.indexOf(':', start)).trim(), message }] };
    }
    const message = `The file can’t be read here. Check this line and the one above it: the spaces at the start, the colon and any quote marks. (${unreadable.message})`;
    return { site: null, problems: [{ line, setting: '', message }] };
  }

  const result = siteSchema.safeParse(file.toJS(), { error: explain });
  if (result.success) return { site: result.data, problems: [] };
  return {
    site: null,
    problems: result.error.issues.map(({ path, message }) => ({
      line: lines.linePos(findSetting(file, path)).line,
      setting: path.join('.'),
      message,
    })),
  };
}

export function describeProblems(problems: Problem[]): string {
  return [
    'src/content/site.yaml needs fixing before the site can be built:',
    ...problems.map(({ line, setting, message }) => `  Line ${line}${setting && `, ${setting}`}: ${message}`),
  ].join('\n');
}

/** Plain words for the slips people make. A rule with its own wording in the schema keeps it. */
const explain: z.core.$ZodErrorMap = (issue) => {
  const path = issue.path ?? [];
  const missing = issue.input === undefined;

  if (path[0] === 'approvals' && (path.length > 2 || (path.length === 2 && !missing))) {
    return 'Write an approval as { by: "Name, firm", on: 2027-01-20 }, or null if there isn’t one yet.';
  }
  if (missing) return 'This line is missing. Put it back, with null after the colon if there is nothing to fill in yet.';
  if (issue.code === 'invalid_value') return `This must be one of: ${issue.values.join(', ')}.`;
  if (issue.code === 'invalid_format' && issue.format === 'email') return 'This isn’t a complete email address.';
  if (issue.code === 'invalid_format' && issue.format === 'url') return 'This should be a full link, starting with https://.';
  if (issue.code !== 'invalid_type') return undefined;
  if (issue.input === null) return 'This can’t be left empty.';

  switch (issue.expected) {
    case 'string':
      return 'Put quote marks around this, so it is kept exactly as typed.';
    case 'int':
      return 'This should be a whole number.';
    case 'number':
      return 'This should be a plain number, without ₹ or commas.';
    case 'boolean':
      return 'This should be true or false.';
    default:
      return 'The lines that belong under this one are missing, or not indented.';
  }
};

/** Where a setting starts in the text. For a deleted line, that is the group it belonged to. */
function findSetting(file: Document, path: PropertyKey[]): number {
  let start = 0;
  let node: unknown = file.contents;
  for (const key of path) {
    const pair = isMap(node) ? node.items.find((item) => isScalar(item.key) && item.key.value === key) : undefined;
    if (!pair || !isScalar(pair.key) || !pair.key.range) break;
    start = pair.key.range[0];
    node = pair.value;
  }
  return start;
}
