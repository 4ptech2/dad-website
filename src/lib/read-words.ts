import { z } from 'astro/zod';
import { type Problem, readYaml, type Reading } from './read-yaml.ts';

const words = z.string();
const named = z.strictObject({ name: words, text: words });

const homeSchema = z.strictObject({
  search: z.strictObject({ title: words, description: words, picture: words }),
  hero: z.strictObject({ heading: words, text: words, small: words }),
  button: words,
  menu: z.strictObject({ seatFee: words, room: words, join: words, questions: words, contact: words, button: words }),
  numbers: z.array(z.strictObject({ number: words, text: words })),
  seatFee: z.strictObject({
    heading: words,
    price: words,
    costs: z.strictObject({ heading: words, time: words, fee: words, note: words }),
    rake: z.strictObject({ heading: words, here: words, elsewhere: words }),
  }),
  room: z.strictObject({ heading: words, text: words, facts: z.array(named) }),
  join: z.strictObject({ heading: words, steps: z.array(z.strictObject({ name: words, text: words.optional() })) }),
  visit: z.strictObject({ heading: words, bring: named, pay: named, without: named }),
  videos: z.strictObject({ soon: words, heading: words, watch: words, failed: words }),
  questions: z.strictObject({ heading: words, more: words }),
  closing: z.strictObject({ heading: words, small: words }),
  footer: z.strictObject({ company: words, rules: words }),
  cookies: z.strictObject({ question: words, allow: words, refuse: words, answer: words }),
});

const field = z.strictObject({ label: words, error: words });
const formSchema = z.strictObject({
  heading: words,
  text: words,
  fields: z.strictObject({ full_name: field, phone: field, email: field, area: field, age_confirmed: field, contact_consent: field }),
  games: words,
  whatsapp: words,
  button: words,
  saving: words,
  messages: z.strictObject({ fix: words, failed: words, busy: words }),
  welcome: z.strictObject({ heading: words, text: words, delete: words }),
  areas: z.array(words),
});

const faqSchema = z.array(z.strictObject({ question: words, home: z.boolean().default(false), law: z.boolean().default(false), answer: words }));

const fileName = (types: string, endings: string) =>
  z.string().regex(new RegExp(`^[a-z0-9-]+\\.(${types})$`), `Use small letters, digits and dashes, and end the name with ${endings}.`);
const videosSchema = z.array(
  z.strictObject({
    id: z.string().regex(/^[a-z0-9-]+$/, 'Use small letters, digits and dashes.'),
    title: words,
    file: fileName('mp4', '.mp4'),
    poster: fileName('jpe?g|png|avif', '.jpg, .png or .avif'),
    captions: fileName('vtt', '.vtt'),
    seconds: z.number().int().positive().nullable(),
    show: z.enum(['nothing', 'place', 'video'], 'This should be nothing, place or video.'),
  }),
);

const pageTopSchema = z.strictObject({ description: words, version: z.number().int().optional() });

export type HomeWords = z.infer<typeof homeSchema>;
export type FormWords = z.infer<typeof formSchema>;
export type FaqWords = z.infer<typeof faqSchema>;
export type VideoWords = z.infer<typeof videosSchema>;
/** "text" is everything below the heading. */
export type PageWords = z.infer<typeof pageTopSchema> & { title: string; text: string };

export const readHome = (text: string) => read(text, homeSchema);
export const readForm = (text: string) => read(text, formSchema);
export const readFaq = (text: string) => read(text, faqSchema);
export const readVideos = (text: string) => read(text, videosSchema);

/** Reads a Markdown page: a few settings between two lines of ---, then one heading, then the words. */
export function readPage(file: string): Reading<PageWords> {
  const lines = file.split(/\r?\n/);
  const fail = (line: number, message: string): Reading<PageWords> => ({ value: null, problems: [{ line, setting: '', message }] });

  const end = lines.indexOf('---', 1);
  if (lines[0] !== '---' || end < 0) {
    return fail(1, 'The page should start with a line of ---, then “description:”, then another line of ---.');
  }
  const top = read(lines.slice(1, end).join('\n'), pageTopSchema);
  if (!top.value) return { value: null, problems: top.problems.map((problem): Problem => ({ ...problem, line: problem.line + 1 })) };

  const heading = lines.findIndex((line, i) => i > end && line.trim() !== '');
  const title = lines[heading]?.match(/^# (.+)$/)?.[1];
  if (!title) return fail((heading < 0 ? lines.length : heading) + 1, 'The page needs a heading here: # and a space, then the words.');

  return { value: { ...top.value, title: title.trim(), text: lines.slice(heading + 1).join('\n').trim() }, problems: [] };
}

function read<T>(text: string, schema: z.ZodType<T>): Reading<T> {
  return readYaml(text, {
    schema,
    explain,
    unreadable:
      'The file can’t be read here. Check the spaces at the start of this line and the one above it. Put the words on the line below, with “|-” after the colon.',
  });
}

const explain: z.core.$ZodErrorMap = (issue) => {
  if (issue.code === 'unrecognized_keys') return 'This name isn’t used here. Check the spelling.';
  if (issue.code !== 'invalid_type') return undefined;
  if (issue.input === undefined) return 'This line is missing. Put it back.';
  if (issue.input === null) return 'This can’t be left empty.';

  switch (issue.expected) {
    case 'string':
      return 'Put the words on the next line, with “|-” after the colon.';
    case 'boolean':
      return 'This should be true or false.';
    case 'int':
    case 'number':
      return 'This should be a whole number.';
    default:
      return 'The lines that belong under this one are missing, or not indented.';
  }
};
