import type { z } from 'astro/zod';
import { type Problem, readYaml } from './read-yaml.ts';
import { type Site, siteSchema } from './site-schema.ts';

export const siteFile = 'src/content/site.yaml';

export type SiteReading = { site: Site; problems: [] } | { site: null; problems: Problem[] };

/** Reads site.yaml and checks it against the schema. */
export function readSite(text: string): SiteReading {
  const { value, problems } = readYaml(text, {
    schema: siteSchema,
    explain,
    unreadable:
      'The file can’t be read here. Check this line and the one above it: the spaces at the start, the colon and any quote marks.',
  });
  return value ? { site: value, problems: [] } : { site: null, problems };
}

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
    case 'array':
      return 'Write this as a list in square brackets, like [Bridge, Chess].';
    default:
      return 'The lines that belong under this one are missing, or not indented.';
  }
};
