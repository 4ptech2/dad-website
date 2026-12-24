// What the buttons in the admin list ask for. src/middleware.ts has already checked who is asking.
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { actions } from '../server/admin-actions.ts';

export const POST: APIRoute = async ({ params, request, locals }) => {
  const name = params.action ?? '';
  if (!Object.hasOwn(actions, name)) return Response.json({ message: 'There is no such action.' }, { status: 404 });
  if (!env.DB) return Response.json({ message: 'The list isn’t set up yet.' }, { status: 503 });
  try {
    const form = new URLSearchParams(await request.text());
    return await actions[name as keyof typeof actions]({ db: env.DB, actor: locals.admin, form });
  } catch (error) {
    // The database's own words name tables and columns, never what was in them.
    console.error(`The list could not do “${name}”: ${error instanceof Error ? error.message : 'unknown reason'}`);
    return Response.json({ message: 'That didn’t work. Try again.' }, { status: 500 });
  }
};
