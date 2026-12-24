/**
 * Asks Cloudflare whether a person filled in the form. Anything but a clear yes counts as no, and the
 * entry is then saved for the club to look at. A real applicant must never be lost to this check.
 */
export async function isPerson(token: string, secret: string | undefined): Promise<boolean> {
  if (!token || !secret) return false;
  try {
    const answer = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    return ((await answer.json()) as { success?: boolean }).success === true;
  } catch {
    return false;
  }
}
