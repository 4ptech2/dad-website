import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { Settings } from './settings.ts';

/** Cloudflare's public keys, kept between requests. They change every few weeks. */
const keys = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/**
 * The email address someone signed in with, or null if anything about the sign-in isn't right.
 * Cloudflare Access already guards the admin's address. This check is here so that nobody can get to it
 * by some other address, or after a slip in Cloudflare's settings.
 */
export async function signedInAs(request: Request, { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: audience }: Settings): Promise<string | null> {
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token || !team || !audience) return null;

  const issuer = `https://${team}`;
  let certs = keys.get(team);
  if (!certs) keys.set(team, (certs = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`))));
  try {
    const { payload } = await jwtVerify(token, certs, { issuer, audience, algorithms: ['RS256'], requiredClaims: ['exp', 'email'] });
    return typeof payload.email === 'string' && payload.email !== '' ? payload.email : null;
  } catch {
    return null;
  }
}
