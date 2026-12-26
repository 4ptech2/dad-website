import { cpSync, existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { type HTMLElement, parse } from 'node-html-parser';

/** What a page loads by itself. A link only leads somewhere, so those are handled apart. */
const loads = ['href', 'src', 'srcset', 'imagesrcset', 'poster', 'data'];
const outside = /^(https?:)?\/\//;

/**
 * Turns a finished site into the folder that the offline copy serves: its pages and what they use.
 * The small servers in launcher/ answer only the exact names of files, so /faq becomes /faq.html.
 * The folder is only good to use when there are no problems.
 */
export function makeAppFolder(site: string, app: string): { files: string[]; problems: string[] } {
  if (!existsSync(join(site, 'index.html'))) return { files: [], problems: ['The finished site has no index.html.'] };

  const has = (file: string) => existsSync(join(site, file));
  const read = (file: string) => readFileSync(join(site, file), 'utf8');
  const pages = new Map(globSync('**/*.html', { cwd: site }).map((file) => [file, parse(read(file))]));
  const problems: string[] = [];

  // It grows while it is read, because files lead to more files.
  const files = new Set(pages.keys());
  for (const file of files) {
    for (const address of needs(file, () => read(file), pages.get(file))) {
      const target = address.startsWith('/') ? address.slice(1) : posix.join(posix.dirname(file), address);
      if (outside.test(address)) problems.push(`${file} needs ${address}, which is on the internet.`);
      else if (!has(target)) problems.push(`${file} needs ${address}, which the finished site doesn’t have.`);
      else files.add(target);
    }
  }
  // Each font's licence asks to travel with it.
  for (const file of [...files].filter((each) => /^fonts\/.+\.woff2$/.test(each))) {
    const licence = file.replace('.woff2', '-OFL.txt');
    if (has(licence)) files.add(licence);
    else problems.push(`${file} has no licence beside it. It should be called ${licence}.`);
  }

  for (const [file, page] of pages) {
    for (const form of page.querySelectorAll('form')) {
      if (form.getAttribute('method') === 'dialog') continue;
      problems.push(`${file} has a form that sends what people type to ${form.getAttribute('action') ?? 'its own page'}.`);
    }
    for (const link of page.querySelectorAll('a[href]')) {
      const href = link.getAttribute('href')!;
      if (/^(https:|mailto:|tel:)/.test(href)) continue;
      const [path = '', part] = href.split('#');
      const target = path === '' ? file : path === '/' ? 'index.html' : path.startsWith('/') ? `${path.slice(1)}.html` : null;
      const page = target && pages.get(target);
      if (!page) problems.push(`${file} links to ${href}, which isn’t in the copy.`);
      else if (part && !page.getElementById(part)) problems.push(`${file} links to ${href}, but that page has no part called “${part}”.`);
    }
  }

  for (const file of files) {
    const to = join(app, file);
    mkdirSync(dirname(to), { recursive: true });
    if (pages.has(file)) writeFileSync(to, read(file).replace(/(<a\b[^>]*?\shref="\/[\w/-]+)(?=["#])/g, '$1.html'));
    else cpSync(join(site, file), to);
  }
  return { files: [...files].sort(), problems };
}

/** The addresses of everything that a page, style or script loads. */
function needs(file: string, text: () => string, page?: HTMLElement): string[] {
  if (page) {
    return page
      .querySelectorAll('*')
      .filter(({ tagName }) => tagName !== 'A')
      .flatMap((element) => loads.flatMap((name) => listed(name, element.getAttribute(name))));
  }
  if (file.endsWith('.css')) return found(text(), /url\(\s*["']?([^"')]+)|@import\s*["']([^"']+)/g).filter((address) => !/^(#|data:)/.test(address));
  if (file.endsWith('.js')) return found(text(), /(?:from|import)\s*\(?\s*["'`](\.[^"'`]+)|((?:https?:)?\/\/[\w.-]+\.[a-z]{2,}[^"'`\s]*)/g);
  return [];
}

const found = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map(([, one, other]) => one ?? other ?? '');

/** A srcset holds several addresses, each with a width after it. */
function listed(name: string, value: string | undefined): string[] {
  if (!value || value.startsWith('data:')) return [];
  return name.endsWith('srcset') ? value.split(',').map((each) => each.trim().split(/\s+/)[0]!) : [value];
}
