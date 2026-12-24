// Visits addresses as a stranger would, and fails unless each one asks for a sign-in first.
// Cloudflare leaves preview addresses open to anyone until the sign-in is switched on (docs/SETUP.md).
// Used as: node scripts/check-private.mjs <address> [<address> ...]
import { setTimeout as pause } from 'node:timers/promises';
import { annotate } from './annotate.mjs';

/** Says what is wrong with an address, or returns null when strangers are asked to sign in. */
export async function signInProblem(address, { waitSeconds = 60, pauseSeconds = 2 } = {}) {
  const deadline = Date.now() + waitSeconds * 1000;
  for (;;) {
    const problem = await visit(address);
    // Anything unclear is tried again, because a new address can take a while to start working.
    if (problem === null || problem === OPEN || Date.now() >= deadline) return problem;
    await pause(pauseSeconds * 1000);
  }
}

const OPEN = 'anyone can open it';

async function visit(address) {
  const response = await fetch(address, { redirect: 'manual' }).catch(() => null);
  if (!response) return 'it could not be reached';
  if (response.ok) return OPEN;

  const location = response.headers.get('location');
  if (!location) return `it answered with status ${response.status}, not the sign-in page`;
  const { hostname } = new URL(location, address);
  return hostname.endsWith('.cloudflareaccess.com') ? null : `it redirects to ${hostname}, not to the sign-in page`;
}

if (import.meta.main) {
  const addresses = process.argv.slice(2);
  if (addresses.length === 0) throw new Error('No address to check.');

  for (const address of addresses) {
    const problem = await signInProblem(address);
    if (problem === null) {
      console.log(`${address} asks people to sign in first.`);
    } else {
      const message = `${address} is not private: ${problem}. Switch on the sign-in for previews (docs/SETUP.md), then run this again.`;
      annotate(message, { title: 'The preview is not private' });
      console.error(message);
      process.exitCode = 1;
    }
  }
}
