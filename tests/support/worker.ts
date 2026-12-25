// Runs a finished build in Cloudflare's own runtime, with stand-ins for everything outside it:
// the sign-in, the bot check and the email service. Nothing here touches the internet.
import { glob, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { Miniflare, type MiniflareOptions, Response as StandInResponse } from 'miniflare';
import { copyOf } from './build.ts';

/** Settings a real site would get from GitHub. All of them are made up. */
export const madeUp = {
  ACCESS_TEAM_DOMAIN: 'made-up.cloudflareaccess.com',
  ACCESS_AUD: 'made-up-audience',
  OWNER_NOTIFY_EMAIL: 'owner@example.com',
  TURNSTILE_SITE_KEY: '1x00000000000000000000AA', // Cloudflare's own test key, which always passes
  TURNSTILE_SECRET_KEY: 'made-up-bot-check-secret',
};

const { publicKey, privateKey } = await generateKeyPair('RS256');
const { privateKey: strangersKey } = await generateKeyPair('RS256');
const certs = { keys: [{ ...(await exportJWK(publicKey)), kid: 'made-up-key', alg: 'RS256', use: 'sig' }] };

/** A sign-in token like the ones Cloudflare Access adds to every request once someone has signed in. */
export function signIn(changes: { email?: string | null; audience?: string; issuer?: string; expires?: string; stranger?: boolean } = {}) {
  const { email = 'owner@example.com', audience = madeUp.ACCESS_AUD, issuer = `https://${madeUp.ACCESS_TEAM_DOMAIN}`, expires = '1h', stranger } = changes;
  return new SignJWT(email === null ? {} : { email })
    .setProtectedHeader({ alg: 'RS256', kid: 'made-up-key' })
    .setIssuedAt()
    .setIssuer(issuer)
    .setAudience([audience])
    .setExpirationTime(expires)
    .sign(stranger ? strangersKey : privateKey);
}

export type Email = { from: { name: string; email: string }; to: string; subject: string; text: string };

/** Stands in for Cloudflare's email service. The real one is a binding too, so the Worker can't tell. */
const emailWorker = `
  import { WorkerEntrypoint } from 'cloudflare:workers';
  export default { fetch: () => new Response(null, { status: 404 }) };
  export class Email extends WorkerEntrypoint {
    async send(message) {
      const answer = await fetch('https://email.test/', { method: 'POST', body: JSON.stringify(message) });
      if (!answer.ok) throw new Error('The email service is down.');
      return { messageId: 'made-up' };
    }
  }`;

export type Running = Awaited<ReturnType<typeof startWorker>>;

/** "site" is the address the Worker believes it is answering on. */
export async function startWorker(name: string, { site = 'https://club.test', settings = {} }: { site?: string; settings?: Record<string, string | null> } = {}) {
  const folder = join(copyOf(name), '.cloudflare/output/v1/workers/default');
  const { manifest, assets, env, ...config } = JSON.parse(await readFile(join(folder, 'worker.config.json'), 'utf8'));
  const modules: Record<string, { type: 'esm'; contents: string }> = {};
  for await (const path of glob('**/*.mjs', { cwd: join(folder, 'bundle') })) {
    modules[path] = { type: 'esm', contents: await readFile(join(folder, 'bundle', path), 'utf8') };
  }

  const outside = {
    botCheck: 'pass' as 'pass' | 'fail' | 'down' | 'never answers',
    /** What the Worker sent to the bot check. */
    checked: [] as URLSearchParams[],
    emailWorks: true,
    emails: [] as Email[],
    logs: [] as string[],
    /** Anything else it tried to reach, which should be nothing. */
    strangers: [] as string[],
  };

  const values: Record<string, string | null> = { ...madeUp, ...settings };
  const bindings = Object.fromEntries(
    Object.entries(env as Record<string, { type: string; value?: string }>).flatMap(([key, binding]): [string, unknown][] => {
      if (binding.type === 'send-email') return [[key, { type: 'worker', worker: 'email', exportName: 'Email' }]];
      if (binding.type !== 'secret' && binding.type !== 'text') return [[key, binding]];
      const value = key in values ? values[key] : binding.value;
      return value === null || value === undefined ? [] : [[key, { type: 'text', value }]];
    }),
  );

  const answerForOutside = async (request: { url: string; text(): Promise<string> }) => {
    const { hostname, pathname } = new URL(request.url);
    if (hostname === 'email.test') {
      if (!outside.emailWorks) return new StandInResponse(null, { status: 500 });
      outside.emails.push(JSON.parse(await request.text()) as Email);
      return new StandInResponse(null, { status: 200 });
    }
    if (hostname === madeUp.ACCESS_TEAM_DOMAIN && pathname === '/cdn-cgi/access/certs') return StandInResponse.json(certs);
    if (hostname === 'challenges.cloudflare.com' && pathname === '/turnstile/v0/siteverify') {
      outside.checked.push(new URLSearchParams(await request.text()));
      if (outside.botCheck === 'never answers') await new Promise((done) => setTimeout(done, 30_000).unref());
      if (outside.botCheck === 'down') return new StandInResponse('Bad gateway', { status: 502 });
      return StandInResponse.json({ success: outside.botCheck === 'pass' });
    }
    outside.strangers.push(request.url);
    return new StandInResponse(null, { status: 404 });
  };

  const miniflare = new Miniflare({
    telemetry: { enabled: false },
    handleStructuredLogs: ({ message }: { message: string }) => outside.logs.push(message),
    workers: [
      {
        config: {
          ...config,
          env: bindings,
          manifest: { mainModule: manifest.mainModule, modules },
          assets: { ...assets, directory: join(folder, 'assets'), hasUserWorker: true },
        },
        dev: { stripCfConnectingIp: false, outboundService: { type: 'fetcher', handler: answerForOutside } },
      },
      {
        config: { name: 'email', compatibilityDate: config.compatibilityDate, manifest: { mainModule: 'email.mjs', modules: { 'email.mjs': { type: 'esm', contents: emailWorker } } } },
        dev: { outboundService: { type: 'fetcher', handler: answerForOutside } },
      },
    ],
  } as unknown as MiniflareOptions);
  const { origin } = await miniflare.ready;

  const db = await miniflare.getD1Database('DB');
  for await (const path of glob('migrations/*.sql')) {
    const statements = (await readFile(path, 'utf8')).replace(/--.*$/gm, '').split(';').map((each) => each.replace(/\s+/g, ' ').trim());
    await db.batch(statements.filter(Boolean).map((each) => db.prepare(each)));
  }

  return {
    outside,
    db,
    /** Where a browser finds it. */
    url: origin,
    /** A request the way Cloudflare passes it on. Nothing is followed, so tests see each answer. */
    fetch: (path: string, init: Record<string, unknown> = {}) =>
      miniflare.dispatchFetch(new URL(path, site), { redirect: 'manual', ...init } as never) as unknown as Promise<Response>,
    /** Runs a scheduled job now, instead of at its time. */
    runJob: async (cron: string) => (await miniflare.getWorker()).scheduled({ cron }),
    stop: () => miniflare.dispose(),
  };
}
