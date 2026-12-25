// Packs the offline copy, unpacks it again, and checks what is inside. docs/OFFLINE-COPY.md says why each rule is there.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Copy = { name: string; slug: string; port: number };

/** Chosen by the owner. The port keeps it apart from other offline copies on the same PC. */
export const ours: Copy = { name: 'Meridian Nine Mindsports', slug: 'MeridianNineMindsports', port: 5190 };

const servers = ['serve.mjs', 'serve.py', 'serve.ps1'] as const;
type Server = (typeof servers)[number];

/** Makes the zip and returns where it is. */
export function pack(app: string, out: string, { version, date }: { version: number; date: string }, { name, slug, port }: Copy = ours): string {
  const script = fileURLToPath(new URL('make-offline-copy.sh', import.meta.url));
  const options = { name, slug, port, version, date, dist: app, out };
  execFileSync('bash', [script, ...Object.entries(options).flatMap(([key, value]) => [`--${key}`, String(value)])], { stdio: 'pipe' });
  return join(out, `${slug}-Offline-v${version}-${date}.zip`);
}

/** Unpacks the zip into an empty folder and returns the one folder it holds. */
export function unpack(zip: string, into: string): string {
  execFileSync('unzip', ['-q', zip, '-d', into]);
  const [top, ...others] = readdirSync(into);
  if (!top || others.length > 0) throw new Error(`${zip} should hold one folder.`);
  return join(into, top);
}

const filesIn = (folder: string) =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => statSync(join(folder, file)).isFile())
    .sort();

/** The kinds of files a server knows, and what it calls them. */
const typesIn = (server: string) => new Map([...server.matchAll(/'(\.\w+)'\s*[:=]\s*'([^']+)'/g)].map(([, kind = '', type = '']) => [kind, type]));

/** What is wrong with the files of an unpacked copy, in plain words. */
export function checkFiles(folder: string, { name, port }: Copy = ours): string[] {
  const start = `Start ${name} (Windows).bat`;
  const wanted = [start, ...servers.map((server) => `server/${server}`), 'app/index.html'];
  const files = filesIn(folder);
  // A file without an ending, like _headers, is meant for Cloudflare.
  const extra = files.filter((file) => !wanted.includes(file) && !(file.startsWith('app/') && extname(file)));
  const problems = [
    ...wanted.filter((file) => !files.includes(file)).map((file) => `A file is missing: ${file}`),
    ...extra.map((file) => `It has a file it shouldn’t have: ${file}`),
  ];
  if (wanted.some((file) => !files.includes(file))) return problems;

  const read = (file: string) => readFileSync(join(folder, file), 'utf8');
  const launcher = read(start);
  if (/(?<!\r)\n/.test(launcher)) problems.push(`${start} needs Windows line endings.`);
  if (!launcher.includes('-File "server\\serve.ps1" "%CD%\\app"')) problems.push(`${start} doesn’t pass the app folder to PowerShell.`);

  const powershell = read('server/serve.ps1');
  if (!powershell.includes('\nparam([string]$AppFolder)\n')) problems.push('serve.ps1 has lost its param([string]$AppFolder).');
  if (!powershell.includes('\nfunction Open-Browser(') || /^\s*Start-Process/m.test(powershell)) problems.push('serve.ps1 has to open the browser with Open-Browser.');

  const kinds = new Set(files.filter((file) => file.startsWith('app/')).map((file) => extname(file)).filter(Boolean));
  const same = typesIn(read('server/serve.mjs'));
  for (const server of servers) {
    const text = read(`server/${server}`);
    if (/\bport = (\d+)/i.exec(text)?.[1] !== String(port)) problems.push(`${server} doesn’t use port ${port}.`);
    const types = typesIn(text);
    for (const kind of kinds) if (!types.has(kind)) problems.push(`${server} doesn’t know ${kind} files.`);
    for (const [kind, type] of same) if (types.get(kind) !== type) problems.push(`${server} should call ${kind} files ${type}, like serve.mjs.`);
  }
  for (const file of wanted.slice(0, -1)) if (read(file).includes('MyApp')) problems.push(`${file} still says MyApp.`);
  return problems;
}

/** Whether this computer has PowerShell. Outside Windows it is called pwsh. */
export const hasPowerShell = () => spawnSync('pwsh', ['-Version']).status === 0;

/** The program and options that start one of the copy's own servers on this computer. */
export function commandFor(folder: string, server: Server): [program: string, options: string[]] {
  const script = join(folder, 'server', server);
  if (server === 'serve.mjs') return [process.execPath, [script]];
  if (server === 'serve.py') return ['python3', [script]];
  // It is made for Windows. With the slashes of other computers in it, it runs here too.
  const changed = join(folder, '..', server);
  writeFileSync(changed, readFileSync(script, 'utf8').replaceAll("'\\'", "'/'"));
  return ['pwsh', ['-NoProfile', '-File', changed, join(folder, 'app')]];
}

/** Starts one of the copy's own servers, and stops it when "use" is done. */
export async function withServer(folder: string, server: Server, { port }: Copy, use: (address: string) => Promise<void>) {
  const program = spawn(...commandFor(folder, server), {
    stdio: ['ignore', 'pipe', 'inherit'],
    // The servers open a browser on the owner's PC. "true" is a program that does nothing.
    env: { ...process.env, BROWSER: 'true', PYTHONUNBUFFERED: '1', POWERSHELL_TELEMETRY_OPTOUT: '1' },
  });
  const stopped = new Promise((done) => program.on('close', done));
  try {
    await new Promise<void>((ready, fail) => {
      let said = '';
      program.stdout.on('data', (text) => {
        said += text;
        if (said.includes('is running at')) ready();
      });
      program.on('error', fail);
      program.on('close', () => fail(new Error(`${server} didn’t start. ${said.trim()}`)));
    });
    await use(`http://localhost:${port}`);
  } finally {
    program.kill('SIGKILL');
    await stopped;
  }
}

/** Asks a running server for every file of the app, and for one that isn't there. */
export async function checkServer(address: string, folder: string): Promise<string[]> {
  const problems: string[] = [];
  const ask = (path: string) => fetch(address + path, { signal: AbortSignal.timeout(5000) });
  const types = typesIn(readFileSync(join(folder, 'server/serve.mjs'), 'utf8'));
  const app = join(folder, 'app');
  for (const file of ['', ...filesIn(app)]) {
    const answer = await ask(`/${file}`);
    const content = Buffer.from(await answer.arrayBuffer());
    const real = file || 'index.html';
    if (answer.status !== 200) problems.push(`/${file} gives ${answer.status}.`);
    else if (!content.equals(readFileSync(join(app, real)))) problems.push(`/${file} doesn’t give the file as it is.`);
    else if (answer.headers.get('content-type') !== types.get(extname(real))) problems.push(`/${file} is called ${answer.headers.get('content-type')}.`);
  }
  const missing = await ask('/nowhere');
  await missing.arrayBuffer();
  if (missing.status !== 404) problems.push(`/nowhere gives ${missing.status}, not 404.`);
  return problems;
}
