// Runs before everything the site answers live.
import { defineMiddleware } from 'astro:middleware';
import { signedInAs } from './server/access.ts';

export const onRequest = defineMiddleware(async ({ isPrerendered, routePattern, request, url, locals }, next) => {
  if (isPrerendered) return next();

  const answer = await respond();
  // Answers can hold what people typed, so no browser and no server in between may keep them.
  answer.headers.set('cache-control', 'no-store');
  answer.headers.set('x-robots-tag', 'noindex');
  return answer;

  async function respond(): Promise<Response> {
    // The pattern says which file is about to answer, however the address was written.
    if (!/^\/(api\/)?admin(\/|$)/.test(routePattern)) return next();

    const { env } = await import('cloudflare:workers');
    const email = await signedInAs(request, env);
    if (!email) return new Response('Sign in to see this page.', { status: 403 });
    // Without this, a page on another site could make a signed-in browser change the list.
    if (request.method !== 'GET' && request.headers.get('origin') !== url.origin) {
      return new Response('This can only be sent from the list itself.', { status: 403 });
    }
    locals.admin = email;
    return next();
  }
});
